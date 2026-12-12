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
import ToolButton, { TOOL_ICON_PROPS } from "../../../components/ui/ToolButton";
import { deleteLayerThumbnails } from "../../animating/frameThumbnails";
import { useProjectStore } from "../../../stores/useProjectStore";

interface LayersToolProps {
  mergeLayerDown: (layerId?: string) => void;
}

export default function LayersTool({ mergeLayerDown }: LayersToolProps) {
  const layers = useProjectStore((state) => state.layers);
  const activeLayerId = useProjectStore((state) => state.activeLayerId);
  const addLayer = useProjectStore((state) => state.addLayer);
  const removeLayer = useProjectStore((state) => state.removeLayer);
  const setActiveLayer = useProjectStore((state) => state.setActiveLayer);
  const toggleLayerVisibility = useProjectStore(
    (state) => state.toggleLayerVisibility,
  );
  const moveLayer = useProjectStore((state) => state.moveLayer);
  const setLayerOpacity = useProjectStore((state) => state.setLayerOpacity);
  const toggleLayerAlphaLock = useProjectStore(
    (state) => state.toggleLayerAlphaLock,
  );
  const activeLayer = layers.find(({ id }) => id === activeLayerId);
  const activeLayerIndex = layers.findIndex(({ id }) => id === activeLayerId);
  const topToBottomLayers = [...layers].reverse();

  return (
    <Popover
      id="layers"
      trigger={
        <ToolButton
          icon={<Layers {...TOOL_ICON_PROPS} />}
          label="Camadas"
          aria-haspopup="dialog"
        />
      }
    >
      <div
        role="dialog"
        aria-label="Camadas"
        className="flex max-h-[min(70dvh,600px)] w-80 flex-col gap-3 overflow-y-auto"
      >
        <button
          type="button"
          onClick={addLayer}
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line bg-surface-2 font-medium transition-colors hover:bg-hover"
        >
          <Plus size={16} />
          Nova Camada
        </button>
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {topToBottomLayers.map((layer, index) => {
            const isLayerActive = activeLayerId === layer.id;
            return (
              <li
                key={layer.id}
                className={`flex items-center gap-1 rounded-lg border p-1 ${
                  isLayerActive
                    ? "border-accent/50 bg-accent-soft"
                    : "border-line bg-surface-2"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveLayer(layer.id)}
                  aria-pressed={isLayerActive}
                  className={`min-w-0 flex-1 truncate rounded-md px-2 py-1.5 text-left ${
                    layer.visible ? "text-fg" : "text-muted"
                  }`}
                >
                  {layer.name}
                </button>
                <MiniButton
                  aria-label={`${layer.visible ? "Ocultar" : "Mostrar"} ${layer.name}`}
                  title={layer.visible ? "Ocultar camada" : "Mostrar camada"}
                  isActive={layer.visible}
                  onClick={() => toggleLayerVisibility(layer.id)}
                >
                  {layer.visible ? <Eye size={14} /> : <EyeOff size={14} />}
                </MiniButton>
                <MiniButton
                  aria-label={`Mover ${layer.name} para cima`}
                  title="Mover para cima"
                  disabled={index === 0}
                  onClick={() => moveLayer(layer.id, "up")}
                >
                  <ArrowUp size={14} />
                </MiniButton>
                <MiniButton
                  aria-label={`Mover ${layer.name} para baixo`}
                  title="Mover para baixo"
                  disabled={index === topToBottomLayers.length - 1}
                  onClick={() => moveLayer(layer.id, "down")}
                >
                  <ArrowDown size={14} />
                </MiniButton>
                <MiniButton
                  aria-label={`Excluir ${layer.name}`}
                  title="Excluir camada"
                  isDanger
                  disabled={layers.length <= 1}
                  onClick={() => {
                    removeLayer(layer.id);
                    deleteLayerThumbnails(layer.id);
                  }}
                >
                  <Trash2 size={14} />
                </MiniButton>
              </li>
            );
          })}
        </ul>
        {activeLayer && (
          <div className="flex items-center gap-2 border-t border-line pt-3">
            <label
              htmlFor="active-layer-opacity"
              className="flex min-w-0 flex-1 items-center gap-2"
            >
              <span className="whitespace-nowrap text-muted">Opacidade</span>
              <input
                id="active-layer-opacity"
                type="range"
                min={0}
                max={100}
                value={Math.round(activeLayer.opacity * 100)}
                aria-label="Opacidade da camada ativa"
                onChange={(event) =>
                  setLayerOpacity(
                    activeLayer.id,
                    event.currentTarget.valueAsNumber / 100,
                  )
                }
                className="min-w-0 flex-1"
              />
              <span className="w-10 text-right tabular-nums">
                {Math.round(activeLayer.opacity * 100)}%
              </span>
            </label>
            <MiniButton
              aria-label="Bloqueio de Alfa (Alpha Lock)"
              title="Bloqueio de Alfa (Alpha Lock)"
              isActive={activeLayer.alphaLock}
              onClick={() => toggleLayerAlphaLock(activeLayer.id)}
            >
              <Lock size={14} />
            </MiniButton>
            <MiniButton
              aria-label="Mesclar para baixo"
              title="Mesclar com camada abaixo"
              disabled={activeLayerIndex <= 0}
              onClick={() => mergeLayerDown(activeLayer.id)}
            >
              <ArrowDownToLine size={14} />
            </MiniButton>
          </div>
        )}
      </div>
    </Popover>
  );
}
