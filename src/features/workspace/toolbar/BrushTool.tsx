import type { ReactNode } from "react";
import { motion } from "motion/react";
import {
  Blend,
  Brush,
  Layers,
  PaintBucket,
  PenLine,
  Pencil,
  RotateCcw,
  Wind,
} from "lucide-react";
import Popover from "../../../components/ui/Popover";
import Slider from "../../../components/ui/Slider";
import SurfacePanel from "../../../components/ui/SurfacePanel";
import ToolButton from "../../../components/ui/ToolButton";
import { BRUSH_PRESETS } from "../../canvas/brushes";
import type { BrushId, BrushPreset } from "../../canvas/brushes";
import { useBrushStore } from "../../../stores/useBrushStore";

const brushIcons = {
  sketch: Pencil,
  lineart: PenLine,
  fill: PaintBucket,
  "cel-shade": Layers,
  "soft-shade": Blend,
  airbrush: Wind,
  marker: Brush,
};

interface BrushToolProps {
  tool: "brush" | "eraser";
  label: string;
  icon: ReactNode;
  shortcut: "B" | "E";
}

export default function BrushTool({
  tool,
  label,
  icon,
  shortcut,
}: BrushToolProps) {
  const isActive = useBrushStore((state) => state.activeTool === tool);
  const setActiveTool = useBrushStore((state) => state.setActiveTool);
  const activeBrushId = useBrushStore((state) => state.activeBrushId);
  const setActiveBrush = useBrushStore((state) => state.setActiveBrush);
  const size = useBrushStore((state) =>
    tool === "brush" ? state.brushSize : state.eraserSize,
  );
  const setSize = useBrushStore((state) =>
    tool === "brush" ? state.setBrushSize : state.setEraserSize,
  );
  const opacity = useBrushStore((state) =>
    tool === "brush"
      ? state.brushOpacities[state.activeBrushId]
      : state.eraserOpacity,
  );
  const setOpacity = useBrushStore((state) => state.setBrushOpacity);
  const hardness = useBrushStore((state) =>
    tool === "eraser" ? state.eraserHardness : 100,
  );
  const setEraserHardness = useBrushStore(
    (state) => state.setEraserHardness,
  );
  const setEraserOpacity = useBrushStore((state) => state.setEraserOpacity);
  const stabilization = useBrushStore((state) =>
    tool === "brush" ? state.brushStabilizations[state.activeBrushId] : 0,
  );
  const setStabilization = useBrushStore(
    (state) => state.setBrushStabilization,
  );
  const resetBrush = useBrushStore((state) => state.resetBrush);
  const resetEraser = useBrushStore((state) => state.resetEraser);
  const color = useBrushStore((state) => state.color);
  const activePreset = BRUSH_PRESETS.find(
    (preset) => preset.id === activeBrushId,
  );

  return (
    <Popover
      id={tool}
      trigger={
        <ToolButton
          icon={icon}
          label={label}
          title={tool === "brush" ? "Pincel" : "Borracha"}
          shortcut={shortcut}
          isActive={isActive}
          onClick={() => setActiveTool(tool)}
        />
      }
    >
      <div
        role="dialog"
        aria-label={tool === "brush" ? "Configurações de pincel" : "Configurações da borracha"}
        className="grid w-[280px] gap-3"
      >
        {tool === "eraser" && (
          <>
            <header className="flex items-center justify-between">
              <div>
                <h2 className="text-xs font-semibold">Borracha</h2>
                <p className="text-[10px] text-muted">
                  Ponta e comportamento de apagamento
                </p>
              </div>
              <button
                type="button"
                aria-label="Restaurar padrões da borracha"
                title="Restaurar padrões da borracha"
                onClick={resetEraser}
                className="flex size-7 items-center justify-center rounded-md border border-line text-muted transition-colors hover:bg-hover hover:text-fg focus-visible:outline-2 focus-visible:outline-accent"
              >
                <RotateCcw size={14} strokeWidth={1.8} />
              </button>
            </header>

            <SurfacePanel
              className="overflow-hidden p-2"
              aria-label="Prévia da ponta da borracha"
            >
              <div
                className="rounded-md"
                style={{
                  backgroundColor: "var(--c-surface-2)",
                  backgroundImage:
                    "linear-gradient(45deg, color-mix(in srgb, var(--c-line) 28%, transparent) 25%, transparent 25%, transparent 75%, color-mix(in srgb, var(--c-line) 28%, transparent) 75%), linear-gradient(45deg, color-mix(in srgb, var(--c-line) 28%, transparent) 25%, transparent 25%, transparent 75%, color-mix(in srgb, var(--c-line) 28%, transparent) 75%)",
                  backgroundPosition: "0 0, 6px 6px",
                  backgroundSize: "12px 12px",
                }}
              >
                <svg
                  viewBox="0 0 240 52"
                  role="img"
                  aria-label={`Ponta de ${size} px, dureza ${Math.round(hardness)}% e opacidade ${Math.round(opacity)}%`}
                  className="block h-12 w-full"
                >
                  <defs>
                    <radialGradient id="eraser-preview-gradient">
                      <stop
                        offset="0%"
                        stopColor="var(--c-fg)"
                        stopOpacity={opacity / 100}
                      />
                      {hardness > 0 && (
                        <stop
                          offset={`${Math.min(hardness, 99.8)}%`}
                          stopColor="var(--c-fg)"
                          stopOpacity={opacity / 100}
                        />
                      )}
                      <stop
                        offset="100%"
                        stopColor="var(--c-fg)"
                        stopOpacity="0"
                      />
                    </radialGradient>
                  </defs>
                  <circle
                    cx="120"
                    cy="26"
                    r={Math.max(1, (size / 64) * 24)}
                    fill="url(#eraser-preview-gradient)"
                  />
                </svg>
              </div>
              <p className="mt-1 text-center font-mono text-[10px] tabular-nums text-muted">
                {Math.round(size)} px · {Math.round(hardness)}% dureza ·{" "}
                {Math.round(opacity)}% opacidade
              </p>
            </SurfacePanel>

            <div className="grid gap-2">
              <Slider
                label="Tamanho"
                value={size}
                min={1}
                max={64}
                unit="px"
                ariaLabel="Tamanho da borracha"
                onChange={setSize}
              />
              <Slider
                label="Dureza"
                value={hardness}
                min={0}
                max={100}
                unit="%"
                ariaLabel="Dureza da borda da borracha"
                onChange={setEraserHardness}
              />
              <Slider
                label="Opacidade"
                value={opacity}
                min={0}
                max={100}
                unit="%"
                ariaLabel="Opacidade da borracha"
                onChange={setEraserOpacity}
              />
            </div>

            <div className="flex items-center gap-1 border-t border-line pt-2">
              <span className="mr-1 text-[10px] text-muted">Tamanho</span>
              {[
                { label: "Fina", size: 4 },
                { label: "Média", size: 16 },
                { label: "Grossa", size: 40 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  aria-pressed={size === preset.size}
                  onClick={() => setSize(preset.size)}
                  className={`rounded-md border px-2 py-1 text-[10px] transition-colors ${
                    size === preset.size
                      ? "border-accent/30 bg-accent-soft text-accent"
                      : "border-line text-muted hover:bg-hover hover:text-fg"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </>
        )}

        {tool === "brush" && activePreset && (
          <>
            <header className="flex items-center justify-between">
              <div className="min-w-0">
                <h2 className="text-xs font-semibold">Pincéis</h2>
                <p className="truncate text-[10px] text-muted">
                  {activePreset.name}
                </p>
              </div>
              <button
                type="button"
                aria-label={`Redefinir ajustes de ${activePreset.name}`}
                title="Redefinir ajustes do pincel"
                onClick={resetBrush}
                className="flex size-7 items-center justify-center rounded-md border border-line text-muted transition-colors hover:bg-hover hover:text-fg focus-visible:outline-2 focus-visible:outline-accent"
              >
                <RotateCcw size={14} strokeWidth={1.8} />
              </button>
            </header>

            <div
              aria-label={`Prévia do traço de ${activePreset.name}`}
              className="overflow-hidden rounded-lg border border-line p-2"
              style={{
                backgroundColor: "var(--c-surface-2)",
                backgroundImage:
                  "linear-gradient(45deg, color-mix(in srgb, var(--c-line) 28%, transparent) 25%, transparent 25%, transparent 75%, color-mix(in srgb, var(--c-line) 28%, transparent) 75%), linear-gradient(45deg, color-mix(in srgb, var(--c-line) 28%, transparent) 25%, transparent 25%, transparent 75%, color-mix(in srgb, var(--c-line) 28%, transparent) 75%)",
                backgroundPosition: "0 0, 6px 6px",
                backgroundSize: "12px 12px",
              }}
            >
              <svg
                viewBox="0 0 240 52"
                role="img"
                aria-label={`Traço curvo em ${color} com tamanho ${size} px e opacidade ${Math.round(opacity)}%`}
                className="block h-12 w-full"
                preserveAspectRatio="none"
              >
                <defs>
                  <filter id="brush-preview-softness" x="-20%" y="-50%" width="140%" height="200%">
                    <feGaussianBlur
                      stdDeviation={
                        activePreset.type === "soft"
                          ? Math.max(0.35, (1 - activePreset.softness) * 2.2)
                          : 0
                      }
                    />
                  </filter>
                </defs>
                {activePreset.type === "soft" && (
                  <path
                    d="M 8 38 C 45 38, 48 10, 82 12 S 122 42, 154 36 S 194 8, 232 14"
                    fill="none"
                    stroke={color}
                    strokeWidth={Math.min(18, Math.max(4, size * 0.23))}
                    strokeLinecap="round"
                    opacity={Math.min(0.4, opacity / 250)}
                    filter="url(#brush-preview-softness)"
                  />
                )}
                <path
                  d="M 8 38 C 45 38, 48 10, 82 12 S 122 42, 154 36 S 194 8, 232 14"
                  fill="none"
                  stroke={color}
                  strokeWidth={Math.min(16, Math.max(1.5, size * 0.2))}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={opacity / 100}
                />
              </svg>
            </div>
          </>
        )}

        <div className="grid gap-2">
          {tool === "brush" && (
            <Slider
              label="Tamanho"
              value={size}
              min={1}
              max={64}
              unit="px"
              ariaLabel={`Espessura de ${label.toLowerCase()}`}
              onChange={setSize}
            />
          )}
          {tool === "brush" && (
            <>
              <Slider
                label="Opacidade"
                value={opacity}
                min={0}
                max={100}
                unit="%"
                ariaLabel="Opacidade do pincel"
                onChange={setOpacity}
              />
              <Slider
                label="Suavização"
                value={stabilization}
                min={0}
                max={100}
                unit="%"
                ariaLabel="Estabilização / suavização do traço"
                onChange={setStabilization}
              />
            </>
          )}
        </div>

        {tool === "brush" && (
          <div aria-label="Pincéis" className="grid gap-1 border-t border-line pt-2">
            {BRUSH_PRESETS.map((preset, index) => (
              <BrushPresetButton
                key={preset.id}
                preset={preset}
                shortcut={String(index + 1)}
                active={activeBrushId === preset.id}
                color={color}
                onSelect={(id) => {
                  setActiveBrush(id);
                  setActiveTool("brush");
                }}
              />
            ))}
          </div>
        )}
      </div>
    </Popover>
  );
}

function BrushPresetButton({
  preset,
  shortcut,
  active,
  color,
  onSelect,
}: {
  preset: BrushPreset;
  shortcut: string;
  active: boolean;
  color: string;
  onSelect: (id: BrushId) => void;
}) {
  const Icon = brushIcons[preset.id as BrushId];
  const sampleWidth = Math.min(7, Math.max(2, preset.size / 8));

  return (
    <motion.button
      type="button"
      aria-pressed={active}
      data-hint={preset.name}
      data-shortcut={shortcut}
      onClick={() => onSelect(preset.id as BrushId)}
      whileHover={{ x: 2 }}
      whileTap={{ scale: 0.98 }}
      transition={{ duration: 0.12 }}
      className={`flex w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left text-[11px] transition-colors ${
        active
          ? "border-accent/30 bg-accent-soft font-medium text-accent"
          : "border-transparent text-fg hover:bg-hover"
      }`}
    >
      <Icon
        size={14}
        strokeWidth={1.7}
        aria-hidden="true"
        className={active ? "text-accent" : "text-muted"}
      />
      <span className="min-w-0 flex-1 truncate">{preset.name}</span>
      <svg
        viewBox="0 0 38 14"
        aria-hidden="true"
        className="h-3.5 w-[38px] shrink-0"
      >
        <defs>
          <linearGradient id={`brush-sample-${preset.id}`}>
            <stop
              offset="0%"
              stopColor={color}
              stopOpacity={preset.type === "soft" ? 0.08 : 0.75}
            />
            <stop offset="50%" stopColor={color} stopOpacity={preset.opacity} />
            <stop
              offset="100%"
              stopColor={color}
              stopOpacity={preset.type === "soft" ? 0.08 : 0.75}
            />
          </linearGradient>
        </defs>
        <path
          d={
            preset.id === "sketch"
              ? "M 2 10 Q 10 2, 18 7 T 36 4"
              : "M 2 8 C 10 2, 20 12, 36 5"
          }
          fill="none"
          stroke={`url(#brush-sample-${preset.id})`}
          strokeWidth={sampleWidth}
          strokeLinecap="round"
          strokeDasharray={preset.id === "sketch" ? "2 1" : undefined}
        />
      </svg>
    </motion.button>
  );
}
