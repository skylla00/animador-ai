import {
  Brush,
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
import { useState } from "react";
import ToolButton, { TOOL_ICON_PROPS } from "../../../components/ui/ToolButton";
import type { useCanvasEngine } from "../../canvas/useCanvasEngine";
import { useBrushStore } from "../../../stores/useBrushStore";
import { useLayoutStore } from "../../../stores/useLayoutStore";
import { useProjectStore } from "../../../stores/useProjectStore";
import UnsavedChangesDialog from "../../settings/UnsavedChangesDialog";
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
  return <span aria-hidden="true" className="mx-1.5 h-7 w-px bg-line" />;
}

export default function TopToolbar({ engine }: TopToolbarProps) {
  const [isUnsavedDialogOpen, setIsUnsavedDialogOpen] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const isEyedropperActive = useBrushStore(
    (state) => state.activeTool === "eyedropper",
  );
  const setActiveTool = useBrushStore((state) => state.setActiveTool);
  const theme = useLayoutStore((state) => state.theme);
  const toggleTheme = useLayoutStore((state) => state.toggleTheme);
  const openStartMenu = useLayoutStore((state) => state.openStartMenu);
  const hasUnsavedChanges = useProjectStore(
    (state) => state.hasUnsavedChanges,
  );
  const isSaving = useProjectStore((state) => state.isSaving);
  const isDark = theme === "dark";

  const handleOpenStartMenu = () => {
    if (hasUnsavedChanges) {
      setSaveError(null);
      setIsUnsavedDialogOpen(true);
    } else {
      openStartMenu();
    }
  };

  const handleSaveAndOpen = async () => {
    setSaveError(null);
    try {
      await engine.saveProject();
      setIsUnsavedDialogOpen(false);
      openStartMenu();
    } catch (error) {
      console.error("Falha ao salvar o projeto:", error);
      setSaveError("Não foi possível salvar o projeto.");
    }
  };

  const handleDiscardAndOpen = () => {
    useProjectStore.getState().clearDirtyState();
    setIsUnsavedDialogOpen(false);
    openStartMenu();
  };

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
        disabled={isSaving}
        onClick={handleOpenStartMenu}
      />
      <Divider />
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
          title="Salvar projeto (Ctrl/Cmd+S)"
          disabled={isSaving}
          onClick={() =>
            void engine.saveProject().catch((error: unknown) => {
              console.error("Falha ao salvar o projeto:", error);
            })
          }
          className={hasUnsavedChanges ? "text-accent" : undefined}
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
      <UnsavedChangesDialog
        isOpen={isUnsavedDialogOpen}
        isSaving={isSaving}
        error={saveError}
        onSave={() => void handleSaveAndOpen()}
        onDiscard={handleDiscardAndOpen}
        onCancel={() => setIsUnsavedDialogOpen(false)}
      />
    </>
  );
}
