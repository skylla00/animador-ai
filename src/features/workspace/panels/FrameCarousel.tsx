import { useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { useProjectStore } from "../../../stores/useProjectStore";
import FrameCard from "./FrameCard";
import TimelineRuler from "./TimelineRuler";
import { CARD_GAP, CARD_HEIGHT, UNIT_WIDTH, sumDurations } from "./timeline";

interface FrameCarouselProps {
  onSelectFrame: (index: number) => void;
}

export default function FrameCarousel({ onSelectFrame }: FrameCarouselProps) {
  const frames = useProjectStore((state) => state.frames);
  const activeFrameIndex = useProjectStore((state) => state.activeFrameIndex);
  const fps = useProjectStore((state) => state.fps);
    const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;

    const handleWheel = (event: WheelEvent) => {
      if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      event.preventDefault();
      container.scrollLeft += event.deltaY;
    };

    container.addEventListener("wheel", handleWheel, { passive: false });
    return () => container.removeEventListener("wheel", handleWheel);
  }, []);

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

  const exposureUnits = sumDurations(frames);
  // Sobra espaço vazio à direita, com pelo menos 2 s de régua.
  const trackWidth =
    Math.max(
      Math.ceil(visibleWidth / UNIT_WIDTH),
      Math.ceil(fps * 2),
      exposureUnits + 12,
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
    <div className="w-full min-w-0 overflow-hidden rounded-xl border border-line bg-hover">
      <div
        ref={scrollRef}
        className="mx-3 overflow-x-auto overflow-y-hidden pb-1.5"
        style={{ scrollbarWidth: "thin" }}
      >
        <div style={{ width: trackWidth }}>
          <TimelineRuler
            tickCount={tickCount}
            fps={fps}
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
          />

          <div role="group" aria-label="Quadros" className="relative h-[82px]">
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
                  width={frame.duration * UNIT_WIDTH - CARD_GAP}
                  onSelectFrame={onSelectFrame}
                />
              </div>
            ))}
            {Array.from({ length: emptySlotCount }, (_, index) => (
              <div
                key={`empty-${index}`}
                aria-hidden="true"
                className="absolute top-0 rounded-md border border-dashed border-line"
                style={{
                  left: exposureUnits * UNIT_WIDTH + index * UNIT_WIDTH,
                  width: UNIT_WIDTH - CARD_GAP,
                  height: CARD_HEIGHT,
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
