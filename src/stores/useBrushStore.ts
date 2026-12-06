import { create } from "zustand";

export type BrushTool = "brush" | "eraser" | "hand";

interface BrushState {
  activeTool: BrushTool;
  color: string;
  brushSize: number;
  eraserSize: number;
  setActiveTool: (activeTool: BrushTool) => void;
  setColor: (color: string) => void;
  setBrushSize: (brushSize: number) => void;
  setEraserSize: (eraserSize: number) => void;
}

export const useBrushStore = create<BrushState>((set) => ({
  activeTool: "brush",
  color: "#000000",
  brushSize: 4,
  eraserSize: 28,
  setActiveTool: (activeTool) => set({ activeTool }),
  setColor: (color) => set({ color }),
  setBrushSize: (brushSize) => set({ brushSize }),
  setEraserSize: (eraserSize) => set({ eraserSize }),
}));
