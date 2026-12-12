import { HexColorInput, HexColorPicker } from "react-colorful";
import Popover from "../../../components/ui/Popover";
import ToolButton from "../../../components/ui/ToolButton";
import { useBrushStore } from "../../../stores/useBrushStore";

export default function ColorTool() {
  const color = useBrushStore((state) => state.color);
  const setColor = useBrushStore((state) => state.setColor);

  return (
    <Popover
      id="color"
      trigger={
        <ToolButton
          icon={
            <span
              aria-hidden="true"
              className="size-[18px] rounded-full border border-line"
              style={{ backgroundColor: color }}
            />
          }
          label="Cor"
          aria-label="Selecionar cor do pincel"
          aria-haspopup="dialog"
          title="Selecionar cor"
        />
      }
    >
      <div role="dialog" aria-label="Seletor de cor" className="grid gap-3">
        <HexColorPicker color={color} onChange={setColor} />
        <HexColorInput
          color={color}
          onChange={setColor}
          prefixed
          aria-label="Código hexadecimal da cor"
          className="w-full rounded-lg border border-line bg-surface-2 px-2.5 py-1.5 text-sm text-fg outline-none focus:border-accent"
        />
      </div>
    </Popover>
  );
}
