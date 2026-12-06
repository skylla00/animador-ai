import type { useCanvasEngine } from "../../features/canvas/useCanvasEngine";
import { useBrushStore } from "../../stores/useBrushStore";
import HoverPopover from "./HoverPopover";

interface HandToolButtonProps {
  engine: ReturnType<typeof useCanvasEngine>;
}

export default function HandToolButton({ engine }: HandToolButtonProps) {
  const isActive = useBrushStore((state) => state.activeTool === "hand");
  const setActiveTool = useBrushStore((state) => state.setActiveTool);

  return (
    <HoverPopover
      id="hand"
      trigger={
        <button
          type="button"
          aria-label="Mão"
          aria-pressed={isActive}
          title="Mão (arrastar)"
          onClick={() => setActiveTool("hand")}
          style={{
            display: "inline-flex",
            width: 38,
            height: 38,
            alignItems: "center",
            justifyContent: "center",
            border: "1px solid",
            borderColor: isActive ? "#7c9cff" : "#48494e",
            borderRadius: 8,
            background: isActive ? "#39445f" : "#303136",
            color: isActive ? "#ffffff" : "#c8c9ce",
            cursor: "pointer",
          }}
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            width={18}
            height={18}
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.8}
          >
            <path d="M8 11V5a1.5 1.5 0 0 1 3 0v5-6a1.5 1.5 0 0 1 3 0v6-4a1.5 1.5 0 0 1 3 0v6-2a1.5 1.5 0 0 1 3 0v5a7 7 0 0 1-7 7h-1a7 7 0 0 1-5.7-2.9L3.5 15a1.7 1.7 0 0 1 2.7-2.1L8 15" />
          </svg>
        </button>
      }
    >
      <div
        role="dialog"
        aria-label="Controles de zoom"
        style={{ display: "grid", gap: 10, minWidth: 190, color: "#222222" }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
          }}
        >
          <output aria-live="polite">{Math.round(engine.zoomPercent)}%</output>
          <div style={{ display: "flex", gap: 4 }}>
            <button type="button" aria-label="Diminuir zoom" onClick={engine.zoomOut}>
              -
            </button>
            <button type="button" aria-label="Aumentar zoom" onClick={engine.zoomIn}>
              +
            </button>
            <button type="button" onClick={engine.resetView}>
              Reset (100%)
            </button>
          </div>
        </div>
        <input
          type="range"
          min={0.2}
          max={8}
          step={0.1}
          value={engine.zoomPercent / 100}
          aria-label="Zoom"
          onChange={(event) => engine.setZoom(Number(event.currentTarget.value))}
        />
      </div>
    </HoverPopover>
  );
}
