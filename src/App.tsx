import "./index.css";
import { useCanvasEngine } from "./features/canvas/useCanvasEngine";
import WorkspaceLayout from "./features/workspace/WorkspaceLayout";
import StartMenuDialog from "./features/settings/StartMenuDialog";
import { useLayoutStore } from "./stores/useLayoutStore";
import { useProjectStore } from "./stores/useProjectStore";

export default function App() {
  const canvasEngine = useCanvasEngine();
  const isStartMenuOpen = useLayoutStore((state) => state.isStartMenuOpen);
  const closeStartMenu = useLayoutStore((state) => state.closeStartMenu);
  const hasActiveProject = useProjectStore(
    (state) => state.hasActiveProject,
  );

  return (
    <>
      <WorkspaceLayout engine={canvasEngine} />
      <StartMenuDialog
        isOpen={isStartMenuOpen}
        canClose={hasActiveProject}
        onClose={closeStartMenu}
        loadProject={canvasEngine.loadProject}
      />
    </>
  );
}
