import { memo, useEffect, useRef } from "react";
import { motion } from "motion/react";
import {
  THUMBNAIL_WIDTH,
  drawFrameThumbnail,
} from "../../animating/frameThumbnails";
import { useProjectStore } from "../../../stores/useProjectStore";
import type { Frame } from "../../../stores/useProjectStore";
import { CARD_HEIGHT } from "./timeline";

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
  width: number;
  onSelectFrame: (index: number) => void;
}

function FrameCard({
  frame,
  index,
  isCurrent,
  width,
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
      className={`relative block overflow-hidden rounded-md bg-white focus-visible:outline-2 focus-visible:outline-accent ${
        isCurrent ? "border-[3px] border-accent" : "border border-transparent"
      }`}
      style={{ width, height: CARD_HEIGHT }}
    >
      <FrameThumbnail frameId={frame.id} isCurrent={isCurrent} />
      <span
        className={`pointer-events-none absolute left-1.5 top-1 text-xs tabular-nums ${
          index === 0 ? "font-bold text-accent" : "text-neutral-800"
        }`}
      >
        {number}
      </span>
    </motion.button>
  );
}

export default memo(FrameCard);
