import { useCallback, useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import { motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  Ghost,
  Pause,
  Play,
  Plus,
  Repeat,
  Trash2,
} from "lucide-react";
import { useProjectStore } from "../../../stores/useProjectStore";
import AnimationSettings from "./AnimationSettings";
import FrameCarousel from "./FrameCarousel";

interface TimelinePanelProps {
  onTogglePlay: () => void;
  onSelectFrame: (index: number) => void;
  onCreateFrame: () => void;
  onDuplicateFrame: () => void;
  onDeleteFrame: () => void;
  onMoveFrame?: (direction: "left" | "right") => void;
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
      ? "h-9 min-w-9 bg-accent text-white shadow-sm hover:brightness-110"
      : isActive
        ? "h-9 min-w-9 border border-accent/40 bg-accent-soft text-accent"
        : "h-9 min-w-9 border border-line bg-surface-2 text-muted hover:bg-hover hover:text-fg";

  return (
    <motion.button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={isActive}
      disabled={disabled}
      onClick={onClick}
      whileHover={disabled ? undefined : { y: -1 }}
      whileTap={disabled ? undefined : { scale: 0.94 }}
      transition={{ duration: 0.12 }}
      className={`inline-flex items-center justify-center rounded-xl px-2 transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${style}`}
    >
      {children}
    </motion.button>
  );
}

export default function TimelinePanel({
  onTogglePlay,
  onSelectFrame,
  onCreateFrame,
  onDuplicateFrame,
  onDeleteFrame,
}: TimelinePanelProps) {
  const frames = useProjectStore((state) => state.frames);
  const activeFrameIndex = useProjectStore((state) => state.activeFrameIndex);
  const isPlaying = useProjectStore((state) => state.isPlaying);
  const fps = useProjectStore((state) => state.fps);
  const loopEnabled = useProjectStore((state) => state.loopEnabled);
  const onionSkinEnabled = useProjectStore((state) => state.onionSkinEnabled);
  const toggleOnionSkin = useProjectStore((state) => state.toggleOnionSkin);
  const toggleLoop = useProjectStore((state) => state.toggleLoop);
  const setIsPlaying = useProjectStore((state) => state.setIsPlaying);
  const frameCount = frames.length;

  const { currentTime, totalTime } = useMemo(() => {
    const currentExposure = frames
      .slice(0, activeFrameIndex)
      .reduce((total, frame) => total + frame.duration, 0);
    const totalExposure = frames.reduce(
      (total, frame) => total + frame.duration,
      0,
    );
    return {
      currentTime: currentExposure / fps,
      totalTime: totalExposure / fps,
    };
  }, [activeFrameIndex, fps, frames]);

  const formatTime = (seconds: number) =>
    seconds.toLocaleString("pt-BR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const selectPrevious = useCallback(() => {
    if (activeFrameIndex > 0) {
      onSelectFrame(activeFrameIndex - 1);
    } else if (loopEnabled) {
      onSelectFrame(frameCount - 1);
    }
  }, [activeFrameIndex, frameCount, loopEnabled, onSelectFrame]);

  const selectNext = useCallback(() => {
    if (activeFrameIndex < frameCount - 1) {
      onSelectFrame(activeFrameIndex + 1);
    } else if (loopEnabled) {
      onSelectFrame(0);
    }
  }, [activeFrameIndex, frameCount, loopEnabled, onSelectFrame]);

  useEffect(() => {
    if (isPlaying && !loopEnabled && activeFrameIndex === frameCount - 1) {
      setIsPlaying(false);
    }
  }, [activeFrameIndex, frameCount, isPlaying, loopEnabled, setIsPlaying]);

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
      if (isPlaying || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }

      if (event.key === ",") {
        event.preventDefault();
        selectPrevious();
      } else if (event.key === ".") {
        event.preventDefault();
        selectNext();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isPlaying, selectNext, selectPrevious]);

  const previousDisabled =
    isPlaying || frameCount <= 1 || (activeFrameIndex === 0 && !loopEnabled);
  const nextDisabled =
    isPlaying ||
    frameCount <= 1 ||
    (activeFrameIndex === frameCount - 1 && !loopEnabled);

  return (
    <section
      aria-label="Timeline de animação"
      className="flex flex-col rounded-t-xl bg-surface"
    >
      <FrameCarousel onSelectFrame={onSelectFrame} />

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 px-4 py-3">
        <output
          aria-label={`Tempo atual ${formatTime(currentTime)} de ${formatTime(totalTime)} segundos`}
          className="justify-self-start whitespace-nowrap tabular-nums"
        >
          <span className="text-sm font-semibold text-accent">
            {formatTime(currentTime)}
          </span>
          <span className="ml-1 text-xs text-muted">
            / {formatTime(totalTime)} s
          </span>
        </output>

        <div className="flex items-center gap-2 justify-self-center">
          <ControlButton
            label="Onion skin"
            isActive={onionSkinEnabled}
            onClick={toggleOnionSkin}
          >
            <Ghost size={18} strokeWidth={1.75} />
          </ControlButton>

          <span aria-hidden="true" className="h-6 w-px bg-line" />

          <ControlButton
            label="Frame anterior"
            disabled={previousDisabled}
            onClick={selectPrevious}
          >
            <ArrowLeft size={18} strokeWidth={1.75} />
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
            label="Próximo frame"
            disabled={nextDisabled}
            onClick={selectNext}
          >
            <ArrowRight size={18} strokeWidth={1.75} />
          </ControlButton>
          <ControlButton
            label="Loop"
            isActive={loopEnabled}
            onClick={toggleLoop}
          >
            <Repeat size={18} strokeWidth={1.75} />
          </ControlButton>

          <span aria-hidden="true" className="h-6 w-px bg-line" />

          <ControlButton
            label="Adicionar quadro"
            disabled={isPlaying}
            onClick={onCreateFrame}
          >
            <Plus size={18} strokeWidth={1.75} />
          </ControlButton>
          <ControlButton
            label="Duplicar quadro"
            disabled={isPlaying}
            onClick={onDuplicateFrame}
          >
            <Copy size={18} strokeWidth={1.75} />
          </ControlButton>
          <ControlButton
            label="Excluir quadro"
            disabled={isPlaying || frameCount <= 1}
            onClick={onDeleteFrame}
          >
            <Trash2 size={18} strokeWidth={1.75} />
          </ControlButton>

          <span aria-hidden="true" className="h-6 w-px bg-line" />

          <AnimationSettings />
        </div>

        <div aria-hidden="true" />
      </div>
    </section>
  );
}
