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
  {
    id: "marker",
    name: "Marker",
    size: 14,
    opacity: 0.65,
    stabilization: 0.25,
    type: "hard",
    spacing: 0.2,
    softness: 0.6,
  },
] as const satisfies readonly BrushPreset[];

export type BrushId = (typeof BRUSH_PRESETS)[number]["id"];

export interface BrushStrokePoint extends CanvasPoint {
  pressure: number;
}

export function floodFill(
  context: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  fillColorHex: string,
  tolerance: number,
): boolean {
  const imageData = context.getImageData(
    0,
    0,
    context.canvas.width,
    context.canvas.height,
  );
  const { data, width, height } = imageData;
  const x = Math.floor(startX);
  const y = Math.floor(startY);
  if (x < 0 || y < 0 || x >= width || y >= height) return false;

  const fillColor = parseHexColor(fillColorHex);
  const startIndex = (y * width + x) * 4;
  const targetRed = data[startIndex];
  const targetGreen = data[startIndex + 1];
  const targetBlue = data[startIndex + 2];
  const targetAlpha = data[startIndex + 3];
  if (
    targetRed === fillColor[0] &&
    targetGreen === fillColor[1] &&
    targetBlue === fillColor[2] &&
    targetAlpha === 255
  ) {
    return false;
  }

  const threshold = Math.max(0, Math.min(255, tolerance));
  const thresholdSquared = threshold * threshold;
  const visited = new Uint8Array(width * height);
  const matches = (pixelX: number, pixelY: number) => {
    const index = (pixelY * width + pixelX) * 4;
    if (
      data[index] === fillColor[0] &&
      data[index + 1] === fillColor[1] &&
      data[index + 2] === fillColor[2] &&
      data[index + 3] === 255
    ) {
      return false;
    }
    const redDifference = data[index] - targetRed;
    const greenDifference = data[index + 1] - targetGreen;
    const blueDifference = data[index + 2] - targetBlue;
    const alphaDifference = data[index + 3] - targetAlpha;
    return (
      redDifference * redDifference +
        greenDifference * greenDifference +
        blueDifference * blueDifference +
        alphaDifference * alphaDifference <=
      thresholdSquared
    );
  };

  const stack = [y * width + x];
  let changed = false;
  while (stack.length > 0) {
    const pixel = stack.pop()!;
    const row = Math.floor(pixel / width);
    const column = pixel - row * width;
    if (!matches(column, row)) continue;

    let left = column;
    while (left > 0 && matches(left - 1, row)) left -= 1;
    let right = column;
    while (right < width - 1 && matches(right + 1, row)) right += 1;

    for (let fillX = left; fillX <= right; fillX += 1) {
      const pixelIndex = row * width + fillX;
      const index = pixelIndex * 4;
      visited[pixelIndex] = 1;
      data[index] = fillColor[0];
      data[index + 1] = fillColor[1];
      data[index + 2] = fillColor[2];
      data[index + 3] = 255;
    }
    changed = true;

    for (const neighborY of [row - 1, row + 1]) {
      if (neighborY < 0 || neighborY >= height) continue;
      let neighborX = left;
      while (neighborX <= right) {
        if (matches(neighborX, neighborY)) {
          stack.push(neighborY * width + neighborX);
          while (neighborX <= right && matches(neighborX, neighborY)) {
            neighborX += 1;
          }
        } else {
          neighborX += 1;
        }
      }
    }
  }

  if (changed) {
    const fillNeighbor = (pixelIndex: number) => {
      if (visited[pixelIndex]) return;

      const index = pixelIndex * 4;
      if (
        data[index] === fillColor[0] &&
        data[index + 1] === fillColor[1] &&
        data[index + 2] === fillColor[2] &&
        data[index + 3] === 255
      ) {
        return;
      }

      const isOpaque = data[index + 3] >= 240;
      const luminance =
        data[index] * 0.2126 +
        data[index + 1] * 0.7152 +
        data[index + 2] * 0.0722;
      if (isOpaque && luminance <= 64) return;

      data[index] = fillColor[0];
      data[index + 1] = fillColor[1];
      data[index + 2] = fillColor[2];
      data[index + 3] = 255;
    };

    for (let pixelIndex = 0; pixelIndex < visited.length; pixelIndex += 1) {
      if (!visited[pixelIndex]) continue;

      const column = pixelIndex % width;
      if (column > 0) fillNeighbor(pixelIndex - 1);
      if (column < width - 1) fillNeighbor(pixelIndex + 1);
      if (pixelIndex >= width) fillNeighbor(pixelIndex - width);
      if (pixelIndex < width * (height - 1)) {
        fillNeighbor(pixelIndex + width);
      }
    }

    context.putImageData(imageData, 0, 0);
  }
  return changed;
}

function parseHexColor(color: string): [number, number, number] {
  const hex = color.startsWith("#") ? color.slice(1) : color;
  const normalized =
    hex.length === 3
      ? hex
          .split("")
          .map((channel) => `${channel}${channel}`)
          .join("")
      : hex;
  if (!/^[\da-f]{6}$/i.test(normalized)) {
    throw new Error(`Cor hexadecimal inválida: ${color}`);
  }

  return [
    Number.parseInt(normalized.slice(0, 2), 16),
    Number.parseInt(normalized.slice(2, 4), 16),
    Number.parseInt(normalized.slice(4, 6), 16),
  ];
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

export const getPressureResponse = (pressure: number) =>
  Math.pow(Math.max(0, Math.min(1, pressure)), 1.35);

const pressureSize = (size: number, pressure: number) =>
  size * Math.max(0.15, getPressureResponse(pressure));
const eraserPressureSize = (size: number, pressure: number) =>
  size * (0.8 + 0.2 * getPressureResponse(pressure));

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

// Distribui carimbos a cada `spacing` px, carregando a sobra entre segmentos.
function stampPositions(
  distance: number,
  spacing: number,
  carry: { distance: number },
) {
  const positions: number[] = [];
  let at = spacing - carry.distance;
  for (; at <= distance; at += spacing) positions.push(at / distance);
  carry.distance = distance - (at - spacing);
  return positions;
}

export function drawBrushSegment(
  context: CanvasRenderingContext2D,
  from: BrushStrokePoint,
  to: BrushStrokePoint,
  color: string,
  preset: BrushPreset,
  carry: { distance: number },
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

  for (const progress of stampPositions(distance, spacing, carry)) {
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

export function drawEraserDot(
  context: CanvasRenderingContext2D,
  point: BrushStrokePoint,
  size: number,
  hardness: number,
) {
  const radius = eraserPressureSize(size, point.pressure) / 2;
  context.save();
  context.globalAlpha = 1;
  context.fillStyle = getEraserFill(context, point, radius, hardness);
  context.beginPath();
  context.arc(point.x, point.y, radius, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

export function drawEraserSegment(
  context: CanvasRenderingContext2D,
  from: BrushStrokePoint,
  to: BrushStrokePoint,
  size: number,
  hardness: number,
  carry: { distance: number },
) {
  if (hardness >= 100) {
    context.save();
    context.globalAlpha = 1;
    context.strokeStyle = "#fff";
    context.lineWidth = eraserPressureSize(
      size,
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
  const spacing = Math.max(1, size * 0.15);

  for (const progress of stampPositions(distance, spacing, carry)) {
    const point = {
      x: from.x + (to.x - from.x) * progress,
      y: from.y + (to.y - from.y) * progress,
      pressure: from.pressure + (to.pressure - from.pressure) * progress,
    };
    const radius = eraserPressureSize(size, point.pressure) / 2;
    context.save();
    context.globalAlpha = 1;
    context.fillStyle = getEraserFill(context, point, radius, hardness);
    context.beginPath();
    context.arc(point.x, point.y, radius, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }
}

function getEraserFill(
  context: CanvasRenderingContext2D,
  point: BrushStrokePoint,
  radius: number,
  hardness: number,
) {
  const normalizedHardness = Math.max(0, Math.min(100, hardness)) / 100;
  if (normalizedHardness >= 1) return "#fff";

  const gradient = context.createRadialGradient(
    point.x,
    point.y,
    radius * normalizedHardness,
    point.x,
    point.y,
    radius,
  );
  gradient.addColorStop(0, "#fff");
  if (normalizedHardness > 0) {
    gradient.addColorStop(normalizedHardness, "#fff");
  }
  gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
  return gradient;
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
  context.globalAlpha = getPressureResponse(point.pressure);
  context.fillStyle = gradient;
  context.beginPath();
  context.arc(point.x, point.y, radius, 0, Math.PI * 2);
  context.fill();
  context.restore();
}