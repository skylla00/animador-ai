import { create } from "zustand";

interface BrushState {
  color: string;
  setColor: (color: string) => void;
}

export const useBrushStore = create<BrushState>((set) => ({
  color: "#000000",
  setColor: (color) => set({ color }),
}));
