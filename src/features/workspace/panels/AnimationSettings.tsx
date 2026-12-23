import { useEffect, useRef, useState } from "react";
import { useProjectStore } from "../../../stores/useProjectStore";
import SettingPopover from "./SettingPopover";

const FPS_PRESETS = [8, 12, 24, 30];
const HOLD_PRESETS = [1, 2, 3, 6, 12, 24];

type OpenPanel = "fps" | "hold" | null;

export default function AnimationSettings() {
  const [openPanel, setOpenPanel] = useState<OpenPanel>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const fps = useProjectStore((state) => state.fps);
  const setFps = useProjectStore((state) => state.setFps);
  const isPlaying = useProjectStore((state) => state.isPlaying);
  const frameNumber = useProjectStore((state) => state.activeFrameIndex + 1);
  const duration = useProjectStore(
    (state) => state.frames[state.activeFrameIndex]?.duration ?? 1,
  );
  const setDuration = useProjectStore((state) => state.setActiveFrameDuration);

  useEffect(() => {
    if (!openPanel) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpenPanel(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenPanel(null);
    };

    document.addEventListener("pointerdown", handlePointerDown, {
      capture: true,
    });
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, {
        capture: true,
      });
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [openPanel]);

  return (
    <div ref={containerRef} className="flex items-center gap-3">
      <div className="relative">
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={openPanel === "fps"}
          title="Ajustar FPS"
          onClick={() =>
            setOpenPanel((panel) => (panel === "fps" ? null : "fps"))
          }
          className={`flex h-[52px] w-[52px] flex-col items-center justify-center rounded-xl border text-xs font-semibold leading-none transition-colors ${
            openPanel === "fps"
              ? "border-accent/50 bg-accent-soft text-accent"
              : "border-line bg-surface text-fg hover:bg-hover"
          }`}
        >
          <span className="text-xs tabular-nums">{fps}</span>
          <span>fps</span>
        </button>

        <SettingPopover
          isOpen={openPanel === "fps"}
          label="Ajustar FPS"
          title="Quadros por segundo"
          valueLabel={`${fps} fps`}
          value={fps}
          max={60}
          presets={FPS_PRESETS}
          columns="grid-cols-4"
          align="left-0"
          onChange={setFps}
        />
      </div>

      <div className="relative">
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={openPanel === "hold"}
          title="Ajustar Hold do quadro"
          disabled={isPlaying}
          onClick={() =>
            setOpenPanel((panel) => (panel === "hold" ? null : "hold"))
          }
          className={`flex h-[52px] w-[52px] flex-col items-center justify-center rounded-xl border text-xs font-semibold leading-none transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
            openPanel === "hold"
              ? "border-accent/50 bg-accent-soft text-accent"
              : "border-line bg-surface text-fg hover:bg-hover"
          }`}
        >
          <span className="text-sm tabular-nums">{duration}x</span>
        </button>

        <SettingPopover
          isOpen={openPanel === "hold"}
          label="Duração do quadro"
          title={`Quadro ${frameNumber}`}
          valueLabel={`${duration}x`}
          value={duration}
          max={24}
          presets={HOLD_PRESETS}
          presetSuffix="x"
          columns="grid-cols-3"
          align="right-0"
          disabled={isPlaying}
          footer={`Este quadro fica ${(duration / fps).toFixed(2)} s na tela.`}
          onChange={setDuration}
        />
      </div>
    </div>
  );
}
