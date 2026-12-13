import { create } from "zustand";
import { BRUSH_PRESETS } from "../features/canvas/brushes";
import type { BrushId } from "../features/canvas/brushes";

export type ToolType =
  | "brush"
  | "eraser"
  | "hand"
  | "fill"
  | "select"
  | "eyedropper";
export type BrushTool = ToolType;
export type SelectionMode = "rect" | "lasso" | "wand";

interface BrushState {
  activeTool: ToolType;
  selectionMode: SelectionMode;
  activeBrushId: BrushId;
  color: string;
  recentColors: string[];
  fillTolerance: number;
  brushSize: number;
  brushSizes: Record<BrushId, number>;
  brushOpacities: Record<BrushId, number>;
  brushStabilizations: Record<BrushId, number>;
  eraserSize: number;
  eraserHardness: number;
  eraserOpacity: number;
  setActiveTool: (activeTool: ToolType) => void;
  setSelectionMode: (mode: SelectionMode) => void;
  setActiveBrush: (id: BrushId) => void;
  setColor: (color: string) => void;
  addRecentColor: (color: string) => void;
  setFillTolerance: (val: number) => void;
  setBrushSize: (brushSize: number) => void;
  setBrushOpacity: (opacity: number) => void;
  setBrushStabilization: (stabilization: number) => void;
  resetBrush: () => void;
  setEraserSize: (eraserSize: number) => void;
  setEraserHardness: (hardness: number) => void;
  setEraserOpacity: (opacity: number) => void;
  resetEraser: () => void;
}

export const ERASER_DEFAULTS = {
  size: 28,
  hardness: 100,
  opacity: 100,
} as const;

const initialBrushSizes = Object.fromEntries(
  BRUSH_PRESETS.map((preset) => [preset.id, preset.size]),
) as Record<BrushId, number>;
const initialBrushOpacities = Object.fromEntries(
  BRUSH_PRESETS.map((preset) => [preset.id, preset.opacity * 100]),
) as Record<BrushId, number>;
const initialBrushStabilizations = Object.fromEntries(
  BRUSH_PRESETS.map((preset) => [preset.id, preset.stabilization * 100]),
) as Record<BrushId, number>;

export const useBrushStore = create<BrushState>((set) => ({
  activeTool: "brush",
  selectionMode: "rect",
  activeBrushId: "lineart",
  color: "#000000",
  recentColors: [],
  fillTolerance: 32,
  brushSize: initialBrushSizes.lineart,
  brushSizes: initialBrushSizes,
  brushOpacities: initialBrushOpacities,
  brushStabilizations: initialBrushStabilizations,
  eraserSize: ERASER_DEFAULTS.size,
  eraserHardness: ERASER_DEFAULTS.hardness,
  eraserOpacity: ERASER_DEFAULTS.opacity,
  setActiveTool: (activeTool) => set({ activeTool }),
  setSelectionMode: (selectionMode) => set({ selectionMode }),
  setActiveBrush: (id) =>
    set((state) => ({
      activeBrushId: id,
      brushSize:
        id === "fill" ? initialBrushSizes.fill : state.brushSizes[id],
      brushSizes:
        id === "fill"
          ? { ...state.brushSizes, fill: initialBrushSizes.fill }
          : state.brushSizes,
    })),
  setColor: (color) => set({ color }),
  addRecentColor: (color) =>
    set((state) => ({
      recentColors: [
        color,
        ...state.recentColors.filter(
          (recentColor) => recentColor.toUpperCase() !== color.toUpperCase(),
        ),
      ].slice(0, 8),
    })),
  setFillTolerance: (fillTolerance) => set({ fillTolerance }),
  setBrushSize: (brushSize) =>
    set((state) => ({
      brushSize,
      brushSizes: { ...state.brushSizes, [state.activeBrushId]: brushSize },
    })),
  setBrushOpacity: (opacity) =>
    set((state) => ({
      brushOpacities: {
        ...state.brushOpacities,
        [state.activeBrushId]: opacity,
      },
    })),
  setBrushStabilization: (stabilization) =>
    set((state) => ({
      brushStabilizations: {
        ...state.brushStabilizations,
        [state.activeBrushId]: stabilization,
      },
    })),
  resetBrush: () =>
    set((state) => {
      const preset = BRUSH_PRESETS.find(
        ({ id }) => id === state.activeBrushId,
      );
      if (!preset) {
        throw new Error(`Pincel desconhecido: ${state.activeBrushId}`);
      }

      return {
        brushSize: preset.size,
        brushSizes: { ...state.brushSizes, [preset.id]: preset.size },
        brushOpacities: {
          ...state.brushOpacities,
          [preset.id]: preset.opacity * 100,
        },
        brushStabilizations: {
          ...state.brushStabilizations,
          [preset.id]: preset.stabilization * 100,
        },
      };
    }),
  setEraserSize: (eraserSize) => set({ eraserSize }),
  setEraserHardness: (eraserHardness) => set({ eraserHardness }),
  setEraserOpacity: (eraserOpacity) => set({ eraserOpacity }),
  resetEraser: () =>
    set({
      eraserSize: ERASER_DEFAULTS.size,
      eraserHardness: ERASER_DEFAULTS.hardness,
      eraserOpacity: ERASER_DEFAULTS.opacity,
    }),
}));
