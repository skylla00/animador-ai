import {
  FlipHorizontal2,
  FlipVertical2,
  Lasso,
  SquareDashed,
  WandSparkles,
} from "lucide-react";
import MiniButton from "../../../components/ui/MiniButton";
import Popover from "../../../components/ui/Popover";
import ToolButton, { TOOL_ICON_PROPS } from "../../../components/ui/ToolButton";
import { useBrushStore } from "../../../stores/useBrushStore";
import type { SelectionMode } from "../../../stores/useBrushStore";

interface SelectToolProps {
  onFlipHorizontal?: () => void;
  onFlipVertical?: () => void;
}

const selectionModes: { mode: SelectionMode; label: string }[] = [
  { mode: "rect", label: "Retângulo" },
  { mode: "lasso", label: "Laço Livre" },
  { mode: "wand", label: "Varinha Mágica" },
];

export default function SelectTool({
  onFlipHorizontal,
  onFlipVertical,
}: SelectToolProps) {
  const isActive = useBrushStore((state) => state.activeTool === "select");
  const setActiveTool = useBrushStore((state) => state.setActiveTool);
  const selectionMode = useBrushStore((state) => state.selectionMode);
  const setSelectionMode = useBrushStore((state) => state.setSelectionMode);
  const fillTolerance = useBrushStore((state) => state.fillTolerance);
  const setFillTolerance = useBrushStore((state) => state.setFillTolerance);
  const activeModeLabel =
    selectionModes.find(({ mode }) => mode === selectionMode)?.label ??
    "Retângulo";
  const ModeIcon =
    selectionMode === "rect"
      ? SquareDashed
      : selectionMode === "lasso"
        ? Lasso
        : WandSparkles;

  return (
    <Popover
      id="select"
      trigger={
        <ToolButton
          icon={<ModeIcon {...TOOL_ICON_PROPS} />}
          label="Seleção"
          aria-label={`Seleção: ${activeModeLabel}`}
          title={`Seleção: ${activeModeLabel}`}
          isActive={isActive}
          onClick={() => setActiveTool("select")}
        />
      }
    >
      <div className="grid w-52 gap-3">
        <div aria-label="Modos de seleção" className="grid gap-1">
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
                className={`rounded-lg px-2.5 py-1.5 text-left transition-colors ${
                  isSelected
                    ? "bg-accent-soft font-medium text-accent"
                    : "hover:bg-hover"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
        {selectionMode === "wand" && (
          <label className="grid grid-cols-[auto_1fr_2rem] items-center gap-2 whitespace-nowrap">
            <span className="text-muted">Tolerância</span>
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
            <output className="text-right tabular-nums">{fillTolerance}</output>
          </label>
        )}
        <section
          aria-label="Transformar"
          className="grid gap-2 border-t border-line pt-3"
        >
          <strong className="text-xs font-semibold text-muted">
            Transformar
          </strong>
          <div className="grid grid-cols-2 gap-1">
            <MiniButton
              aria-label="Espelhar Horizontal"
              onClick={onFlipHorizontal}
              disabled={!onFlipHorizontal}
              className="h-8"
            >
              <FlipHorizontal2 size={14} />
              Espelhar H
            </MiniButton>
            <MiniButton
              aria-label="Espelhar Vertical"
              onClick={onFlipVertical}
              disabled={!onFlipVertical}
              className="h-8"
            >
              <FlipVertical2 size={14} />
              Espelhar V
            </MiniButton>
          </div>
        </section>
      </div>
    </Popover>
  );
}
