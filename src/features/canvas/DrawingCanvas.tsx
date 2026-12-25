import type { useCanvasEngine } from "./useCanvasEngine";
import { registerLiveLayerCanvas } from "../animating/frameThumbnails";
import { useBrushStore } from "../../stores/useBrushStore";
import { useProjectStore } from "../../stores/useProjectStore";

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
  const isHandActive = useBrushStore((state) => state.activeTool === "hand");
  const canvasWidth = useProjectStore((state) => state.canvasWidth);
  const canvasHeight = useProjectStore((state) => state.canvasHeight);
  const layers = useProjectStore((state) => state.layers);
  const onionSkinEnabled = useProjectStore((state) => state.onionSkinEnabled);
  const isPlaying = useProjectStore((state) => state.isPlaying);

  return (
    // O container mede o espaço livre; o papel se ajusta a ele (cqw/cqh),
    // então as barras retráteis liberam a tela inteira sem números fixos.
    <section
      aria-label="Área de desenho"
      className="flex min-h-0 min-w-0 flex-1 items-center justify-center overflow-hidden p-6 [container-type:size]"
    >
      <div
        ref={wrapperRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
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
          cursor: isHandActive ? "grab" : "crosshair",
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
    </section>
  );
}
