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

export function useCanvasEngine() {
  const canvasWidth = useProjectStore((state) => state.canvasWidth);
  const canvasHeight = useProjectStore((state) => state.canvasHeight);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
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
  const strokeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokeContextRef = useRef<CanvasRenderingContext2D | null>(null);
  const strokeSnapshotRef = useRef<ImageData | null>(null);
  const undoStack = useRef<ImageData[]>([]);
  const redoStack = useRef<ImageData[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [zoomPercent, setZoomPercent] = useState(100);

  const getCanvasPoint = (
    event: ReactPointerEvent<HTMLCanvasElement>,
  ): CanvasPoint => {
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();

    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const getPressure = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (event.pointerType === "mouse") return 1;
    return event.pressure > 0 ? event.pressure : 0.5;
  };

  const applyViewTransform = () => {
    const wrapper = wrapperRef.current;
    if (wrapper) {
      const { x, y } = panRef.current;
      wrapper.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${zoomRef.current})`;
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

  const handleWheel = (event: ReactWheelEvent<HTMLCanvasElement>) => {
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

  const getCanvasContext = () => {
    const canvas = canvasRef.current;
    if (!canvas) {
      throw new Error("O canvas ainda não está disponível.");
    }

    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Não foi possível obter o contexto 2D do canvas.");
    }

    return { canvas, context };
  };

  const undo = useCallback(() => {
    if (isDrawing.current || undoStack.current.length === 0) return;

    const { canvas, context } = getCanvasContext();
    const previousImage = undoStack.current[undoStack.current.length - 1];
    const currentImage = context.getImageData(0, 0, canvas.width, canvas.height);

    context.putImageData(previousImage, 0, 0);
    undoStack.current.pop();
    redoStack.current.push(currentImage);
    setCanUndo(undoStack.current.length > 0);
    setCanRedo(redoStack.current.length > 0);
  }, []);

  const redo = useCallback(() => {
    if (isDrawing.current || redoStack.current.length === 0) return;

    const { canvas, context } = getCanvasContext();
    const nextImage = redoStack.current[redoStack.current.length - 1];
    const currentImage = context.getImageData(0, 0, canvas.width, canvas.height);

    context.putImageData(nextImage, 0, 0);
    redoStack.current.pop();
    undoStack.current.push(currentImage);
    setCanUndo(undoStack.current.length > 0);
    setCanRedo(redoStack.current.length > 0);
  }, []);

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

  const handlePointerDown = (
    event: ReactPointerEvent<HTMLCanvasElement>,
  ) => {
    const canvas = event.currentTarget;
    const { activeTool } = useBrushStore.getState();
    const shouldPan =
      event.button === 1 ||
      (event.button === 0 && (activeTool === "hand" || spacePressed.current));
    if (shouldPan) {
      event.preventDefault();
      canvas.setPointerCapture(event.pointerId);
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

    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Não foi possível obter o contexto 2D do canvas.");
    }

    event.preventDefault();
    const snapshot = context.getImageData(0, 0, canvas.width, canvas.height);
    if (activeTool === "fill") {
      const { color, fillTolerance } = useBrushStore.getState();
      const point = getCanvasPoint(event);
      if (floodFill(context, point.x, point.y, color, fillTolerance)) {
        redoStack.current = [];
        undoStack.current.push(snapshot);
        if (undoStack.current.length > HISTORY_LIMIT) {
          undoStack.current.shift();
        }
      }
      setCanUndo(undoStack.current.length > 0);
      setCanRedo(redoStack.current.length > 0);
      return;
    }

    canvas.setPointerCapture(event.pointerId);
    strokeSnapshotRef.current = snapshot;
    contextRef.current = context;
    const { color, brushSize, eraserSize, activeBrushId } =
      useBrushStore.getState();
    context.globalCompositeOperation =
      activeTool === "eraser" ? "destination-out" : "source-over";
    context.strokeStyle = color;
    context.fillStyle = color;
    context.lineWidth = activeTool === "eraser" ? eraserSize : brushSize;
    context.lineCap = "round";
    context.lineJoin = "round";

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
      let strokeCanvas = strokeCanvasRef.current;
      if (!strokeCanvas) {
        strokeCanvas = canvas.ownerDocument.createElement("canvas");
        strokeCanvasRef.current = strokeCanvas;
      }
      if (
        strokeCanvas.width !== canvas.width ||
        strokeCanvas.height !== canvas.height
      ) {
        strokeCanvas.width = canvas.width;
        strokeCanvas.height = canvas.height;
      }
      const strokeContext = strokeCanvas.getContext("2d");
      if (!strokeContext) {
        throw new Error("Não foi possível obter o contexto do traço temporário.");
      }
      strokeContextRef.current = strokeContext;
      strokeContext.clearRect(0, 0, strokeCanvas.width, strokeCanvas.height);
      if (preset.id === "fill") {
        drawFillPolygon(strokeContext, fillPointsRef.current, color);
      } else {
        drawBrushDot(strokeContext, point, color, preset);
      }
      context.save();
      context.globalAlpha = preset.opacity;
      context.globalCompositeOperation = "source-over";
      context.drawImage(strokeCanvas, 0, 0);
      context.restore();
    } else {
      brushStrokeRef.current = null;
      strokeContextRef.current = null;
      context.beginPath();
      context.arc(point.x, point.y, context.lineWidth / 2, 0, Math.PI * 2);
      context.fill();
    }

    lastPoint.current = point;
    isDrawing.current = true;
  };

  const handlePointerMove = (
    event: ReactPointerEvent<HTMLCanvasElement>,
  ) => {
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
      const strokeCanvas = strokeCanvasRef.current;
      const strokeContext = strokeContextRef.current;
      const snapshot = strokeSnapshotRef.current;
      if (!strokeCanvas || !strokeContext || !snapshot) {
        throw new Error("O buffer do traço não está disponível.");
      }
      if (brushStroke.preset.id === "fill") {
        fillPointsRef.current.push({ x: point.x, y: point.y });
        strokeContext.clearRect(0, 0, strokeCanvas.width, strokeCanvas.height);
        drawFillPolygon(strokeContext, fillPointsRef.current, brushStroke.color);
      } else {
        drawBrushSegment(
          strokeContext,
          previousPoint,
          point,
          brushStroke.color,
          brushStroke.preset,
        );
      }
      context.putImageData(snapshot, 0, 0);
      context.save();
      context.globalAlpha = brushStroke.preset.opacity;
      context.globalCompositeOperation = "source-over";
      context.drawImage(strokeCanvas, 0, 0);
      context.restore();
    } else {
      context.beginPath();
      context.moveTo(previousPoint.x, previousPoint.y);
      context.lineTo(point.x, point.y);
      context.stroke();
    }
    lastPoint.current = point;
  };

  const finishDrawing = (
    event: ReactPointerEvent<HTMLCanvasElement>,
  ) => {
    const canvas = event.currentTarget;
    if (canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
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
      const context = contextRef.current;
      const snapshot = strokeSnapshotRef.current;
      const strokeCanvas = strokeCanvasRef.current;
      const brushStroke = brushStrokeRef.current;
      if (brushStroke && context && snapshot && strokeCanvas) {
        context.putImageData(snapshot, 0, 0);
        context.save();
        context.globalAlpha = brushStroke.preset.opacity;
        context.globalCompositeOperation = "source-over";
        context.drawImage(strokeCanvas, 0, 0);
        context.restore();
      }
      if (snapshot) {
        redoStack.current = [];
        undoStack.current.push(snapshot);
        if (undoStack.current.length > HISTORY_LIMIT) {
          undoStack.current.shift();
        }
      }
      if (strokeContextRef.current && strokeCanvas) {
        strokeContextRef.current.clearRect(
          0,
          0,
          strokeCanvas.width,
          strokeCanvas.height,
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
    setCanUndo(undoStack.current.length > 0);
    setCanRedo(redoStack.current.length > 0);
  };

  return {
    canvasRef,
    wrapperRef,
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
  };
}
