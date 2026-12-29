import { useEffect, useRef, useSyncExternalStore } from "react";
import type { RefObject } from "react";
import { useBrushStore } from "../../stores/useBrushStore";

interface CanvasCursorProps {
  cursorRef: RefObject<HTMLDivElement | null>;
  subscribeToZoom: (listener: () => void) => () => void;
  getZoomPercent: () => number;
}

export default function CanvasCursor({
  cursorRef,
  subscribeToZoom,
  getZoomPercent,
}: CanvasCursorProps) {
  const spacePressed = useRef(false);
  const activeTool = useBrushStore((state) => state.activeTool);
  const brushSize = useBrushStore((state) =>
    state.activeTool === "eraser" ? state.eraserSize : state.brushSize,
  );
  const zoom = useSyncExternalStore(
    subscribeToZoom,
    getZoomPercent,
    getZoomPercent,
  ) / 100;
  const diameter = brushSize * zoom;
  const showPrecisionCrosshair = diameter < 6;

  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) =>
      target instanceof HTMLElement &&
      (target.isContentEditable ||
        !!target.closest("input, textarea, select, [contenteditable='true']"));
    const hideForSpacePan = (event: KeyboardEvent) => {
      if (event.code !== "Space" || isTypingTarget(event.target)) return;
      spacePressed.current = true;
      if (cursorRef.current) cursorRef.current.style.visibility = "hidden";
    };
    const restoreAfterSpacePan = (event: KeyboardEvent | FocusEvent) => {
      if ("code" in event && event.code !== "Space") return;
      spacePressed.current = false;
      if (cursorRef.current) {
        cursorRef.current.style.visibility =
          cursorRef.current.dataset.pointerInside === "true"
            ? "visible"
            : "hidden";
      }
    };

    window.addEventListener("keydown", hideForSpacePan);
    window.addEventListener("keyup", restoreAfterSpacePan);
    window.addEventListener("blur", restoreAfterSpacePan);
    return () => {
      window.removeEventListener("keydown", hideForSpacePan);
      window.removeEventListener("keyup", restoreAfterSpacePan);
      window.removeEventListener("blur", restoreAfterSpacePan);
    };
  }, []);

  if (activeTool !== "brush" && activeTool !== "eraser") return null;

  return (
    <div
      ref={cursorRef}
      aria-hidden="true"
      className="pointer-events-none absolute left-0 top-0 z-10"
      style={{
        width: diameter,
        height: diameter,
        visibility: "hidden",
      }}
    >
      <span className="absolute inset-0 box-border rounded-full border border-black">
        <span className="absolute inset-px box-border rounded-full border border-white" />
      </span>
      {showPrecisionCrosshair && (
        <span className="absolute left-1/2 top-1/2 size-[10px] -translate-x-1/2 -translate-y-1/2">
          <span className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-black shadow-[0_0_0_1px_white]" />
          <span className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-black shadow-[0_0_0_1px_white]" />
        </span>
      )}
    </div>
  );
}
