import { useSyncExternalStore } from "react";
import { RotateCcw } from "lucide-react";
import type { useCanvasEngine } from "../../canvas/useCanvasEngine";
import VerticalSlider from "./VerticalSlider";

interface ZoomControlsProps {
  engine: ReturnType<typeof useCanvasEngine>;
}

export default function ZoomControls({ engine }: ZoomControlsProps) {
  const zoomPercent = useSyncExternalStore(
    engine.subscribeToZoom,
    engine.getZoomPercent,
    engine.getZoomPercent,
  );

  return (
    <>
      <VerticalSlider
        className="h-[308px] shrink"
        caption="Zoom"
        valueLabel={`${Math.round(zoomPercent)}%`}
        ariaLabel="Zoom do canvas"
        value={zoomPercent / 100}
        min={0.2}
        max={8}
        step={0.01}
        onChange={engine.setZoom}
      />
      <button
        type="button"
        onClick={engine.resetView}
        aria-label="Centralizar canvas e restaurar zoom para 100%"
        title="Centralizar canvas (100%)"
        className="pointer-events-auto mt-9 flex h-8 w-8 shrink-0 items-center justify-center text-fg hover:text-accent focus-visible:outline-2 focus-visible:outline-accent"
      >
        <RotateCcw size={20} strokeWidth={1.5} aria-hidden="true" />
      </button>
    </>
  );
}
