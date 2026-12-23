import { useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { useProjectStore } from "../../../stores/useProjectStore";
import FrameCard from "./FrameCard";

const UNIT_WIDTH = 68;

interface FrameCarouselProps {
  onSelectFrame: (index: number) => void;
}

export default function FrameCarousel({ onSelectFrame }: FrameCarouselProps) {
  const frames = useProjectStore((state) => state.frames);
  const activeFrameIndex = useProjectStore((state) => state.activeFrameIndex);
  const fps = useProjectStore((state) => state.fps);
  const scrollRef = useRef<HTMLDivElement>(null);
  const isScrubbingRef = useRef(false);
  const [visibleWidth, setVisibleWidth] = useState(0);

  const framePositions = useMemo(() => {
    let offset = 0;
    return frames.map((frame) => {
      const start = offset;
      offset += frame.duration * UNIT_WIDTH;
      return { start, end: offset };
    });
  }, [frames]);

  const exposureUnits = frames.reduce(
    (total, frame) => total + frame.duration,
    0,
  );
  const trackWidth =
    Math.ceil(
      Math.max(visibleWidth, exposureUnits * UNIT_WIDTH) / UNIT_WIDTH,
    ) * UNIT_WIDTH;
  const emptySlotCount = Math.max(
    0,
    Math.ceil(trackWidth / UNIT_WIDTH) - exposureUnits,
  );

  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;

    const updateWidth = () => setVisibleWidth(container.clientWidth);
    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const container = scrollRef.current;
    const position = framePositions[activeFrameIndex];
    if (!container || !position) return;

    const viewportStart = container.scrollLeft;
    const viewportEnd = viewportStart + container.clientWidth;
    let target = viewportStart;
    if (position.start < viewportStart) {
      target = position.start;
    } else if (position.end > viewportEnd) {
      target = position.end - container.clientWidth;
    }

    if (target !== viewportStart) {
      container.scrollTo({ left: target, behavior: "smooth" });
    }
  }, [activeFrameIndex, framePositions]);

  const selectFrameAtPosition = (position: number) => {
    let exposurePosition = Math.floor(position / UNIT_WIDTH);
    let exposureOffset = 0;
    for (let index = 0; index < frames.length; index += 1) {
      exposureOffset += frames[index].duration;
      if (exposurePosition < exposureOffset) {
        onSelectFrame(index);
        return;
      }
    }
    onSelectFrame(frames.length - 1);
  };

  const scrub = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    selectFrameAtPosition(
      Math.max(0, Math.min(trackWidth, event.clientX - rect.left)),
    );
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    isScrubbingRef.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    scrub(event);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (isScrubbingRef.current) scrub(event);
  };

  const handlePointerEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    isScrubbingRef.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const tickCount = Math.ceil(trackWidth / UNIT_WIDTH);

  return (
    <div className="w-full min-w-0 px-3 pt-2">
      <div
        ref={scrollRef}
        className="w-full overflow-x-auto overflow-y-hidden rounded-lg border border-line bg-surface"
        style={{ scrollbarWidth: "thin" }}
      >
        <div style={{ width: trackWidth }}>
          <div
            role="slider"
            aria-label="Posição na linha do tempo"
            aria-valuemin={1}
            aria-valuemax={frames.length}
            aria-valuenow={activeFrameIndex + 1}
            aria-valuetext={`Quadro ${activeFrameIndex + 1}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onLostPointerCapture={() => {
              isScrubbingRef.current = false;
            }}
            className="relative h-8 cursor-col-resize touch-none select-none border-b border-line bg-surface"
          >
            {Array.from({ length: tickCount + 1 }, (_, tick) => {
              const isSecond = tick % fps === 0;
              const label = isSecond
                ? `${tick / fps} s`
                : `${tick + 1}`;

              return (
                <span
                  key={tick}
                  className={`absolute top-0 h-full ${
                    isSecond ? "text-accent" : "text-muted"
                  }`}
                  style={{ left: tick * UNIT_WIDTH }}
                >
                  <span className="absolute left-1 top-1 whitespace-nowrap text-[10px] font-medium tabular-nums">
                    {label}
                  </span>
                  <span
                    className={`absolute bottom-0 left-0 ${
                      isSecond
                        ? "h-5 w-px bg-accent"
                        : "h-2 w-px bg-line"
                    }`}
                  />
                </span>
              );
            })}
          </div>

          <div
            role="group"
            aria-label="Quadros"
            className="relative h-[96px] bg-surface-2/40"
          >
            {frames.map((frame, index) => (
              <div
                key={frame.id}
                className="absolute top-0"
                style={{ left: framePositions[index].start }}
              >
                <FrameCard
                  frame={frame}
                  index={index}
                  isCurrent={index === activeFrameIndex}
                  unitWidth={UNIT_WIDTH}
                  onSelectFrame={onSelectFrame}
                />
              </div>
            ))}
            {Array.from({ length: emptySlotCount }, (_, index) => (
              <div
                key={`empty-${index}`}
                aria-hidden="true"
                className="absolute top-1 h-[88px] border border-dashed border-line/60 bg-surface/30"
                style={{
                  left:
                    exposureUnits * UNIT_WIDTH +
                    index * UNIT_WIDTH,
                  width: UNIT_WIDTH,
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}