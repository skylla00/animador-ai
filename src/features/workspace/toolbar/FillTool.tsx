import { PaintBucket } from "lucide-react";
import Popover from "../../../components/ui/Popover";
import ToolButton, { TOOL_ICON_PROPS } from "../../../components/ui/ToolButton";
import { useBrushStore } from "../../../stores/useBrushStore";

export default function FillTool() {
  const isActive = useBrushStore((state) => state.activeTool === "fill");
  const setActiveTool = useBrushStore((state) => state.setActiveTool);
  const fillTolerance = useBrushStore((state) => state.fillTolerance);
  const setFillTolerance = useBrushStore((state) => state.setFillTolerance);

  return (
    <Popover
      id="fill"
      trigger={
        <ToolButton
          icon={<PaintBucket {...TOOL_ICON_PROPS} />}
          label="Balde"
          aria-label="Balde de Tinta"
          title="Balde de Tinta"
          isActive={isActive}
          onClick={() => setActiveTool("fill")}
        />
      }
    >
      <label className="grid w-60 grid-cols-[auto_1fr_2rem] items-center gap-3 whitespace-nowrap">
        <span className="text-muted">Tolerância</span>
        <input
          type="range"
          min={0}
          max={100}
          value={fillTolerance}
          aria-label="Tolerância do Balde de Tinta"
          onChange={(event) =>
            setFillTolerance(Number(event.currentTarget.value))
          }
        />
        <output className="text-right tabular-nums">{fillTolerance}</output>
      </label>
    </Popover>
  );
}
