import { useEffect } from "react";
import type { ReactNode } from "react";
import { Ghost, Pause, Play, Plus } from "lucide-react";
import { useProjectStore } from "../../../stores/useProjectStore";
import AnimationSettings from "./AnimationSettings";
import FrameCarousel from "./FrameCarousel";

interface TimelinePanelProps {
  onTogglePlay: () => void;
  onSelectFrame: (index: number) => void;
  onCreateFrame: () => void;
  onDuplicateFrame: () => void;
  onDeleteFrame: () => void;
  onMoveFrame: (direction: "left" | "right") => void;
}

interface ControlButtonProps {
  label: string;
  onClick: () => void;
  variant?: "default" | "primary";
  isActive?: boolean;
  disabled?: boolean;
  children: ReactNode;
}

function ControlButton({
  label,
  onClick,
  variant = "default",
  isActive,
  disabled,
  children,
}: ControlButtonProps) {
  const style =
    variant === "primary"
      ? "h-12 w-12 bg-accent text-white shadow-md hover:brightness-110"
      : isActive
        ? "h-10 w-10 border border-accent/40 bg-accent-soft text-accent"
        : "h-10 w-10 border border-line bg-surface-2 text-muted hover:bg-hover hover:text-fg";

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={isActive}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center justify-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${style}`}
    >
      {children}
    </button>
  );
}

export default function TimelinePanel({
  onTogglePlay,
  onSelectFrame,
  onCreateFrame,
  onDuplicateFrame,
  onDeleteFrame,
  onMoveFrame,
}: TimelinePanelProps) {
  const frameCount = useProjectStore((state) => state.frames.length);
  const activeFrameIndex = useProjectStore((state) => state.activeFrameIndex);
  const isPlaying = useProjectStore((state) => state.isPlaying);
  const onionSkinEnabled = useProjectStore((state) => state.onionSkinEnabled);
  const toggleOnionSkin = useProjectStore((state) => state.toggleOnionSkin);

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
        frameCount <= 1
      ) {
        return;
      }

      if (event.key === "," && activeFrameIndex > 0) {
        event.preventDefault();
        onSelectFrame(activeFrameIndex - 1);
      } else if (event.key === "." && activeFrameIndex < frameCount - 1) {
        event.preventDefault();
        onSelectFrame(activeFrameIndex + 1);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeFrameIndex, frameCount, isPlaying, onSelectFrame]);

  return (
    <section
      aria-label="Timeline de animação"
      className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 px-4 py-3"
    >
      <div className="justify-self-start">
        <AnimationSettings />
      </div>

      <div className="flex flex-col items-center gap-3">
        <FrameCarousel
          onSelectFrame={onSelectFrame}
          onMoveFrame={onMoveFrame}
          onDuplicateFrame={onDuplicateFrame}
          onDeleteFrame={onDeleteFrame}
        />
        <div className="flex items-center gap-4">
          <ControlButton
            label="Onion skin"
            isActive={onionSkinEnabled}
            onClick={toggleOnionSkin}
          >
            <Ghost size={18} strokeWidth={1.75} />
          </ControlButton>
          <ControlButton
            label={isPlaying ? "Pausar reprodução" : "Iniciar reprodução"}
            variant="primary"
            onClick={onTogglePlay}
          >
            {isPlaying ? (
              <Pause size={20} fill="currentColor" />
            ) : (
              <Play size={20} fill="currentColor" />
            )}
          </ControlButton>
          <ControlButton
            label="Adicionar quadro"
            disabled={isPlaying}
            onClick={onCreateFrame}
          >
            <Plus size={18} strokeWidth={1.75} />
          </ControlButton>
        </div>
      </div>

      <div aria-hidden="true" />
    </section>
  );
}
