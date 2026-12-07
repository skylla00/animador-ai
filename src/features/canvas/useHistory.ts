import { useCallback, useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { useProjectStore } from "../../stores/useProjectStore";

const HISTORY_LIMIT = 30;

type LayerSnapshot = { layerId: string; imageData: ImageData };
type LayerContextGetter = (
  layerId: string,
) => { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D } | null;

type UseHistoryOptions = {
  canvasWidth: number;
  canvasHeight: number;
  getLayerContext: LayerContextGetter;
  isDrawingRef: RefObject<boolean>;
};

export function useHistory({
  canvasWidth,
  canvasHeight,
  getLayerContext,
  isDrawingRef,
}: UseHistoryOptions) {
  const undoStack = useRef<LayerSnapshot[]>([]);
  const redoStack = useRef<LayerSnapshot[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const syncHistoryState = useCallback(() => {
    setCanUndo(undoStack.current.length > 0);
    setCanRedo(redoStack.current.length > 0);
  }, []);

  const pushUndoSnapshot = useCallback(
    (layerId: string, imageData: ImageData) => {
      redoStack.current = [];
      undoStack.current.push({ layerId, imageData });
      if (undoStack.current.length > HISTORY_LIMIT) {
        undoStack.current.shift();
      }
    },
    [],
  );

  const undo = useCallback(() => {
    if (isDrawingRef.current) return;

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

    syncHistoryState();
  }, [getLayerContext, isDrawingRef, syncHistoryState]);

  const redo = useCallback(() => {
    if (isDrawingRef.current) return;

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

    syncHistoryState();
  }, [getLayerContext, isDrawingRef, syncHistoryState]);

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
    syncHistoryState();
  }, [
    canvasHeight,
    canvasWidth,
    getLayerContext,
    pushUndoSnapshot,
    syncHistoryState,
  ]);

  useEffect(() => {
    undoStack.current = [];
    redoStack.current = [];
    syncHistoryState();
  }, [canvasWidth, canvasHeight, syncHistoryState]);

  return {
    canUndo,
    canRedo,
    pushUndoSnapshot,
    syncHistoryState,
    undo,
    redo,
    clearActiveLayer,
  };
}
