import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useProjectStore } from "../../../stores/useProjectStore";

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
    <div ref={containerRef} className="flex items-center gap-1">
      <div className="relative">
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={openPanel === "fps"}
          title="Ajustar FPS"
          onClick={() =>
            setOpenPanel((panel) => (panel === "fps" ? null : "fps"))
          }
          className={`flex h-9 w-10 flex-col items-center justify-center rounded-xl border text-[10px] font-semibold leading-none transition-colors ${
            openPanel === "fps"
              ? "border-accent/50 bg-accent-soft text-accent"
              : "border-line bg-surface-2 text-muted hover:bg-hover hover:text-fg"
          }`}
        >
          <span className="text-xs tabular-nums">{fps}</span>
          <span>fps</span>
        </button>

        <AnimatePresence>
          {openPanel === "fps" && (
            <motion.div
              role="dialog"
              aria-label="Ajustar FPS"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.14 }}
              className="absolute bottom-full left-0 z-[1000] mb-2 w-64 rounded-xl border border-line bg-surface p-4 text-sm text-fg shadow-xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">Quadros por segundo</h3>
                <output className="tabular-nums text-muted">{fps} fps</output>
              </div>
              <input
                type="range"
                min={1}
                max={60}
                step={1}
                value={fps}
                aria-label="Quadros por segundo"
                onChange={(event) => setFps(Number(event.currentTarget.value))}
                className="mt-3 w-full"
              />
              <div className="mt-3 grid grid-cols-4 gap-1">
                {FPS_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setFps(preset)}
                    className={`h-8 rounded-lg border text-xs tabular-nums ${
                      fps === preset
                        ? "border-accent/40 bg-accent-soft text-accent"
                        : "border-line bg-surface-2 text-muted"
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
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
          className={`flex h-9 w-10 flex-col items-center justify-center rounded-xl border text-[10px] font-semibold leading-none transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
            openPanel === "hold"
              ? "border-accent/50 bg-accent-soft text-accent"
              : "border-line bg-surface-2 text-muted hover:bg-hover hover:text-fg"
          }`}
        >
          <span className="text-xs tabular-nums">{duration}x</span>
          <span>hold</span>
        </button>

        <AnimatePresence>
          {openPanel === "hold" && (
            <motion.div
              role="dialog"
              aria-label="Ajustar Hold do quadro"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.14 }}
              className="absolute bottom-full right-0 z-[1000] mb-2 w-64 rounded-xl border border-line bg-surface p-4 text-sm text-fg shadow-xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">Quadro {frameNumber}</h3>
                <output className="tabular-nums text-muted">{duration}x</output>
              </div>
              <input
                type="range"
                min={1}
                max={24}
                step={1}
                value={duration}
                aria-label="Duração do quadro"
                disabled={isPlaying}
                onChange={(event) =>
                  setDuration(Number(event.currentTarget.value))
                }
                className="mt-3 w-full"
              />
              <div className="mt-3 grid grid-cols-3 gap-1">
                {HOLD_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    disabled={isPlaying}
                    onClick={() => setDuration(preset)}
                    className={`h-8 rounded-lg border text-xs tabular-nums disabled:opacity-40 ${
                      duration === preset
                        ? "border-accent/40 bg-accent-soft text-accent"
                        : "border-line bg-surface-2 text-muted"
                    }`}
                  >
                    {preset}x
                  </button>
                ))}
              </div>
              <p className="mt-3 text-xs text-muted">
                Este quadro fica {(duration / fps).toFixed(2)} s na tela.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
