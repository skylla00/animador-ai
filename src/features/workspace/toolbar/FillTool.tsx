import { PaintBucket } from "lucide-react";
import Popover from "../../../components/ui/Popover";
import Slider from "../../../components/ui/Slider";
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
          title="Balde de tinta"
          shortcut="G"
          isActive={isActive}
          onClick={() => setActiveTool("fill")}
        />
      }
    >
      <div className="w-52">
        <Slider
          label="Tolerância"
          value={fillTolerance}
          min={0}
          max={100}
          unit=""
          ariaLabel="Tolerância do Balde de Tinta"
          onChange={setFillTolerance}
        />
      </div>
    </Popover>
  );
}