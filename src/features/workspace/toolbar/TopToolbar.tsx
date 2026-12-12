import {
  Brush,
  Eraser,
  Moon,
  Pipette,
  Redo2,
  Sun,
  Trash2,
  Undo2,
} from "lucide-react";
import ToolButton, { TOOL_ICON_PROPS } from "../../../components/ui/ToolButton";
import type { useCanvasEngine } from "../../canvas/useCanvasEngine";
import { useBrushStore } from "../../../stores/useBrushStore";
import { useLayoutStore } from "../../../stores/useLayoutStore";
import BrushTool from "./BrushTool";
import ColorTool from "./ColorTool";
import FillTool from "./FillTool";
import HandTool from "./HandTool";
import LayersTool from "./LayersTool";
import SelectTool from "./SelectTool";

interface TopToolbarProps {
  engine: ReturnType<typeof useCanvasEngine>;
}

function Divider() {
  return <span aria-hidden="true" className="mx-1.5 h-8 w-px bg-line" />;
}

export default function TopToolbar({ engine }: TopToolbarProps) {
  const isEyedropperActive = useBrushStore(
    (state) => state.activeTool === "eyedropper",
  );
  const setActiveTool = useBrushStore((state) => state.setActiveTool);
  const theme = useLayoutStore((state) => state.theme);
  const toggleTheme = useLayoutStore((state) => state.toggleTheme);
  const isDark = theme === "dark";

  return (
    <div
      role="toolbar"
      aria-label="Ferramentas de desenho"
      className="flex flex-wrap items-center gap-0.5 px-4 py-2"
    >
      <BrushTool
        tool="brush"
        label="Pincéis"
        icon={<Brush {...TOOL_ICON_PROPS} />}
      />
      <BrushTool
        tool="eraser"
        label="Borracha"
        icon={<Eraser {...TOOL_ICON_PROPS} />}
      />
      <Divider />
      <ColorTool />
      <ToolButton
        icon={<Pipette {...TOOL_ICON_PROPS} />}
        label="Conta-gotas"
        aria-label="Conta-Gotas"
        title="Conta-Gotas (ou Alt + Clique)"
        isActive={isEyedropperActive}
        onClick={() => setActiveTool("eyedropper")}
      />
      <FillTool />
      <Divider />
      <SelectTool
        onFlipHorizontal={engine.flipSelectionHorizontal}
        onFlipVertical={engine.flipSelectionVertical}
      />
      <HandTool engine={engine} />
      <Divider />
      <LayersTool
        mergeLayerDown={engine.mergeLayerDown}
        onRemoveLayer={engine.removeLayer}
      />

      <div className="ml-auto flex items-center gap-0.5">
        <ToolButton
          icon={<Trash2 {...TOOL_ICON_PROPS} />}
          label="Limpar"
          aria-label="Limpar Camada"
          title="Limpar Camada"
          isDanger
          onClick={engine.clearActiveLayer}
        />
        <ToolButton
          icon={<Undo2 {...TOOL_ICON_PROPS} />}
          label="Desfazer"
          title="Desfazer (Ctrl+Z)"
          disabled={!engine.canUndo}
          onClick={engine.undo}
        />
        <ToolButton
          icon={<Redo2 {...TOOL_ICON_PROPS} />}
          label="Refazer"
          title="Refazer (Ctrl+Y)"
          disabled={!engine.canRedo}
          onClick={engine.redo}
        />
        <Divider />
        <ToolButton
          icon={
            isDark ? <Sun {...TOOL_ICON_PROPS} /> : <Moon {...TOOL_ICON_PROPS} />
          }
          label="Tema"
          aria-label="Alternar tema claro e escuro"
          title={isDark ? "Mudar para tema claro" : "Mudar para tema escuro"}
          onClick={toggleTheme}
        />
      </div>
    </div>
  );
}
