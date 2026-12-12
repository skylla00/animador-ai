import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Film, Minus, Plus } from "lucide-react";
import MiniButton from "../../../components/ui/MiniButton";
import { useProjectStore } from "../../../stores/useProjectStore";

const FPS_PRESETS = [8, 12, 24, 30];
const EXPOSURE_PRESETS = [1, 2, 3];

export default function AnimationSettings() {
  const [isOpen, setIsOpen] = useState(false);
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
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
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
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        title="Ajustes da animação"
        onClick={() => setIsOpen((value) => !value)}
        className={`flex h-14 w-[76px] flex-col items-center justify-center gap-1.5 rounded-xl border text-[11px] font-medium leading-none transition-colors ${
          isOpen
            ? "border-accent/50 bg-accent-soft text-accent"
            : "border-line bg-surface-2 text-muted hover:bg-hover hover:text-fg"
        }`}
      >
        <Film size={18} strokeWidth={1.75} />
        <span className="tabular-nums">{fps} fps</span>
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            role="dialog"
            aria-label="Ajustes da animação"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.14, ease: "easeOut" }}
            className="absolute bottom-full left-0 z-[1000] mb-3 w-72 rounded-xl border border-line bg-surface p-4 text-sm text-fg shadow-xl"
          >
            <section className="grid gap-2">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">Velocidade</h3>
                <output className="tabular-nums text-muted">{fps} FPS</output>
              </div>
              <input
                type="range"
                min={1}
                max={60}
                step={1}
                value={fps}
                aria-label="Velocidade em quadros por segundo"
                onChange={(event) => setFps(Number(event.currentTarget.value))}
                className="w-full"
              />
              <div className="flex gap-1">
                {FPS_PRESETS.map((preset) => (
                  <MiniButton
                    key={preset}
                    isActive={fps === preset}
                    onClick={() => setFps(preset)}
                    className="flex-1"
                  >
                    {preset}
                  </MiniButton>
                ))}
              </div>
            </section>

            <section className="mt-4 grid gap-2 border-t border-line pt-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">Duração do quadro {frameNumber}</h3>
                <output className="tabular-nums text-muted">{duration}x</output>
              </div>
              <div className="flex items-center gap-1">
                <MiniButton
                  aria-label="Diminuir duração"
                  disabled={isPlaying || duration <= 1}
                  onClick={() => setDuration(duration - 1)}
                >
                  <Minus size={14} />
                </MiniButton>
                {EXPOSURE_PRESETS.map((preset) => (
                  <MiniButton
                    key={preset}
                    isActive={duration === preset}
                    disabled={isPlaying}
                    onClick={() => setDuration(preset)}
                    className="flex-1"
                  >
                    {preset}x
                  </MiniButton>
                ))}
                <MiniButton
                  aria-label="Aumentar duração"
                  disabled={isPlaying || duration >= 24}
                  onClick={() => setDuration(duration + 1)}
                >
                  <Plus size={14} />
                </MiniButton>
              </div>
              <p className="text-xs text-muted">
                Este quadro fica {(duration / fps).toFixed(2)} s na tela.
              </p>
            </section>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
