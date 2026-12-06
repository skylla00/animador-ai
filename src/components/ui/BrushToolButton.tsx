import type { ReactNode } from "react";
import HoverPopover from "./HoverPopover";
import { useBrushStore } from "../../stores/useBrushStore";
import type { BrushTool } from "../../stores/useBrushStore";
import { BRUSH_PRESETS } from "../../features/canvas/brushes";

interface BrushToolButtonProps {
  tool: BrushTool;
  label: string;
  icon: ReactNode;
}

export default function BrushToolButton({
  tool,
  label,
  icon,
}: BrushToolButtonProps) {
  const isActive = useBrushStore((state) => state.activeTool === tool);
  const setActiveTool = useBrushStore((state) => state.setActiveTool);
  const activeBrushId = useBrushStore((state) => state.activeBrushId);
  const setActiveBrush = useBrushStore((state) => state.setActiveBrush);
  const size = useBrushStore((state) =>
    tool === "brush" ? state.brushSize : state.eraserSize,
  );
  const setSize = useBrushStore((state) =>
    tool === "brush" ? state.setBrushSize : state.setEraserSize,
  );

  const button = (
    <button
      type="button"
      aria-label={label}
      aria-pressed={isActive}
      title={label}
      onClick={() => setActiveTool(tool)}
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
      {icon}
    </button>
  );

  return (
    <HoverPopover id={tool} trigger={button}>
      <label
        style={{
          display: "grid",
          gridTemplateColumns: "auto 140px 32px",
          alignItems: "center",
          gap: 8,
          color: "#222222",
          whiteSpace: "nowrap",
        }}
      >
        {label}
        <input
          type="range"
          min={1}
          max={64}
          step={1}
          value={size}
          aria-label={`Espessura de ${label.toLowerCase()}`}
          onChange={(event) => setSize(Number(event.currentTarget.value))}
        />
        <output style={{ textAlign: "right" }}>{size}</output>
      </label>
      {tool === "brush" && (
        <div
          aria-label="Pincéis"
          style={{
            display: "grid",
            gap: 4,
            marginTop: 10,
          }}
        >
          {BRUSH_PRESETS.map((preset) => {
            const isBrushActive = activeBrushId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={isBrushActive}
                onClick={() => {
                  setActiveBrush(preset.id);
                  setActiveTool("brush");
                }}
                style={{
                  padding: "6px 8px",
                  border: "1px solid",
                  borderColor: isBrushActive ? "#7c9cff" : "#d1d1d1",
                  borderRadius: 4,
                  background: isBrushActive ? "#e8edff" : "#ffffff",
                  color: "#222222",
                  textAlign: "left",
                  cursor: "pointer",
                }}
              >
                {preset.name}
              </button>
            );
          })}
        </div>
      )}
    </HoverPopover>
  );
}
