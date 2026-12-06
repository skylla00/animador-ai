import type { CanvasPoint } from "./types";

export interface BrushPreset {
  id: string;
  name: string;
  size: number;
  opacity: number;
  stabilization: number;
  type: "hard" | "soft";
  spacing: number;
  softness: number;
}

export const BRUSH_PRESETS = [
  {
    id: "sketch",
    name: "Sketch",
    size: 2,
    opacity: 0.35,
    stabilization: 0,
    type: "hard",
    spacing: 0.2,
    softness: 1,
  },
  {
    id: "lineart",
    name: "Lineart Pen",
    size: 3,
    opacity: 1,
    stabilization: 0.65,
    type: "hard",
    spacing: 0.2,
    softness: 1,
  },
  {
    id: "fill",
    name: "Fill Brush",
    size: 36,
    opacity: 1,
    stabilization: 0,
    type: "hard",
    spacing: 0.2,
    softness: 1,
  },
  {
    id: "cel-shade",
    name: "Hard Cel-Shade",
    size: 18,
    opacity: 0.75,
    stabilization: 0,
    type: "hard",
    spacing: 0.2,
    softness: 1,
  },
  {
    id: "soft-shade",
    name: "Soft Shade",
    size: 28,
    opacity: 0.25,
    stabilization: 0,
    type: "soft",
    spacing: 0.18,
    softness: 0.35,
  },
  {
    id: "airbrush",
    name: "Airbrush",
    size: 55,
    opacity: 0.1,
    stabilization: 0,
    type: "soft",
    spacing: 0.14,
    softness: 0.08,
  },
] as const satisfies readonly BrushPreset[];

export type BrushId = (typeof BRUSH_PRESETS)[number]["id"];

export interface BrushStrokePoint extends CanvasPoint {
  pressure: number;
}

export function drawFillPolygon(
  context: CanvasRenderingContext2D,
  points: readonly CanvasPoint[],
  color: string,
) {
  if (points.length < 3) return;

  context.save();
  context.globalAlpha = 1;
  context.fillStyle = color;
  context.beginPath();
  context.moveTo(points[0].x, points[0].y);
  for (let index = 1; index < points.length; index += 1) {
    context.lineTo(points[index].x, points[index].y);
  }
  context.closePath();
  context.fill();
  context.restore();
}

const pressureSize = (size: number, pressure: number) =>
  size * Math.max(0.05, Math.min(1, pressure));

export function drawBrushDot(
  context: CanvasRenderingContext2D,
  point: BrushStrokePoint,
  color: string,
  preset: BrushPreset,
) {
  if (preset.type === "soft") {
    drawSoftStamp(context, point, color, preset);
    return;
  }

  context.save();
  context.globalAlpha = 1;
  context.fillStyle = color;
  const radius = pressureSize(preset.size, point.pressure) / 2;
  context.beginPath();
  context.arc(point.x, point.y, radius, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

export function drawBrushSegment(
  context: CanvasRenderingContext2D,
  from: BrushStrokePoint,
  to: BrushStrokePoint,
  color: string,
  preset: BrushPreset,
) {
  if (preset.type === "hard") {
    context.save();
    context.globalAlpha = 1;
    context.strokeStyle = color;
    context.lineWidth = pressureSize(
      preset.size,
      (from.pressure + to.pressure) / 2,
    );
    context.lineCap = "round";
    context.lineJoin = "round";
    context.beginPath();
    context.moveTo(from.x, from.y);
    context.lineTo(to.x, to.y);
    context.stroke();
    context.restore();
    return;
  }

  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  const spacing = Math.max(1, preset.size * preset.spacing);
  const steps = Math.max(1, Math.ceil(distance / spacing));

  for (let step = 1; step <= steps; step += 1) {
    const progress = step / steps;
    drawSoftStamp(
      context,
      {
        x: from.x + (to.x - from.x) * progress,
        y: from.y + (to.y - from.y) * progress,
        pressure: from.pressure + (to.pressure - from.pressure) * progress,
      },
      color,
      preset,
    );
  }
}

function drawSoftStamp(
  context: CanvasRenderingContext2D,
  point: BrushStrokePoint,
  color: string,
  preset: BrushPreset,
) {
  const radius = pressureSize(preset.size, point.pressure) / 2;
  const gradient = context.createRadialGradient(
    point.x,
    point.y,
    radius * preset.softness,
    point.x,
    point.y,
    radius,
  );
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, "rgba(0, 0, 0, 0)");

  context.save();
  context.globalAlpha = 1;
  context.fillStyle = gradient;
  context.beginPath();
  context.arc(point.x, point.y, radius, 0, Math.PI * 2);
  context.fill();
  context.restore();
}
