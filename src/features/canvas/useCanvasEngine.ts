import { useCallback, useEffect, useRef } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { useBrushStore } from "../../stores/useBrushStore";
import { useProjectStore } from "../../stores/useProjectStore";
import type { CanvasPoint } from "./types";
import { useDrawingTool } from "./useDrawingTool";
import type { DrawingHistoryActions } from "./useDrawingTool";
import { useHistory } from "./useHistory";
import { useSelectionTool } from "./useSelectionTool";
import { useViewport } from "./useViewport";

export function useCanvasEngine() {
  const canvasWidth = useProjectStore((state) => state.canvasWidth);
  const canvasHeight = useProjectStore((state) => state.canvasHeight);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const layerCanvases = useRef(new Map<string, HTMLCanvasElement>());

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

  const getLayerContext = useCallback((layerId: string) => {
    const canvas = layerCanvases.current.get(layerId);
    if (!canvas) return null;

    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Não foi possível obter o contexto 2D do canvas.");
    }

    return { canvas, context };
  }, []);

  const getCanvasPoint = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>): CanvasPoint => {
      const rect = event.currentTarget.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * canvasWidth,
        y: ((event.clientY - rect.top) / rect.height) * canvasHeight,
      };
    },
    [canvasHeight, canvasWidth],
  );

  const pickColorAt = useCallback(
    (x: number, y: number) => {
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
    },
    [canvasHeight, canvasWidth],
  );

  const { zoomPercent, setZoom, zoomIn, zoomOut, resetView, handleWheel,
    spacePressed, startPan, movePan, endPan } = useViewport(wrapperRef);

  const historyActionsRef = useRef<DrawingHistoryActions | null>(null);
  const drawing = useDrawingTool({
    layerCanvasesRef: layerCanvases,
    getLayerContext,
    getCanvasPoint,
    historyActionsRef,
  });
  const {
    canUndo,
    canRedo,
    undo,
    redo,
    clearActiveLayer,
    pushUndoSnapshot,
    syncHistoryState,
  } = useHistory({
    canvasWidth,
    canvasHeight,
    getLayerContext,
    isDrawingRef: drawing.isDrawing,
  });
  historyActionsRef.current = { pushUndoSnapshot, syncHistoryState };
  const mergeLayerDown = useCallback(
    (layerId?: string) => {
      const {
        layers,
        activeLayerId,
        removeLayer,
        setActiveLayer,
      } = useProjectStore.getState();
      const upperIndex = layers.findIndex(
        ({ id }) => id === (layerId ?? activeLayerId),
      );
      if (upperIndex <= 0) return;

      const upperLayer = layers[upperIndex];
      const lowerLayer = layers[upperIndex - 1];
      const upperCanvas = layerCanvases.current.get(upperLayer.id);
      const lower = getLayerContext(lowerLayer.id);
      if (!upperCanvas || !lower) {
        throw new Error("Os canvases necessários para mesclar não estão disponíveis.");
      }

      const snapshot = lower.context.getImageData(
        0,
        0,
        lower.canvas.width,
        lower.canvas.height,
      );
      pushUndoSnapshot(lowerLayer.id, snapshot);
      lower.context.save();
      lower.context.globalAlpha = upperLayer.opacity;
      lower.context.globalCompositeOperation = "source-over";
      lower.context.drawImage(upperCanvas, 0, 0);
      lower.context.restore();

      removeLayer(upperLayer.id);
      setActiveLayer(lowerLayer.id);
      syncHistoryState();
    },
    [getLayerContext, pushUndoSnapshot, syncHistoryState],
  );

  const {
    handleSelectionDown,
    handleSelectionMove,
    handleSelectionUp,
    commitSelection,
    cancelSelection,
    deleteActiveSelection,
    hasActiveSelection,
    flipSelectionHorizontal,
    flipSelectionVertical,
  } = useSelectionTool({
    canvasWidth,
    canvasHeight,
    wrapperRef,
    getLayerContext,
    getCanvasPoint,
    pushUndoSnapshot,
    syncHistoryState,
  });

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

      if (event.key === "Enter" && hasActiveSelection()) {
        event.preventDefault();
        commitSelection();
        return;
      }
      if (event.key === "Escape" && hasActiveSelection()) {
        event.preventDefault();
        cancelSelection();
        return;
      }
      if (
        (event.key === "Delete" || event.key === "Backspace") &&
        deleteActiveSelection()
      ) {
        event.preventDefault();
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

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    cancelSelection,
    commitSelection,
    deleteActiveSelection,
    hasActiveSelection,
    redo,
    resetView,
    undo,
  ]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const { activeTool: currentTool } = useBrushStore.getState();
    const shouldPan =
      event.button === 1 ||
      (event.button === 0 &&
        (currentTool === "hand" || spacePressed.current));
    if (shouldPan) {
      startPan(event);
      return;
    }
    if (event.button !== 0) return;

    if (
      currentTool === "eyedropper" ||
      (event.altKey && (currentTool === "brush" || currentTool === "fill"))
    ) {
      event.preventDefault();
      const point = getCanvasPoint(event);
      pickColorAt(point.x, point.y);
      return;
    }

    if (currentTool === "select") {
      handleSelectionDown(event);
      return;
    }
    drawing.handleDrawDown(event);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (movePan(event)) return;
    if (handleSelectionMove(event)) return;
    drawing.handleDrawMove(event);
  };

  const finishDrawing = (event: ReactPointerEvent<HTMLDivElement>) => {
    const wrapper = event.currentTarget;
    if (wrapper.hasPointerCapture(event.pointerId)) {
      wrapper.releasePointerCapture(event.pointerId);
    }

    if (endPan()) return;
    if (handleSelectionUp(event)) return;
    drawing.handleDrawUp();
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
    mergeLayerDown,
    flipSelectionHorizontal,
    flipSelectionVertical,
  };
}
