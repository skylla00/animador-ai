import { create } from "zustand";

interface ProjectState {
  canvasWidth: number;
  canvasHeight: number;
  setCanvasSize: (width: number, height: number) => void;
}

export const useProjectStore = create<ProjectState>((set) => ({
  canvasWidth: 1920,
  canvasHeight: 1080,
  setCanvasSize: (canvasWidth, canvasHeight) =>
    set({ canvasWidth, canvasHeight }),
}));
