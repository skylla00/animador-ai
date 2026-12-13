import { useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import Popover from "../../../components/ui/Popover";
import ToolButton from "../../../components/ui/ToolButton";
import { useBrushStore } from "../../../stores/useBrushStore";

interface HsvColor {
  h: number;
  s: number;
  v: number;
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

function hexToHsv(hex: string): HsvColor {
  const value = hex.replace(/^#/, "");
  const normalized =
    value.length === 3
      ? value
          .split("")
          .map((channel) => `${channel}${channel}`)
          .join("")
      : value;
  const red = parseInt(normalized.slice(0, 2), 16) / 255;
  const green = parseInt(normalized.slice(2, 4), 16) / 255;
  const blue = parseInt(normalized.slice(4, 6), 16) / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;
  let hue = 0;

  if (delta !== 0) {
    if (max === red) hue = ((green - blue) / delta) % 6;
    else if (max === green) hue = (blue - red) / delta + 2;
    else hue = (red - green) / delta + 4;
    hue *= 60;
    if (hue < 0) hue += 360;
  }

  return { h: hue, s: max === 0 ? 0 : delta / max, v: max };
}

function hsvToHex({ h, s, v }: HsvColor): string {
  const chroma = v * s;
  const secondary = chroma * (1 - Math.abs(((h / 60) % 2) - 1));
  const match = v - chroma;
  const channels =
    h < 60
      ? [chroma, secondary, 0]
      : h < 120
        ? [secondary, chroma, 0]
        : h < 180
          ? [0, chroma, secondary]
          : h < 240
            ? [0, secondary, chroma]
            : h < 300
              ? [secondary, 0, chroma]
              : [chroma, 0, secondary];

  return `#${channels
    .map((channel) =>
      Math.round((channel + match) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

function parseHex(value: string): string | null {
  const hex = value.trim().replace(/^#/, "");
  if (!/^(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex)) return null;
  const expanded =
    hex.length === 3
      ? hex
          .split("")
          .map((channel) => `${channel}${channel}`)
          .join("")
      : hex;
  return `#${expanded.toUpperCase()}`;
}

const hueGradient =
  "linear-gradient(to right, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)";

export default function ColorTool() {
  const color = useBrushStore((state) => state.color);
  const recentColors = useBrushStore((state) => state.recentColors);
  const setColor = useBrushStore((state) => state.setColor);
  const addRecentColor = useBrushStore((state) => state.addRecentColor);
  const [previousColor, setPreviousColor] = useState(color);
  const [hexDraft, setHexDraft] = useState(color.toUpperCase());
  const lastCommittedColorRef = useRef(color);
  const adjustmentStartColorRef = useRef(color);
  const hsv = hexToHsv(color);
  const hueColor = `hsl(${hsv.h} 100% 50%)`;
  const grayAtCurrentBrightness = `hsl(0 0% ${hsv.v * 100}%)`;
  const vividAtCurrentBrightness = `hsl(${hsv.h} 100% ${(hsv.v * (1 - hsv.s / 2)) * 100}%)`;
  const brightestColor = `hsl(${hsv.h} 100% ${(1 - hsv.s / 2) * 100}%)`;

  useEffect(() => {
    setHexDraft(color.toUpperCase());
  }, [color]);

  const commitColor = (startColor = lastCommittedColorRef.current) => {
    const currentColor = useBrushStore.getState().color;
    if (currentColor.toUpperCase() !== startColor.toUpperCase()) {
      setPreviousColor(startColor);
      addRecentColor(currentColor);
    }
    lastCommittedColorRef.current = currentColor;
    adjustmentStartColorRef.current = currentColor;
  };

  const updateHsv = (nextHsv: HsvColor) => {
    setColor(hsvToHex(nextHsv));
  };

  const updateSaturationBrightness = (
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const saturation = clamp((event.clientX - bounds.left) / bounds.width, 0, 1);
    const brightness = 1 - clamp((event.clientY - bounds.top) / bounds.height, 0, 1);
    updateHsv({ ...hsv, s: saturation, v: brightness });
  };

  const beginAdjustment = (event: ReactPointerEvent<HTMLElement>) => {
    adjustmentStartColorRef.current = color;
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) return;
    if (event.currentTarget.setPointerCapture) {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  };

  const selectRecentColor = (recentColor: string) => {
    const currentColor = useBrushStore.getState().color;
    setPreviousColor(currentColor);
    setColor(recentColor);
    addRecentColor(recentColor);
    lastCommittedColorRef.current = recentColor;
    adjustmentStartColorRef.current = recentColor;
  };

  const restorePreviousColor = () => {
    const currentColor = useBrushStore.getState().color;
    setColor(previousColor);
    setPreviousColor(currentColor);
    addRecentColor(previousColor);
    lastCommittedColorRef.current = previousColor;
    adjustmentStartColorRef.current = previousColor;
  };

  const onHexBlur = () => {
    const parsedColor = parseHex(hexDraft);
    if (parsedColor) setColor(parsedColor);
    else setHexDraft(useBrushStore.getState().color.toUpperCase());
    commitColor(adjustmentStartColorRef.current);
  };

  return (
    <Popover
      id="color"
      onClose={() => commitColor()}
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
      <div
        role="dialog"
        aria-label="Seletor de cor"
        className="grid w-[272px] gap-3"
      >
        <div className="flex items-center gap-2">
          <div className="flex min-w-0 flex-1 overflow-hidden rounded-lg border border-line bg-surface-2">
            <button
              type="button"
              aria-label={`Restaurar cor anterior ${previousColor}`}
              title="Restaurar cor anterior"
              onClick={restorePreviousColor}
              className="flex min-w-0 flex-1 items-center gap-1.5 border-r border-line px-2 py-1.5 text-[11px] text-muted transition-colors hover:bg-hover"
            >
              <span
                aria-hidden="true"
                className="size-4 shrink-0 rounded-full border border-line"
                style={{ backgroundColor: previousColor }}
              />
              Anterior
            </button>
            <div className="flex min-w-0 flex-1 items-center gap-1.5 px-2 py-1.5 text-[11px] text-muted">
              <span
                aria-hidden="true"
                className="size-4 shrink-0 rounded-full border border-line"
                style={{ backgroundColor: color }}
              />
              Atual
            </div>
          </div>
          <input
            type="text"
            value={hexDraft}
            onFocus={() => {
              adjustmentStartColorRef.current =
                useBrushStore.getState().color;
            }}
            onChange={(event) => {
              const nextDraft = event.currentTarget.value;
              setHexDraft(nextDraft);
              const parsedColor = parseHex(nextDraft);
              if (parsedColor) setColor(parsedColor);
            }}
            onBlur={onHexBlur}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
            }}
            aria-label="Código hexadecimal da cor"
            className="w-[82px] rounded-lg border border-line bg-surface-2 px-2 py-1.5 font-mono text-xs text-fg outline-none transition-colors focus:border-accent"
          />
        </div>

        <div
          role="slider"
          tabIndex={0}
          aria-label="Saturação e brilho"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(hsv.v * 100)}
          aria-valuetext={`Saturação ${Math.round(hsv.s * 100)}%, brilho ${Math.round(hsv.v * 100)}%`}
          onPointerDown={(event) => {
            beginAdjustment(event);
            updateSaturationBrightness(event);
          }}
          onPointerMove={(event) => {
            if (event.buttons !== 0) updateSaturationBrightness(event);
          }}
          onPointerUp={() => commitColor(adjustmentStartColorRef.current)}
          onPointerCancel={() => commitColor(adjustmentStartColorRef.current)}
          onKeyDown={(event) => {
            const step = event.shiftKey ? 0.1 : 0.02;
            if (event.key === "ArrowLeft")
              updateHsv({ ...hsv, s: clamp(hsv.s - step, 0, 1) });
            else if (event.key === "ArrowRight")
              updateHsv({ ...hsv, s: clamp(hsv.s + step, 0, 1) });
            else if (event.key === "ArrowUp")
              updateHsv({ ...hsv, v: clamp(hsv.v + step, 0, 1) });
            else if (event.key === "ArrowDown")
              updateHsv({ ...hsv, v: clamp(hsv.v - step, 0, 1) });
            else return;
            event.preventDefault();
          }}
          onKeyUp={() => commitColor(adjustmentStartColorRef.current)}
          className="relative h-40 cursor-crosshair touch-none overflow-hidden rounded-lg border border-line outline-none focus-visible:ring-2 focus-visible:ring-accent"
          style={{ backgroundColor: hueColor }}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(to right, #fff, transparent)",
            }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background: "linear-gradient(to top, #000, transparent)",
            }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute size-3.5 rounded-full border-2 border-white shadow-[0_1px_4px_rgba(0,0,0,0.65)]"
            style={{
              left: `${hsv.s * 100}%`,
              top: `${(1 - hsv.v) * 100}%`,
              transform: "translate(-50%, -50%)",
            }}
          />
        </div>

        <div className="grid gap-2">
          <label className="grid grid-cols-[16px_1fr_42px] items-center gap-2">
            <span className="text-[11px] font-medium text-muted">H</span>
            <input
              type="range"
              min={0}
              max={360}
              step={1}
              value={Math.round(hsv.h)}
              aria-label="Matiz"
              className="color-range"
              style={{ background: hueGradient }}
              onPointerDown={beginAdjustment}
              onChange={(event) =>
                updateHsv({ ...hsv, h: Number(event.currentTarget.value) })
              }
              onPointerUp={() => commitColor(adjustmentStartColorRef.current)}
              onPointerCancel={() => commitColor(adjustmentStartColorRef.current)}
              onKeyUp={() => commitColor(adjustmentStartColorRef.current)}
            />
            <output className="text-right font-mono text-[10px] tabular-nums text-muted">
              {Math.round(hsv.h)}°
            </output>
          </label>
          <label className="grid grid-cols-[16px_1fr_42px] items-center gap-2">
            <span className="text-[11px] font-medium text-muted">S</span>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={Math.round(hsv.s * 100)}
              aria-label="Saturação"
              className="color-range"
              style={{
                background: `linear-gradient(to right, ${grayAtCurrentBrightness}, ${vividAtCurrentBrightness})`,
              }}
              onPointerDown={beginAdjustment}
              onChange={(event) =>
                updateHsv({ ...hsv, s: Number(event.currentTarget.value) / 100 })
              }
              onPointerUp={() => commitColor(adjustmentStartColorRef.current)}
              onPointerCancel={() => commitColor(adjustmentStartColorRef.current)}
              onKeyUp={() => commitColor(adjustmentStartColorRef.current)}
            />
            <output className="text-right font-mono text-[10px] tabular-nums text-muted">
              {Math.round(hsv.s * 100)}%
            </output>
          </label>
          <label className="grid grid-cols-[16px_1fr_42px] items-center gap-2">
            <span className="text-[11px] font-medium text-muted">B</span>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={Math.round(hsv.v * 100)}
              aria-label="Brilho"
              className="color-range"
              style={{
                background: `linear-gradient(to right, #000, ${brightestColor})`,
              }}
              onPointerDown={beginAdjustment}
              onChange={(event) =>
                updateHsv({ ...hsv, v: Number(event.currentTarget.value) / 100 })
              }
              onPointerUp={() => commitColor(adjustmentStartColorRef.current)}
              onPointerCancel={() => commitColor(adjustmentStartColorRef.current)}
              onKeyUp={() => commitColor(adjustmentStartColorRef.current)}
            />
            <output className="text-right font-mono text-[10px] tabular-nums text-muted">
              {Math.round(hsv.v * 100)}%
            </output>
          </label>
        </div>

        <div className="border-t border-line pt-2.5">
          <div className="mb-2 text-[10px] font-medium uppercase tracking-wide text-muted">
            Cores recentes
          </div>
          <div className="grid grid-cols-8 gap-2">
            {Array.from({ length: 8 }, (_, index) => {
              const recentColor = recentColors[index];
              return (
                <button
                  key={recentColor ?? `empty-${index}`}
                  type="button"
                  disabled={!recentColor}
                  aria-label={
                    recentColor
                      ? `Selecionar cor recente ${recentColor}`
                      : "Cor recente vazia"
                  }
                  title={recentColor}
                  onClick={() => {
                    if (recentColor) selectRecentColor(recentColor);
                  }}
                  className={`aspect-square rounded-full border transition-transform hover:scale-110 disabled:cursor-default ${
                    recentColor
                      ? "border-line"
                      : "border-dashed border-line bg-surface-2"
                  }`}
                  style={
                    recentColor ? { backgroundColor: recentColor } : undefined
                  }
                />
              );
            })}
          </div>
        </div>
      </div>
    </Popover>
  );
}
