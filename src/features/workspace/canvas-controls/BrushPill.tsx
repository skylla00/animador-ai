import { useState } from "react";
import { useBrushStore } from "../../../stores/useBrushStore";

export default function BrushPill() {
  const [open, setOpen] = useState(false);
  const s = useBrushStore();
  const eraser = s.activeTool === "eraser";
  const size = eraser ? s.eraserSize : s.brushSize;
  const opacity = eraser ? s.eraserOpacity : s.brushOpacities[s.activeBrushId];
  const sliders = [
    { label: "Tamanho", value: size, min: 1, max: 64, unit: " px", set: eraser ? s.setEraserSize : s.setBrushSize },
    { label: "Opacidade", value: opacity, min: 0, max: 100, unit: "%", set: eraser ? s.setEraserOpacity : s.setBrushOpacity },
    ...(eraser ? [] : [{ label: "Suavização", value: s.brushStabilizations[s.activeBrushId], min: 0, max: 95, unit: "%", set: s.setBrushStabilization }]),
  ];
  const dot = Math.min(20, Math.max(6, size));

  return (
    <div className="absolute left-4 top-1/2 z-20 -translate-y-1/2 text-fg" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Ajustes do pincel" className="flex w-11 flex-col items-center gap-1 rounded-xl border border-line bg-surface py-2 text-[11px] shadow-lg">
        <span className="flex h-5 items-center"><span className="rounded-full bg-current" style={{ width: dot, height: dot }} /></span>
        {Math.round(size)} px
        <span className="mt-2 h-5 w-5 rounded-full bg-current" style={{ opacity: opacity / 100 }} />
        {Math.round(opacity)}%
      </button>
      {open && (
        <div className="absolute left-full top-1/2 ml-3 flex w-52 -translate-y-1/2 flex-col gap-3 rounded-2xl border border-line bg-surface p-3 text-xs shadow-lg">
          {sliders.map((slider) => (
            <label key={slider.label} className="flex flex-col gap-1">
              <span className="flex justify-between">{slider.label}<span>{Math.round(slider.value)}{slider.unit}</span></span>
              <input type="range" min={slider.min} max={slider.max} value={slider.value} onChange={(e) => slider.set(Number(e.target.value))} />
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
