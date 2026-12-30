import "./index.css";
import { useEffect } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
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

  useEffect(() => {
    const appWindow = getCurrentWindow();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "F11" || event.repeat) return;

      event.preventDefault();
      void appWindow
        .isFullscreen()
        .then((fullscreen) => appWindow.setFullscreen(!fullscreen))
        .catch((error) => {
          console.error("Failed to toggle fullscreen:", error);
        });
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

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
