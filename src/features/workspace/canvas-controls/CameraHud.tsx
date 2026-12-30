import { useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import type { HTMLMotionProps } from "motion/react";
import { FlipHorizontal, Grid3x3, Maximize, Minus, Plus, RotateCcw, RotateCw } from "lucide-react";
import type { useCanvasEngine } from "../../canvas/useCanvasEngine";
import { useCloseOnOutside } from "../../../components/ui/useCloseOnOutside";
import { useWorkspaceStore } from "../../../stores/useWorkspaceStore";
import "./camera.css";

const button = "flex h-7 min-w-7 items-center justify-center gap-1 rounded-md px-1.5 text-[11px] hover:text-accent [&>svg]:size-3.5";

const spring = { type: "spring", stiffness: 500, damping: 28 } as const;
const menuMotion = {
  initial: { opacity: 0, y: 10, scale: 0.85 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: 6, scale: 0.92, transition: { duration: 0.12 } },
  transition: spring,
  style: { originY: 1 },
};
const itemMotion = (index: number) => ({
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0, transition: { delay: index * 0.03 } },
});

function HudButton(props: HTMLMotionProps<"button">) {
  return (
    <motion.button
      type="button"
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.85 }}
      transition={spring}
      {...props}
    />
  );
}

export default function CameraHud({ engine }: { engine: ReturnType<typeof useCanvasEngine> }) {
  const { subscribeToZoom: subscribe, camera } = engine;
  const zoom = useSyncExternalStore(subscribe, engine.getZoomPercent);
  const rotation = useSyncExternalStore(subscribe, camera.getRotation);
  const flipped = useSyncExternalStore(subscribe, camera.getFlipped);
  const presets = useWorkspaceStore((state) => state.openPopoverId === "zoom");
  const togglePopover = useWorkspaceStore((state) => state.togglePopover);
  const zoomButtonRef = useRef<HTMLButtonElement>(null);
  const zoomMenuRef = useRef<HTMLDivElement>(null);
  useCloseOnOutside("zoom", zoomButtonRef, zoomMenuRef);

  const [guide, setGuide] = useState(0);
  const cycleGuide = () => {
    const next = (guide + 1) % 3;
    setGuide(next);
    const sheet = engine.wrapperRef.current;
    if (sheet) sheet.dataset.guide = ["", "thirds", "grid"][next];
  };
  const rotationMenu = useWorkspaceStore((state) => state.openPopoverId === "rotation");
  const rotationButtonRef = useRef<HTMLButtonElement>(null);
  const rotationMenuRef = useRef<HTMLDivElement>(null);
  useCloseOnOutside("rotation", rotationButtonRef, rotationMenuRef);

  const divider = <span className="mx-1 h-6 w-px bg-current opacity-15" />;

  return (
    <MotionConfig reducedMotion="user">
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={spring} role="toolbar" aria-label="Câmera" className="absolute bottom-full right-3 z-20 mb-4 flex items-center gap-1 rounded-2xl border border-line bg-surface p-1 text-fg shadow-lg">
      <HudButton className={button} onClick={engine.zoomOut} aria-label="Reduzir zoom"><Minus size={16} /></HudButton>
      <HudButton ref={zoomButtonRef} className={button} onClick={() => togglePopover("zoom")} aria-expanded={presets}>{Math.round(zoom)}%</HudButton>
      <AnimatePresence>
      {presets && (
        <motion.div {...menuMotion} ref={zoomMenuRef} className="absolute bottom-full left-2 mb-2 flex rounded-xl border border-line bg-surface p-1 shadow-lg">
          {[50, 100, 200].map((p, index) => (
            <HudButton {...itemMotion(index)} key={p} className={button} data-hint={p === 100 ? "Tamanho real" : undefined} data-shortcut={p === 100 ? "Ctrl+1" : undefined} onClick={() => { camera.setPercent(p); togglePopover("zoom"); }}>{p}%</HudButton>
          ))}
        </motion.div>
      )}
      </AnimatePresence>
      <HudButton className={button} onClick={engine.zoomIn} aria-label="Aumentar zoom"><Plus size={16} /></HudButton>
      {divider}
      <div className="relative">
        <HudButton ref={rotationButtonRef} className={`${button} ${rotation ? "text-accent" : ""}`} onClick={() => togglePopover("rotation")} aria-expanded={rotationMenu} aria-label={`Rotação: ${rotation}°`} data-hint="Girar · ou arraste com" data-shortcut="Shift+Espaço"><motion.span aria-hidden="true" animate={{ rotate: rotation }} transition={spring}><RotateCcw size={14} /></motion.span>{rotation}°</HudButton>
        <AnimatePresence>
        {rotationMenu && (
          <motion.div {...menuMotion} ref={rotationMenuRef} role="group" aria-label="Girar visualização" className="absolute bottom-full left-1/2 mb-2 flex -translate-x-1/2 whitespace-nowrap rounded-xl border border-line bg-surface p-1 shadow-lg">
            {[-90, -15, 15, 90].map((degrees, index) => (
              <HudButton {...itemMotion(index)} key={degrees} className={button} onClick={() => camera.rotateBy(degrees)} aria-label={`Girar ${Math.abs(degrees)}° no sentido ${degrees < 0 ? "anti-horário" : "horário"}`}>
                {degrees < 0 ? <RotateCcw size={14} /> : <RotateCw size={14} />}
                {Math.abs(degrees)}°
              </HudButton>
            ))}
            <HudButton className={`${button} disabled:opacity-40`} onClick={camera.resetRotation} disabled={!rotation}>Zerar</HudButton>
          </motion.div>
        )}
        </AnimatePresence>
      </div>
      <HudButton className={`${button} ${flipped ? "text-accent" : ""}`} onClick={camera.toggleFlip} aria-pressed={flipped} aria-label="Espelhar visualização" data-hint="Espelhar visualização" data-shortcut="Shift+H"><motion.span aria-hidden="true" animate={{ scaleX: flipped ? -1 : 1 }} transition={spring}><FlipHorizontal size={14} /></motion.span></HudButton>
      <HudButton className={button} onClick={engine.resetView} aria-label="Ajustar à tela" data-hint="Ajustar à tela" data-shortcut="Ctrl+0"><Maximize size={16} /></HudButton>
      {divider}
      <HudButton className={`${button} ${guide ? "text-accent" : ""}`} onClick={cycleGuide} aria-pressed={guide > 0} title="Guias: desligado, terços, grade"><motion.span aria-hidden="true" animate={{ rotate: guide * 90 }} transition={spring}><Grid3x3 size={14} /></motion.span></HudButton>
    </motion.div>
    </MotionConfig>
  );
}
