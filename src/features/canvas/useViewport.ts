import { useCallback, useEffect, useRef } from "react";
import type {
  PointerEvent as ReactPointerEvent,
  RefObject,
  WheelEvent as ReactWheelEvent,
} from "react";
import { useBrushStore } from "../../stores/useBrushStore";

const MIN_ZOOM = 0.2;
const MAX_ZOOM = 8;

export function useViewport(wrapperRef: RefObject<HTMLDivElement | null>) {
  const isPanning = useRef(false);
  const spacePressed = useRef(false);
  const panStart = useRef<{
    x: number;
    y: number;
    panX: number;
    panY: number;
  } | null>(null);
  const zoomRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  const zoomListeners = useRef(new Set<() => void>());

  const getZoomPercent = useCallback(() => zoomRef.current * 100, []);
  const subscribeToZoom = useCallback((listener: () => void) => {
    zoomListeners.current.add(listener);
    return () => {
      zoomListeners.current.delete(listener);
    };
  }, []);
  const notifyZoomChange = useCallback(() => {
    zoomListeners.current.forEach((listener) => listener());
  }, []);

  const applyViewTransform = () => {
    const wrapper = wrapperRef.current;
    if (wrapper) {
      const { x, y } = panRef.current;
      wrapper.style.transform = `translate(${x}px, ${y}px) scale(${zoomRef.current})`;
    }
  };

  const setZoom = useCallback((value: number) => {
    const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));
    if (zoom === zoomRef.current) return;
    const previousZoom = zoomRef.current;
    const wrapper = wrapperRef.current;
    if (wrapper) {
      const centerX = wrapper.clientWidth / 2;
      const centerY = wrapper.clientHeight / 2;
      panRef.current = {
        x: panRef.current.x + centerX * (previousZoom - zoom),
        y: panRef.current.y + centerY * (previousZoom - zoom),
      };
    }
    zoomRef.current = zoom;
    notifyZoomChange();
    applyViewTransform();
  }, [notifyZoomChange, wrapperRef]);

  const zoomIn = useCallback(() => setZoom(zoomRef.current + 0.1), [setZoom]);
  const zoomOut = useCallback(() => setZoom(zoomRef.current - 0.1), [setZoom]);

  const resetView = useCallback(() => {
    zoomRef.current = 1;
    panRef.current = { x: 0, y: 0 };
    notifyZoomChange();
    applyViewTransform();
  }, [notifyZoomChange]);

  const handleWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    event.preventDefault();
    const oldZoom = zoomRef.current;
    const zoom = Math.min(
      MAX_ZOOM,
      Math.max(MIN_ZOOM, oldZoom * Math.exp(-event.deltaY * 0.001)),
    );
    setZoom(zoom);
  };

  const startPan = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    isPanning.current = true;
    panStart.current = {
      x: event.clientX,
      y: event.clientY,
      panX: panRef.current.x,
      panY: panRef.current.y,
    };
    if (wrapperRef.current) wrapperRef.current.style.cursor = "grabbing";
  };

  const movePan = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!isPanning.current || !panStart.current) return false;

    const start = panStart.current;
    panRef.current = {
      x: start.panX + event.clientX - start.x,
      y: start.panY + event.clientY - start.y,
    };
    applyViewTransform();
    return true;
  };

  const restoreCursor = () => {
    if (!isPanning.current && wrapperRef.current) {
      wrapperRef.current.style.cursor =
        spacePressed.current || useBrushStore.getState().activeTool === "hand"
          ? "grab"
          : "crosshair";
    }
  };

  const endPan = () => {
    if (!isPanning.current) return false;

    isPanning.current = false;
    panStart.current = null;
    restoreCursor();
    return true;
  };

  useEffect(() => {
    const handleSpaceDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        event.code !== "Space" ||
        (target instanceof HTMLElement &&
          (target.isContentEditable ||
            target.closest("input, textarea, select, [contenteditable='true']")))
      ) {
        return;
      }
      event.preventDefault();
      spacePressed.current = true;
      if (!isPanning.current && wrapperRef.current) {
        wrapperRef.current.style.cursor = "grab";
      }
    };
    const handleSpaceUp = (event: KeyboardEvent) => {
      if (event.code !== "Space") return;
      spacePressed.current = false;
      restoreCursor();
    };
    const handleBlur = () => {
      spacePressed.current = false;
      restoreCursor();
    };

    window.addEventListener("keydown", handleSpaceDown);
    window.addEventListener("keyup", handleSpaceUp);
    window.addEventListener("blur", handleBlur);
    return () => {
      window.removeEventListener("keydown", handleSpaceDown);
      window.removeEventListener("keyup", handleSpaceUp);
      window.removeEventListener("blur", handleBlur);
    };
  }, []);

  return {
    getZoomPercent,
    subscribeToZoom,
    setZoom,
    zoomIn,
    zoomOut,
    resetView,
    handleWheel,
    isPanning,
    spacePressed,
    startPan,
    movePan,
    endPan,
  };
}
