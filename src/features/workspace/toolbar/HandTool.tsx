import { Hand } from "lucide-react";
import ToolButton, { TOOL_ICON_PROPS } from "../../../components/ui/ToolButton";
import { useBrushStore } from "../../../stores/useBrushStore";

export default function HandTool() {
  const isActive = useBrushStore((state) => state.activeTool === "hand");
  const setActiveTool = useBrushStore((state) => state.setActiveTool);

  return (
    <ToolButton
      icon={<Hand {...TOOL_ICON_PROPS} />}
      label="Mão"
      title="Mão"
          shortcut="H"
      isActive={isActive}
      onClick={() => setActiveTool("hand")}
    />
  );
}
