import { useCallback, useEffect, useRef } from "react";
import type { PointerEvent as ReactPointerEvent, RefObject, WheelEvent as ReactWheelEvent } from "react";
import { useBrushStore } from "../../stores/useBrushStore";

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const EDGE = 80;
const INITIAL = { x: 0, y: 0, zoom: 1, rotation: 0, flipped: false };
// Há um único palco; zoom 1 = folha ajustada ao espaço livre.
let camera = { ...INITIAL };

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

  const subscribeToZoom = useCallback((listener: () => void) => {
    listeners.current.add(listener);
    return () => void listeners.current.delete(listener);
  }, []);

  const update = useCallback((patch: Partial<typeof INITIAL>) => {
    camera = { ...camera, ...patch };
    const el = wrapperRef.current;
    if (!el) return;
    const draw = () => {
      el.style.transformOrigin = "50% 50%";
      el.style.transform = `translate3d(${camera.x}px, ${camera.y}px, 0) scale(${camera.zoom}) rotate(${camera.rotation}deg) scaleX(${camera.flipped ? -1 : 1})`;
    };
    draw();
    // Limite suave: ao menos EDGE px da folha ficam visíveis.
    const view = el.parentElement?.getBoundingClientRect();
    if (view) {
      const r = el.getBoundingClientRect();
      const fix = (lo: number, hi: number, min: number, max: number) =>
        hi < min + EDGE ? min + EDGE - hi : lo > max - EDGE ? max - EDGE - lo : 0;
      camera.x += fix(r.left, r.right, view.left, view.right);
      camera.y += fix(r.top, r.bottom, view.top, view.bottom);
      draw();
    }
    listeners.current.forEach((listener) => listener());
  }, [wrapperRef]);

  // Mantém fixo o ponto da tela (âncora); sem âncora, o centro da folha.
  const setZoom = useCallback((value: number, anchor?: { x: number; y: number }) => {
    const zoom = clamp(value, 0.1, 16);
    const el = wrapperRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const k = 1 - zoom / camera.zoom;
    const dx = anchor ? anchor.x - (r.left + r.width / 2) : 0;
    const dy = anchor ? anchor.y - (r.top + r.height / 2) : 0;
    update({ zoom, x: camera.x + dx * k, y: camera.y + dy * k });
  }, [update, wrapperRef]);

  // 1 = um pixel do desenho por pixel de tela.
  const pixelRatio = () => {
    const el = wrapperRef.current;
    const canvas = el?.querySelector("canvas");
    return el && canvas ? el.offsetWidth / canvas.width : 1;
  };
  const getZoomPercent = useCallback(() => camera.zoom * pixelRatio() * 100, []);
  const zoomIn = useCallback(() => setZoom(camera.zoom * 1.2), [setZoom]);
  const zoomOut = useCallback(() => setZoom(camera.zoom / 1.2), [setZoom]);
  // Ajusta a folha ao espaço livre real entre as barras.
  const resetView = useCallback(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const bar = (edge: string) => document.querySelector(`[data-bar="${edge}"]`)?.getBoundingClientRect().height ?? 0;
    const top = bar("top");
    const bottom = bar("bottom");
    const zoom = Math.min((window.innerWidth - 200) / el.offsetWidth, (window.innerHeight - top - bottom - 64) / el.offsetHeight);
    update({ x: 0, y: (top - bottom) / 2, zoom: clamp(zoom, 0.1, 16), rotation: 0 });
  }, [update, wrapperRef]);
  const controls = {
    getRotation: useCallback(() => Math.round(camera.rotation), []),
    getFlipped: useCallback(() => camera.flipped, []),
    setPercent: (p: number) => setZoom(p / 100 / pixelRatio()),
    resetRotation: () => update({ rotation: 0 }),
    toggleFlip: useCallback(() => update({ flipped: !camera.flipped }), [update]),
  };

  const handleWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    event.preventDefault();
    setZoom(camera.zoom * Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.001)), { x: event.clientX, y: event.clientY });
  };

  const startPan = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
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
    const typing = (t: EventTarget | null) =>
      t instanceof HTMLElement && (t.isContentEditable || !!t.closest("input, textarea, select"));
    const cursor = () => {
      const el = wrapperRef.current;
      if (el) el.style.cursor = spacePressed.current || useBrushStore.getState().activeTool === "hand" ? "grab" : "crosshair";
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
      } else if (!e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat && e.key.toLowerCase() === "h") {
        controls.toggleFlip();
      }
    };
    const up = (e: KeyboardEvent | FocusEvent) => {
      if ("code" in e && e.code !== "Space") return;
      spacePressed.current = false;
      cursor();
    };
    const firstFit = window.setTimeout(resetView, 150);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", up);
    return () => {
      window.clearTimeout(firstFit);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", up);
    };
  }, []);

  return { getZoomPercent, subscribeToZoom, setZoom, zoomIn, zoomOut, resetView, handleWheel, isPanning, spacePressed, startPan, movePan, endPan, camera: controls };
}
