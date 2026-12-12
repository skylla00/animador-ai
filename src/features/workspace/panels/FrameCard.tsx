import { useEffect, useRef } from "react";
import { motion } from "motion/react";
import { ArrowLeft, ArrowRight, Copy, Trash2 } from "lucide-react";
import {
  THUMBNAIL_WIDTH,
  drawFrameThumbnail,
} from "../../animating/frameThumbnails";
import { useProjectStore } from "../../../stores/useProjectStore";
import type { Frame } from "../../../stores/useProjectStore";

export const CURRENT_FRAME_WIDTH = 264;
export const SIDE_FRAME_WIDTH = 184;

function FrameThumbnail({ frameId }: { frameId: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const canvasWidth = useProjectStore((state) => state.canvasWidth);
  const canvasHeight = useProjectStore((state) => state.canvasHeight);
  const layers = useProjectStore((state) => state.layers);
  const isPlaying = useProjectStore((state) => state.isPlaying);
  const activeFrameId = useProjectStore(
    (state) => state.frames[state.activeFrameIndex]?.id ?? null,
  );
  const isActive = frameId === activeFrameId;
  const height = Math.max(
    1,
    Math.round((THUMBNAIL_WIDTH * canvasHeight) / canvasWidth),
  );

  useEffect(() => {
    const draw = () => {
      if (canvasRef.current) {
        drawFrameThumbnail(canvasRef.current, frameId, activeFrameId, layers);
      }
    };

    draw();
    // O quadro ativo muda enquanto o artista desenha: atualiza a miniatura aos poucos.
    if (!isActive || isPlaying) return;
    const timer = window.setInterval(draw, 300);
    return () => window.clearInterval(timer);
  }, [activeFrameId, frameId, height, isActive, isPlaying, layers]);

  return (
    <canvas
      ref={canvasRef}
      width={THUMBNAIL_WIDTH}
      height={height}
      aria-hidden="true"
      className="block h-full w-full"
    />
  );
}

interface FrameCardProps {
  frame: Frame;
  index: number;
  total: number;
  isCurrent: boolean;
  isPlaying: boolean;
  aspectRatio: string;
  onSelect: () => void;
  onMove: (direction: "left" | "right") => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

const actionButton =
  "inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-hover hover:text-fg disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent";

export default function FrameCard({
  frame,
  index,
  total,
  isCurrent,
  isPlaying,
  aspectRatio,
  onSelect,
  onMove,
  onDuplicate,
  onDelete,
}: FrameCardProps) {
  const width = isCurrent ? CURRENT_FRAME_WIDTH : SIDE_FRAME_WIDTH;
  const number = index + 1;

  return (
    <motion.div
      initial={{ opacity: 0, width }}
      animate={{ opacity: isCurrent ? 1 : 0.7, width }}
      whileHover={{ opacity: 1 }}
      transition={{ duration: 0.22, ease: [0.32, 0.72, 0, 1] }}
      className="group relative shrink-0"
    >
      <div
        className={`relative w-full overflow-hidden rounded-xl border bg-white shadow-sm transition-colors ${
          isCurrent ? "border-accent ring-2 ring-accent/30" : "border-line"
        }`}
        style={{ aspectRatio }}
      >
        <FrameThumbnail frameId={frame.id} />

        <button
          type="button"
          onClick={onSelect}
          disabled={isPlaying}
          aria-label={`Ir para o quadro ${number}`}
          aria-current={isCurrent ? "true" : undefined}
          className="absolute inset-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-default"
        />

        <span className="pointer-events-none absolute left-1.5 top-1.5 flex items-center gap-1 rounded-md bg-surface/90 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-fg shadow-sm">
          {number}
          {frame.duration > 1 && (
            <span className="font-medium text-muted">{frame.duration}x</span>
          )}
        </span>

        <div className="pointer-events-none absolute inset-x-0 bottom-1.5 flex justify-center opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
          <div
            role="toolbar"
            aria-label={`Ações do quadro ${number}`}
            className="pointer-events-auto flex items-center gap-0.5 rounded-lg border border-line bg-surface/95 p-0.5 shadow-md"
          >
            <button
              type="button"
              aria-label="Mover quadro para a esquerda"
              title="Mover para a esquerda"
              disabled={isPlaying || index === 0}
              onClick={() => onMove("left")}
              className={actionButton}
            >
              <ArrowLeft size={14} />
            </button>
            <button
              type="button"
              aria-label="Mover quadro para a direita"
              title="Mover para a direita"
              disabled={isPlaying || index === total - 1}
              onClick={() => onMove("right")}
              className={actionButton}
            >
              <ArrowRight size={14} />
            </button>
            <button
              type="button"
              aria-label="Duplicar quadro"
              title="Duplicar"
              disabled={isPlaying}
              onClick={onDuplicate}
              className={actionButton}
            >
              <Copy size={14} />
            </button>
            <button
              type="button"
              aria-label="Excluir quadro"
              title="Excluir"
              disabled={isPlaying || total <= 1}
              onClick={onDelete}
              className={`${actionButton} hover:text-danger`}
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
