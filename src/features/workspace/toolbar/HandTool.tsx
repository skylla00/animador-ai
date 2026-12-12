import { Hand, Minus, Plus } from "lucide-react";
import MiniButton from "../../../components/ui/MiniButton";
import Popover from "../../../components/ui/Popover";
import ToolButton, { TOOL_ICON_PROPS } from "../../../components/ui/ToolButton";
import type { useCanvasEngine } from "../../canvas/useCanvasEngine";
import { useBrushStore } from "../../../stores/useBrushStore";

interface HandToolProps {
  engine: ReturnType<typeof useCanvasEngine>;
}

export default function HandTool({ engine }: HandToolProps) {
  const isActive = useBrushStore((state) => state.activeTool === "hand");
  const setActiveTool = useBrushStore((state) => state.setActiveTool);

  return (
    <Popover
      id="hand"
      trigger={
        <ToolButton
          icon={<Hand {...TOOL_ICON_PROPS} />}
          label="Mão"
          title="Mão (arrastar)"
          isActive={isActive}
          onClick={() => setActiveTool("hand")}
        />
      }
    >
      <div
        role="dialog"
        aria-label="Controles de zoom"
        className="grid w-60 gap-3"
      >
        <div className="flex items-center justify-between gap-2">
          <output aria-live="polite" className="tabular-nums text-muted">
            {Math.round(engine.zoomPercent)}%
          </output>
          <div className="flex items-center gap-1">
            <MiniButton aria-label="Diminuir zoom" onClick={engine.zoomOut}>
              <Minus size={14} />
            </MiniButton>
            <MiniButton aria-label="Aumentar zoom" onClick={engine.zoomIn}>
              <Plus size={14} />
            </MiniButton>
            <MiniButton onClick={engine.resetView}>Reset (100%)</MiniButton>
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
    </Popover>
  );
}
