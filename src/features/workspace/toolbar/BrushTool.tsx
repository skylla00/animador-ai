import type { ReactNode } from "react";
import Popover from "../../../components/ui/Popover";
import ToolButton from "../../../components/ui/ToolButton";
import { BRUSH_PRESETS } from "../../canvas/brushes";
import { useBrushStore } from "../../../stores/useBrushStore";

interface BrushToolProps {
  tool: "brush" | "eraser";
  label: string;
  icon: ReactNode;
}

export default function BrushTool({ tool, label, icon }: BrushToolProps) {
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

  return (
    <Popover
      id={tool}
      trigger={
        <ToolButton
          icon={icon}
          label={label}
          isActive={isActive}
          onClick={() => setActiveTool(tool)}
        />
      }
    >
      <div className="grid w-60 gap-3">
        <label className="grid grid-cols-[auto_1fr_2rem] items-center gap-3 whitespace-nowrap">
          <span className="text-muted">Tamanho</span>
          <input
            type="range"
            min={1}
            max={64}
            step={1}
            value={size}
            aria-label={`Espessura de ${label.toLowerCase()}`}
            onChange={(event) => setSize(Number(event.currentTarget.value))}
          />
          <output className="text-right tabular-nums">{size}</output>
        </label>
        {tool === "brush" && (
          <div
            aria-label="Pincéis"
            className="grid gap-1 border-t border-line pt-3"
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
                  className={`rounded-lg px-2.5 py-1.5 text-left transition-colors ${
                    isBrushActive
                      ? "bg-accent-soft font-medium text-accent"
                      : "hover:bg-hover"
                  }`}
                >
                  {preset.name}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </Popover>
  );
}
