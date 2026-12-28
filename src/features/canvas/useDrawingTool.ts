import { useEffect, useRef } from "react";
import type {
  MutableRefObject,
  PointerEvent as ReactPointerEvent,
  RefObject,
} from "react";
import { useBrushStore } from "../../stores/useBrushStore";
import { useProjectStore } from "../../stores/useProjectStore";
import {
  BRUSH_PRESETS,
  drawEraserDot,
  drawEraserSegment,
  drawBrushDot,
  drawBrushSegment,
  drawFillPolygon,
  floodFill,
} from "./brushes";
import type { BrushPreset } from "./brushes";
import { createStabilizer } from "./stabilizer";
import type { CanvasPoint } from "./types";

type DrawingPoint = CanvasPoint & { pressure: number };
type StrokeBounds = { x: number; y: number; width: number; height: number };
type EraserStroke = { size: number; hardness: number; opacity: number };
type LayerContextGetter = (
  layerId: string,
) => { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D } | null;
type CanvasPointGetter = (
  event: ReactPointerEvent<HTMLDivElement>,
) => CanvasPoint;

export type DrawingHistoryActions = {
  pushUndoSnapshot: (layerId: string, imageData: ImageData) => void;
  syncHistoryState: () => void;
};

type UseDrawingToolOptions = {
  layerCanvasesRef: RefObject<Map<string, HTMLCanvasElement>>;
  getLayerContext: LayerContextGetter;
  getCanvasPoint: CanvasPointGetter;
  historyActionsRef: MutableRefObject<DrawingHistoryActions | null>;
};

const getPressure = (event: ReactPointerEvent<HTMLDivElement>) => {
  if (event.pointerType === "mouse") return 1;
  return event.pressure > 0 ? event.pressure : 0.5;
};

const getStrokeBounds = (
  points: readonly CanvasPoint[],
  padding: number,
  width: number,
  height: number,
): StrokeBounds | null => {
  if (points.length === 0) return null;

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

  const minX = Math.max(0, Math.floor(minPointX - padding));
  const minY = Math.max(0, Math.floor(minPointY - padding));
  const maxX = Math.min(width, Math.ceil(maxPointX + padding));
  const maxY = Math.min(height, Math.ceil(maxPointY + padding));
  if (maxX <= minX || maxY <= minY) return null;
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
};

const renderStrokePreview = (
  layerContext: CanvasRenderingContext2D,
  snapshot: ImageData,
  strokeContext: CanvasRenderingContext2D,
  bounds: StrokeBounds | null,
  opacity: number,
  compositeOperation: GlobalCompositeOperation,
) => {
  if (!bounds) return;

  const { x, y, width, height } = bounds;
  layerContext.putImageData(snapshot, 0, 0, x, y, width, height);
  layerContext.save();
  layerContext.globalAlpha = opacity;
  layerContext.globalCompositeOperation = compositeOperation;
  layerContext.drawImage(
    strokeContext.canvas,
    x,
    y,
    width,
    height,
    x,
    y,
    width,
    height,
  );
  layerContext.restore();
};

export function useDrawingTool({
  layerCanvasesRef,
  getLayerContext,
  getCanvasPoint,
  historyActionsRef,
}: UseDrawingToolOptions) {
  const isDrawing = useRef(false);
  const lastPoint = useRef<DrawingPoint | null>(null);
  const fillPointsRef = useRef<CanvasPoint[]>([]);
  const brushStrokeRef = useRef<{
    preset: BrushPreset;
    color: string;
    alphaLock: boolean;
  } | null>(null);
  const eraserStrokeRef = useRef<EraserStroke | null>(null);
  const strokeBufferRef = useRef<HTMLCanvasElement | null>(null);
  const contextRef = useRef<CanvasRenderingContext2D | null>(null);
  const strokeContextRef = useRef<CanvasRenderingContext2D | null>(null);
  const strokeSnapshotRef = useRef<ImageData | null>(null);
  const strokeLayerIdRef = useRef<string | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const stabilizerRef = useRef<ReturnType<typeof createStabilizer> | null>(null);
  const frameRef = useRef(0);
  const stampCarryRef = useRef({ distance: 0 });

  useEffect(() => () => cancelAnimationFrame(frameRef.current), []);

  const historyActions = () => {
    if (!historyActionsRef.current) {
      throw new Error("O histórico do canvas não está disponível.");
    }
    return historyActionsRef.current;
  };

  const executeFloodFill = (
    activeLayerId: string,
    layer: { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D },
    point: CanvasPoint,
    snapshot: ImageData,
  ) => {
    const { color, fillTolerance } = useBrushStore.getState();
    const { layers } = useProjectStore.getState();
    const alphaLock =
      layers.find(({ id }) => id === activeLayerId)?.alphaLock === true;
    const collisionCanvas = layer.canvas.ownerDocument.createElement("canvas");
    collisionCanvas.width = layer.canvas.width;
    collisionCanvas.height = layer.canvas.height;
    const collisionContext = collisionCanvas.getContext("2d");
    if (!collisionContext) {
      throw new Error("Não foi possível obter o contexto 2D do mapa de colisão.");
    }
    collisionContext.fillStyle = "#ffffff";
    collisionContext.fillRect(0, 0, collisionCanvas.width, collisionCanvas.height);
    for (const visibleLayer of layers) {
      if (!visibleLayer.visible) continue;
      const visibleCanvas = layerCanvasesRef.current.get(visibleLayer.id);
      if (visibleCanvas) collisionContext.drawImage(visibleCanvas, 0, 0);
    }

    const compositeBefore = collisionContext.getImageData(
      0,
      0,
      collisionCanvas.width,
      collisionCanvas.height,
    );
    if (floodFill(collisionContext, point.x, point.y, color, fillTolerance)) {
      const compositeAfter = collisionContext.getImageData(
        0,
        0,
        collisionCanvas.width,
        collisionCanvas.height,
      );
      const activeImage = layer.context.getImageData(
        0,
        0,
        layer.canvas.width,
        layer.canvas.height,
      );
      for (let index = 0; index < compositeAfter.data.length; index += 4) {
        if (
          compositeBefore.data[index] === compositeAfter.data[index] &&
          compositeBefore.data[index + 1] === compositeAfter.data[index + 1] &&
          compositeBefore.data[index + 2] === compositeAfter.data[index + 2] &&
          compositeBefore.data[index + 3] === compositeAfter.data[index + 3]
        ) {
          continue;
        }
        activeImage.data[index] = compositeAfter.data[index];
        activeImage.data[index + 1] = compositeAfter.data[index + 1];
        activeImage.data[index + 2] = compositeAfter.data[index + 2];
        if (alphaLock) {
          if (activeImage.data[index + 3] === 0) continue;
        } else {
          activeImage.data[index + 3] = compositeAfter.data[index + 3];
        }
      }
      layer.context.putImageData(activeImage, 0, 0);
      historyActions().pushUndoSnapshot(activeLayerId, snapshot);
    }
    historyActions().syncHistoryState();
  };

  const handleDrawDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    // Ignora um segundo dedo ou a palma da mão durante o traço.
    if (isDrawing.current) return;
    const { activeTool } = useBrushStore.getState();
    const { activeLayerId, layers } = useProjectStore.getState();
    const alphaLock =
      activeTool === "brush" &&
      layers.find(({ id }) => id === activeLayerId)?.alphaLock === true;
    const layer = getLayerContext(activeLayerId);
    if (!layer) {
      throw new Error(`O canvas da camada ativa "${activeLayerId}" não está disponível.`);
    }

    event.preventDefault();
    const snapshot = layer.context.getImageData(
      0,
      0,
      layer.canvas.width,
      layer.canvas.height,
    );
    if (activeTool === "fill") {
      executeFloodFill(
        activeLayerId,
        layer,
        getCanvasPoint(event),
        snapshot,
      );
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    strokeSnapshotRef.current = snapshot;
    strokeLayerIdRef.current = activeLayerId;
    contextRef.current = layer.context;
    const {
      color,
      brushSize,
      eraserSize,
      eraserHardness,
      eraserOpacity,
      activeBrushId,
      brushOpacities,
      brushStabilizations,
    } = useBrushStore.getState();
    layer.context.globalCompositeOperation = alphaLock
      ? "source-atop"
      : "source-over";
    layer.context.strokeStyle = color;
    layer.context.fillStyle = color;
    layer.context.lineWidth = brushSize;
    layer.context.lineCap = "round";
    layer.context.lineJoin = "round";

    const point: DrawingPoint = {
      ...getCanvasPoint(event),
      pressure: getPressure(event),
    };
    if (activeTool === "brush") {
      eraserStrokeRef.current = null;
      const selectedPreset = BRUSH_PRESETS.find(
        ({ id }) => id === activeBrushId,
      );
      if (!selectedPreset) {
        throw new Error(`Pincel desconhecido: ${activeBrushId}`);
      }
      const preset = {
        ...selectedPreset,
        size: brushSize,
        opacity: brushOpacities[activeBrushId] / 100,
        stabilization: brushStabilizations[activeBrushId] / 100,
      };
      brushStrokeRef.current = { preset, color, alphaLock };
      fillPointsRef.current =
        preset.id === "fill" ? [{ x: point.x, y: point.y }] : [];
      let strokeBuffer = strokeBufferRef.current;
      if (!strokeBuffer) {
        strokeBuffer = layer.canvas.ownerDocument.createElement("canvas");
        strokeBufferRef.current = strokeBuffer;
      }
      if (
        strokeBuffer.width !== layer.canvas.width ||
        strokeBuffer.height !== layer.canvas.height
      ) {
        strokeBuffer.width = layer.canvas.width;
        strokeBuffer.height = layer.canvas.height;
      }
      const strokeContext = strokeBuffer.getContext("2d");
      if (!strokeContext) {
        throw new Error("Não foi possível obter o contexto do traço temporário.");
      }
      strokeContextRef.current = strokeContext;
      strokeContext.clearRect(0, 0, strokeBuffer.width, strokeBuffer.height);
      if (preset.id === "fill") {
        drawFillPolygon(strokeContext, fillPointsRef.current, color);
      } else {
        drawBrushDot(strokeContext, point, color, preset);
      }
      const bounds = getStrokeBounds(
        [point],
        preset.size / 2 + 1,
        layer.canvas.width,
        layer.canvas.height,
      );
      renderStrokePreview(
        layer.context,
        snapshot,
        strokeContext,
        bounds,
        preset.opacity,
        alphaLock ? "source-atop" : "source-over",
      );
    } else if (activeTool === "eraser") {
      brushStrokeRef.current = null;
      eraserStrokeRef.current = {
        size: eraserSize,
        hardness: eraserHardness,
        opacity: eraserOpacity / 100,
      };
      let strokeBuffer = strokeBufferRef.current;
      if (!strokeBuffer) {
        strokeBuffer = layer.canvas.ownerDocument.createElement("canvas");
        strokeBufferRef.current = strokeBuffer;
      }
      if (
        strokeBuffer.width !== layer.canvas.width ||
        strokeBuffer.height !== layer.canvas.height
      ) {
        strokeBuffer.width = layer.canvas.width;
        strokeBuffer.height = layer.canvas.height;
      }
      const strokeContext = strokeBuffer.getContext("2d");
      if (!strokeContext) {
        throw new Error("Não foi possível obter o contexto do traço temporário.");
      }
      strokeContextRef.current = strokeContext;
      strokeContext.clearRect(0, 0, strokeBuffer.width, strokeBuffer.height);
      drawEraserDot(strokeContext, point, eraserSize, eraserHardness);
      const bounds = getStrokeBounds(
        [point],
        eraserSize / 2 + 1,
        layer.canvas.width,
        layer.canvas.height,
      );
      renderStrokePreview(
        layer.context,
        snapshot,
        strokeContext,
        bounds,
        eraserOpacity / 100,
        "destination-out",
      );
    } else {
      eraserStrokeRef.current = null;
      strokeContextRef.current = null;
      brushStrokeRef.current = null;
      strokeContextRef.current = null;
      layer.context.beginPath();
      layer.context.arc(point.x, point.y, layer.context.lineWidth / 2, 0, Math.PI * 2);
      layer.context.fill();
    }

    lastPoint.current = point;
    isDrawing.current = true;
    pointerIdRef.current = event.pointerId;
    stampCarryRef.current = { distance: 0 };
    const stroke = brushStrokeRef.current;
    stabilizerRef.current =
      stroke || eraserStrokeRef.current
        ? createStabilizer(
            point,
            stroke ? stroke.preset.stabilization : 0,
            performance.now(),
          )
        : null;
    // Mantém o traço alcançando o cursor mesmo com a caneta parada.
    const tick = () => {
      drawPoints(stabilizerRef.current?.advance(performance.now()) ?? []);
      frameRef.current = requestAnimationFrame(tick);
    };
    cancelAnimationFrame(frameRef.current);
    if (stabilizerRef.current) frameRef.current = requestAnimationFrame(tick);
  };

  // Desenha todos os pontos no buffer e atualiza a camada uma única vez.
  const drawPoints = (points: DrawingPoint[]) => {
    const context = contextRef.current;
    const strokeContext = strokeContextRef.current;
    const snapshot = strokeSnapshotRef.current;
    let previous = lastPoint.current;
    if (!context || !strokeContext || !snapshot || !previous) return;
    if (points.length === 0) return;
    const brushStroke = brushStrokeRef.current;
    const eraserStroke = eraserStrokeRef.current;
    const isFill = brushStroke?.preset.id === "fill";
    const touched: CanvasPoint[] = [previous];

    for (const point of points) {
      if (isFill) {
        fillPointsRef.current.push({ x: point.x, y: point.y });
      } else if (brushStroke) {
        drawBrushSegment(
          strokeContext,
          previous,
          point,
          brushStroke.color,
          brushStroke.preset,
          stampCarryRef.current,
        );
      } else if (eraserStroke) {
        drawEraserSegment(
          strokeContext,
          previous,
          point,
          eraserStroke.size,
          eraserStroke.hardness,
          stampCarryRef.current,
        );
      }
      touched.push(point);
      previous = point;
    }
    lastPoint.current = previous;

    if (brushStroke && isFill) {
      strokeContext.clearRect(
        0,
        0,
        strokeContext.canvas.width,
        strokeContext.canvas.height,
      );
      drawFillPolygon(strokeContext, fillPointsRef.current, brushStroke.color);
    }
    const size = brushStroke?.preset.size ?? eraserStroke?.size ?? 0;
    renderStrokePreview(
      context,
      snapshot,
      strokeContext,
      getStrokeBounds(
        isFill ? fillPointsRef.current : touched,
        isFill ? 1 : size / 2 + 1,
        context.canvas.width,
        context.canvas.height,
      ),
      brushStroke?.preset.opacity ?? eraserStroke?.opacity ?? 1,
      brushStroke
        ? brushStroke.alphaLock
          ? "source-atop"
          : "source-over"
        : "destination-out",
    );
  };

  const handleDrawMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!isDrawing.current || event.pointerId !== pointerIdRef.current) return;
    const stabilizer = stabilizerRef.current;
    if (!stabilizer) {
      const context = contextRef.current;
      const previous = lastPoint.current;
      if (!context || !previous) return;
      const point = { ...getCanvasPoint(event), pressure: getPressure(event) };
      context.beginPath();
      context.moveTo(previous.x, previous.y);
      context.lineTo(point.x, point.y);
      context.stroke();
      lastPoint.current = point;
      return;
    }

    // Usa todas as amostras da mesa, não só uma por quadro.
    const native = event.nativeEvent;
    const coalesced = native.getCoalescedEvents?.() ?? [];
    const samples = coalesced.length > 0 ? coalesced : [native];
    const now = performance.now();
    const first = samples[0].timeStamp;
    const span = samples[samples.length - 1].timeStamp - first;
    const currentTarget = event.currentTarget;
    samples.forEach((sample, index) => {
      const { clientX, clientY, pointerType, pressure } = sample;
      const synthetic = {
        currentTarget,
        clientX,
        clientY,
        pointerType,
        pressure,
      } as ReactPointerEvent<HTMLDivElement>;
      // Preserva o intervalo real entre amostras, terminando em `now`.
      const time = now - (span - (sample.timeStamp - first));
      drawPoints(
        stabilizer.move(
          { ...getCanvasPoint(synthetic), pressure: getPressure(synthetic) },
          index === samples.length - 1 ? now : time,
        ),
      );
    });
  };

  const handleDrawUp = (event?: ReactPointerEvent<HTMLDivElement>) => {
    if (event && isDrawing.current && event.pointerId !== pointerIdRef.current) {
      return;
    }
    cancelAnimationFrame(frameRef.current);
    if (isDrawing.current) {
      drawPoints(stabilizerRef.current?.finish() ?? []);
      const snapshot = strokeSnapshotRef.current;
      const layerId = strokeLayerIdRef.current;
      if (snapshot && layerId) {
        historyActions().pushUndoSnapshot(layerId, snapshot);
      }
      if (strokeContextRef.current) {
        strokeContextRef.current.clearRect(
          0,
          0,
          strokeContextRef.current.canvas.width,
          strokeContextRef.current.canvas.height,
        );
      }
    }

    isDrawing.current = false;
    pointerIdRef.current = null;
    stabilizerRef.current = null;
    lastPoint.current = null;
    fillPointsRef.current = [];
    brushStrokeRef.current = null;
    eraserStrokeRef.current = null;
    contextRef.current = null;
    strokeContextRef.current = null;
    strokeSnapshotRef.current = null;
    strokeLayerIdRef.current = null;
    historyActions().syncHistoryState();
  };

  return {
    isDrawing,
    handleDrawDown,
    handleDrawMove,
    handleDrawUp,
  };
}