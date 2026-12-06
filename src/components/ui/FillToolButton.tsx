import HoverPopover from "./HoverPopover";
import { useBrushStore } from "../../stores/useBrushStore";

export default function FillToolButton() {
  const isActive = useBrushStore((state) => state.activeTool === "fill");
  const setActiveTool = useBrushStore((state) => state.setActiveTool);
  const fillTolerance = useBrushStore((state) => state.fillTolerance);
  const setFillTolerance = useBrushStore((state) => state.setFillTolerance);

  return (
    <HoverPopover
      id="fill"
      trigger={
        <button
          type="button"
          aria-label="Balde de Tinta"
          aria-pressed={isActive}
          title="Balde de Tinta"
          onClick={() => setActiveTool("fill")}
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
            <path d="M4 13 13 4l7 7-9 9H7l-3-3v-4Z" />
            <path d="m9 8 7 7M14 20h6" />
          </svg>
        </button>
      }
    >
      <label
        style={{
          display: "grid",
          gridTemplateColumns: "140px 32px",
          alignItems: "center",
          gap: 8,
          color: "#222222",
          whiteSpace: "nowrap",
        }}
      >
        <input
          type="range"
          min={0}
          max={100}
          value={fillTolerance}
          aria-label="Tolerância do Balde de Tinta"
          onChange={(event) =>
            setFillTolerance(Number(event.currentTarget.value))
          }
        />
        <output style={{ textAlign: "right" }}>{fillTolerance}</output>
      </label>
    </HoverPopover>
  );
}
