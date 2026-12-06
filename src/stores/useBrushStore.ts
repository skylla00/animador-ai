import { create } from "zustand";
import { BRUSH_PRESETS } from "../features/canvas/brushes";
import type { BrushId } from "../features/canvas/brushes";

export type BrushTool = "brush" | "eraser" | "hand";

interface BrushState {
  activeTool: BrushTool;
  activeBrushId: BrushId;
  color: string;
  brushSize: number;
  brushSizes: Record<BrushId, number>;
  eraserSize: number;
  setActiveTool: (activeTool: BrushTool) => void;
  setActiveBrush: (id: BrushId) => void;
  setColor: (color: string) => void;
  setBrushSize: (brushSize: number) => void;
  setEraserSize: (eraserSize: number) => void;
}

const initialBrushSizes = Object.fromEntries(
  BRUSH_PRESETS.map((preset) => [preset.id, preset.size]),
) as Record<BrushId, number>;

export const useBrushStore = create<BrushState>((set) => ({
  activeTool: "brush",
  activeBrushId: "lineart",
  color: "#000000",
  brushSize: initialBrushSizes.lineart,
  brushSizes: initialBrushSizes,
  eraserSize: 28,
  setActiveTool: (activeTool) => set({ activeTool }),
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
  setBrushSize: (brushSize) =>
    set((state) => ({
      brushSize,
      brushSizes: { ...state.brushSizes, [state.activeBrushId]: brushSize },
    })),
  setEraserSize: (eraserSize) => set({ eraserSize }),
}));
