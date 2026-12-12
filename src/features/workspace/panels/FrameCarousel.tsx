import { useProjectStore } from "../../../stores/useProjectStore";
import FrameCard, {
  CURRENT_FRAME_WIDTH,
  SIDE_FRAME_WIDTH,
} from "./FrameCard";

interface FrameCarouselProps {
  onSelectFrame: (index: number) => void;
  onMoveFrame: (direction: "left" | "right") => void;
  onDuplicateFrame: () => void;
  onDeleteFrame: () => void;
}

export default function FrameCarousel({
  onSelectFrame,
  onMoveFrame,
  onDuplicateFrame,
  onDeleteFrame,
}: FrameCarouselProps) {
  const frames = useProjectStore((state) => state.frames);
  const activeFrameIndex = useProjectStore((state) => state.activeFrameIndex);
  const isPlaying = useProjectStore((state) => state.isPlaying);
  const canvasWidth = useProjectStore((state) => state.canvasWidth);
  const canvasHeight = useProjectStore((state) => state.canvasHeight);
  const aspectRatio = `${canvasWidth} / ${canvasHeight}`;
  // Altura fixa (a do card atual): a barra não muda de tamanho na troca de
  // quadro, então o canvas não "pula" quando ela anima.
  const carouselHeight = Math.round(
    (CURRENT_FRAME_WIDTH * canvasHeight) / canvasWidth,
  );

  // As ações atuam sobre o quadro ativo; num vizinho, seleciona primeiro.
  const runOnFrame = (index: number, action: () => void) => {
    const state = useProjectStore.getState();
    if (state.isPlaying) return;
    if (index !== state.activeFrameIndex) {
      onSelectFrame(index);
      if (useProjectStore.getState().activeFrameIndex !== index) return;
    }
    action();
  };

  const slots = [activeFrameIndex - 1, activeFrameIndex, activeFrameIndex + 1];

  return (
    <div
      role="group"
      aria-label="Quadros"
      className="flex items-center justify-center gap-3"
      style={{ height: carouselHeight }}
    >
      {slots.map((index, slot) => {
        const frame = frames[index];
        if (!frame) {
          return (
            <div
              key={`empty-${slot}`}
              aria-hidden="true"
              className="shrink-0 rounded-xl border border-dashed border-line bg-surface-2/40"
              style={{ width: SIDE_FRAME_WIDTH, aspectRatio }}
            />
          );
        }

        return (
          <FrameCard
            key={frame.id}
            frame={frame}
            index={index}
            total={frames.length}
            isCurrent={index === activeFrameIndex}
            isPlaying={isPlaying}
            aspectRatio={aspectRatio}
            onSelect={() => onSelectFrame(index)}
            onMove={(direction) =>
              runOnFrame(index, () => onMoveFrame(direction))
            }
            onDuplicate={() => runOnFrame(index, onDuplicateFrame)}
            onDelete={() => runOnFrame(index, onDeleteFrame)}
          />
        );
      })}
    </div>
  );
}