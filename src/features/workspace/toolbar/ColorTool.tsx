import { useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import Popover from "../../../components/ui/Popover";
import ToolButton from "../../../components/ui/ToolButton";
import { useBrushStore } from "../../../stores/useBrushStore";

interface HsvColor {
  h: number;
  s: number;
  b: number;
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

  return {
    h: hue,
    s: (max === 0 ? 0 : delta / max) * 100,
    b: max * 100,
  };
}

function hsvToHex({ h, s, b }: HsvColor): string {
  const saturation = s / 100;
  const brightness = b / 100;
  const chroma = brightness * saturation;
  const secondary = chroma * (1 - Math.abs(((h / 60) % 2) - 1));
  const match = brightness - chroma;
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

const WHEEL_SIZE = 204;
const WHEEL_CENTER = WHEEL_SIZE / 2;
const R_OUT = 96;
const R_IN = 70;
const R_DIAMOND = 64;
const DIAMOND_SIDE = R_DIAMOND * Math.SQRT2;

interface CrystalColorWheelProps {
  hue: number;
  saturation: number;
  brightness: number;
  color: string;
  onChange: (next: HsvColor) => void;
  onInteractionStart: (event: ReactPointerEvent<HTMLCanvasElement>) => void;
  onInteractionEnd: () => void;
}

function CrystalColorWheel({
  hue,
  saturation,
  brightness,
  color,
  onChange,
  onInteractionStart,
  onInteractionEnd,
}: CrystalColorWheelProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragModeRef = useRef<"ring" | "diamond" | null>(null);
  const draggedPointerRef = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = WHEEL_SIZE * dpr;
    canvas.height = WHEEL_SIZE * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, WHEEL_SIZE, WHEEL_SIZE);

    ctx.save();
    ctx.beginPath();
    ctx.arc(WHEEL_CENTER, WHEEL_CENTER, R_OUT, 0, Math.PI * 2);
    ctx.arc(WHEEL_CENTER, WHEEL_CENTER, R_IN, 0, Math.PI * 2, true);
    ctx.clip();
    for (let degree = 0; degree < 360; degree += 1) {
      const start = (degree * Math.PI) / 180;
      const end = ((degree + 1.5) * Math.PI) / 180;
      ctx.beginPath();
      ctx.moveTo(WHEEL_CENTER, WHEEL_CENTER);
      ctx.arc(WHEEL_CENTER, WHEEL_CENTER, R_OUT, start, end);
      ctx.closePath();
      ctx.fillStyle = `hsl(${degree} 100% 50%)`;
      ctx.fill();
    }
    ctx.restore();

    const side = DIAMOND_SIDE;
    const halfSide = side / 2;
    ctx.save();
    ctx.translate(WHEEL_CENTER, WHEEL_CENTER);
    ctx.rotate(-Math.PI / 4);
    ctx.fillStyle = `hsl(${hue} 100% 50%)`;
    ctx.fillRect(-halfSide, -halfSide, side, side);

    const whiteGradient = ctx.createLinearGradient(-halfSide, 0, halfSide, 0);
    whiteGradient.addColorStop(0, "#FFFFFF");
    whiteGradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = whiteGradient;
    ctx.fillRect(-halfSide, -halfSide, side, side);

    const blackGradient = ctx.createLinearGradient(0, -halfSide, 0, halfSide);
    blackGradient.addColorStop(0, "rgba(0,0,0,0)");
    blackGradient.addColorStop(1, "#000000");
    ctx.fillStyle = blackGradient;
    ctx.fillRect(-halfSide, -halfSide, side, side);
    ctx.restore();

    const hueAngle = (hue * Math.PI) / 180;
    const hueX = WHEEL_CENTER + Math.cos(hueAngle) * ((R_OUT + R_IN) / 2);
    const hueY = WHEEL_CENTER + Math.sin(hueAngle) * ((R_OUT + R_IN) / 2);
    ctx.beginPath();
    ctx.arc(hueX, hueY, 6, 0, Math.PI * 2);
    ctx.fillStyle = `hsl(${hue} 100% 50%)`;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#FFFFFF";
    ctx.shadowColor = "rgba(0,0,0,0.9)";
    ctx.shadowBlur = 1;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(0,0,0,0.9)";
    ctx.stroke();

    const localX = (saturation / 100 - 0.5) * side;
    const localY = (0.5 - brightness / 100) * side;
    ctx.save();
    ctx.translate(WHEEL_CENTER, WHEEL_CENTER);
    ctx.rotate(-Math.PI / 4);
    ctx.beginPath();
    ctx.arc(localX, localY, 6, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#000000";
    ctx.stroke();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#FFFFFF";
    ctx.stroke();
    ctx.restore();
  }, [brightness, color, hue, saturation]);

  const updateFromPointer = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const scaleX = WHEEL_SIZE / bounds.width;
    const scaleY = WHEEL_SIZE / bounds.height;
    const x = (event.clientX - bounds.left) * scaleX;
    const y = (event.clientY - bounds.top) * scaleY;
    const dx = x - WHEEL_CENTER;
    const dy = y - WHEEL_CENTER;

    if (dragModeRef.current === "ring") {
      const nextHue = (Math.atan2(dy, dx) * 180) / Math.PI;
      onChange({ h: (nextHue + 360) % 360, s: saturation, b: brightness });
      return;
    }
    if (dragModeRef.current !== "diamond") return;

    const inverseAngle = Math.PI / 4;
    const localX = clamp(
      dx * Math.cos(inverseAngle) - dy * Math.sin(inverseAngle),
      -DIAMOND_SIDE / 2,
      DIAMOND_SIDE / 2,
    );
    const localY = clamp(
      dx * Math.sin(inverseAngle) + dy * Math.cos(inverseAngle),
      -DIAMOND_SIDE / 2,
      DIAMOND_SIDE / 2,
    );
    onChange({
      h: hue,
      s: ((localX + DIAMOND_SIDE / 2) / DIAMOND_SIDE) * 100,
      b: (1 - (localY + DIAMOND_SIDE / 2) / DIAMOND_SIDE) * 100,
    });
  };

  return (
    <div className="mx-auto size-[204px]">
      <canvas
        ref={canvasRef}
        width={WHEEL_SIZE}
        height={WHEEL_SIZE}
        role="slider"
        tabIndex={0}
        aria-label="Roda de matiz e cristal de saturação e brilho"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(brightness)}
        aria-valuetext={`Matiz ${Math.round(hue)}°, saturação ${Math.round(saturation)}%, brilho ${Math.round(brightness)}%`}
        onPointerDown={(event) => {
          onInteractionStart(event);
          const bounds = event.currentTarget.getBoundingClientRect();
          const x = ((event.clientX - bounds.left) / bounds.width) * WHEEL_SIZE;
          const y = ((event.clientY - bounds.top) / bounds.height) * WHEEL_SIZE;
          const distance = Math.hypot(x - WHEEL_CENTER, y - WHEEL_CENTER);
          dragModeRef.current =
            distance >= R_IN - 4 && distance <= R_OUT + 6
              ? "ring"
              : "diamond";
          draggedPointerRef.current = event.pointerId;
          event.currentTarget.setPointerCapture(event.pointerId);
          updateFromPointer(event);
        }}
        onPointerMove={(event) => {
          if (draggedPointerRef.current === event.pointerId) {
            updateFromPointer(event);
          }
        }}
        onPointerUp={(event) => {
          if (draggedPointerRef.current !== event.pointerId) return;
          dragModeRef.current = null;
          draggedPointerRef.current = null;
          onInteractionEnd();
        }}
        onPointerCancel={(event) => {
          if (draggedPointerRef.current !== event.pointerId) return;
          dragModeRef.current = null;
          draggedPointerRef.current = null;
          onInteractionEnd();
        }}
        className="block size-[204px] cursor-crosshair touch-none"
        style={{ width: "204px", height: "204px" }}
      />
    </div>
  );
}

export default function ColorTool() {
  const color = useBrushStore((state) => state.color);
  const recentColors = useBrushStore((state) => state.recentColors);
  const setColor = useBrushStore((state) => state.setColor);
  const addRecentColor = useBrushStore((state) => state.addRecentColor);
  const [previousColor, setPreviousColor] = useState(color);
  const [hexDraft, setHexDraft] = useState(color.toUpperCase());
  const [hsv, setHsv] = useState(() => hexToHsv(color));
  const lastSyncedColorRef = useRef(color.toUpperCase());
  const lastCommittedColorRef = useRef(color);
  const adjustmentStartColorRef = useRef(color);
  const grayAtCurrentBrightness = `hsl(0 0% ${hsv.b}%)`;
  const vividAtCurrentBrightness = `hsl(${hsv.h} 100% ${hsv.b * (1 - hsv.s / 200)}%)`;
  const brightestColor = `hsl(${hsv.h} 100% ${100 - hsv.s / 2}%)`;

  useEffect(() => {
    const normalizedColor = color.toUpperCase();
    setHexDraft(normalizedColor);
    if (normalizedColor === lastSyncedColorRef.current) return;

    lastSyncedColorRef.current = normalizedColor;
    const parsedHsv = hexToHsv(normalizedColor);
    setHsv((current) => ({
      ...parsedHsv,
      h: parsedHsv.s === 0 || parsedHsv.b === 0 ? current.h : parsedHsv.h,
    }));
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
    const normalizedHsv = {
      h: clamp(nextHsv.h, 0, 360),
      s: clamp(nextHsv.s, 0, 100),
      b: clamp(nextHsv.b, 0, 100),
    };
    const nextColor = hsvToHex(normalizedHsv).toUpperCase();
    lastSyncedColorRef.current = nextColor;
    setHsv(normalizedHsv);
    setColor(nextColor);
  };

  const updateFromHex = (hex: string) => {
    const normalizedColor = hex.toUpperCase();
    const parsedHsv = hexToHsv(normalizedColor);
    lastSyncedColorRef.current = normalizedColor;
    setHsv((current) => ({
      ...parsedHsv,
      h: parsedHsv.s === 0 || parsedHsv.b === 0 ? current.h : parsedHsv.h,
    }));
    setColor(normalizedColor);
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
    updateFromHex(recentColor);
    addRecentColor(recentColor);
    lastCommittedColorRef.current = recentColor;
    adjustmentStartColorRef.current = recentColor;
  };

  const restorePreviousColor = () => {
    const currentColor = useBrushStore.getState().color;
    updateFromHex(previousColor);
    setPreviousColor(currentColor);
    addRecentColor(previousColor);
    lastCommittedColorRef.current = previousColor;
    adjustmentStartColorRef.current = previousColor;
  };

  const onHexBlur = () => {
    const parsedColor = parseHex(hexDraft);
    if (parsedColor) updateFromHex(parsedColor);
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
              if (parsedColor) updateFromHex(parsedColor);
            }}
            onBlur={onHexBlur}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
            }}
            aria-label="Código hexadecimal da cor"
            className="w-[82px] rounded-lg border border-line bg-surface-2 px-2 py-1.5 font-mono text-xs text-fg outline-none transition-colors focus:border-accent"
          />
        </div>

        <CrystalColorWheel
          hue={hsv.h}
          saturation={hsv.s}
          brightness={hsv.b}
          color={color}
          onChange={updateHsv}
          onInteractionStart={beginAdjustment}
          onInteractionEnd={() =>
            commitColor(adjustmentStartColorRef.current)
          }
        />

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
              value={Math.round(hsv.s)}
              aria-label="Saturação"
              className="color-range"
              style={{
                background: `linear-gradient(to right, ${grayAtCurrentBrightness}, ${vividAtCurrentBrightness})`,
              }}
              onPointerDown={beginAdjustment}
              onChange={(event) =>
                updateHsv({ ...hsv, s: Number(event.currentTarget.value) })
              }
              onPointerUp={() => commitColor(adjustmentStartColorRef.current)}
              onPointerCancel={() => commitColor(adjustmentStartColorRef.current)}
              onKeyUp={() => commitColor(adjustmentStartColorRef.current)}
            />
            <output className="text-right font-mono text-[10px] tabular-nums text-muted">
              {Math.round(hsv.s)}%
            </output>
          </label>
          <label className="grid grid-cols-[16px_1fr_42px] items-center gap-2">
            <span className="text-[11px] font-medium text-muted">B</span>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={Math.round(hsv.b)}
              aria-label="Brilho"
              className="color-range"
              style={{
                background: `linear-gradient(to right, #000, ${brightestColor})`,
              }}
              onPointerDown={beginAdjustment}
              onChange={(event) =>
                updateHsv({ ...hsv, b: Number(event.currentTarget.value) })
              }
              onPointerUp={() => commitColor(adjustmentStartColorRef.current)}
              onPointerCancel={() => commitColor(adjustmentStartColorRef.current)}
              onKeyUp={() => commitColor(adjustmentStartColorRef.current)}
            />
            <output className="text-right font-mono text-[10px] tabular-nums text-muted">
              {Math.round(hsv.b)}%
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
