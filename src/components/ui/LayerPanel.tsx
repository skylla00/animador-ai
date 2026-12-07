import HoverPopover from "./HoverPopover";
import { useProjectStore } from "../../stores/useProjectStore";

const buttonStyle = {
  minWidth: 28,
  minHeight: 28,
  border: "1px solid #414247",
  borderRadius: 6,
  background: "#292a2e",
  color: "#c8c9ce",
  cursor: "pointer",
};

export default function LayerPanel() {
  const layers = useProjectStore((state) => state.layers);
  const activeLayerId = useProjectStore((state) => state.activeLayerId);
  const addLayer = useProjectStore((state) => state.addLayer);
  const removeLayer = useProjectStore((state) => state.removeLayer);
  const setActiveLayer = useProjectStore((state) => state.setActiveLayer);
  const toggleLayerVisibility = useProjectStore(
    (state) => state.toggleLayerVisibility,
  );
  const moveLayer = useProjectStore((state) => state.moveLayer);
  const topToBottomLayers = [...layers].reverse();

  return (
    <HoverPopover
      id="layers"
      trigger={
        <button
          type="button"
          aria-label="Camadas"
          title="Camadas"
          style={{
            display: "inline-flex",
            width: 38,
            height: 38,
            alignItems: "center",
            justifyContent: "center",
            border: "1px solid #48494e",
            borderRadius: 8,
            background: "#303136",
            color: "#c8c9ce",
            cursor: "pointer",
          }}
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            width={18}
            height={18}
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.8}
          >
            <path d="m12 3 9 5-9 5-9-5 9-5Z" />
            <path d="m3 12 9 5 9-5M3 16l9 5 9-5" />
          </svg>
        </button>
      }
    >
      <div
        role="dialog"
        aria-label="Camadas"
        style={{
          display: "flex",
          width: 320,
          maxHeight: "min(70dvh, 600px)",
          flexDirection: "column",
          gap: 12,
          overflowY: "auto",
        }}
      >
        <button
          type="button"
          onClick={addLayer}
          style={{
            ...buttonStyle,
            minHeight: 36,
            background: "#383a40",
            fontWeight: 600,
          }}
        >
          + Nova Camada
        </button>
        <ul
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 6,
            margin: 0,
            padding: 0,
            listStyle: "none",
          }}
        >
          {topToBottomLayers.map((layer, index) => (
            <li
              key={layer.id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 4,
                padding: 4,
                border: `1px solid ${
                  activeLayerId === layer.id ? "#8b8dff" : "#414247"
                }`,
                borderRadius: 8,
                background: activeLayerId === layer.id ? "#363743" : "#25262a",
              }}
            >
              <button
                type="button"
                onClick={() => setActiveLayer(layer.id)}
                aria-pressed={activeLayerId === layer.id}
                style={{
                  minWidth: 0,
                  flex: 1,
                  padding: "6px 4px",
                  overflow: "hidden",
                  border: 0,
                  background: "transparent",
                  color: layer.visible ? "#f5f5f7" : "#85868c",
                  textAlign: "left",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  cursor: "pointer",
                }}
              >
                {layer.name}
              </button>
              <button
                type="button"
                aria-label={`${layer.visible ? "Ocultar" : "Mostrar"} ${layer.name}`}
                aria-pressed={layer.visible}
                title={layer.visible ? "Ocultar camada" : "Mostrar camada"}
                onClick={() => toggleLayerVisibility(layer.id)}
                style={buttonStyle}
              >
                {layer.visible ? "◉" : "○"}
              </button>
              <button
                type="button"
                aria-label={`Mover ${layer.name} para cima`}
                title="Mover para cima"
                disabled={index === 0}
                onClick={() => moveLayer(layer.id, "up")}
                style={{
                  ...buttonStyle,
                  opacity: index === 0 ? 0.45 : 1,
                  cursor: index === 0 ? "not-allowed" : "pointer",
                }}
              >
                ↑
              </button>
              <button
                type="button"
                aria-label={`Mover ${layer.name} para baixo`}
                title="Mover para baixo"
                disabled={index === topToBottomLayers.length - 1}
                onClick={() => moveLayer(layer.id, "down")}
                style={{
                  ...buttonStyle,
                  opacity: index === topToBottomLayers.length - 1 ? 0.45 : 1,
                  cursor:
                    index === topToBottomLayers.length - 1
                      ? "not-allowed"
                      : "pointer",
                }}
              >
                ↓
              </button>
              <button
                type="button"
                aria-label={`Excluir ${layer.name}`}
                title="Excluir camada"
                disabled={layers.length <= 1}
                onClick={() => removeLayer(layer.id)}
                style={{
                  ...buttonStyle,
                  color: "#f08c8c",
                  opacity: layers.length <= 1 ? 0.45 : 1,
                  cursor: layers.length <= 1 ? "not-allowed" : "pointer",
                }}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      </div>
    </HoverPopover>
  );
}
