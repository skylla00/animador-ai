import HoverPopover from "./HoverPopover";
import { useBrushStore } from "../../stores/useBrushStore";
import type { SelectionMode } from "../../stores/useBrushStore";

interface SelectToolButtonProps {
  onFlipHorizontal?: () => void;
  onFlipVertical?: () => void;
}

const selectionModes: { mode: SelectionMode; label: string }[] = [
  { mode: "rect", label: "Retângulo" },
  { mode: "lasso", label: "Laço Livre" },
  { mode: "wand", label: "Varinha Mágica" },
];

export default function SelectToolButton({
  onFlipHorizontal,
  onFlipVertical,
}: SelectToolButtonProps) {
  const isActive = useBrushStore((state) => state.activeTool === "select");
  const setActiveTool = useBrushStore((state) => state.setActiveTool);
  const selectionMode = useBrushStore((state) => state.selectionMode);
  const setSelectionMode = useBrushStore((state) => state.setSelectionMode);
  const fillTolerance = useBrushStore((state) => state.fillTolerance);
  const setFillTolerance = useBrushStore((state) => state.setFillTolerance);
  const activeModeLabel =
    selectionModes.find(({ mode }) => mode === selectionMode)?.label ??
    "Retângulo";

  return (
    <HoverPopover
      id="select"
      trigger={
        <button
          type="button"
          aria-label={`Seleção: ${activeModeLabel}`}
          aria-pressed={isActive}
          title={`Seleção: ${activeModeLabel}`}
          onClick={() => setActiveTool("select")}
          style={{
            display: "inline-flex",
            width: 38,
            height: 38,
            alignItems: "center",
            justifyContent: "center",
            border: "1px solid",
            borderColor: isActive ? "#7c9cff" : "#48494e",
            borderRadius: 8,
            background: isActive ? "#39445f" : "#303136",
            color: isActive ? "#ffffff" : "#c8c9ce",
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
            {selectionMode === "rect" ? (
              <>
                <path d="M4 4h16v16H4z" strokeDasharray="3 2" />
                <path d="M8 8h8v8H8z" />
              </>
            ) : selectionMode === "lasso" ? (
              <path
                d="M5 6c3-3 5 1 8 0s6-1 6 3-3 4-2 7-5 5-8 2-6-1-5-5"
                strokeDasharray="2 1.5"
              />
            ) : (
              <>
                <path d="m7 17 9-9m-6 7 3 3m2-13 .7 2.3L18 8l-2.3.7L15 11l-.7-2.3L12 8l2.3-.7L15 5Z" />
                <path d="m5 5 .4 1.3L7 7l-1.6.5L5 9l-.4-1.5L3 7l1.6-.7L5 5Z" />
              </>
            )}
          </svg>
        </button>
      }
    >
      <div
        aria-label="Modos de seleção"
        style={{ display: "grid", gap: 4, minWidth: 140 }}
      >
        {selectionModes.map(({ mode, label }) => {
          const isSelected = selectionMode === mode;
          return (
            <button
              key={mode}
              type="button"
              aria-pressed={isSelected}
              onClick={() => {
                setSelectionMode(mode);
                setActiveTool("select");
              }}
              style={{
                padding: "6px 8px",
                border: "1px solid",
                borderColor: isSelected ? "#7c9cff" : "#d1d1d1",
                borderRadius: 4,
                background: isSelected ? "#e8edff" : "#ffffff",
                color: "#222222",
                textAlign: "left",
                cursor: "pointer",
              }}
            >
              {label}
            </button>
          );
        })}
      </div>
      {selectionMode === "wand" && (
        <label
          style={{
            display: "grid",
            gridTemplateColumns: "auto 100px 28px",
            alignItems: "center",
            gap: 6,
            marginTop: 8,
            color: "#222222",
            whiteSpace: "nowrap",
          }}
        >
          Tolerância
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={fillTolerance}
            aria-label="Tolerância da Varinha Mágica"
            onChange={(event) =>
              setFillTolerance(Number(event.currentTarget.value))
            }
          />
          <output style={{ textAlign: "right" }}>{fillTolerance}</output>
        </label>
      )}
      <section
        aria-label="Transformar"
        style={{
          display: "grid",
          gap: 6,
          marginTop: 10,
          borderTop: "1px solid #d1d1d1",
          paddingTop: 8,
          color: "#222222",
        }}
      >
        <strong style={{ fontSize: 12 }}>Transformar</strong>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>
          <button
            type="button"
            aria-label="Espelhar Horizontal"
            onClick={onFlipHorizontal}
            disabled={!onFlipHorizontal}
            style={{
              padding: "6px 8px",
              border: "1px solid #d1d1d1",
              borderRadius: 4,
              background: "#ffffff",
              color: "#222222",
              cursor: onFlipHorizontal ? "pointer" : "not-allowed",
            }}
          >
            Espelhar H
          </button>
          <button
            type="button"
            aria-label="Espelhar Vertical"
            onClick={onFlipVertical}
            disabled={!onFlipVertical}
            style={{
              padding: "6px 8px",
              border: "1px solid #d1d1d1",
              borderRadius: 4,
              background: "#ffffff",
              color: "#222222",
              cursor: onFlipVertical ? "pointer" : "not-allowed",
            }}
          >
            Espelhar V
          </button>
        </div>
      </section>
    </HoverPopover>
  );
}
