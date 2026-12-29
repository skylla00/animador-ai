import {
  Brush,
  Download,
  Eraser,
  FolderOpen,
  Moon,
  Pipette,
  Redo2,
  Save,
  Sun,
  Trash2,
  Undo2,
} from "lucide-react";
import ToolButton, { TOOL_ICON_PROPS } from "../../../components/ui/ToolButton";
import type { useCanvasEngine } from "../../canvas/useCanvasEngine";
import { useBrushStore } from "../../../stores/useBrushStore";
import { useLayoutStore } from "../../../stores/useLayoutStore";
import { useProjectStore } from "../../../stores/useProjectStore";
import BrushTool from "./BrushTool";
import ColorTool from "./ColorTool";
import FillTool from "./FillTool";
import HandTool from "./HandTool";
import LayersTool from "./LayersTool";
import SelectTool from "./SelectTool";

interface TopToolbarProps {
  engine: ReturnType<typeof useCanvasEngine>;
  onOpenStartMenu: () => void;
}

function Divider() {
  return <span aria-hidden="true" className="mx-1.5 h-7 w-px bg-line" />;
}

export default function TopToolbar({
  engine,
  onOpenStartMenu,
}: TopToolbarProps) {
  const isEyedropperActive = useBrushStore(
    (state) => state.activeTool === "eyedropper",
  );
  const setActiveTool = useBrushStore((state) => state.setActiveTool);
  const theme = useLayoutStore((state) => state.theme);
  const toggleTheme = useLayoutStore((state) => state.toggleTheme);
  const openExportModal = useLayoutStore((state) => state.openExportModal);
  const hasUnsavedChanges = useProjectStore(
    (state) => state.hasUnsavedChanges,
  );
  const isSaving = useProjectStore((state) => state.isSaving);
  const isDark = theme === "dark";

  return (
    <>
      <div
        role="toolbar"
        aria-label="Ferramentas de desenho"
        className="flex flex-wrap items-center gap-0.5 px-4 py-1"
      >
      <ToolButton
        icon={<FolderOpen {...TOOL_ICON_PROPS} />}
        label="Projetos / Início"
        aria-label="Abrir Menu Iniciar"
        title="Projetos / Início"
          shortcut="Ctrl+O"
        disabled={isSaving}
        onClick={onOpenStartMenu}
      />
      <Divider />
      <BrushTool
        tool="brush"
        label="Pincéis"
        icon={<Brush {...TOOL_ICON_PROPS} />}
        shortcut="B"
      />
      <BrushTool
        tool="eraser"
        label="Borracha"
        icon={<Eraser {...TOOL_ICON_PROPS} />}
        shortcut="E"
      />
      <Divider />
      <ColorTool />
      <ToolButton
        icon={<Pipette {...TOOL_ICON_PROPS} />}
        label="Conta-gotas"
        aria-label="Conta-Gotas"
        title="Conta-gotas"
          shortcut="I"
        isActive={isEyedropperActive}
        onClick={() => setActiveTool("eyedropper")}
      />
      <FillTool />
      <Divider />
      <SelectTool
        onFlipHorizontal={engine.flipSelectionHorizontal}
        onFlipVertical={engine.flipSelectionVertical}
      />
      <HandTool />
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
          title="Limpar camada"
          shortcut="Delete"
          isDanger
          onClick={engine.clearActiveLayer}
        />
        <ToolButton
          icon={<Undo2 {...TOOL_ICON_PROPS} />}
          label="Desfazer"
          title="Desfazer"
          shortcut="Ctrl+Z"
          disabled={!engine.canUndo}
          onClick={engine.undo}
        />
        <ToolButton
          icon={<Redo2 {...TOOL_ICON_PROPS} />}
          label="Refazer"
          title="Refazer"
          shortcut="Ctrl+Y"
          disabled={!engine.canRedo}
          onClick={engine.redo}
        />
        <ToolButton
          icon={
            <span className="relative inline-flex">
              <Save {...TOOL_ICON_PROPS} />
              {hasUnsavedChanges && (
                <span
                  aria-hidden="true"
                  className="absolute -right-1 -top-1 size-1.5 rounded-full bg-accent"
                />
              )}
            </span>
          }
          label={isSaving ? "Salvando projeto" : "Salvar projeto"}
          aria-label={isSaving ? "Salvando projeto" : "Salvar projeto"}
          aria-busy={isSaving}
          title="Salvar projeto"
          shortcut="Ctrl+S"
          disabled={isSaving}
          onClick={() =>
            void engine.saveProject().catch((error: unknown) => {
              console.error("Falha ao salvar o projeto:", error);
            })
          }
          className={hasUnsavedChanges ? "text-accent" : undefined}
        />
        <ToolButton
          icon={<Download {...TOOL_ICON_PROPS} />}
          label="Exportar"
          title="Exportar"
          shortcut="Ctrl+E"
          disabled={isSaving}
          onClick={openExportModal}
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
    </>
  );
}
