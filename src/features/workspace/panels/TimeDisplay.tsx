import { useProjectStore } from "../../../stores/useProjectStore";
import { sumDurations } from "./timeline";

const formatTime = (seconds: number) =>
  seconds.toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export default function TimeDisplay() {
  const frames = useProjectStore((state) => state.frames);
  const activeFrameIndex = useProjectStore((state) => state.activeFrameIndex);
  const fps = useProjectStore((state) => state.fps);
  const currentTime = sumDurations(frames.slice(0, activeFrameIndex)) / fps;
  const totalTime = sumDurations(frames) / fps;

  return (
    <output
      aria-label={`Tempo atual ${formatTime(currentTime)} de ${formatTime(totalTime)} segundos`}
      className="block w-24 justify-self-start whitespace-nowrap tabular-nums"
    >
      <span className="text-xl font-bold text-accent">
        {formatTime(currentTime)}
      </span>
      <span className="ml-1 text-sm text-muted">
        / {formatTime(totalTime)} s
      </span>
      <span aria-hidden="true" className="block h-[3px] bg-line">
        <span
          className="block h-full bg-accent"
          style={{ width: `${(currentTime / totalTime) * 100}%` }}
        />
      </span>
    </output>
  );
}
