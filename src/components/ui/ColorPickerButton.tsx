import { HexColorInput, HexColorPicker } from "react-colorful";
import { useBrushStore } from "../../stores/useBrushStore";
import HoverPopover from "./HoverPopover";

export default function ColorPickerButton() {
  const color = useBrushStore((state) => state.color);
  const setColor = useBrushStore((state) => state.setColor);

  return (
    <HoverPopover
      id="color"
      trigger={
        <button
          type="button"
          aria-label="Selecionar cor do pincel"
          aria-haspopup="dialog"
          title="Selecionar cor"
          style={{
            display: "inline-flex",
            width: 38,
            height: 38,
            alignItems: "center",
            justifyContent: "center",
            border: "1px solid #48494e",
            borderRadius: 8,
            background: "#303136",
            cursor: "pointer",
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: 20,
              height: 20,
              borderRadius: "50%",
              backgroundColor: color,
              border: "1px solid #85868b",
            }}
          />
        </button>
      }
    >
      <div
        role="dialog"
        aria-label="Seletor de cor"
        style={{ display: "grid", gap: 10 }}
      >
        <HexColorPicker color={color} onChange={setColor} />
        <HexColorInput
          color={color}
          onChange={setColor}
          prefixed
          aria-label="Código hexadecimal da cor"
          style={{
            boxSizing: "border-box",
            width: "100%",
            padding: "6px 8px",
            border: "1px solid #c8c8c8",
            borderRadius: 4,
          }}
        />
      </div>
    </HoverPopover>
  );
}
