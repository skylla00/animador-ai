import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { useBrushStore } from "../../stores/useBrushStore";
import { useProjectStore } from "../../stores/useProjectStore";
import {
  deleteLayerThumbnails,
  notifyLayerCanvasUpdated,
} from "../animating/frameThumbnails";
import { useFrameManager } from "../animating/useFrameManager";
import { useProjectPersistence } from "../animating/useProjectPersistence";
import { renderOnionSkin } from "../animating/onionSkin";
import type { OnionSkinLayerImage } from "../animating/onionSkin";
import type { CanvasPoint } from "./types";
import { useDrawingTool } from "./useDrawingTool";
import type { DrawingHistoryActions } from "./useDrawingTool";
import { useSelectionTool } from "./useSelectionTool";
import { screenToCanvas, useCamera } from "./useCamera";

type LayerSnapshot = { layerId: string; imageData: ImageData };
const HISTORY_LIMIT = 30;

export function useCanvasEngine() {
  const canvasWidth = useProjectStore((state) => state.canvasWidth);
  const canvasHeight = useProjectStore((state) => state.canvasHeight);
  const fps = useProjectStore((state) => state.fps);
  const isPlaying = useProjectStore((state) => state.isPlaying);
  const layers = useProjectStore((state) => state.layers);
  const frames = useProjectStore((state) => state.frames);
  const activeFrameIndex = useProjectStore((state) => state.activeFrameIndex);
  const onionSkinEnabled = useProjectStore((state) => state.onionSkinEnabled);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const onionCanvasRef = useRef<HTMLCanvasElement>(null);
  const layerCanvases = useRef(new Map<string, HTMLCanvasElement>());
  const {
    saveCurrentFramePixels,
    loadFramePixels,
    getFramePixels,
    duplicateFramePixels,
    deleteFramePixels,
    deleteLayerPixels,
    resetFramePixels,
  } = useFrameManager();
  const projectId = useProjectStore((state) => state.projectId);
  const markCurrentFrameDirty = useCallback(() => {
    const state = useProjectStore.getState();
    const frame = state.frames[state.activeFrameIndex];
    if (frame) state.markFrameDirty(frame.id);
  }, []);
  const { saveProject, loadProject } = useProjectPersistence({
    layerCanvasesRef: layerCanvases,
    saveCurrentFramePixels,
    getFramePixels,
    loadFramePixels,
    resetFramePixels,
  });

  const removeLayer = useCallback(
    (layerId: string) => {
      const state = useProjectStore.getState();
      if (
        state.layers.length <= 1 ||
        !state.layers.some((layer) => layer.id === layerId)
      ) {
        return;
      }

      state.removeLayer(layerId);
      deleteLayerPixels(layerId);
      deleteLayerThumbnails(layerId);
    },
    [deleteLayerPixels],
  );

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
      return screenToCanvas(event.currentTarget, event.clientX, event.clientY, canvasWidth, canvasHeight);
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

  const {
    getZoomPercent,
    subscribeToZoom,
    setZoom,
    zoomIn,
    zoomOut,
    resetView,
    handleWheel,
    spacePressed,
    startPan,
    movePan,
    endPan,
    camera,
  } = useCamera(wrapperRef);

  useEffect(() => {
    const onionCanvas = onionCanvasRef.current;
    if (!onionCanvas) return;

    if (!onionSkinEnabled) {
      const context = onionCanvas.getContext("2d");
      if (!context) {
        throw new Error("Não foi possível obter o contexto 2D do Onion Skin.");
      }
      context.clearRect(0, 0, canvasWidth, canvasHeight);
      return;
    }
    if (isPlaying) return;

    const state = useProjectStore.getState();
    const frame = state.frames[state.activeFrameIndex];
    if (!frame) return;

    const currentPixels = new Map<string, ImageData>();
    for (const layer of state.layers) {
      const layerContext = getLayerContext(layer.id);
      if (!layerContext) {
        throw new Error(`O canvas da camada "${layer.id}" não está disponível.`);
      }
      currentPixels.set(
        layer.id,
        layerContext.context.getImageData(0, 0, canvasWidth, canvasHeight),
      );
    }

    const captureNeighborFrame = (index: number): OnionSkinLayerImage[] => {
      const neighborFrame = state.frames[index];
      if (!neighborFrame) return [];

      loadFramePixels(
        neighborFrame.id,
        state.layers,
        layerCanvases.current,
        canvasWidth,
        canvasHeight,
      );
      return state.layers.flatMap((layer) => {
        if (!layer.visible) return [];
        const layerContext = getLayerContext(layer.id);
        if (!layerContext) {
          throw new Error(
            `O canvas da camada "${layer.id}" não está disponível.`,
          );
        }
        return [
          {
            imageData: layerContext.context.getImageData(
              0,
              0,
              canvasWidth,
              canvasHeight,
            ),
            opacity: layer.opacity,
          },
        ];
      });
    };

    let previousImages: OnionSkinLayerImage[] = [];
    let nextImages: OnionSkinLayerImage[] = [];
    try {
      previousImages = captureNeighborFrame(state.activeFrameIndex - 1);
      nextImages = captureNeighborFrame(state.activeFrameIndex + 1);
    } finally {
      for (const [layerId, imageData] of currentPixels) {
        const layerContext = getLayerContext(layerId);
        if (!layerContext) {
          throw new Error(`O canvas da camada "${layerId}" não está disponível.`);
        }
        layerContext.context.putImageData(imageData, 0, 0);
      }
    }

    renderOnionSkin(
      onionCanvas,
      previousImages,
      nextImages,
      canvasWidth,
      canvasHeight,
    );
  }, [
    activeFrameIndex,
    canvasHeight,
    canvasWidth,
    frames,
    getLayerContext,
    isPlaying,
    layers,
    loadFramePixels,
    onionSkinEnabled,
  ]);

  const historyActionsRef = useRef<DrawingHistoryActions | null>(null);
  const drawing = useDrawingTool({
    layerCanvasesRef: layerCanvases,
    getLayerContext,
    getCanvasPoint,
    historyActionsRef,
  });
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
      if (undoStack.current.length > HISTORY_LIMIT) undoStack.current.shift();
    },
    [],
  );

  const clearHistory = useCallback(() => {
    undoStack.current = [];
    redoStack.current = [];
    syncHistoryState();
  }, [syncHistoryState]);

  const undo = useCallback(() => {
    if (drawing.isDrawing.current || useProjectStore.getState().isPlaying) return;

    let changed = false;
    while (undoStack.current.length > 0) {
      const previous = undoStack.current.pop()!;
      if (
        !useProjectStore
          .getState()
          .layers.some(({ id }) => id === previous.layerId)
      ) {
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
      notifyLayerCanvasUpdated();
      changed = true;
      break;
    }

    if (changed) markCurrentFrameDirty();
    syncHistoryState();
  }, [
    drawing.isDrawing,
    getLayerContext,
    markCurrentFrameDirty,
    syncHistoryState,
  ]);

  const redo = useCallback(() => {
    if (drawing.isDrawing.current || useProjectStore.getState().isPlaying) return;

    let changed = false;
    while (redoStack.current.length > 0) {
      const next = redoStack.current.pop()!;
      if (
        !useProjectStore
          .getState()
          .layers.some(({ id }) => id === next.layerId)
      ) {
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
      notifyLayerCanvasUpdated();
      changed = true;
      break;
    }

    if (changed) markCurrentFrameDirty();
    syncHistoryState();
  }, [
    drawing.isDrawing,
    getLayerContext,
    markCurrentFrameDirty,
    syncHistoryState,
  ]);

  const clearActiveLayer = useCallback(() => {
    if (useProjectStore.getState().isPlaying) return;

    const { activeLayerId, layers } = useProjectStore.getState();
    if (!activeLayerId || !layers.some(({ id }) => id === activeLayerId)) return;

    const layer = getLayerContext(activeLayerId);
    if (!layer) return;

    pushUndoSnapshot(
      activeLayerId,
      layer.context.getImageData(0, 0, canvasWidth, canvasHeight),
    );
    layer.context.clearRect(0, 0, canvasWidth, canvasHeight);
    markCurrentFrameDirty();
    syncHistoryState();
    notifyLayerCanvasUpdated();
  }, [
    canvasHeight,
    canvasWidth,
    getLayerContext,
    markCurrentFrameDirty,
    pushUndoSnapshot,
    syncHistoryState,
  ]);

  useEffect(() => {
    resetFramePixels();
    clearHistory();
    resetView();
    for (const canvas of layerCanvases.current.values()) {
      canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    }
    const onionCanvas = onionCanvasRef.current;
    onionCanvas
      ?.getContext("2d")
      ?.clearRect(0, 0, onionCanvas.width, onionCanvas.height);
  }, [
    canvasHeight,
    canvasWidth,
    clearHistory,
    projectId,
    resetFramePixels,
    resetView,
  ]);

  historyActionsRef.current = { pushUndoSnapshot, syncHistoryState };
  const mergeLayerDown = useCallback(
    (layerId?: string) => {
      if (useProjectStore.getState().isPlaying) return;

      const {
        layers,
        activeLayerId,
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
      markCurrentFrameDirty();
      syncHistoryState();
      notifyLayerCanvasUpdated();
    },
    [
      getLayerContext,
      markCurrentFrameDirty,
      pushUndoSnapshot,
      removeLayer,
      syncHistoryState,
    ],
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
  const flipSelectionHorizontalSafe = useCallback(() => {
    if (!useProjectStore.getState().isPlaying) flipSelectionHorizontal();
  }, [flipSelectionHorizontal]);
  const flipSelectionVerticalSafe = useCallback(() => {
    if (!useProjectStore.getState().isPlaying) flipSelectionVertical();
  }, [flipSelectionVertical]);

  const selectFrame = useCallback(
    (index: number) => {
      const state = useProjectStore.getState();
      if (
        state.isPlaying ||
        drawing.isDrawing.current ||
        hasActiveSelection() ||
        !Number.isInteger(index) ||
        index < 0 ||
        index >= state.frames.length ||
        index === state.activeFrameIndex
      ) {
        return;
      }

      const currentFrame = state.frames[state.activeFrameIndex];
      saveCurrentFramePixels(
        currentFrame.id,
        state.layers,
        layerCanvases.current,
      );
      state.setActiveFrameIndex(index);
      clearHistory();

      const nextState = useProjectStore.getState();
      loadFramePixels(
        nextState.frames[index].id,
        nextState.layers,
        layerCanvases.current,
        nextState.canvasWidth,
        nextState.canvasHeight,
      );
    },
    [
      clearHistory,
      drawing.isDrawing,
      hasActiveSelection,
      loadFramePixels,
      saveCurrentFramePixels,
    ],
  );

  const createFrame = useCallback(() => {
    const state = useProjectStore.getState();
    if (
      state.isPlaying ||
      drawing.isDrawing.current ||
      hasActiveSelection()
    ) {
      return;
    }

    saveCurrentFramePixels(
      state.frames[state.activeFrameIndex].id,
      state.layers,
      layerCanvases.current,
    );
    state.addFrameAfterCurrent();
    clearHistory();

    const nextState = useProjectStore.getState();
    loadFramePixels(
      nextState.frames[nextState.activeFrameIndex].id,
      nextState.layers,
      layerCanvases.current,
      nextState.canvasWidth,
      nextState.canvasHeight,
    );
  }, [
    clearHistory,
    drawing.isDrawing,
    hasActiveSelection,
    loadFramePixels,
    saveCurrentFramePixels,
  ]);

  const duplicateFrame = useCallback(() => {
    const state = useProjectStore.getState();
    if (
      state.isPlaying ||
      drawing.isDrawing.current ||
      hasActiveSelection()
    ) {
      return;
    }

    const sourceFrameId = state.frames[state.activeFrameIndex].id;
    saveCurrentFramePixels(sourceFrameId, state.layers, layerCanvases.current);
    state.duplicateCurrentFrame();

    const nextState = useProjectStore.getState();
    const targetFrameId = nextState.frames[nextState.activeFrameIndex].id;
    duplicateFramePixels(sourceFrameId, targetFrameId, state.layers);
    clearHistory();
    loadFramePixels(
      targetFrameId,
      nextState.layers,
      layerCanvases.current,
      nextState.canvasWidth,
      nextState.canvasHeight,
    );
  }, [
    clearHistory,
    drawing.isDrawing,
    duplicateFramePixels,
    hasActiveSelection,
    loadFramePixels,
    saveCurrentFramePixels,
  ]);

  const deleteFrame = useCallback(() => {
    const state = useProjectStore.getState();
    if (
      state.isPlaying ||
      drawing.isDrawing.current ||
      hasActiveSelection() ||
      state.frames.length <= 1
    ) {
      return;
    }

    const frameId = state.frames[state.activeFrameIndex].id;
    saveCurrentFramePixels(frameId, state.layers, layerCanvases.current);
    deleteFramePixels(frameId, state.layers);
    state.removeFrame();
    clearHistory();

    const nextState = useProjectStore.getState();
    loadFramePixels(
      nextState.frames[nextState.activeFrameIndex].id,
      nextState.layers,
      layerCanvases.current,
      nextState.canvasWidth,
      nextState.canvasHeight,
    );
  }, [
    clearHistory,
    deleteFramePixels,
    drawing.isDrawing,
    hasActiveSelection,
    loadFramePixels,
    saveCurrentFramePixels,
  ]);

  const moveFrame = useCallback(
    (direction: "left" | "right") => {
      const state = useProjectStore.getState();
      const targetIndex =
        state.activeFrameIndex + (direction === "left" ? -1 : 1);
      if (
        state.isPlaying ||
        drawing.isDrawing.current ||
        hasActiveSelection() ||
        targetIndex < 0 ||
        targetIndex >= state.frames.length
      ) {
        return;
      }

      const activeFrame = state.frames[state.activeFrameIndex];
      if (!activeFrame) return;
      saveCurrentFramePixels(
        activeFrame.id,
        state.layers,
        layerCanvases.current,
      );
      state.moveActiveFrame(direction);
    },
    [drawing.isDrawing, hasActiveSelection, saveCurrentFramePixels],
  );

  const togglePlay = useCallback(() => {
    const state = useProjectStore.getState();
    if (!state.isPlaying && drawing.isDrawing.current) return;
    if (!state.isPlaying) {
      cancelSelection();
      // Sem loop, dar play no último quadro recomeça do início.
      if (!state.loopEnabled && state.activeFrameIndex === state.frames.length - 1) {
        selectFrame(0);
      }
    }
    state.setIsPlaying(!state.isPlaying);
  }, [cancelSelection, drawing.isDrawing, selectFrame]);

  useEffect(() => {
    if (!isPlaying) return;

    const initialState = useProjectStore.getState();
    const initialFrame = initialState.frames[initialState.activeFrameIndex];
    if (!initialFrame) return;

    saveCurrentFramePixels(
      initialFrame.id,
      initialState.layers,
      layerCanvases.current,
    );

    const frameDuration = 1000 / Math.max(1, fps);
    let animationFrame = 0;
    let previousTime: number | null = null;
    let elapsed = 0;
    let currentIndex = initialState.activeFrameIndex;
    let currentFrameTicks = 0;

    const advanceFrames = (timestamp: number) => {
      if (previousTime !== null) {
        elapsed += timestamp - previousTime;
        const displayedIndex = currentIndex;
        while (elapsed >= frameDuration) {
          elapsed -= frameDuration;
          currentFrameTicks += 1;

          const state = useProjectStore.getState();
          const currentFrame = state.frames[currentIndex];
          if (!currentFrame) break;
          if (currentFrameTicks < currentFrame.duration) continue;

          if (!state.loopEnabled && currentIndex === state.frames.length - 1) {
            state.setIsPlaying(false);
            break;
          }
          currentFrameTicks = 0;
          currentIndex = (currentIndex + 1) % state.frames.length;
        }

        if (currentIndex !== displayedIndex) {
          const state = useProjectStore.getState();
          state.setActiveFrameIndex(currentIndex);
          clearHistory();

          const nextState = useProjectStore.getState();
          loadFramePixels(
            nextState.frames[currentIndex].id,
            nextState.layers,
            layerCanvases.current,
            nextState.canvasWidth,
            nextState.canvasHeight,
          );
        }
      }

      previousTime = timestamp;
      animationFrame = requestAnimationFrame(advanceFrames);
    };

    animationFrame = requestAnimationFrame(advanceFrames);
    return () => cancelAnimationFrame(animationFrame);
  }, [
    clearHistory,
    fps,
    isPlaying,
    loadFramePixels,
    saveCurrentFramePixels,
  ]);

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

      const playing = useProjectStore.getState().isPlaying;
      if (event.key === "Enter" && hasActiveSelection()) {
        if (playing) return;
        event.preventDefault();
        commitSelection();
        notifyLayerCanvasUpdated();
        return;
      }
      if (event.key === "Escape" && hasActiveSelection()) {
        if (playing) return;
        event.preventDefault();
        cancelSelection();
        return;
      }
      if (
        !playing &&
        (event.key === "Delete" || event.key === "Backspace")
      ) {
        if (deleteActiveSelection()) {
          event.preventDefault();
          notifyLayerCanvasUpdated();
        } else if (
          !event.repeat &&
          !event.ctrlKey &&
          !event.metaKey &&
          !event.altKey &&
          !document.querySelector('[aria-modal="true"]')
        ) {
          event.preventDefault();
          clearActiveLayer();
        }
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
    clearActiveLayer,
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
    if (useProjectStore.getState().isPlaying) return;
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
    if (useProjectStore.getState().isPlaying) return;
    if (handleSelectionMove(event)) return;
    drawing.handleDrawMove(event);
  };

  const finishDrawing = (event: ReactPointerEvent<HTMLDivElement>) => {
    const wrapper = event.currentTarget;
    if (wrapper.hasPointerCapture(event.pointerId)) {
      wrapper.releasePointerCapture(event.pointerId);
    }

    if (endPan()) return;
    if (useProjectStore.getState().isPlaying) return;
    if (handleSelectionUp(event)) {
      notifyLayerCanvasUpdated();
      markCurrentFrameDirty();
      return;
    }
    drawing.handleDrawUp(event);
    markCurrentFrameDirty();
    notifyLayerCanvasUpdated();
  };

  return {
    wrapperRef,
    onionCanvasRef,
    registerLayerCanvas,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp: finishDrawing,
    handlePointerCancel: finishDrawing,
    handleWheel,
    spacePressed,
    getZoomPercent,
    subscribeToZoom,
    setZoom,
    zoomIn,
    zoomOut,
    resetView,
    canUndo,
    canRedo,
    undo,
    redo,
    clearActiveLayer,
    removeLayer,
    mergeLayerDown,
    flipSelectionHorizontal: flipSelectionHorizontalSafe,
    flipSelectionVertical: flipSelectionVerticalSafe,
    selectFrame,
    createFrame,
    duplicateFrame,
    deleteFrame,
    moveFrame,
    saveProject,
    loadProject,
    togglePlay,
    camera,
  };
}