import { useCallback, useEffect, useRef } from "react";
import type { PointerEvent as ReactPointerEvent, RefObject, WheelEvent as ReactWheelEvent } from "react";
import { useBrushStore } from "../../stores/useBrushStore";
import { getPanCursor } from "./cursorUtils";

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const EDGE = 80;
const MIN_ZOOM = 0.1;
const MAX_ZOOM = 16;
const ZOOM_SMOOTHING = 60;
const ZOOM_EPSILON = 0.00001;
const INITIAL = { x: 0, y: 0, zoom: 1, rotation: 0, flipped: false };
// Há um único palco; zoom 1 = folha ajustada ao espaço livre.
let camera = { ...INITIAL };
const toTransform = (view: typeof INITIAL) =>
  `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.zoom}) rotate(${view.rotation}deg) scaleX(${view.flipped ? -1 : 1})`;

// Inverso de translate → scale → rotate → scaleX, com origem no centro da folha.
export function screenToCanvas(el: HTMLElement, clientX: number, clientY: number, width: number, height: number) {
  const r = el.getBoundingClientRect();
  const dx = clientX - (r.left + r.width / 2);
  const dy = clientY - (r.top + r.height / 2);
  const a = (-camera.rotation * Math.PI) / 180;
  const lx = ((dx * Math.cos(a) - dy * Math.sin(a)) / camera.zoom) * (camera.flipped ? -1 : 1);
  const ly = (dx * Math.sin(a) + dy * Math.cos(a)) / camera.zoom;
  return {
    x: (lx / el.offsetWidth + 0.5) * width,
    y: (ly / el.offsetHeight + 0.5) * height,
  };
}

export function useCamera(wrapperRef: RefObject<HTMLDivElement | null>) {
  const isPanning = useRef(false);
  const spacePressed = useRef(false);
  const drag = useRef<{ x: number; y: number; cx: number; cy: number; rotate: boolean; angle: number; start: typeof INITIAL } | null>(null);
  const listeners = useRef(new Set<() => void>());
  const targetZoomRef = useRef(1);
  const animationFrameRef = useRef<number | null>(null);
  const isZoomingRef = useRef(false);
  const anchorRef = useRef<{ x: number; y: number; worldX: number; worldY: number } | null>(null);

  const subscribeToZoom = useCallback((listener: () => void) => {
    listeners.current.add(listener);
    return () => void listeners.current.delete(listener);
  }, []);

  const update = useCallback((patch: Partial<typeof INITIAL>, skipEdge = false) => {
    camera = { ...camera, ...patch };
    const el = wrapperRef.current;
    if (!el) return;
    const draw = () => {
      el.style.transformOrigin = "50% 50%";
      el.style.transform = toTransform(camera);
    };
    draw();
    // Limite suave: ao menos EDGE px da folha ficam visíveis.
    const view = el.parentElement?.getBoundingClientRect();
    if (view && !skipEdge && !isZoomingRef.current) {
      const r = el.getBoundingClientRect();
      const fix = (lo: number, hi: number, min: number, max: number) =>
        hi < min + EDGE ? min + EDGE - hi : lo > max - EDGE ? max - EDGE - lo : 0;
      camera.x += fix(r.left, r.right, view.left, view.right);
      camera.y += fix(r.top, r.bottom, view.top, view.bottom);
      draw();
    }
    listeners.current.forEach((listener) => listener());
  }, [wrapperRef]);

  // Anima a folha nas ações dos botões; arrastar e zoom seguem imediatos.
  const viewAnimation = useRef<Animation | null>(null);
  const animateView = useCallback((change: () => void) => {
    viewAnimation.current?.cancel();
    const from = { ...camera };
    change();
    const el = wrapperRef.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Gira sempre pelo caminho mais curto, inclusive ao cruzar ±180°.
    const turn = ((camera.rotation - from.rotation + 540) % 360) - 180;
    viewAnimation.current = el.animate(
      [
        { transform: toTransform(from) },
        { transform: toTransform({ ...camera, rotation: from.rotation + turn }) },
      ],
      { duration: 320, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
  }, [wrapperRef]);

  const pixelRatio = () => {
    const el = wrapperRef.current;
    const canvas = el?.querySelector("canvas");
    return el && canvas ? el.offsetWidth / canvas.width : 1;
  };

  const snapZoomTo100 = useCallback((value: number) => {
    const zoomAt100 = 1 / pixelRatio();
    const percent = value * pixelRatio() * 100;
    const distance = Math.abs(percent - 100);
    if (distance >= 2) return value;
    if (distance < 0.15) return zoomAt100;
    const strength = 0.35 * (1 - distance / 2) ** 2;
    return value + (zoomAt100 - value) * strength;
  }, [wrapperRef]);

  const captureAnchor = useCallback((anchor?: { x: number; y: number }) => {
    const el = wrapperRef.current;
    if (!el) {
      anchorRef.current = null;
      return;
    }
    const r = el.getBoundingClientRect();
    const centerX = r.left + r.width / 2;
    const centerY = r.top + r.height / 2;
    const x = anchor?.x ?? centerX;
    const y = anchor?.y ?? centerY;
    const dx = x - centerX;
    const dy = y - centerY;
    const rotation = (-camera.rotation * Math.PI) / 180;
    const worldX =
      ((dx * Math.cos(rotation) - dy * Math.sin(rotation)) / camera.zoom) *
      (camera.flipped ? -1 : 1);
    const worldY =
      (dx * Math.sin(rotation) + dy * Math.cos(rotation)) / camera.zoom;
    anchorRef.current = { x, y, worldX, worldY };
  }, [wrapperRef]);

  const applyZoomToPoint = useCallback((zoom: number) => {
    const el = wrapperRef.current;
    const anchor = anchorRef.current;
    if (!el || !anchor) return;
    const r = el.getBoundingClientRect();
    const centerX = r.left + r.width / 2;
    const centerY = r.top + r.height / 2;
    const baseCenterX = centerX - camera.x;
    const baseCenterY = centerY - camera.y;
    const rotation = (camera.rotation * Math.PI) / 180;
    const flipped = camera.flipped ? -1 : 1;
    const screenX =
      (anchor.worldX * flipped) * zoom * Math.cos(rotation) -
      anchor.worldY * zoom * Math.sin(rotation);
    const screenY =
      (anchor.worldX * flipped) * zoom * Math.sin(rotation) +
      anchor.worldY * zoom * Math.cos(rotation);
    const desiredCenterX = anchor.x - screenX;
    const desiredCenterY = anchor.y - screenY;
    update(
      {
        zoom,
        x: desiredCenterX - baseCenterX,
        y: desiredCenterY - baseCenterY,
      },
      true,
    );
  }, [update, wrapperRef]);

  const stopZoomAnimation = useCallback(() => {
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    isZoomingRef.current = false;
  }, []);

  const startZoomAnimation = useCallback(() => {
    const difference = targetZoomRef.current - camera.zoom;
    if (Math.abs(difference) < ZOOM_EPSILON) {
      stopZoomAnimation();
      return;
    }
    isZoomingRef.current = true;
    if (animationFrameRef.current !== null) return;
    let previousTime: number | null = null;
    const tick = (time: number) => {
      if (previousTime === null) previousTime = time;
      const deltaSeconds = Math.min((time - previousTime) / 1000, 0.05);
      previousTime = time;
      const alpha = 1 - Math.exp(-deltaSeconds * ZOOM_SMOOTHING);
      const target = targetZoomRef.current;
      const nextZoom =
        Math.abs(target - camera.zoom) < ZOOM_EPSILON
          ? target
          : camera.zoom + (target - camera.zoom) * alpha;
      applyZoomToPoint(nextZoom);
      if (Math.abs(target - nextZoom) < ZOOM_EPSILON) {
        applyZoomToPoint(target);
        animationFrameRef.current = null;
        isZoomingRef.current = false;
        return;
      }
      animationFrameRef.current = requestAnimationFrame(tick);
    };
    animationFrameRef.current = requestAnimationFrame(tick);
  }, [applyZoomToPoint, stopZoomAnimation]);

  // Mantém fixo o ponto da tela (âncora); sem âncora, o centro da folha.
  const setZoom = useCallback((value: number, anchor?: { x: number; y: number }) => {
    const zoom = snapZoomTo100(clamp(value, MIN_ZOOM, MAX_ZOOM));
    targetZoomRef.current = clamp(zoom, MIN_ZOOM, MAX_ZOOM);
    viewAnimation.current?.cancel();
    captureAnchor(anchor);
    startZoomAnimation();
  }, [captureAnchor, snapZoomTo100, startZoomAnimation]);

  const getZoomPercent = useCallback(() => camera.zoom * pixelRatio() * 100, []);
  const zoomIn = useCallback(() => setZoom(targetZoomRef.current * 1.2), [setZoom]);
  const zoomOut = useCallback(() => setZoom(targetZoomRef.current / 1.2), [setZoom]);
  const resetView = useCallback(() => {
    stopZoomAnimation();
    targetZoomRef.current = 1;
    anchorRef.current = null;
    animateView(() => update({ x: 0, y: 0, zoom: 1, rotation: 0 }));
  }, [animateView, stopZoomAnimation, update]);
  const controls = {
    getRotation: useCallback(() => Math.round(camera.rotation), []),
    getFlipped: useCallback(() => camera.flipped, []),
    setPercent: (p: number) => setZoom(p / 100 / pixelRatio()),
    resetRotation: () => animateView(() => update({ rotation: 0 })),
    // Mantém o ângulo entre -180 e 180, como no gesto de arrastar.
    rotateBy: (degrees: number) =>
      animateView(() =>
        update({ rotation: ((camera.rotation + degrees + 540) % 360) - 180 }),
      ),
    toggleFlip: useCallback(
      () => animateView(() => update({ flipped: !camera.flipped })),
      [animateView, update],
    ),
  };

  const handleWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    event.preventDefault();
    setZoom(
      targetZoomRef.current *
        Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.001)),
      { x: event.clientX, y: event.clientY },
    );
  };

  const startPan = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    viewAnimation.current?.cancel();
    const r = event.currentTarget.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    isPanning.current = true;
    drag.current = {
      x: event.clientX, y: event.clientY, cx, cy,
      rotate: spacePressed.current && event.shiftKey,
      angle: Math.atan2(event.clientY - cy, event.clientX - cx),
      start: { ...camera },
    };
  };

  const movePan = (event: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return false;
    if (d.rotate) {
      const turn = ((Math.atan2(event.clientY - d.cy, event.clientX - d.cx) - d.angle) * 180) / Math.PI;
      let rotation = ((d.start.rotation + turn + 540) % 360) - 180;
      const snap = Math.round(rotation / 90) * 90;
      if (Math.abs(rotation - snap) < 4) rotation = snap;
      update({ rotation });
    } else {
      update({ x: d.start.x + event.clientX - d.x, y: d.start.y + event.clientY - d.y });
    }
    return true;
  };

  const endPan = () => {
    if (!drag.current) return false;
    drag.current = null;
    isPanning.current = false;
    return true;
  };

  useEffect(() => {
    camera = { ...INITIAL };
    targetZoomRef.current = 1;
    anchorRef.current = null;
    stopZoomAnimation();
    const typing = (t: EventTarget | null) =>
      t instanceof HTMLElement && (t.isContentEditable || !!t.closest("input, textarea, select"));
    const cursor = () => {
      const el = wrapperRef.current;
      if (el) {
        el.style.cursor = getPanCursor(
          useBrushStore.getState().activeTool,
          spacePressed.current,
        );
      }
    };
    const down = (e: KeyboardEvent) => {
      if (typing(e.target)) return;
      if (e.code === "Space") {
        e.preventDefault();
        spacePressed.current = true;
        cursor();
      } else if ((e.ctrlKey || e.metaKey) && e.key === "1") {
        e.preventDefault();
        controls.setPercent(100);
      } else if (e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat && e.key.toLowerCase() === "h") {
        controls.toggleFlip();
      }
    };
    const up = (e: KeyboardEvent | FocusEvent) => {
      if ("code" in e && e.code !== "Space") return;
      spacePressed.current = false;
      cursor();
    };
    const firstFit = window.setTimeout(resetView, 150);
    // Recalcula limites e o percentual quando uma barra abre ou recolhe.
    const observer = new ResizeObserver(() => update({}));
    if (wrapperRef.current) observer.observe(wrapperRef.current);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", up);
    return () => {
      stopZoomAnimation();
      observer.disconnect();
      window.clearTimeout(firstFit);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", up);
    };
  }, [stopZoomAnimation]);

  return { getZoomPercent, subscribeToZoom, setZoom, zoomIn, zoomOut, resetView, handleWheel, isPanning, spacePressed, startPan, movePan, endPan, camera: controls };
}
