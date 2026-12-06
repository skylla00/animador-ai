import type { useCanvasEngine } from "./useCanvasEngine";
import { useBrushStore } from "../../stores/useBrushStore";
import { useProjectStore } from "../../stores/useProjectStore";

interface DrawingCanvasProps {
  engine: ReturnType<typeof useCanvasEngine>;
}

export default function DrawingCanvas({ engine }: DrawingCanvasProps) {
  const {
    canvasRef,
    wrapperRef,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerCancel,
    handleWheel,
  } = engine;
  const isHandActive = useBrushStore((state) => state.activeTool === "hand");
  const canvasWidth = useProjectStore((state) => state.canvasWidth);
  const canvasHeight = useProjectStore((state) => state.canvasHeight);

  return (
    <section
      className="flex min-h-0 flex-1 items-center justify-center overflow-hidden p-4"
      aria-label="Área de desenho"
      style={{
        display: "flex",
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
        style={{
          width: `min(100%, calc((100dvh - 120px) * ${canvasWidth} / ${canvasHeight}))`,
          maxHeight: "calc(100dvh - 120px)",
          aspectRatio: `${canvasWidth} / ${canvasHeight}`,
          transformOrigin: "0 0",
          transform: "translate3d(0px, 0px, 0) scale(1)",
          cursor: isHandActive ? "grab" : "crosshair",
          willChange: "transform",
        }}
      >
        <canvas
          ref={canvasRef}
          width={canvasWidth}
          height={canvasHeight}
          aria-label={`Folha de desenho ${canvasWidth} por ${canvasHeight}`}
          className="block max-w-full bg-white"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          onWheel={handleWheel}
          style={{
            display: "block",
            width: "100%",
            height: "100%",
            background: "#ffffff",
            boxShadow: "0 12px 36px rgb(0 0 0 / 24%)",
            touchAction: "none",
          }}
        />
      </div>
    </section>
  );
}
