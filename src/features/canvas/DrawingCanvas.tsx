import { useRef } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import type { useCanvasEngine } from "./useCanvasEngine";
import { registerLiveLayerCanvas } from "../animating/frameThumbnails";
import { useBrushStore } from "../../stores/useBrushStore";
import { useProjectStore } from "../../stores/useProjectStore";
import CanvasCursor from "./CanvasCursor";
import { getToolCursor } from "./cursorUtils";

interface DrawingCanvasProps {
  engine: ReturnType<typeof useCanvasEngine>;
}

export default function DrawingCanvas({ engine }: DrawingCanvasProps) {
  const {
    wrapperRef,
    registerLayerCanvas,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerCancel,
    handleWheel,
  } = engine;
  const activeTool = useBrushStore((state) => state.activeTool);
  const canvasWidth = useProjectStore((state) => state.canvasWidth);
  const canvasHeight = useProjectStore((state) => state.canvasHeight);
  const layers = useProjectStore((state) => state.layers);
  const onionSkinEnabled = useProjectStore((state) => state.onionSkinEnabled);
  const isPlaying = useProjectStore((state) => state.isPlaying);
  const regionRef = useRef<HTMLElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);

  const updateCursorPosition = (event: ReactPointerEvent<HTMLDivElement>) => {
    const cursor = cursorRef.current;
    if (!cursor) return;

    const { offsetX, offsetY } = event.nativeEvent;
    const region = regionRef.current;
    const isInside =
      region !== null &&
      offsetX >= 0 &&
      offsetY >= 0 &&
      offsetX <= event.currentTarget.clientWidth &&
      offsetY <= event.currentTarget.clientHeight;
    cursor.dataset.pointerInside = String(isInside);
    cursor.style.visibility =
      isInside && activeTool !== "hand" && !engine.spacePressed.current
        ? "visible"
        : "hidden";
    if (isInside && region) {
      const regionBounds = region.getBoundingClientRect();
      const x = event.clientX - regionBounds.left;
      const y = event.clientY - regionBounds.top;
      cursor.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)`;
    }
  };

  return (
    // O container mede o espaço livre; o papel se ajusta a ele (cqw/cqh),
    // então as barras retráteis liberam a tela inteira sem números fixos.
    <section
      ref={regionRef}
      aria-label="Área de desenho"
      className="relative flex min-h-0 min-w-0 flex-1 items-center justify-center overflow-hidden p-6 [container-type:size]"
    >
      <div
        ref={wrapperRef}
        onPointerDown={handlePointerDown}
        onPointerEnter={updateCursorPosition}
        onPointerMove={(event) => {
          updateCursorPosition(event);
          handlePointerMove(event);
        }}
        onPointerLeave={() => {
          if (cursorRef.current) {
            cursorRef.current.dataset.pointerInside = "false";
            cursorRef.current.style.visibility = "hidden";
          }
        }}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onWheel={handleWheel}
        onContextMenu={(event) => event.preventDefault()}
        className="relative touch-none bg-white shadow-[0_8px_32px_rgb(0_0_0/0.14)]"
        style={{
          width: `min(100cqw, calc(100cqh * ${canvasWidth} / ${canvasHeight}))`,
          maxHeight: "100cqh",
          aspectRatio: `${canvasWidth} / ${canvasHeight}`,
          transformOrigin: "0 0",
          transform: "translate(0px, 0px) scale(1)",
          cursor: engine.spacePressed.current
            ? "grab"
            : getToolCursor(activeTool),
        }}
      >
        <canvas
          ref={engine.onionCanvasRef}
          width={canvasWidth}
          height={canvasHeight}
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 h-full w-full ${
            onionSkinEnabled && !isPlaying ? "block" : "hidden"
          }`}
        />
        {layers.map((layer) => (
          <div key={layer.id} className="contents">
            <canvas
              ref={(canvas) => {
                registerLayerCanvas(layer.id, canvas);
                registerLiveLayerCanvas(layer.id, canvas);
              }}
              width={canvasWidth}
              height={canvasHeight}
              aria-label={`${layer.name}, ${canvasWidth} por ${canvasHeight}`}
              className={`pointer-events-none absolute inset-0 h-full w-full ${
                layer.visible ? "block" : "hidden"
              }`}
              style={{ opacity: layer.opacity }}
            />
          </div>
        ))}
      </div>
      <CanvasCursor
        cursorRef={cursorRef}
        subscribeToZoom={engine.subscribeToZoom}
        getZoomPercent={engine.getZoomPercent}
      />
    </section>
  );
}
