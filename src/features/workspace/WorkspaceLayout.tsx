import { useEffect, useRef } from "react";
import DrawingCanvas from "../canvas/DrawingCanvas";
import type { useCanvasEngine } from "../canvas/useCanvasEngine";
import { useLayoutStore } from "../../stores/useLayoutStore";
import RetractableBar from "./RetractableBar";
import TimelinePanel from "./panels/TimelinePanel";
import TopToolbar from "./toolbar/TopToolbar";
import BrushControls from "./canvas-controls/BrushControls";
import ZoomControls from "./canvas-controls/ZoomControls";
import { useExpandedWorkspaceHeight } from "./canvas-controls/useExpandedWorkspaceHeight";

interface WorkspaceLayoutProps {
  engine: ReturnType<typeof useCanvasEngine>;
}

export default function WorkspaceLayout({ engine }: WorkspaceLayoutProps) {
  const mainRef = useRef<HTMLElement>(null);
  const expandedWorkspaceHeight = useExpandedWorkspaceHeight(mainRef);
  const isToolbarOpen = useLayoutStore((state) => state.isToolbarOpen);
  const isTimelineOpen = useLayoutStore((state) => state.isTimelineOpen);
  const theme = useLayoutStore((state) => state.theme);
  const toggleToolbar = useLayoutStore((state) => state.toggleToolbar);
  const toggleTimeline = useLayoutStore((state) => state.toggleTimeline);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  return (
    <main
      ref={mainRef}
      className="flex h-dvh w-screen flex-col overflow-hidden bg-app text-fg"
    >
      <RetractableBar
        edge="top"
        label="barra de ferramentas"
        isOpen={isToolbarOpen}
        onToggle={toggleToolbar}
      >
        <TopToolbar engine={engine} />
      </RetractableBar>

      <div className="canvas-dots relative flex min-h-0 min-w-0 flex-1">
        <aside
          aria-label="Controles de tamanho e opacidade do pincel"
          className="pointer-events-none absolute left-0 top-1/2 z-10 flex w-20 -translate-y-1/2 flex-col items-center justify-center gap-10 py-6"
          style={{ height: expandedWorkspaceHeight }}
        >
          <BrushControls />
        </aside>
        <DrawingCanvas engine={engine} />
        <aside
          aria-label="Controles de zoom do canvas"
          className="pointer-events-none absolute right-0 top-1/2 z-10 flex w-20 -translate-y-1/2 flex-col items-center justify-center py-6"
          style={{ height: expandedWorkspaceHeight }}
        >
          <ZoomControls engine={engine} />
        </aside>
      </div>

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
    </main>
  );
}
