import type { SelectionMode } from "../../stores/useBrushStore";

export interface SelectionState {
  mode: SelectionMode;
  phase: "selecting" | "transforming";
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  lassoPoints?: { x: number; y: number }[];
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  floatingCanvas: HTMLCanvasElement;
  originalImageData: ImageData;
  layerId: string;
}

export type SelectionHandle =
  | "rotate"
  | "nw"
  | "ne"
  | "se"
  | "sw"
  | "n"
  | "s"
  | "e"
  | "w"
  | "move"
  | "outside";

export interface SmartGuides {
  verticalX: number | null;
  horizontalY: number | null;
}

export function flipSelectionCanvas(
  sel: SelectionState,
  direction: "horizontal" | "vertical",
): SelectionState {
  const width = sel.floatingCanvas.width;
  const height = sel.floatingCanvas.height;
  const floatingCanvas =
    sel.floatingCanvas.ownerDocument.createElement("canvas");
  floatingCanvas.width = width;
  floatingCanvas.height = height;

  const context = floatingCanvas.getContext("2d");
  if (!context) {
    throw new Error("Não foi possível obter o contexto 2D do espelhamento.");
  }
  if (direction === "horizontal") {
    context.translate(width, 0);
    context.scale(-1, 1);
  } else {
    context.translate(0, height);
    context.scale(1, -1);
  }
  context.drawImage(sel.floatingCanvas, 0, 0);

  return { ...sel, floatingCanvas };
}

export function applyMoveSnapping(
  sel: SelectionState,
  canvasWidth: number,
  canvasHeight: number,
  scale: number,
): SmartGuides {
  const selCenterX = sel.x + sel.width / 2;
  const selCenterY = sel.y + sel.height / 2;
  const midX = canvasWidth / 2;
  const midY = canvasHeight / 2;
  const threshold = 8 / scale;
  let verticalX: number | null = null;
  let horizontalY: number | null = null;

  if (Math.abs(selCenterX - midX) <= threshold) {
    sel.x = midX - sel.width / 2;
    verticalX = midX;
  }
  if (Math.abs(selCenterY - midY) <= threshold) {
    sel.y = midY - sel.height / 2;
    horizontalY = midY;
  }
  return { verticalX, horizontalY };
}

function normalizeAngle(angle: number): number {
  const fullTurn = Math.PI * 2;
  const normalized =
    (((angle + Math.PI) % fullTurn) + fullTurn) % fullTurn - Math.PI;
  return normalized === -Math.PI ? Math.PI : normalized;
}

export function applyRotationSnapping(
  rawAngle: number,
  shiftKey: boolean,
  sel: SelectionState,
): { angle: number; guides: SmartGuides } {
  let angle = normalizeAngle(rawAngle);
  const rightAngles = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

  if (shiftKey) {
    const increment = Math.PI / 12;
    angle = normalizeAngle(Math.round(angle / increment) * increment);
  } else {
    const tolerance = (4 * Math.PI) / 180;
    const nearestRightAngle = rightAngles.find(
      (candidate) => Math.abs(normalizeAngle(angle - candidate)) <= tolerance,
    );
    if (nearestRightAngle !== undefined) angle = nearestRightAngle;
  }

  const isRightAngle = rightAngles.some(
    (candidate) => Math.abs(normalizeAngle(angle - candidate)) < 1e-10,
  );
  const guides: SmartGuides = isRightAngle
    ? {
        verticalX: sel.x + sel.width / 2,
        horizontalY: sel.y + sel.height / 2,
      }
    : { verticalX: null, horizontalY: null };
  return { angle, guides };
}

export function extractRectSelection(
  layerCtx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  canvasWidth: number,
  canvasHeight: number,
  layerId: string,
): SelectionState {
  const originalImageData = layerCtx.getImageData(
    0,
    0,
    canvasWidth,
    canvasHeight,
  );
  const left = Math.max(0, Math.floor(x));
  const top = Math.max(0, Math.floor(y));
  const right = Math.min(canvasWidth, Math.ceil(x + width));
  const bottom = Math.min(canvasHeight, Math.ceil(y + height));
  const selectionWidth = Math.max(0, right - left);
  const selectionHeight = Math.max(0, bottom - top);
  const floatingCanvas = layerCtx.canvas.ownerDocument.createElement("canvas");
  floatingCanvas.width = selectionWidth;
  floatingCanvas.height = selectionHeight;

  const floatingContext = floatingCanvas.getContext("2d");
  if (!floatingContext) {
    throw new Error("Não foi possível obter o contexto 2D da seleção.");
  }
  floatingContext.putImageData(
    layerCtx.getImageData(left, top, selectionWidth, selectionHeight),
    0,
    0,
  );
  layerCtx.clearRect(left, top, selectionWidth, selectionHeight);

  return {
    mode: "rect",
    phase: "transforming",
    startX: left,
    startY: top,
    currentX: right,
    currentY: bottom,
    x: left,
    y: top,
    width: selectionWidth,
    height: selectionHeight,
    rotation: 0,
    floatingCanvas,
    originalImageData,
    layerId,
  };
}

export function extractLassoSelection(
  layerCtx: CanvasRenderingContext2D,
  points: readonly { x: number; y: number }[],
  canvasWidth: number,
  canvasHeight: number,
  layerId: string,
): SelectionState | null {
  if (points.length < 3) return null;

  let minPointX = points[0].x;
  let minPointY = points[0].y;
  let maxPointX = points[0].x;
  let maxPointY = points[0].y;
  for (let index = 1; index < points.length; index += 1) {
    const point = points[index];
    minPointX = Math.min(minPointX, point.x);
    minPointY = Math.min(minPointY, point.y);
    maxPointX = Math.max(maxPointX, point.x);
    maxPointY = Math.max(maxPointY, point.y);
  }

  const minX = Math.min(canvasWidth, Math.max(0, Math.floor(minPointX)));
  const minY = Math.min(canvasHeight, Math.max(0, Math.floor(minPointY)));
  const maxX = Math.min(canvasWidth, Math.max(0, Math.ceil(maxPointX)));
  const maxY = Math.min(canvasHeight, Math.max(0, Math.ceil(maxPointY)));
  const width = maxX - minX;
  const height = maxY - minY;
  if (width <= 2 || height <= 2) return null;

  const originalImageData = layerCtx.getImageData(
    0,
    0,
    canvasWidth,
    canvasHeight,
  );
  const floatingCanvas = layerCtx.canvas.ownerDocument.createElement("canvas");
  floatingCanvas.width = width;
  floatingCanvas.height = height;
  const floatingContext = floatingCanvas.getContext("2d");
  if (!floatingContext) {
    throw new Error("Não foi possível obter o contexto 2D do laço.");
  }

  const maskCanvas = layerCtx.canvas.ownerDocument.createElement("canvas");
  maskCanvas.width = width;
  maskCanvas.height = height;
  const maskContext = maskCanvas.getContext("2d");
  if (!maskContext) {
    throw new Error("Não foi possível obter o contexto 2D da máscara do laço.");
  }
  maskContext.save();
  maskContext.beginPath();
  maskContext.moveTo(points[0].x - minX, points[0].y - minY);
  for (let index = 1; index < points.length; index += 1) {
    const point = points[index];
    maskContext.lineTo(point.x - minX, point.y - minY);
  }
  maskContext.closePath();
  maskContext.fillStyle = "#ffffff";
  maskContext.fill();
  maskContext.restore();

  const maskData = maskContext.getImageData(0, 0, width, height).data;
  const layerRegion = layerCtx.getImageData(minX, minY, width, height);
  const floatingImageData = new ImageData(width, height);
  for (let pixel = 0; pixel < width * height; pixel += 1) {
    const dataIndex = pixel * 4;
    const maskAlpha = maskData[dataIndex + 3];
    if (maskAlpha === 0) continue;

    const sourceAlpha = layerRegion.data[dataIndex + 3];
    const copiedAlpha = Math.round(sourceAlpha * (maskAlpha / 255));
    floatingImageData.data[dataIndex] = layerRegion.data[dataIndex];
    floatingImageData.data[dataIndex + 1] = layerRegion.data[dataIndex + 1];
    floatingImageData.data[dataIndex + 2] = layerRegion.data[dataIndex + 2];
    floatingImageData.data[dataIndex + 3] = copiedAlpha;
    layerRegion.data[dataIndex + 3] = sourceAlpha - copiedAlpha;
  }

  layerCtx.putImageData(layerRegion, minX, minY);
  floatingContext.putImageData(floatingImageData, 0, 0);

  return {
    mode: "lasso",
    phase: "transforming",
    startX: points[0].x,
    startY: points[0].y,
    currentX: points[0].x,
    currentY: points[0].y,
    x: minX,
    y: minY,
    width,
    height,
    rotation: 0,
    floatingCanvas,
    originalImageData,
    layerId,
  };
}

export function extractWandSelection(
  layerCtx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  tolerance: number,
  canvasWidth: number,
  canvasHeight: number,
  layerId: string,
): SelectionState | null {
  if (
    startX < 0 ||
    startY < 0 ||
    startX >= canvasWidth ||
    startY >= canvasHeight
  ) {
    return null;
  }

  const originalImageData = layerCtx.getImageData(
    0,
    0,
    canvasWidth,
    canvasHeight,
  );
  const startPixelX = Math.floor(startX);
  const startPixelY = Math.floor(startY);
  const startPixelIndex = startPixelY * canvasWidth + startPixelX;
  const startDataIndex = startPixelIndex * 4;
  const source = originalImageData.data;
  const targetA = source[startDataIndex + 3];
  const toleranceThreshold = (Math.min(100, Math.max(0, tolerance)) / 100) * 255;
  const mask = new Uint8Array(canvasWidth * canvasHeight);
  const queue = new Int32Array(canvasWidth * canvasHeight);
  let queueHead = 0;
  let queueTail = 0;
  let minX = canvasWidth;
  let minY = canvasHeight;
  let maxX = -1;
  let maxY = -1;

  const enqueueIfMatching = (pixelIndex: number) => {
    if (mask[pixelIndex] !== 0) return;
    const dataIndex = pixelIndex * 4;
    const alpha = source[dataIndex + 3];
    const matches = targetA === 0
      ? alpha <= toleranceThreshold
      : alpha > 0 &&
        Math.abs(source[dataIndex] - source[startDataIndex]) <=
          toleranceThreshold &&
        Math.abs(source[dataIndex + 1] - source[startDataIndex + 1]) <=
          toleranceThreshold &&
        Math.abs(source[dataIndex + 2] - source[startDataIndex + 2]) <=
          toleranceThreshold;
    if (!matches) {
      return;
    }

    mask[pixelIndex] = 1;
    queue[queueTail] = pixelIndex;
    queueTail += 1;
  };

  enqueueIfMatching(startPixelIndex);
  while (queueHead < queueTail) {
    const pixelIndex = queue[queueHead];
    queueHead += 1;
    const x = pixelIndex % canvasWidth;
    const y = Math.floor(pixelIndex / canvasWidth);
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);

    if (x > 0) enqueueIfMatching(pixelIndex - 1);
    if (x + 1 < canvasWidth) enqueueIfMatching(pixelIndex + 1);
    if (y > 0) enqueueIfMatching(pixelIndex - canvasWidth);
    if (y + 1 < canvasHeight) enqueueIfMatching(pixelIndex + canvasWidth);
  }

  if (maxX < minX || maxY < minY) return null;
  const selectedMinX = minX;
  const selectedMinY = minY;
  const selectedMaxX = maxX;
  const selectedMaxY = maxY;
  const finalMask = mask.slice();
  for (let y = selectedMinY; y <= selectedMaxY; y += 1) {
    for (let x = selectedMinX; x <= selectedMaxX; x += 1) {
      const pixelIndex = y * canvasWidth + x;
      if (mask[pixelIndex] === 0) continue;

      if (x > 0) finalMask[pixelIndex - 1] = 1;
      if (x + 1 < canvasWidth) finalMask[pixelIndex + 1] = 1;
      if (y > 0) finalMask[pixelIndex - canvasWidth] = 1;
      if (y + 1 < canvasHeight) {
        finalMask[pixelIndex + canvasWidth] = 1;
      }
    }
  }
  minX = Math.max(0, selectedMinX - 1);
  minY = Math.max(0, selectedMinY - 1);
  maxX = Math.min(canvasWidth - 1, selectedMaxX + 1);
  maxY = Math.min(canvasHeight - 1, selectedMaxY + 1);
  const width = maxX - minX + 1;
  const height = maxY - minY + 1;
  if (width <= 0 || height <= 0) return null;

  const floatingCanvas = layerCtx.canvas.ownerDocument.createElement("canvas");
  floatingCanvas.width = width;
  floatingCanvas.height = height;
  const floatingContext = floatingCanvas.getContext("2d");
  if (!floatingContext) {
    throw new Error("Não foi possível obter o contexto 2D da varinha mágica.");
  }
  const floatingImageData = floatingContext.createImageData(width, height);
  const layerImageData = layerCtx.createImageData(canvasWidth, canvasHeight);
  layerImageData.data.set(source);

  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      const pixelIndex = y * canvasWidth + x;
      if (finalMask[pixelIndex] === 0) continue;

      const sourceIndex = pixelIndex * 4;
      const outputIndex = ((y - minY) * width + (x - minX)) * 4;
      floatingImageData.data[outputIndex] = source[sourceIndex];
      floatingImageData.data[outputIndex + 1] = source[sourceIndex + 1];
      floatingImageData.data[outputIndex + 2] = source[sourceIndex + 2];
      floatingImageData.data[outputIndex + 3] = source[sourceIndex + 3];
      layerImageData.data[sourceIndex] = 0;
      layerImageData.data[sourceIndex + 1] = 0;
      layerImageData.data[sourceIndex + 2] = 0;
      layerImageData.data[sourceIndex + 3] = 0;
    }
  }

  layerCtx.putImageData(layerImageData, 0, 0);
  floatingContext.putImageData(floatingImageData, 0, 0);

  return {
    mode: "wand",
    phase: "transforming",
    startX,
    startY,
    currentX: startX,
    currentY: startY,
    x: minX,
    y: minY,
    width,
    height,
    rotation: 0,
    floatingCanvas,
    originalImageData,
    layerId,
  };
}

export function hitTestHandles(
  px: number,
  py: number,
  sel: SelectionState,
  scale: number,
): SelectionHandle {
  const centerX = sel.x + sel.width / 2;
  const centerY = sel.y + sel.height / 2;
  const dx = px - centerX;
  const dy = py - centerY;
  const cos = Math.cos(-sel.rotation);
  const sin = Math.sin(-sel.rotation);
  const localX = dx * cos - dy * sin + sel.width / 2;
  const localY = dx * sin + dy * cos + sel.height / 2;
  const handleRadius = 6 / scale;
  const rotateY = -24 / scale;
  const rotateDistance = Math.hypot(
    localX - sel.width / 2,
    localY - rotateY,
  );

  if (rotateDistance <= handleRadius) return "rotate";
  if (Math.hypot(localX, localY) <= handleRadius) return "nw";
  if (Math.hypot(localX - sel.width, localY) <= handleRadius) return "ne";
  if (
    Math.hypot(localX - sel.width, localY - sel.height) <= handleRadius
  ) {
    return "se";
  }
  if (Math.hypot(localX, localY - sel.height) <= handleRadius) return "sw";
  if (Math.hypot(localX - sel.width / 2, localY) <= handleRadius) return "n";
  if (
    Math.hypot(localX - sel.width / 2, localY - sel.height) <= handleRadius
  ) {
    return "s";
  }
  if (Math.hypot(localX, localY - sel.height / 2) <= handleRadius) return "w";
  if (
    Math.hypot(localX - sel.width, localY - sel.height / 2) <= handleRadius
  ) {
    return "e";
  }

  if (
    localX >= 0 &&
    localX <= sel.width &&
    localY >= 0 &&
    localY <= sel.height
  ) {
    return "move";
  }
  return "outside";
}

export function renderSelectionOverlay(
  ctx: CanvasRenderingContext2D,
  sel: SelectionState,
  scale: number,
  guides?: SmartGuides,
): void {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.save();
  ctx.strokeStyle = "#3b82f6";
  ctx.fillStyle = "#ffffff";
  ctx.lineWidth = 1.5 / scale;
  ctx.setLineDash([5 / scale, 4 / scale]);

  if (sel.phase === "selecting") {
    if (sel.mode === "lasso") {
      const points = sel.lassoPoints ?? [];
      if (points.length > 0) {
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let index = 1; index < points.length; index += 1) {
          ctx.lineTo(points[index].x, points[index].y);
        }
        ctx.closePath();
        ctx.stroke();
      }
    } else {
      const left = Math.min(sel.startX, sel.currentX);
      const top = Math.min(sel.startY, sel.currentY);
      ctx.strokeRect(
        left,
        top,
        Math.abs(sel.currentX - sel.startX),
        Math.abs(sel.currentY - sel.startY),
      );
    }
    ctx.restore();
    return;
  }

  const centerX = sel.x + sel.width / 2;
  const centerY = sel.y + sel.height / 2;
  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.rotate(sel.rotation);
  ctx.drawImage(
    sel.floatingCanvas,
    -sel.width / 2,
    -sel.height / 2,
    sel.width,
    sel.height,
  );
  ctx.strokeRect(-sel.width / 2, -sel.height / 2, sel.width, sel.height);
  ctx.setLineDash([]);

  const handleSize = 8 / scale;
  const halfHandle = handleSize / 2;
  for (const [handleX, handleY] of [
    [-sel.width / 2, -sel.height / 2],
    [sel.width / 2, -sel.height / 2],
    [sel.width / 2, sel.height / 2],
    [-sel.width / 2, sel.height / 2],
    [0, -sel.height / 2],
    [0, sel.height / 2],
    [-sel.width / 2, 0],
    [sel.width / 2, 0],
  ]) {
    ctx.fillRect(
      handleX - halfHandle,
      handleY - halfHandle,
      handleSize,
      handleSize,
    );
    ctx.strokeRect(
      handleX - halfHandle,
      handleY - halfHandle,
      handleSize,
      handleSize,
    );
  }
  ctx.beginPath();
  ctx.moveTo(0, -sel.height / 2);
  ctx.lineTo(0, -sel.height / 2 - 24 / scale);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -sel.height / 2 - 24 / scale, 4 / scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  if (guides) {
    ctx.save();
    ctx.strokeStyle = "#ec4899";
    ctx.lineWidth = 1 / scale;
    ctx.setLineDash([]);
    if (guides.verticalX !== null && guides.verticalX !== undefined) {
      ctx.beginPath();
      ctx.moveTo(guides.verticalX, 0);
      ctx.lineTo(guides.verticalX, ctx.canvas.height);
      ctx.stroke();
    }
    if (guides.horizontalY !== null && guides.horizontalY !== undefined) {
      ctx.beginPath();
      ctx.moveTo(0, guides.horizontalY);
      ctx.lineTo(ctx.canvas.width, guides.horizontalY);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

export function commitSelectionToLayer(
  layerCtx: CanvasRenderingContext2D,
  sel: SelectionState,
): void {
  layerCtx.save();
  layerCtx.translate(sel.x + sel.width / 2, sel.y + sel.height / 2);
  layerCtx.rotate(sel.rotation);
  layerCtx.drawImage(
    sel.floatingCanvas,
    -sel.width / 2,
    -sel.height / 2,
    sel.width,
    sel.height,
  );
  layerCtx.restore();
}
