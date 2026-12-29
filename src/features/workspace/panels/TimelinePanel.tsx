import { useCallback } from "react";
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
import ControlButton from "./ControlButton";
import FrameCarousel from "./FrameCarousel";
import TimeDisplay from "./TimeDisplay";
import { useTimelineShortcuts } from "./useTimelineShortcuts";

interface TimelinePanelProps {
  onTogglePlay: () => void;
  onSelectFrame: (index: number) => void;
  onCreateFrame: () => void;
  onDuplicateFrame: () => void;
  onDeleteFrame: () => void;
  onMoveFrame?: (direction: "left" | "right") => void;
  onSaveProject: () => Promise<void>;
}

export default function TimelinePanel({
  onTogglePlay,
  onSelectFrame,
  onCreateFrame,
  onDuplicateFrame,
  onDeleteFrame,
  onSaveProject,
}: TimelinePanelProps) {
  const frames = useProjectStore((state) => state.frames);
  const activeFrameIndex = useProjectStore((state) => state.activeFrameIndex);
  const isPlaying = useProjectStore((state) => state.isPlaying);
  const loopEnabled = useProjectStore((state) => state.loopEnabled);
  const onionSkinEnabled = useProjectStore((state) => state.onionSkinEnabled);
  const toggleOnionSkin = useProjectStore((state) => state.toggleOnionSkin);
  const toggleLoop = useProjectStore((state) => state.toggleLoop);
  const frameCount = frames.length;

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

  useTimelineShortcuts(
    isPlaying,
    selectPrevious,
    selectNext,
    onSaveProject,
  );

  const previousDisabled =
    isPlaying || frameCount <= 1 || (activeFrameIndex === 0 && !loopEnabled);
  const nextDisabled =
    isPlaying ||
    frameCount <= 1 ||
    (activeFrameIndex === frameCount - 1 && !loopEnabled);

  return (
    <section
      aria-label="Timeline de animação"
      className="flex flex-col rounded-t-xl bg-surface px-6 pt-2"
    >
      <FrameCarousel onSelectFrame={onSelectFrame} />

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4 py-2">
        <TimeDisplay />

        <div className="flex items-center gap-3 justify-self-center">
          <ControlButton
            label="Onion skin"
            shortcut="O"
            isActive={onionSkinEnabled}
            onClick={toggleOnionSkin}
          >
            <Ghost size={20} strokeWidth={1.75} />
          </ControlButton>

          <span aria-hidden="true" className="h-8 w-px bg-line" />

          <ControlButton
            label="Frame anterior"
            shortcut=","
            disabled={previousDisabled}
            onClick={selectPrevious}
          >
            <ArrowLeft size={20} strokeWidth={1.75} />
          </ControlButton>
          <ControlButton
            label={isPlaying ? "Pausar reprodução" : "Iniciar reprodução"}
            variant="primary"
            onClick={onTogglePlay}
          >
            {isPlaying ? <Pause size={20} /> : <Play size={20} />}
          </ControlButton>
          <ControlButton
            label="Próximo frame"
            shortcut="."
            disabled={nextDisabled}
            onClick={selectNext}
          >
            <ArrowRight size={20} strokeWidth={1.75} />
          </ControlButton>
          <ControlButton
            label="Loop"
            isActive={loopEnabled}
            onClick={toggleLoop}
          >
            <Repeat size={20} strokeWidth={1.75} />
          </ControlButton>

          <span aria-hidden="true" className="h-8 w-px bg-line" />

          <ControlButton
            label="Adicionar quadro"
            shortcut="N"
            disabled={isPlaying}
            onClick={onCreateFrame}
          >
            <Plus size={20} strokeWidth={1.75} />
          </ControlButton>
          <ControlButton
            label="Duplicar quadro"
            disabled={isPlaying}
            onClick={onDuplicateFrame}
          >
            <Copy size={20} strokeWidth={1.75} />
          </ControlButton>
          <ControlButton
            label="Excluir quadro"
            disabled={isPlaying || frameCount <= 1}
            onClick={onDeleteFrame}
          >
            <Trash2 size={20} strokeWidth={1.75} />
          </ControlButton>

          <span aria-hidden="true" className="h-8 w-px bg-line" />

          <AnimationSettings />
        </div>

        <div aria-hidden="true" />
      </div>
    </section>
  );
}
