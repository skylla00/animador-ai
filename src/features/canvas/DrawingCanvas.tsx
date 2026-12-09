import type { useCanvasEngine } from "./useCanvasEngine";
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
    <section
      className="flex min-h-0 flex-1 items-center justify-center overflow-hidden p-4"
      aria-label="Área de desenho"
      style={{
        display: "flex",
        minWidth: 0,
        minHeight: 0,
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        padding: 16,
      }}
    >
      <div
        ref={wrapperRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onWheel={handleWheel}
        onContextMenu={(event) => event.preventDefault()}
        style={{
          position: "relative",
          width: `min(100%, calc((100dvh - 120px) * ${canvasWidth} / ${canvasHeight}))`,
          maxHeight: "calc(100dvh - 120px)",
          aspectRatio: `${canvasWidth} / ${canvasHeight}`,
          transformOrigin: "0 0",
          transform: "translate(0px, 0px) scale(1)",
          cursor: isHandActive ? "grab" : "crosshair",
          background: "#ffffff",
          boxShadow: "0 12px 36px rgb(0 0 0 / 24%)",
          touchAction: "none",
        }}
      >
        <canvas
          ref={engine.onionCanvasRef}
          width={canvasWidth}
          height={canvasHeight}
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            display: onionSkinEnabled && !isPlaying ? "block" : "none",
            width: "100%",
            height: "100%",
            pointerEvents: "none",
          }}
        />
        {layers.map((layer) => (
          <div key={layer.id} style={{ display: "contents" }}>
            <canvas
              ref={(canvas) => registerLayerCanvas(layer.id, canvas)}
              width={canvasWidth}
              height={canvasHeight}
              aria-label={`${layer.name}, ${canvasWidth} por ${canvasHeight}`}
              style={{
                position: "absolute",
                inset: 0,
                display: layer.visible ? "block" : "none",
                opacity: layer.opacity,
                width: "100%",
                height: "100%",
                pointerEvents: "none",
              }}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
