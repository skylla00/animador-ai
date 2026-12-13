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
  eraserSize: number;
  setActiveTool: (activeTool: ToolType) => void;
  setSelectionMode: (mode: SelectionMode) => void;
  setActiveBrush: (id: BrushId) => void;
  setColor: (color: string) => void;
  addRecentColor: (color: string) => void;
  setFillTolerance: (val: number) => void;
  setBrushSize: (brushSize: number) => void;
  setEraserSize: (eraserSize: number) => void;
}

const initialBrushSizes = Object.fromEntries(
  BRUSH_PRESETS.map((preset) => [preset.id, preset.size]),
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
  eraserSize: 28,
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
  setEraserSize: (eraserSize) => set({ eraserSize }),
}));
