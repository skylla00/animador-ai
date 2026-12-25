import { useEffect } from "react";
import DrawingCanvas from "../canvas/DrawingCanvas";
import type { useCanvasEngine } from "../canvas/useCanvasEngine";
import { useLayoutStore } from "../../stores/useLayoutStore";
import RetractableBar from "./RetractableBar";
import TimelinePanel from "./panels/TimelinePanel";
import TopToolbar from "./toolbar/TopToolbar";
import BrushPill from "./canvas-controls/BrushPill";
import CameraHud from "./canvas-controls/CameraHud";

interface WorkspaceLayoutProps {
  engine: ReturnType<typeof useCanvasEngine>;
}

export default function WorkspaceLayout({ engine }: WorkspaceLayoutProps) {
  const isToolbarOpen = useLayoutStore((state) => state.isToolbarOpen);
  const isTimelineOpen = useLayoutStore((state) => state.isTimelineOpen);
  const theme = useLayoutStore((state) => state.theme);
  const toggleToolbar = useLayoutStore((state) => state.toggleToolbar);
  const toggleTimeline = useLayoutStore((state) => state.toggleTimeline);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-app text-fg">
      <div className="canvas-dots fixed inset-0 flex">
        <DrawingCanvas engine={engine} />
      </div>
      <BrushPill />

      <div data-bar="top" className="absolute inset-x-0 top-0 z-30">
      <RetractableBar
        edge="top"
        label="barra de ferramentas"
        isOpen={isToolbarOpen}
        onToggle={toggleToolbar}
      >
        <TopToolbar engine={engine} />
      </RetractableBar>
      </div>

      <div data-bar="bottom" className="absolute inset-x-0 bottom-0 z-30">
        <CameraHud engine={engine} />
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
        />
      </RetractableBar>
      </div>
    </main>
  );
}
