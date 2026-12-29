import { useCallback, useEffect, useState } from "react";
import DrawingCanvas from "../canvas/DrawingCanvas";
import type { useCanvasEngine } from "../canvas/useCanvasEngine";
import { useLayoutStore } from "../../stores/useLayoutStore";
import RetractableBar from "./RetractableBar";
import TimelinePanel from "./panels/TimelinePanel";
import TopToolbar from "./toolbar/TopToolbar";
import BrushPill from "./canvas-controls/BrushPill";
import CameraHud from "./canvas-controls/CameraHud";
import { useProjectStore } from "../../stores/useProjectStore";
import UnsavedChangesDialog from "../settings/UnsavedChangesDialog";
import ExportModal from "../export/ExportModal";
import ShortcutHint from "../../components/ui/ShortcutHint";
import { useWorkspaceShortcuts } from "./useWorkspaceShortcuts";

interface WorkspaceLayoutProps {
  engine: ReturnType<typeof useCanvasEngine>;
}

export default function WorkspaceLayout({ engine }: WorkspaceLayoutProps) {
  const isToolbarOpen = useLayoutStore((state) => state.isToolbarOpen);
  const isTimelineOpen = useLayoutStore((state) => state.isTimelineOpen);
  const theme = useLayoutStore((state) => state.theme);
  const toggleToolbar = useLayoutStore((state) => state.toggleToolbar);
  const toggleTimeline = useLayoutStore((state) => state.toggleTimeline);
  const projectMode = useProjectStore((state) => state.projectMode);
  const hasUnsavedChanges = useProjectStore(
    (state) => state.hasUnsavedChanges,
  );
  const isSaving = useProjectStore((state) => state.isSaving);
  const openStartMenu = useLayoutStore((state) => state.openStartMenu);
  const isExportModalOpen = useLayoutStore(
    (state) => state.isExportModalOpen,
  );
  const closeExportModal = useLayoutStore(
    (state) => state.closeExportModal,
  );
  const openExportModal = useLayoutStore(
    (state) => state.openExportModal,
  );
  const [isUnsavedDialogOpen, setIsUnsavedDialogOpen] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const handleOpenStartMenu = useCallback(() => {
    if (hasUnsavedChanges) {
      setSaveError(null);
      setIsUnsavedDialogOpen(true);
    } else {
      openStartMenu();
    }
  }, [hasUnsavedChanges, openStartMenu]);

  const handleSaveAndOpen = useCallback(async () => {
    setSaveError(null);
    try {
      await engine.saveProject();
      setIsUnsavedDialogOpen(false);
      openStartMenu();
    } catch (error) {
      console.error("Falha ao salvar o projeto:", error);
      setSaveError("Não foi possível salvar o projeto.");
    }
  }, [engine, openStartMenu]);

  const handleDiscardAndOpen = useCallback(() => {
    useProjectStore.getState().clearDirtyState();
    setIsUnsavedDialogOpen(false);
    openStartMenu();
  }, [openStartMenu]);

  useWorkspaceShortcuts(
    engine,
    handleOpenStartMenu,
    openExportModal,
  );

  return (
    <main className="relative flex h-dvh w-screen flex-col overflow-hidden bg-app text-fg">
      <div className="canvas-dots flex min-h-0 min-w-0 flex-1">
        <DrawingCanvas engine={engine} />
      </div>
      <BrushPill />

      <div data-bar="top" className="relative z-30 order-first shrink-0">
      <RetractableBar
        edge="top"
        label="barra de ferramentas"
        isOpen={isToolbarOpen}
        onToggle={toggleToolbar}
      >
        <TopToolbar
          engine={engine}
          onOpenStartMenu={handleOpenStartMenu}
        />
      </RetractableBar>
      </div>

      <div data-bar="bottom" className="relative z-30 shrink-0">
        <CameraHud engine={engine} />
        {projectMode === "animation" && (
          <RetractableBar
            edge="bottom"
            label="barra de animação"
            isOpen={isTimelineOpen}
            onToggle={toggleTimeline}
          >
            <TimelinePanel
              onTogglePlay={engine.togglePlay}
              onSelectFrame={engine.selectFrame}
              onCreateFrame={engine.createFrame}
              onDuplicateFrame={engine.duplicateFrame}
              onDeleteFrame={engine.deleteFrame}
              onMoveFrame={engine.moveFrame}
              onSaveProject={engine.saveProject}
            />
          </RetractableBar>
        )}
      </div>
      <UnsavedChangesDialog
        isOpen={isUnsavedDialogOpen}
        isSaving={isSaving}
        error={saveError}
        onSave={() => void handleSaveAndOpen()}
        onDiscard={handleDiscardAndOpen}
        onCancel={() => setIsUnsavedDialogOpen(false)}
      />
      <ExportModal
        isOpen={isExportModalOpen}
        onClose={closeExportModal}
      />
      <ShortcutHint />
    </main>
  );
}
