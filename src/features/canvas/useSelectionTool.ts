import { useCallback, useEffect, useRef } from "react";
import type { PointerEvent as ReactPointerEvent, RefObject } from "react";
import { useBrushStore } from "../../stores/useBrushStore";
import { useProjectStore } from "../../stores/useProjectStore";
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

type LayerContextGetter = (
  layerId: string,
) => { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D } | null;
type CanvasPointGetter = (
  event: ReactPointerEvent<HTMLDivElement>,
) => CanvasPoint;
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

type UseSelectionToolOptions = {
  canvasWidth: number;
  canvasHeight: number;
  wrapperRef: RefObject<HTMLDivElement | null>;
  getLayerContext: LayerContextGetter;
  getCanvasPoint: CanvasPointGetter;
  pushUndoSnapshot: (layerId: string, imageData: ImageData) => void;
  syncHistoryState: () => void;
};

export function useSelectionTool({
  canvasWidth,
  canvasHeight,
  wrapperRef,
  getLayerContext,
  getCanvasPoint,
  pushUndoSnapshot,
  syncHistoryState,
}: UseSelectionToolOptions) {
  const activeTool = useBrushStore((state) => state.activeTool);
  const selectionCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const selectionRef = useRef<SelectionState | null>(null);
  const selectionModeRef = useRef(useBrushStore.getState().selectionMode);
  const fillToleranceRef = useRef(useBrushStore.getState().fillTolerance);
  const transformActionRef = useRef<TransformAction>("none");
  const transformStartRef = useRef<TransformStart | null>(null);
  const markCurrentFrameDirty = useCallback(() => {
    const state = useProjectStore.getState();
    const frame = state.frames[state.activeFrameIndex];
    if (frame) state.markFrameDirty(frame.id);
  }, []);

  useEffect(
    () =>
      useBrushStore.subscribe((state) => {
        selectionModeRef.current = state.selectionMode;
        fillToleranceRef.current = state.fillTolerance;
      }),
    [],
  );

  const clearSelectionOverlay = useCallback(() => {
    const canvas = selectionCanvasRef.current;
    const context = canvas?.getContext("2d");
    if (canvas && context) context.clearRect(0, 0, canvas.width, canvas.height);
  }, []);

  const commitSelection = useCallback(() => {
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
    syncHistoryState();
    markCurrentFrameDirty();
  }, [
    clearSelectionOverlay,
    getLayerContext,
    markCurrentFrameDirty,
    pushUndoSnapshot,
    syncHistoryState,
  ]);

  const cancelSelection = useCallback(() => {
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
  }, [clearSelectionOverlay, getLayerContext]);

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
    [canvasWidth, wrapperRef],
  );

  const flipSelectionHorizontal = useCallback(
    () => flipSelection("horizontal"),
    [flipSelection],
  );
  const flipSelectionVertical = useCallback(
    () => flipSelection("vertical"),
    [flipSelection],
  );

  const deleteActiveSelection = useCallback(() => {
    const selection = selectionRef.current;
    if (!selection || selection.phase !== "transforming") return false;

    pushUndoSnapshot(selection.layerId, selection.originalImageData);
    selectionRef.current = null;
    transformActionRef.current = "none";
    transformStartRef.current = null;
    clearSelectionOverlay();
    syncHistoryState();
    markCurrentFrameDirty();
    return true;
  }, [
    clearSelectionOverlay,
    markCurrentFrameDirty,
    pushUndoSnapshot,
    syncHistoryState,
  ]);

  const handleSelectionDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const wrapper = event.currentTarget;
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
            Record<
              Exclude<SelectionHandle, "move" | "rotate" | "outside">,
              [number, number]
            >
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
    },
    [
      canvasHeight,
      canvasWidth,
      clearSelectionOverlay,
      commitSelection,
      getCanvasPoint,
      getLayerContext,
    ],
  );

  const handleSelectionMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (transformActionRef.current === "none") return false;
      const selection = selectionRef.current;
      const start = transformStartRef.current;
      if (!selection) return true;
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
      return true;
    },
    [canvasHeight, canvasWidth, getCanvasPoint],
  );

  const handleSelectionUp = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (transformActionRef.current === "none") return false;
      const wrapper = event.currentTarget;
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
              const scale = bounds.width > 0 ? bounds.width / canvasWidth : 1;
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
              const scale = bounds.width > 0 ? bounds.width / canvasWidth : 1;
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
      return true;
    },
    [canvasWidth, clearSelectionOverlay, getLayerContext],
  );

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
  }, [activeTool, clearSelectionOverlay, commitSelection]);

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
  }, [canvasHeight, canvasWidth, cancelSelection, wrapperRef]);

  const hasActiveSelection = useCallback(
    () => selectionRef.current !== null,
    [],
  );

  return {
    handleSelectionDown,
    handleSelectionMove,
    handleSelectionUp,
    commitSelection,
    cancelSelection,
    deleteActiveSelection,
    hasActiveSelection,
    flipSelectionHorizontal,
    flipSelectionVertical,
  };
}
