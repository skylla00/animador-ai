import { memo, useEffect, useRef } from "react";
import { motion } from "motion/react";
import {
  THUMBNAIL_WIDTH,
  drawFrameThumbnail,
} from "../../animating/frameThumbnails";
import { useProjectStore } from "../../../stores/useProjectStore";
import type { Frame } from "../../../stores/useProjectStore";

interface FrameThumbnailProps {
  frameId: string;
  isCurrent: boolean;
}

function FrameThumbnail({ frameId, isCurrent }: FrameThumbnailProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const canvasWidth = useProjectStore((state) => state.canvasWidth);
  const canvasHeight = useProjectStore((state) => state.canvasHeight);
  const layers = useProjectStore((state) => state.layers);
  const isPlaying = useProjectStore((state) => state.isPlaying);
  const height = Math.max(
    1,
    Math.round((THUMBNAIL_WIDTH * canvasHeight) / canvasWidth),
  );

  useEffect(() => {
    const draw = () => {
      if (canvasRef.current) {
        drawFrameThumbnail(
          canvasRef.current,
          frameId,
          isCurrent ? frameId : null,
          layers,
        );
      }
    };

    draw();
    // O quadro ativo muda enquanto o artista desenha: atualiza a miniatura aos poucos.
    if (!isCurrent || isPlaying) return;
    const timer = window.setInterval(draw, 300);
    return () => window.clearInterval(timer);
  }, [frameId, height, isCurrent, isPlaying, layers]);

  return (
    <canvas
      ref={canvasRef}
      width={THUMBNAIL_WIDTH}
      height={height}
      aria-hidden="true"
      className="block h-full w-full object-contain"
    />
  );
}

interface FrameCardProps {
  frame: Frame;
  index: number;
  isCurrent: boolean;
  unitWidth: number;
  onSelectFrame: (index: number) => void;
}

function FrameCard({
  frame,
  index,
  isCurrent,
  unitWidth,
  onSelectFrame,
}: FrameCardProps) {
  const number = index + 1;

  return (
    <motion.button
      type="button"
      onClick={() => onSelectFrame(index)}
      aria-label={`Ir para o quadro ${number}`}
      aria-current={isCurrent ? "true" : undefined}
      title={`Quadro ${number}`}
      whileTap={{ scale: 0.985 }}
      transition={{ duration: 0.12 }}
      className={`absolute top-1 h-22 overflow-hidden rounded-lg border-2 bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent dark:bg-surface-2 ${
        isCurrent
          ? "border-accent shadow-[0_0_0_1px_rgba(59,130,246,0.12)]"
          : "border-line"
      }`}
      style={{ width: frame.duration * unitWidth }}
    >
      <FrameThumbnail frameId={frame.id} isCurrent={isCurrent} />
      <span className="pointer-events-none absolute left-1.5 top-1.5 rounded-md bg-surface/90 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-fg shadow-sm">
        {number}
      </span>
    </motion.button>
  );
}

export default memo(FrameCard);
