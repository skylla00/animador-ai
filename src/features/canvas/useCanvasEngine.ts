import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { useBrushStore } from "../../stores/useBrushStore";
import type { CanvasPoint } from "./types";

const HISTORY_LIMIT = 30;
const CANVAS_WIDTH = 1280;
const CANVAS_HEIGHT = 720;

export function useCanvasEngine() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawing = useRef(false);
  const lastPoint = useRef<CanvasPoint | null>(null);
  const contextRef = useRef<CanvasRenderingContext2D | null>(null);
  const undoStack = useRef<ImageData[]>([]);
  const redoStack = useRef<ImageData[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const getCanvasPoint = (
    event: ReactPointerEvent<HTMLCanvasElement>,
  ): CanvasPoint => {
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();

    return {
      x: ((event.clientX - rect.left) / rect.width) * CANVAS_WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * CANVAS_HEIGHT,
    };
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
    if (undoStack.current.length === 0) return;

    const { context } = getCanvasContext();
    const previousImage = undoStack.current[undoStack.current.length - 1];
    const currentImage = context.getImageData(
      0,
      0,
      CANVAS_WIDTH,
      CANVAS_HEIGHT,
    );

    context.putImageData(previousImage, 0, 0);
    undoStack.current.pop();
    redoStack.current.push(currentImage);
    setCanUndo(undoStack.current.length > 0);
    setCanRedo(redoStack.current.length > 0);
  }, []);

  const redo = useCallback(() => {
    if (redoStack.current.length === 0) return;

    const { context } = getCanvasContext();
    const nextImage = redoStack.current[redoStack.current.length - 1];
    const currentImage = context.getImageData(
      0,
      0,
      CANVAS_WIDTH,
      CANVAS_HEIGHT,
    );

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
      if (key === "z") {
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

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [redo, undo]);

  const handlePointerDown = (
    event: ReactPointerEvent<HTMLCanvasElement>,
  ) => {
    const canvas = event.currentTarget;
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Não foi possível obter o contexto 2D do canvas.");
    }

    event.preventDefault();
    const snapshot = context.getImageData(
      0,
      0,
      CANVAS_WIDTH,
      CANVAS_HEIGHT,
    );
    canvas.setPointerCapture(event.pointerId);

    redoStack.current = [];
    undoStack.current.push(snapshot);
    if (undoStack.current.length + redoStack.current.length > HISTORY_LIMIT) {
      undoStack.current.shift();
    }

    contextRef.current = context;
    const { activeTool, color, brushSize, eraserSize } =
      useBrushStore.getState();
    context.globalCompositeOperation =
      activeTool === "eraser" ? "destination-out" : "source-over";
    context.strokeStyle = color;
    context.fillStyle = color;
    context.lineWidth = activeTool === "eraser" ? eraserSize : brushSize;
    context.lineCap = "round";
    context.lineJoin = "round";

    const point = getCanvasPoint(event);
    context.beginPath();
    context.arc(point.x, point.y, context.lineWidth / 2, 0, Math.PI * 2);
    context.fill();

    lastPoint.current = point;
    isDrawing.current = true;
  };

  const handlePointerMove = (
    event: ReactPointerEvent<HTMLCanvasElement>,
  ) => {
    const context = contextRef.current;
    const previousPoint = lastPoint.current;
    if (!isDrawing.current || !context || !previousPoint) return;

    const point = getCanvasPoint(event);
    context.beginPath();
    context.moveTo(previousPoint.x, previousPoint.y);
    context.lineTo(point.x, point.y);
    context.stroke();
    lastPoint.current = point;
  };

  const finishDrawing = (
    event: ReactPointerEvent<HTMLCanvasElement>,
  ) => {
    const canvas = event.currentTarget;
    if (canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }

    isDrawing.current = false;
    lastPoint.current = null;
    contextRef.current = null;
    setCanUndo(undoStack.current.length > 0);
    setCanRedo(redoStack.current.length > 0);
  };

  return {
    canvasRef,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp: finishDrawing,
    handlePointerCancel: finishDrawing,
    canUndo,
    canRedo,
    undo,
    redo,
  };
}
