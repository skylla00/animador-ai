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
import {
  applyMoveSnapping,
  applyRotationSnapping,
  commitSelectionToLayer,
  extractLassoSelection,
  extractRectSelection,
  extractWandSelection,
  flipSelectionCanvas,
  hitTestHandles,
  renderSelectionOverlay,
} from "./selection";
import type {
  SelectionHandle,
  SelectionState,
  SmartGuides,
} from "./selection";

const HISTORY_LIMIT = 30;
const MIN_ZOOM = 0.2;
const MAX_ZOOM = 8;

type DrawingPoint = CanvasPoint & { pressure: number };
type LayerSnapshot = { layerId: string; imageData: ImageData };
type StrokeBounds = { x: number; y: number; width: number; height: number };
type TransformAction =
  | "none"
  | "creating"
  | "moving"
  | "resizing"
  | "rotating";
type TransformStart = {
  handle: SelectionHandle;
  pointerX: number;
  pointerY: number;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  centerX: number;
  centerY: number;
  anchorX: number;
  anchorY: number;
  cornerX: number;
  cornerY: number;
  pointerAngle: number;
};

export function useCanvasEngine() {
  const canvasWidth = useProjectStore((state) => state.canvasWidth);
  const canvasHeight = useProjectStore((state) => state.canvasHeight);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const layerCanvases = useRef(new Map<string, HTMLCanvasElement>());
  const selectionCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const selectionRef = useRef<SelectionState | null>(null);
  const selectionModeRef = useRef(useBrushStore.getState().selectionMode);
  const fillToleranceRef = useRef(useBrushStore.getState().fillTolerance);
  const transformActionRef = useRef<TransformAction>("none");
  const transformStartRef = useRef<TransformStart | null>(null);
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
  const activeTool = useBrushStore((state) => state.activeTool);

  useEffect(
    () =>
      useBrushStore.subscribe((state) => {
        selectionModeRef.current = state.selectionMode;
        fillToleranceRef.current = state.fillTolerance;
      }),
    [],
  );

  const clearSelectionOverlay = () => {
    const canvas = selectionCanvasRef.current;
    const context = canvas?.getContext("2d");
    if (canvas && context) context.clearRect(0, 0, canvas.width, canvas.height);
  };

  const commitSelection = () => {
    const selection = selectionRef.current;
    if (!selection || selection.phase !== "transforming") return;
    const layer = getLayerContext(selection.layerId);
    if (!layer) {
      throw new Error(`O canvas da camada "${selection.layerId}" não está disponível.`);
    }

    pushUndoSnapshot(selection.layerId, selection.originalImageData);
    commitSelectionToLayer(layer.context, selection);
    selectionRef.current = null;
    transformActionRef.current = "none";
    transformStartRef.current = null;
    clearSelectionOverlay();
    setCanUndo(undoStack.current.length > 0);
    setCanRedo(redoStack.current.length > 0);
  };

  const cancelSelection = () => {
    const selection = selectionRef.current;
    if (selection?.phase === "transforming") {
      const layer = getLayerContext(selection.layerId);
      if (!layer) {
        throw new Error(`O canvas da camada "${selection.layerId}" não está disponível.`);
      }
      layer.context.putImageData(selection.originalImageData, 0, 0);
    }
    selectionRef.current = null;
    transformActionRef.current = "none";
    transformStartRef.current = null;
    clearSelectionOverlay();
  };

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

  const pickColorAt = (x: number, y: number) => {
    const px = Math.floor(x);
    const py = Math.floor(y);
    if (px < 0 || px >= canvasWidth || py < 0 || py >= canvasHeight) return;

    const document = wrapperRef.current?.ownerDocument;
    if (!document) return;
    const sampleCanvas = document.createElement("canvas");
    sampleCanvas.width = 1;
    sampleCanvas.height = 1;
    const sampleContext = sampleCanvas.getContext("2d", {
      willReadFrequently: true,
    });
    if (!sampleContext) {
      throw new Error("Não foi possível obter o contexto 2D do conta-gotas.");
    }

    const { layers } = useProjectStore.getState();
    for (const layer of layers) {
      if (layer.visible === false) continue;
      const layerCanvas = layerCanvases.current.get(layer.id);
      if (layerCanvas) {
        sampleContext.drawImage(layerCanvas, px, py, 1, 1, 0, 0, 1, 1);
      }
    }

    const [r, g, b, a] = sampleContext.getImageData(0, 0, 1, 1).data;
    if (a === 0) return;
    const hex = `#${[r, g, b]
      .map((channel) => channel.toString(16).padStart(2, "0"))
      .join("")}`;
    useBrushStore.getState().setColor(hex);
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

  const flipSelection = useCallback(
    (direction: "horizontal" | "vertical") => {
      const selection = selectionRef.current;
      if (!selection || selection.phase !== "transforming") return;

      const wrapper = wrapperRef.current;
      const overlayContext = selectionCanvasRef.current?.getContext("2d");
      if (!wrapper || !overlayContext) {
        throw new Error("O canvas de pré-visualização da seleção não está disponível.");
      }

      const flippedSelection = flipSelectionCanvas(selection, direction);
      selectionRef.current = flippedSelection;
      const bounds = wrapper.getBoundingClientRect();
      const scale = bounds.width > 0 ? bounds.width / canvasWidth : 1;
      renderSelectionOverlay(
        overlayContext,
        flippedSelection,
        Math.max(scale, 0.0001),
      );
    },
    [canvasWidth],
  );
  const flipSelectionHorizontal = useCallback(
    () => flipSelection("horizontal"),
    [flipSelection],
  );
  const flipSelectionVertical = useCallback(
    () => flipSelection("vertical"),
    [flipSelection],
  );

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

      if (event.key === "Enter" && selectionRef.current) {
        event.preventDefault();
        commitSelection();
        return;
      }
      if (event.key === "Escape" && selectionRef.current) {
        event.preventDefault();
        cancelSelection();
        return;
      }
      if (
        (event.key === "Delete" || event.key === "Backspace") &&
        selectionRef.current?.phase === "transforming"
      ) {
        event.preventDefault();
        pushUndoSnapshot(
          selectionRef.current.layerId,
          selectionRef.current.originalImageData,
        );
        selectionRef.current = null;
        transformActionRef.current = "none";
        transformStartRef.current = null;
        clearSelectionOverlay();
        setCanUndo(undoStack.current.length > 0);
        setCanRedo(redoStack.current.length > 0);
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
  }, [cancelSelection, clearSelectionOverlay, commitSelection, redo, resetView, undo]);

  useEffect(() => {
    if (activeTool !== "select") {
      commitSelection();
      if (selectionRef.current?.phase === "selecting") {
        selectionRef.current = null;
        transformActionRef.current = "none";
        transformStartRef.current = null;
        clearSelectionOverlay();
      }
    }
  }, [activeTool]);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    if (selectionRef.current) cancelSelection();

    const canvas = wrapper.ownerDocument.createElement("canvas");
    canvas.width = canvasWidth;
    canvas.height = canvasHeight;
    canvas.style.position = "absolute";
    canvas.style.inset = "0";
    canvas.style.zIndex = "1";
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.pointerEvents = "none";
    wrapper.appendChild(canvas);
    selectionCanvasRef.current = canvas;

    return () => {
      canvas.remove();
      if (selectionCanvasRef.current === canvas) {
        selectionCanvasRef.current = null;
      }
    };
  }, [canvasHeight, canvasWidth]);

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

    if (
      activeTool === "eyedropper" ||
      (event.altKey && (activeTool === "brush" || activeTool === "fill"))
    ) {
      event.preventDefault();
      const point = getCanvasPoint(event);
      pickColorAt(point.x, point.y);
      return;
    }

    if (activeTool === "select") {
      event.preventDefault();
      wrapper.setPointerCapture(event.pointerId);
      const bounds = wrapper.getBoundingClientRect();
      const point = getCanvasPoint(event);
      point.x = Math.min(canvasWidth, Math.max(0, point.x));
      point.y = Math.min(canvasHeight, Math.max(0, point.y));
      const selection = selectionRef.current;

      if (selection?.phase === "transforming") {
        const scale = bounds.width > 0 ? bounds.width / canvasWidth : 1;
        const handle = hitTestHandles(
          point.x,
          point.y,
          selection,
          Math.max(scale, 0.0001),
        );
        if (handle !== "outside") {
          transformActionRef.current =
            handle === "move"
              ? "moving"
              : handle === "rotate"
                ? "rotating"
                : "resizing";
          const centerX = selection.x + selection.width / 2;
          const centerY = selection.y + selection.height / 2;
          const cornerSigns: Partial<
            Record<Exclude<SelectionHandle, "move" | "rotate" | "outside">, [number, number]>
          > = {
            nw: [-1, -1],
            ne: [1, -1],
            se: [1, 1],
            sw: [-1, 1],
            n: [0, -1],
            s: [0, 1],
            e: [1, 0],
            w: [-1, 0],
          };
          const corner = cornerSigns[handle as keyof typeof cornerSigns];
          transformStartRef.current = {
            handle,
            pointerX: point.x,
            pointerY: point.y,
            x: selection.x,
            y: selection.y,
            width: selection.width,
            height: selection.height,
            rotation: selection.rotation,
            centerX,
            centerY,
            anchorX: corner ? (-corner[0] * selection.width) / 2 : 0,
            anchorY: corner ? (-corner[1] * selection.height) / 2 : 0,
            cornerX: corner?.[0] ?? 0,
            cornerY: corner?.[1] ?? 0,
            pointerAngle: Math.atan2(point.y - centerY, point.x - centerX),
          };
          return;
        }
        commitSelection();
      }

      const { activeLayerId } = useProjectStore.getState();
      const layer = getLayerContext(activeLayerId);
      if (!layer) {
        throw new Error(`O canvas da camada ativa "${activeLayerId}" não está disponível.`);
      }
      const selectionMode = selectionModeRef.current;
      if (selectionMode === "wand") {
        const extracted = extractWandSelection(
          layer.context,
          point.x,
          point.y,
          fillToleranceRef.current,
          canvasWidth,
          canvasHeight,
          activeLayerId,
        );
        transformActionRef.current = "none";
        transformStartRef.current = null;
        if (extracted) {
          selectionRef.current = extracted;
          const overlayContext = selectionCanvasRef.current?.getContext("2d");
          if (overlayContext) {
            const scale = bounds.width > 0 ? bounds.width / canvasWidth : 1;
            renderSelectionOverlay(
              overlayContext,
              extracted,
              Math.max(scale, 0.0001),
            );
          }
        } else {
          selectionRef.current = null;
          clearSelectionOverlay();
        }
        return;
      }

      const floatingCanvas = layer.canvas.ownerDocument.createElement("canvas");
      floatingCanvas.width = 1;
      floatingCanvas.height = 1;
      const originalImageData = layer.context.getImageData(
        0,
        0,
        canvasWidth,
        canvasHeight,
      );
      const newSelection: SelectionState = {
        mode: selectionMode,
        phase: "selecting",
        startX: point.x,
        startY: point.y,
        currentX: point.x,
        currentY: point.y,
        lassoPoints:
          selectionMode === "lasso" ? [{ x: point.x, y: point.y }] : undefined,
        x: point.x,
        y: point.y,
        width: 0,
        height: 0,
        rotation: 0,
        floatingCanvas,
        originalImageData,
        layerId: activeLayerId,
      };
      selectionRef.current = newSelection;
      transformActionRef.current = "creating";
      const overlayContext = selectionCanvasRef.current?.getContext("2d");
      if (overlayContext) {
        const scale = bounds.width > 0 ? bounds.width / canvasWidth : 1;
        renderSelectionOverlay(
          overlayContext,
          newSelection,
          Math.max(scale, 0.0001),
        );
      }
      return;
    }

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

    if (transformActionRef.current !== "none") {
      const selection = selectionRef.current;
      const start = transformStartRef.current;
      if (!selection) return;
      const point = getCanvasPoint(event);
      const bounds = event.currentTarget.getBoundingClientRect();
      const scale = bounds.width > 0 ? bounds.width / canvasWidth : 1;
      let guides: SmartGuides | undefined;
      if (transformActionRef.current === "creating") {
        if (selection.mode === "lasso") {
          const points = selection.lassoPoints ?? [];
          const lastPoint = points[points.length - 1];
          if (
            !lastPoint ||
            Math.hypot(point.x - lastPoint.x, point.y - lastPoint.y) >= 2
          ) {
            points.push({ x: point.x, y: point.y });
          }
          selection.lassoPoints = points;
          selection.currentX = point.x;
          selection.currentY = point.y;
        } else {
          selection.currentX = Math.min(canvasWidth, Math.max(0, point.x));
          selection.currentY = Math.min(canvasHeight, Math.max(0, point.y));
        }
      } else if (start && transformActionRef.current === "moving") {
        selection.x = start.x + point.x - start.pointerX;
        selection.y = start.y + point.y - start.pointerY;
        guides = applyMoveSnapping(
          selection,
          canvasWidth,
          canvasHeight,
          Math.max(scale, 0.0001),
        );
      } else if (start && transformActionRef.current === "resizing") {
        const dx = point.x - start.centerX;
        const dy = point.y - start.centerY;
        const cos = Math.cos(-start.rotation);
        const sin = Math.sin(-start.rotation);
        const localX = dx * cos - dy * sin;
        const localY = dx * sin + dy * cos;
        const isVerticalSide = start.handle === "n" || start.handle === "s";
        const isHorizontalSide = start.handle === "e" || start.handle === "w";
        const width = isVerticalSide
          ? start.width
          : Math.max(4, Math.abs(localX - start.anchorX));
        const height = isHorizontalSide
          ? start.height
          : Math.max(4, Math.abs(localY - start.anchorY));
        const movingX = start.anchorX + start.cornerX * width;
        const movingY = start.anchorY + start.cornerY * height;
        const localCenterX = (start.anchorX + movingX) / 2;
        const localCenterY = (start.anchorY + movingY) / 2;
        const worldCenterX =
          start.centerX +
          localCenterX * Math.cos(start.rotation) -
          localCenterY * Math.sin(start.rotation);
        const worldCenterY =
          start.centerY +
          localCenterX * Math.sin(start.rotation) +
          localCenterY * Math.cos(start.rotation);
        selection.width = width;
        selection.height = height;
        selection.x = worldCenterX - width / 2;
        selection.y = worldCenterY - height / 2;
      } else if (start && transformActionRef.current === "rotating") {
        const currentAngle = Math.atan2(
          point.y - start.centerY,
          point.x - start.centerX,
        );
        const rawAngle = start.rotation + currentAngle - start.pointerAngle;
        const snappedRotation = applyRotationSnapping(
          rawAngle,
          event.shiftKey,
          selection,
        );
        selection.rotation = snappedRotation.angle;
        guides = snappedRotation.guides;
      }

      const overlayContext = selectionCanvasRef.current?.getContext("2d");
      if (overlayContext) {
        renderSelectionOverlay(
          overlayContext,
          selection,
          Math.max(scale, 0.0001),
          guides,
        );
      }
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

    if (transformActionRef.current !== "none") {
      if (transformActionRef.current === "creating") {
        const selection = selectionRef.current;
        if (selection?.phase === "selecting") {
          if (selection.mode === "lasso") {
            const layer = getLayerContext(selection.layerId);
            if (!layer) {
              throw new Error(
                `O canvas da camada "${selection.layerId}" não está disponível.`,
              );
            }
            const extracted = extractLassoSelection(
              layer.context,
              selection.lassoPoints ?? [],
              layer.canvas.width,
              layer.canvas.height,
              selection.layerId,
            );
            if (extracted) {
              selectionRef.current = extracted;
              const bounds = wrapper.getBoundingClientRect();
              const scale =
                bounds.width > 0 ? bounds.width / canvasWidth : 1;
              const overlayContext = selectionCanvasRef.current?.getContext("2d");
              if (overlayContext) {
                renderSelectionOverlay(
                  overlayContext,
                  extracted,
                  Math.max(scale, 0.0001),
                );
              }
            } else {
              selectionRef.current = null;
              clearSelectionOverlay();
            }
          } else {
            const x = Math.min(selection.startX, selection.currentX);
            const y = Math.min(selection.startY, selection.currentY);
            const width = Math.abs(selection.currentX - selection.startX);
            const height = Math.abs(selection.currentY - selection.startY);
            if (width > 2 && height > 2) {
              const layer = getLayerContext(selection.layerId);
              if (!layer) {
                throw new Error(
                  `O canvas da camada "${selection.layerId}" não está disponível.`,
                );
              }
              const extracted = extractRectSelection(
                layer.context,
                x,
                y,
                width,
                height,
                layer.canvas.width,
                layer.canvas.height,
                selection.layerId,
              );
              selectionRef.current = extracted;
              const bounds = wrapper.getBoundingClientRect();
              const scale =
                bounds.width > 0 ? bounds.width / canvasWidth : 1;
              const overlayContext =
                selectionCanvasRef.current?.getContext("2d");
              if (overlayContext) {
                renderSelectionOverlay(
                  overlayContext,
                  extracted,
                  Math.max(scale, 0.0001),
                );
              }
            } else {
              selectionRef.current = null;
              clearSelectionOverlay();
            }
          }
        }
      } else if (
        transformActionRef.current === "moving" ||
        transformActionRef.current === "rotating"
      ) {
        const selection = selectionRef.current;
        const overlayContext = selectionCanvasRef.current?.getContext("2d");
        if (selection && overlayContext) {
          const bounds = wrapper.getBoundingClientRect();
          const scale = bounds.width > 0 ? bounds.width / canvasWidth : 1;
          renderSelectionOverlay(
            overlayContext,
            selection,
            Math.max(scale, 0.0001),
          );
        }
      }
      transformActionRef.current = "none";
      transformStartRef.current = null;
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
    flipSelectionHorizontal,
    flipSelectionVertical,
  };
}
