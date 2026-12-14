import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  Eye,
  EyeOff,
  Layers,
  Lock,
  Plus,
  Trash2,
} from "lucide-react";
import MiniButton from "../../../components/ui/MiniButton";
import Popover from "../../../components/ui/Popover";
import Slider from "../../../components/ui/Slider";
import ToolButton, { TOOL_ICON_PROPS } from "../../../components/ui/ToolButton";
import {
  captureLiveLayerThumbnails,
  LAYER_CANVAS_UPDATED_EVENT,
} from "../../animating/frameThumbnails";
import { useProjectStore } from "../../../stores/useProjectStore";

interface LayersToolProps {
  mergeLayerDown: (layerId?: string) => void;
  onRemoveLayer: (layerId: string) => void;
}

export default function LayersTool({
  mergeLayerDown,
  onRemoveLayer,
}: LayersToolProps) {
  const layers = useProjectStore((state) => state.layers);
  const canvasWidth = useProjectStore((state) => state.canvasWidth);
  const canvasHeight = useProjectStore((state) => state.canvasHeight);
  const activeLayerId = useProjectStore((state) => state.activeLayerId);
  const addLayer = useProjectStore((state) => state.addLayer);
  const setLayerName = useProjectStore((state) => state.setLayerName);
  const setActiveLayer = useProjectStore((state) => state.setActiveLayer);
  const toggleLayerVisibility = useProjectStore(
    (state) => state.toggleLayerVisibility,
  );
  const moveLayer = useProjectStore((state) => state.moveLayer);
  const setLayerOpacity = useProjectStore((state) => state.setLayerOpacity);
  const toggleLayerAlphaLock = useProjectStore(
    (state) => state.toggleLayerAlphaLock,
  );
  const [isOpen, setIsOpen] = useState(false);
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});
  const [editingLayerId, setEditingLayerId] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const cancelEditBlurRef = useRef(false);
  const activeLayer = layers.find(({ id }) => id === activeLayerId);
  const activeLayerIndex = layers.findIndex(({ id }) => id === activeLayerId);
  const topToBottomLayers = [...layers].reverse();
  const layerIds = layers.map(({ id }) => id).join("|");

  const refreshThumbnails = useCallback(() => {
    setThumbnails(
      captureLiveLayerThumbnails(useProjectStore.getState().layers),
    );
  }, []);

  const handleOpen = useCallback(() => {
    setIsOpen(true);
  }, []);

  const handleClose = useCallback(() => {
    setIsOpen(false);
    setThumbnails({});
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    window.addEventListener(LAYER_CANVAS_UPDATED_EVENT, refreshThumbnails);
    return () =>
      window.removeEventListener(
        LAYER_CANVAS_UPDATED_EVENT,
        refreshThumbnails,
      );
  }, [isOpen, refreshThumbnails]);

  useEffect(() => {
    if (isOpen) refreshThumbnails();
  }, [isOpen, layerIds, refreshThumbnails]);

  useEffect(() => {
    if (editingLayerId) inputRef.current?.focus();
  }, [editingLayerId]);

  const beginRename = (layerId: string, name: string) => {
    setActiveLayer(layerId);
    setNameDraft(name);
    setEditingLayerId(layerId);
  };

  const commitRename = (layerId: string, name: string) => {
    setLayerName(layerId, name);
    setEditingLayerId(null);
  };

  return (
    <Popover
      id="layers"
      onOpen={handleOpen}
      onClose={handleClose}
      trigger={(isVisible) => (
        <ToolButton
          icon={<Layers {...TOOL_ICON_PROPS} />}
          label="Camadas"
          aria-haspopup="dialog"
          title={isVisible ? "" : "Camadas"}
        />
      )}
    >
      <div
        role="dialog"
        aria-label="Camadas"
        className="flex max-h-[min(70dvh,600px)] w-80 flex-col gap-3 overflow-y-auto scroll-smooth"
      >
        <button
          type="button"
          onClick={addLayer}
          className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-line bg-surface-2 font-medium transition-colors hover:bg-hover"
        >
          <Plus size={16} />
          Nova Camada
        </button>
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {topToBottomLayers.map((layer, index) => {
            const isLayerActive = activeLayerId === layer.id;
            const isEditing = editingLayerId === layer.id;

            return (
              <li
                key={layer.id}
                className={`relative flex min-w-0 items-center gap-2 rounded-lg border p-1.5 ${
                  isLayerActive
                    ? "border-accent/50 bg-accent-soft"
                    : "border-line bg-surface-2"
                }`}
              >
                <button
                  type="button"
                  aria-label={`Selecionar ${layer.name}`}
                  aria-pressed={isLayerActive}
                  onClick={() => setActiveLayer(layer.id)}
                  className="absolute inset-0 z-0 cursor-pointer appearance-none rounded-lg border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-accent"
                />
                <div className="relative z-10 flex min-w-0 flex-1 items-center gap-2 pointer-events-none">
                  <div
                    className="w-20 shrink-0 overflow-hidden rounded-md border border-line bg-white"
                    style={{ aspectRatio: `${canvasWidth} / ${canvasHeight}` }}
                  >
                    {thumbnails[layer.id] && (
                      <img
                        src={thumbnails[layer.id]}
                        alt=""
                        aria-hidden="true"
                        className="block size-full object-contain"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    {isEditing ? (
                      <input
                        ref={inputRef}
                        value={nameDraft}
                        aria-label={`Renomear ${layer.name}`}
                        onChange={(event) => setNameDraft(event.currentTarget.value)}
                        onClick={(event) => event.stopPropagation()}
                        onBlur={(event) => {
                          if (cancelEditBlurRef.current) {
                            cancelEditBlurRef.current = false;
                            return;
                          }
                          commitRename(layer.id, event.currentTarget.value);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault();
                            commitRename(layer.id, event.currentTarget.value);
                          } else if (event.key === "Escape") {
                            event.preventDefault();
                            event.stopPropagation();
                            cancelEditBlurRef.current = true;
                            event.currentTarget.blur();
                            setEditingLayerId(null);
                          }
                        }}
                        className="pointer-events-auto h-7 w-full rounded-md border border-accent bg-surface px-2 text-sm text-fg outline-none"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setActiveLayer(layer.id)}
                        onDoubleClick={(event) => {
                          event.preventDefault();
                          beginRename(layer.id, layer.name);
                        }}
                        aria-pressed={isLayerActive}
                        className={`pointer-events-auto block h-7 w-full truncate rounded-md px-2 text-left text-sm font-medium ${
                          layer.visible ? "text-fg" : "text-muted"
                        }`}
                      >
                        {layer.name}
                      </button>
                    )}
                    <div className="mt-1 flex items-center gap-1">
                      <MiniButton
                        aria-label={`${layer.visible ? "Ocultar" : "Mostrar"} ${layer.name}`}
                        title={layer.visible ? "Ocultar camada" : "Mostrar camada"}
                        isActive={layer.visible}
                        className="pointer-events-auto"
                        onClick={() => toggleLayerVisibility(layer.id)}
                      >
                        {layer.visible ? <Eye size={14} /> : <EyeOff size={14} />}
                      </MiniButton>
                      <MiniButton
                        aria-label={`Mover ${layer.name} para cima`}
                        title="Mover para cima"
                        disabled={index === 0}
                        className="pointer-events-auto"
                        onClick={() => moveLayer(layer.id, "up")}
                      >
                        <ArrowUp size={14} />
                      </MiniButton>
                      <MiniButton
                        aria-label={`Mover ${layer.name} para baixo`}
                        title="Mover para baixo"
                        disabled={index === topToBottomLayers.length - 1}
                        className="pointer-events-auto"
                        onClick={() => moveLayer(layer.id, "down")}
                      >
                        <ArrowDown size={14} />
                      </MiniButton>
                      <MiniButton
                        aria-label={`Excluir ${layer.name}`}
                        title="Excluir camada"
                        isDanger
                        disabled={layers.length <= 1}
                        className="pointer-events-auto"
                        onClick={() => onRemoveLayer(layer.id)}
                      >
                        <Trash2 size={14} />
                      </MiniButton>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        {activeLayer && (
          <div className="flex shrink-0 flex-col gap-3 border-t border-line pt-3">
            <Slider
              label="Opacidade"
              min={0}
              max={100}
              value={Math.round(activeLayer.opacity * 100)}
              unit="%"
              ariaLabel="Opacidade da camada ativa"
              onChange={(value) => setLayerOpacity(activeLayer.id, value / 100)}
            />
            <div className="flex items-center gap-2">
              <MiniButton
                aria-label="Bloqueio de Alfa (Alpha Lock)"
                title="Bloqueio de Alfa (Alpha Lock)"
                isActive={activeLayer.alphaLock}
                className="h-8 px-2"
                onClick={() => toggleLayerAlphaLock(activeLayer.id)}
              >
                <Lock size={14} />
                Alpha Lock
              </MiniButton>
              <MiniButton
                aria-label="Mesclar para baixo"
                title="Mesclar com camada abaixo"
                disabled={activeLayerIndex <= 0}
                className="ml-auto h-8 px-2"
                onClick={() => mergeLayerDown(activeLayer.id)}
              >
                <ArrowDownToLine size={14} />
                Mesclar para baixo
              </MiniButton>
            </div>
          </div>
        )}
      </div>
    </Popover>
  );
}
