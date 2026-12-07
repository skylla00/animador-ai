import { useCallback, useEffect, useRef, useState } from "react";
import type {
  PointerEvent as ReactPointerEvent,
  WheelEvent as ReactWheelEvent,
} from "react";
import { useBrushStore } from "../../stores/useBrushStore";
import { useProjectStore } from "../../stores/useProjectStore";
import {
  BRUSH_PRESETS,
  drawBrushDot,
  drawBrushSegment,
  drawFillPolygon,
  floodFill,
} from "./brushes";
import type { BrushPreset } from "./brushes";
import type { CanvasPoint } from "./types";

const HISTORY_LIMIT = 30;
const MIN_ZOOM = 0.2;
const MAX_ZOOM = 8;

type DrawingPoint = CanvasPoint & { pressure: number };
type LayerSnapshot = { layerId: string; imageData: ImageData };
type StrokeBounds = { x: number; y: number; width: number; height: number };

export function useCanvasEngine() {
  const canvasWidth = useProjectStore((state) => state.canvasWidth);
  const canvasHeight = useProjectStore((state) => state.canvasHeight);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const layerCanvases = useRef(new Map<string, HTMLCanvasElement>());
  const strokeBufferRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawing = useRef(false);
  const isPanning = useRef(false);
  const spacePressed = useRef(false);
  const panStart = useRef<{
    x: number;
    y: number;
    panX: number;
    panY: number;
  } | null>(null);
  const zoomRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  const lastPoint = useRef<DrawingPoint | null>(null);
  const fillPointsRef = useRef<CanvasPoint[]>([]);
  const brushStrokeRef = useRef<{
    preset: BrushPreset;
    color: string;
  } | null>(null);
  const contextRef = useRef<CanvasRenderingContext2D | null>(null);
  const strokeContextRef = useRef<CanvasRenderingContext2D | null>(null);
  const strokeSnapshotRef = useRef<ImageData | null>(null);
  const strokeLayerIdRef = useRef<string | null>(null);
  const undoStack = useRef<LayerSnapshot[]>([]);
  const redoStack = useRef<LayerSnapshot[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [zoomPercent, setZoomPercent] = useState(100);

  const registerLayerCanvas = useCallback(
    (layerId: string, canvas: HTMLCanvasElement | null) => {
      if (canvas) {
        layerCanvases.current.set(layerId, canvas);
      } else {
        layerCanvases.current.delete(layerId);
      }
    },
    [],
  );

  const getCanvasPoint = (
    event: ReactPointerEvent<HTMLDivElement>,
  ): CanvasPoint => {
    const wrapper = event.currentTarget;
    const rect = wrapper.getBoundingClientRect();

    return {
      x: ((event.clientX - rect.left) / rect.width) * canvasWidth,
      y: ((event.clientY - rect.top) / rect.height) * canvasHeight,
    };
  };

  const getPressure = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse") return 1;
    return event.pressure > 0 ? event.pressure : 0.5;
  };

  const applyViewTransform = () => {
    const wrapper = wrapperRef.current;
    if (wrapper) {
      const { x, y } = panRef.current;
      wrapper.style.transform = `translate(${x}px, ${y}px) scale(${zoomRef.current})`;
    }
  };

  const setZoom = useCallback((value: number) => {
    const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));
    if (zoom === zoomRef.current) return;
    zoomRef.current = zoom;
    setZoomPercent(zoom * 100);
    applyViewTransform();
  }, []);

  const zoomIn = useCallback(() => setZoom(zoomRef.current + 0.1), [setZoom]);
  const zoomOut = useCallback(() => setZoom(zoomRef.current - 0.1), [setZoom]);

  const resetView = useCallback(() => {
    zoomRef.current = 1;
    panRef.current = { x: 0, y: 0 };
    setZoomPercent(100);
    applyViewTransform();
  }, []);

  const handleWheel = (event: ReactWheelEvent<HTMLDivElement>) => {
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    const oldZoom = zoomRef.current;
    const zoom = Math.min(
      MAX_ZOOM,
      Math.max(MIN_ZOOM, oldZoom * Math.exp(-event.deltaY * 0.001)),
    );
    if (zoom === oldZoom) return;

    const localX = (event.clientX - rect.left) / oldZoom;
    const localY = (event.clientY - rect.top) / oldZoom;
    const originX = rect.left - panRef.current.x;
    const originY = rect.top - panRef.current.y;
    panRef.current = {
      x: event.clientX - originX - localX * zoom,
      y: event.clientY - originY - localY * zoom,
    };
    zoomRef.current = zoom;
    setZoomPercent(zoom * 100);
    applyViewTransform();
  };

  const getLayerContext = (layerId: string) => {
    const canvas = layerCanvases.current.get(layerId);
    if (!canvas) return null;

    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Não foi possível obter o contexto 2D do canvas.");
    }

    return { canvas, context };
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
  ) => {
    if (!bounds) return;

    const { x, y, width, height } = bounds;
    layerContext.putImageData(snapshot, 0, 0, x, y, width, height);
    layerContext.save();
    layerContext.globalAlpha = opacity;
    layerContext.globalCompositeOperation = "source-over";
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

  const pushUndoSnapshot = (layerId: string, imageData: ImageData) => {
    redoStack.current = [];
    undoStack.current.push({ layerId, imageData });
    if (undoStack.current.length > HISTORY_LIMIT) {
      undoStack.current.shift();
    }
  };

  const undo = useCallback(() => {
    if (isDrawing.current) return;

    while (undoStack.current.length > 0) {
      const previous = undoStack.current.pop()!;
      if (!useProjectStore.getState().layers.some(({ id }) => id === previous.layerId)) {
        continue;
      }
      const layer = getLayerContext(previous.layerId);
      if (!layer) continue;

      const currentImage = layer.context.getImageData(
        0,
        0,
        layer.canvas.width,
        layer.canvas.height,
      );
      layer.context.putImageData(previous.imageData, 0, 0);
      redoStack.current.push({
        layerId: previous.layerId,
        imageData: currentImage,
      });
      break;
    }

    setCanUndo(undoStack.current.length > 0);
    setCanRedo(redoStack.current.length > 0);
  }, []);

  const redo = useCallback(() => {
    if (isDrawing.current) return;

    while (redoStack.current.length > 0) {
      const next = redoStack.current.pop()!;
      if (!useProjectStore.getState().layers.some(({ id }) => id === next.layerId)) {
        continue;
      }
      const layer = getLayerContext(next.layerId);
      if (!layer) continue;

      const currentImage = layer.context.getImageData(
        0,
        0,
        layer.canvas.width,
        layer.canvas.height,
      );
      layer.context.putImageData(next.imageData, 0, 0);
      undoStack.current.push({
        layerId: next.layerId,
        imageData: currentImage,
      });
      break;
    }

    setCanUndo(undoStack.current.length > 0);
    setCanRedo(redoStack.current.length > 0);
  }, []);

  const clearActiveLayer = useCallback(() => {
    const { activeLayerId, layers } = useProjectStore.getState();
    if (!activeLayerId || !layers.some(({ id }) => id === activeLayerId)) return;

    const layer = getLayerContext(activeLayerId);
    if (!layer) return;

    const snapshot = layer.context.getImageData(
      0,
      0,
      canvasWidth,
      canvasHeight,
    );
    pushUndoSnapshot(activeLayerId, snapshot);
    layer.context.clearRect(0, 0, canvasWidth, canvasHeight);
    setCanUndo(undoStack.current.length > 0);
    setCanRedo(redoStack.current.length > 0);
  }, [canvasHeight, canvasWidth]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.closest("input, textarea, select, [contenteditable='true']"))
      ) {
        return;
      }

      if (!(event.ctrlKey || event.metaKey)) return;

      const key = event.key.toLowerCase();
      if (key === "0") {
        event.preventDefault();
        resetView();
      } else if (key === "z") {
        event.preventDefault();
        if (event.shiftKey) {
          redo();
        } else {
          undo();
        }
      } else if (key === "y") {
        event.preventDefault();
        redo();
      }
    };

    const handleSpaceDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        event.code !== "Space" ||
        (target instanceof HTMLElement &&
          (target.isContentEditable ||
            target.closest("input, textarea, select, [contenteditable='true']")))
      ) {
        return;
      }
      event.preventDefault();
      spacePressed.current = true;
      if (!isPanning.current && wrapperRef.current) {
        wrapperRef.current.style.cursor = "grab";
      }
    };
    const restoreCursor = () => {
      if (!isPanning.current && wrapperRef.current) {
        wrapperRef.current.style.cursor =
          spacePressed.current || useBrushStore.getState().activeTool === "hand"
            ? "grab"
            : "crosshair";
      }
    };
    const handleSpaceUp = (event: KeyboardEvent) => {
      if (event.code !== "Space") return;
      spacePressed.current = false;
      restoreCursor();
    };
    const handleBlur = () => {
      spacePressed.current = false;
      restoreCursor();
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keydown", handleSpaceDown);
    window.addEventListener("keyup", handleSpaceUp);
    window.addEventListener("blur", handleBlur);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keydown", handleSpaceDown);
      window.removeEventListener("keyup", handleSpaceUp);
      window.removeEventListener("blur", handleBlur);
    };
  }, [redo, resetView, undo]);

  useEffect(() => {
    undoStack.current = [];
    redoStack.current = [];
    setCanUndo(false);
    setCanRedo(false);
  }, [canvasWidth, canvasHeight]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const wrapper = event.currentTarget;
    const { activeTool } = useBrushStore.getState();
    const shouldPan =
      event.button === 1 ||
      (event.button === 0 && (activeTool === "hand" || spacePressed.current));
    if (shouldPan) {
      event.preventDefault();
      wrapper.setPointerCapture(event.pointerId);
      isPanning.current = true;
      panStart.current = {
        x: event.clientX,
        y: event.clientY,
        panX: panRef.current.x,
        panY: panRef.current.y,
      };
      if (wrapperRef.current) wrapperRef.current.style.cursor = "grabbing";
      return;
    }
    if (event.button !== 0) return;

    const { activeLayerId, layers } = useProjectStore.getState();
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
      const { color, fillTolerance } = useBrushStore.getState();
      const point = getCanvasPoint(event);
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
        const visibleCanvas = layerCanvases.current.get(visibleLayer.id);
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
          activeImage.data[index + 3] = compositeAfter.data[index + 3];
        }
        layer.context.putImageData(activeImage, 0, 0);
        pushUndoSnapshot(activeLayerId, snapshot);
      }
      setCanUndo(undoStack.current.length > 0);
      setCanRedo(redoStack.current.length > 0);
      return;
    }

    wrapper.setPointerCapture(event.pointerId);
    strokeSnapshotRef.current = snapshot;
    strokeLayerIdRef.current = activeLayerId;
    contextRef.current = layer.context;
    const { color, brushSize, eraserSize, activeBrushId } =
      useBrushStore.getState();
    layer.context.globalCompositeOperation =
      activeTool === "eraser" ? "destination-out" : "source-over";
    layer.context.strokeStyle = color;
    layer.context.fillStyle = color;
    layer.context.lineWidth = activeTool === "eraser" ? eraserSize : brushSize;
    layer.context.lineCap = "round";
    layer.context.lineJoin = "round";

    const point: DrawingPoint = {
      ...getCanvasPoint(event),
      pressure: getPressure(event),
    };
    if (activeTool === "brush") {
      const selectedPreset = BRUSH_PRESETS.find(
        ({ id }) => id === activeBrushId,
      );
      if (!selectedPreset) {
        throw new Error(`Pincel desconhecido: ${activeBrushId}`);
      }
      const preset = { ...selectedPreset, size: brushSize };
      brushStrokeRef.current = { preset, color };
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
      );
    } else {
      brushStrokeRef.current = null;
      strokeContextRef.current = null;
      layer.context.beginPath();
      layer.context.arc(point.x, point.y, layer.context.lineWidth / 2, 0, Math.PI * 2);
      layer.context.fill();
    }

    lastPoint.current = point;
    isDrawing.current = true;
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (isPanning.current && panStart.current) {
      const start = panStart.current;
      panRef.current = {
        x: start.panX + event.clientX - start.x,
        y: start.panY + event.clientY - start.y,
      };
      applyViewTransform();
      return;
    }

    const context = contextRef.current;
    const previousPoint = lastPoint.current;
    if (!isDrawing.current || !context || !previousPoint) return;

    const point: DrawingPoint = {
      ...getCanvasPoint(event),
      pressure: getPressure(event),
    };
    const brushStroke = brushStrokeRef.current;
    if (brushStroke) {
      const smoothing = brushStroke.preset.stabilization;
      point.x =
        previousPoint.x + (point.x - previousPoint.x) * (1 - smoothing);
      point.y =
        previousPoint.y + (point.y - previousPoint.y) * (1 - smoothing);
    }

    if (Math.hypot(point.x - previousPoint.x, point.y - previousPoint.y) < 0.5) {
      return;
    }

    if (brushStroke) {
      const strokeContext = strokeContextRef.current;
      const snapshot = strokeSnapshotRef.current;
      if (!strokeContext || !snapshot) {
        throw new Error("O buffer do traço não está disponível.");
      }
      if (brushStroke.preset.id === "fill") {
        fillPointsRef.current.push({ x: point.x, y: point.y });
        strokeContext.clearRect(
          0,
          0,
          strokeContext.canvas.width,
          strokeContext.canvas.height,
        );
        drawFillPolygon(strokeContext, fillPointsRef.current, brushStroke.color);
        const bounds = getStrokeBounds(
          fillPointsRef.current,
          1,
          context.canvas.width,
          context.canvas.height,
        );
        renderStrokePreview(
          context,
          snapshot,
          strokeContext,
          bounds,
          brushStroke.preset.opacity,
        );
      } else {
        drawBrushSegment(
          strokeContext,
          previousPoint,
          point,
          brushStroke.color,
          brushStroke.preset,
        );
        const bounds = getStrokeBounds(
          [previousPoint, point],
          brushStroke.preset.size / 2 + 1,
          context.canvas.width,
          context.canvas.height,
        );
        renderStrokePreview(
          context,
          snapshot,
          strokeContext,
          bounds,
          brushStroke.preset.opacity,
        );
      }
    } else {
      context.beginPath();
      context.moveTo(previousPoint.x, previousPoint.y);
      context.lineTo(point.x, point.y);
      context.stroke();
    }
    lastPoint.current = point;
  };

  const finishDrawing = (event: ReactPointerEvent<HTMLDivElement>) => {
    const wrapper = event.currentTarget;
    if (wrapper.hasPointerCapture(event.pointerId)) {
      wrapper.releasePointerCapture(event.pointerId);
    }

    if (isPanning.current) {
      isPanning.current = false;
      panStart.current = null;
      if (wrapperRef.current) {
        wrapperRef.current.style.cursor =
          spacePressed.current || useBrushStore.getState().activeTool === "hand"
            ? "grab"
            : "crosshair";
      }
      return;
    }

    if (isDrawing.current) {
      const snapshot = strokeSnapshotRef.current;
      const layerId = strokeLayerIdRef.current;
      if (snapshot && layerId) {
        pushUndoSnapshot(layerId, snapshot);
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
    lastPoint.current = null;
    fillPointsRef.current = [];
    brushStrokeRef.current = null;
    contextRef.current = null;
    strokeContextRef.current = null;
    strokeSnapshotRef.current = null;
    strokeLayerIdRef.current = null;
    setCanUndo(undoStack.current.length > 0);
    setCanRedo(redoStack.current.length > 0);
  };

  return {
    wrapperRef,
    registerLayerCanvas,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp: finishDrawing,
    handlePointerCancel: finishDrawing,
    handleWheel,
    zoomPercent,
    setZoom,
    zoomIn,
    zoomOut,
    resetView,
    canUndo,
    canRedo,
    undo,
    redo,
    clearActiveLayer,
  };
}
