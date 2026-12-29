import { useRef, useState, useSyncExternalStore } from "react";
import { FlipHorizontal2, Grid3x3, Maximize, Minus, Plus, RotateCcw } from "lucide-react";
import type { useCanvasEngine } from "../../canvas/useCanvasEngine";
import { useCloseOnOutside } from "../../../components/ui/useCloseOnOutside";
import { useWorkspaceStore } from "../../../stores/useWorkspaceStore";
import "./camera.css";

const button = "flex h-7 min-w-7 items-center justify-center gap-1 rounded-md px-1.5 text-[11px] hover:text-accent [&>svg]:size-3.5";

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
  const divider = <span className="mx-1 h-6 w-px bg-current opacity-15" />;

  return (
    <div role="toolbar" aria-label="Câmera" className="absolute bottom-full right-3 z-20 mb-4 flex items-center gap-1 rounded-2xl border border-line bg-surface p-1 text-fg shadow-lg">
      <button type="button" className={button} onClick={engine.zoomOut} aria-label="Reduzir zoom"><Minus size={16} /></button>
      <button type="button" ref={zoomButtonRef} className={button} onClick={() => togglePopover("zoom")} aria-expanded={presets}>{Math.round(zoom)}%</button>
      {presets && (
        <div ref={zoomMenuRef} className="absolute bottom-full left-2 mb-2 flex rounded-xl border border-line bg-surface p-1 shadow-lg">
          {[50, 100, 200].map((p) => (
            <button key={p} type="button" className={button} data-hint={p === 100 ? "Tamanho real" : undefined} data-shortcut={p === 100 ? "Ctrl+1" : undefined} onClick={() => { camera.setPercent(p); togglePopover("zoom"); }}>{p}%</button>
          ))}
        </div>
      )}
      <button type="button" className={button} onClick={engine.zoomIn} aria-label="Aumentar zoom"><Plus size={16} /></button>
      {divider}
      <button type="button" className={`${button} ${rotation ? "text-accent" : ""}`} onClick={camera.resetRotation} aria-label="Zerar rotação" data-hint="Zerar rotação · para girar" data-shortcut="Shift+Espaço+arrastar"><RotateCcw size={16} />{rotation}°</button>
      <button type="button" className={`${button} ${flipped ? "text-accent" : ""}`} onClick={camera.toggleFlip} aria-pressed={flipped} aria-label="Espelhar visualização" data-hint="Espelhar visualização" data-shortcut="Shift+H"><FlipHorizontal2 size={16} /></button>
      <button type="button" className={button} onClick={engine.resetView} aria-label="Ajustar à tela" data-hint="Ajustar à tela" data-shortcut="Ctrl+0"><Maximize size={16} /></button>
      {divider}
      <button type="button" className={`${button} ${guide ? "text-accent" : ""}`} onClick={cycleGuide} aria-pressed={guide > 0} title="Guias: desligado, terços, grade"><Grid3x3 size={16} /></button>
    </div>
  );
}
