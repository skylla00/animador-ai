import { useEffect } from "react";
import { useProjectStore } from "../../stores/useProjectStore";

interface TimelineBarProps {
  onTogglePlay: () => void;
  onSelectFrame: (index: number) => void;
  onCreateFrame: () => void;
  onDuplicateFrame: () => void;
  onDeleteFrame: () => void;
}

export default function TimelineBar({
  onTogglePlay,
  onSelectFrame,
  onCreateFrame,
  onDuplicateFrame,
  onDeleteFrame,
}: TimelineBarProps) {
  const frames = useProjectStore((state) => state.frames);
  const activeFrameIndex = useProjectStore((state) => state.activeFrameIndex);
  const activeFrameDuration =
    frames[activeFrameIndex]?.duration ?? 1;
  const fps = useProjectStore((state) => state.fps);
  const isPlaying = useProjectStore((state) => state.isPlaying);
  const onionSkinEnabled = useProjectStore((state) => state.onionSkinEnabled);
  const setFps = useProjectStore((state) => state.setFps);
  const toggleOnionSkin = useProjectStore((state) => state.toggleOnionSkin);
  const moveActiveFrame = useProjectStore((state) => state.moveActiveFrame);
  const setActiveFrameDuration = useProjectStore(
    (state) => state.setActiveFrameDuration,
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (
        isPlaying ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        frames.length <= 1
      ) {
        return;
      }

      if (event.key === "," && activeFrameIndex > 0) {
        event.preventDefault();
        onSelectFrame(activeFrameIndex - 1);
      } else if (
        event.key === "." &&
        activeFrameIndex < frames.length - 1
      ) {
        event.preventDefault();
        onSelectFrame(activeFrameIndex + 1);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeFrameIndex, frames.length, isPlaying, onSelectFrame]);

  return (
    <section
      aria-label="Timeline de animação"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-neutral-700 bg-neutral-900 px-3 py-2 text-neutral-100 shadow-2xl"
    >
      <div className="flex min-h-12 items-center gap-3">
        <button
          type="button"
          onClick={onTogglePlay}
          className="shrink-0 rounded-md bg-blue-600 px-3 py-2 text-sm font-medium hover:bg-blue-500"
          aria-label={isPlaying ? "Pausar reprodução" : "Iniciar reprodução"}
        >
          {isPlaying ? "Pause" : "Play"}
        </button>

        <label className="flex shrink-0 items-center gap-2 text-xs text-neutral-300">
          <span className="min-w-12 text-right">{fps} FPS</span>
          <input
            type="range"
            min={1}
            max={60}
            step={1}
            value={fps}
            onChange={(event) => setFps(Number(event.currentTarget.value))}
            aria-label="Velocidade em quadros por segundo"
            className="w-20 accent-blue-500"
          />
        </label>

        <button
          type="button"
          onClick={toggleOnionSkin}
          aria-pressed={onionSkinEnabled}
          className={`shrink-0 rounded-md border px-2.5 py-1.5 text-xs font-medium ${
            onionSkinEnabled
              ? "border-violet-400 bg-violet-700 text-white"
              : "border-neutral-600 text-neutral-300 hover:bg-neutral-700"
          }`}
        >
          Onion Skin
        </button>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onCreateFrame}
            disabled={isPlaying}
            className="rounded-md border border-neutral-600 px-2.5 py-1.5 text-xs hover:bg-neutral-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            + Frame
          </button>
          <button
            type="button"
            onClick={onDuplicateFrame}
            disabled={isPlaying}
            className="rounded-md border border-neutral-600 px-2.5 py-1.5 text-xs hover:bg-neutral-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Duplicar
          </button>
          <button
            type="button"
            onClick={onDeleteFrame}
            disabled={frames.length <= 1 || isPlaying}
            className="rounded-md border border-red-900 px-2.5 py-1.5 text-xs text-red-300 hover:bg-red-950 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Excluir
          </button>
          <button
            type="button"
            onClick={() => moveActiveFrame("left")}
            disabled={activeFrameIndex === 0 || isPlaying}
            className="rounded-md border border-neutral-600 px-2.5 py-1.5 text-xs hover:bg-neutral-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            ← Mover
          </button>
          <button
            type="button"
            onClick={() => moveActiveFrame("right")}
            disabled={activeFrameIndex === frames.length - 1 || isPlaying}
            className="rounded-md border border-neutral-600 px-2.5 py-1.5 text-xs hover:bg-neutral-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Mover →
          </button>
        </div>

        <div
          className="flex shrink-0 items-center gap-1 text-xs text-neutral-300"
          aria-label="Exposição do quadro ativo"
        >
          <span>Exposição:</span>
          <button
            type="button"
            onClick={() => setActiveFrameDuration(activeFrameDuration - 1)}
            disabled={isPlaying || activeFrameDuration <= 1}
            aria-label="Diminuir exposição"
            className="h-6 w-6 rounded border border-neutral-600 text-sm hover:bg-neutral-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            -
          </button>
          <span className="min-w-6 text-center font-medium">
            {activeFrameDuration}x
          </span>
          <button
            type="button"
            onClick={() => setActiveFrameDuration(activeFrameDuration + 1)}
            disabled={isPlaying || activeFrameDuration >= 24}
            aria-label="Aumentar exposição"
            className="h-6 w-6 rounded border border-neutral-600 text-sm hover:bg-neutral-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            +
          </button>
        </div>

        <div
          className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-1"
          aria-label="Quadros"
        >
          {frames.map((frame, index) => {
            const isActive = index === activeFrameIndex;
            const cardWidth = Math.min(96, 48 + (frame.duration - 1) * 8);
            return (
              <button
                key={frame.id}
                type="button"
                onClick={() => onSelectFrame(index)}
                disabled={isPlaying}
                aria-label={`Selecionar quadro ${index + 1}`}
                aria-pressed={isActive}
                className={`flex h-9 shrink-0 items-center justify-center gap-1 rounded-md border px-2 text-sm transition-colors disabled:cursor-not-allowed ${
                  isActive
                    ? "border-blue-400 bg-blue-600 font-semibold text-white"
                    : "border-neutral-600 bg-neutral-800 text-neutral-300 hover:bg-neutral-700"
                }`}
                style={{ minWidth: cardWidth }}
              >
                {index + 1}
                {frame.duration > 1 && (
                  <span className="text-[10px] font-normal text-neutral-300">
                    {frame.duration}x
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
