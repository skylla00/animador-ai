import { useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Slider from "../../../components/ui/Slider";
import { useCloseOnOutside } from "../../../components/ui/useCloseOnOutside";
import { useBrushStore } from "../../../stores/useBrushStore";
import { useWorkspaceStore } from "../../../stores/useWorkspaceStore";

export default function BrushPill() {
  const open = useWorkspaceStore((state) => state.openPopoverId === "pill");
  const togglePopover = useWorkspaceStore((state) => state.togglePopover);
  const ref = useRef<HTMLDivElement>(null);
  useCloseOnOutside("pill", ref);
  const reduceMotion = useReducedMotion();
  const s = useBrushStore();
  const eraser = s.activeTool === "eraser";
  const size = eraser ? s.eraserSize : s.brushSize;
  const opacity = eraser ? s.eraserOpacity : s.brushOpacities[s.activeBrushId];
  const sliders = [
    { label: "Tamanho", value: size, min: 1, max: 64, unit: "px", set: eraser ? s.setEraserSize : s.setBrushSize },
    { label: "Opacidade", value: opacity, min: 0, max: 100, unit: "%", set: eraser ? s.setEraserOpacity : s.setBrushOpacity },
    ...(eraser ? [] : [{ label: "Suavização", value: s.brushStabilizations[s.activeBrushId], min: 0, max: 95, unit: "%", set: s.setBrushStabilization }]),
  ];
  const dot = Math.min(20, Math.max(6, size));

  // Estado fechado: levemente menor e deslocado em direção ao botão.
  const hidden = reduceMotion
    ? { opacity: 0 }
    : { opacity: 0, scale: 0.85, x: -14, filter: "blur(6px)" };

  return (
    <div ref={ref} className="absolute left-4 top-1/2 z-20 -translate-y-1/2 text-fg">
      <motion.button type="button" whileTap={{ scale: 0.94 }} onClick={() => togglePopover("pill")} aria-expanded={open} aria-label="Ajustes do pincel" className="flex w-11 flex-col items-center gap-1 rounded-xl border border-line bg-surface py-2 text-[11px] shadow-lg">
        <span className="flex h-5 items-center"><span className="rounded-full bg-current" style={{ width: dot, height: dot }} /></span>
        {Math.round(size)} px
        <span className="mt-2 h-5 w-5 rounded-full bg-current" style={{ opacity: opacity / 100 }} />
        {Math.round(opacity)}%
      </motion.button>

      <div className="absolute left-full top-1/2 ml-3 -translate-y-1/2">
        <AnimatePresence>
          {open && (
            <motion.div
              role="dialog"
              aria-label={eraser ? "Ajustes da borracha" : "Ajustes do pincel"}
              initial={hidden}
              animate={{ opacity: 1, scale: 1, x: 0, filter: "blur(0px)" }}
              exit={{ ...hidden, transition: { duration: 0.14, ease: "easeIn" } }}
              transition={{ type: "spring", stiffness: 420, damping: 30 }}
              style={{ transformOrigin: "left center" }}
              className="grid w-60 gap-3.5 rounded-2xl border border-line bg-surface p-4 shadow-[0_12px_32px_rgb(0_0_0/0.16)]"
            >
              {sliders.map((slider) => (
                <Slider
                  key={slider.label}
                  label={slider.label}
                  value={slider.value}
                  min={slider.min}
                  max={slider.max}
                  unit={slider.unit}
                  ariaLabel={slider.label}
                  onChange={slider.set}
                />
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}