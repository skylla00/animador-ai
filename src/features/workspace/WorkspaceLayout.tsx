import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { RotateCcw } from "lucide-react";
import DrawingCanvas from "../canvas/DrawingCanvas";
import type { useCanvasEngine } from "../canvas/useCanvasEngine";
import { useLayoutStore } from "../../stores/useLayoutStore";
import RetractableBar from "./RetractableBar";
import TimelinePanel from "./panels/TimelinePanel";
import TopToolbar from "./toolbar/TopToolbar";

interface WorkspaceLayoutProps {
  engine: ReturnType<typeof useCanvasEngine>;
}

export default function WorkspaceLayout({ engine }: WorkspaceLayoutProps) {
  const mainRef = useRef<HTMLElement>(null);
  const [expandedWorkspaceHeight, setExpandedWorkspaceHeight] = useState<number>();
  const isToolbarOpen = useLayoutStore((state) => state.isToolbarOpen);
  const isTimelineOpen = useLayoutStore((state) => state.isTimelineOpen);
  const theme = useLayoutStore((state) => state.theme);
  const toggleToolbar = useLayoutStore((state) => state.toggleToolbar);
  const toggleTimeline = useLayoutStore((state) => state.toggleTimeline);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  useLayoutEffect(() => {
    const main = mainRef.current;
    const toolbar = main?.querySelector<HTMLElement>(
      '[aria-label="barra de ferramentas"]',
    );
    const timeline = main?.querySelector<HTMLElement>(
      '[aria-label="barra de animação"]',
    );
    if (!main || !toolbar || !timeline) return;

    const updateExpandedHeight = () => {
      const height = Math.max(0, main.clientHeight - toolbar.scrollHeight - timeline.scrollHeight);
      setExpandedWorkspaceHeight((current) =>
        current === height ? current : height,
      );
    };

    updateExpandedHeight();
    const observer = new ResizeObserver(updateExpandedHeight);
    observer.observe(main);
    observer.observe(toolbar);
    observer.observe(timeline);
    return () => observer.disconnect();
  }, []);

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

      <div className="relative flex min-h-0 min-w-0 flex-1">
        <DrawingCanvas engine={engine} />
        <aside
          aria-label="Controles de zoom do canvas"
          className="absolute right-1 top-1/2 z-10 flex w-12 -translate-y-1/2 flex-col items-center gap-3 py-3"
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

function ZoomControls({ engine }: WorkspaceLayoutProps) {
  const zoomPercent = useSyncExternalStore(
    engine.subscribeToZoom,
    engine.getZoomPercent,
    engine.getZoomPercent,
  );

  return (
    <>
      <output
        aria-label="Zoom atual"
        className="text-[10px] font-medium tabular-nums text-muted"
      >
        {Math.round(zoomPercent)}%
      </output>
      <input
        type="range"
        min={0.2}
        max={8}
        step={0.01}
        value={zoomPercent / 100}
        aria-label="Zoom do canvas"
        aria-valuetext={`${Math.round(zoomPercent)}%`}
        onChange={(event) => engine.setZoom(Number(event.currentTarget.value))}
        className="min-h-0 w-4 flex-1 cursor-pointer accent-fg"
        style={{ writingMode: "vertical-lr", direction: "rtl" }}
      />
      <button
        type="button"
        onClick={engine.resetView}
        aria-label="Centralizar canvas e restaurar zoom para 100%"
        title="Centralizar canvas (100%)"
        className="flex h-8 w-8 shrink-0 items-center justify-center text-muted transition-colors hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fg"
      >
        <RotateCcw size={15} aria-hidden="true" />
      </button>
    </>
  );
}
