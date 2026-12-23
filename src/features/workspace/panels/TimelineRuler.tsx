import type { HTMLAttributes } from "react";
import { UNIT_WIDTH } from "./timeline";

interface TimelineRulerProps extends HTMLAttributes<HTMLDivElement> {
  tickCount: number;
  fps: number;
}

// Régua em quadros e segundos; os eventos de arraste vêm do carrossel.
export default function TimelineRuler({
  tickCount,
  fps,
  ...props
}: TimelineRulerProps) {
  return (
    <div
      {...props}
      className="relative h-8 cursor-col-resize touch-none select-none"
    >
      {Array.from({ length: tickCount + 1 }, (_, tick) => {
        const isSecond = tick % fps === 0;
        const label = isSecond ? `${tick / fps} s` : `${(tick % fps) + 1}`;

        return (
          <span
            key={tick}
            className={`absolute top-0 h-full ${
              isSecond ? "text-accent" : "text-muted"
            }`}
            style={{ left: tick * UNIT_WIDTH }}
          >
            <span
              className={`absolute left-1.5 top-1 whitespace-nowrap text-xs tabular-nums ${isSecond ? "font-bold" : ""}`}
            >
              {label}
            </span>
            <span
              className={`absolute bottom-0 left-0 ${
                isSecond ? "h-6 w-0.5 bg-accent" : "h-2 w-px bg-muted/60"
              }`}
            />
          </span>
        );
      })}
    </div>
  );
}
