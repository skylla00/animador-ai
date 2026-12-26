import { create } from "zustand";

export type Theme = "light" | "dark";

interface LayoutState {
  isToolbarOpen: boolean;
  isTimelineOpen: boolean;
  isStartMenuOpen: boolean;
  theme: Theme;
  toggleToolbar: () => void;
  toggleTimeline: () => void;
  toggleTheme: () => void;
  openStartMenu: () => void;
  closeStartMenu: () => void;
}

const prefersDark =
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-color-scheme: dark)").matches;

export const useLayoutStore = create<LayoutState>((set) => ({
  isToolbarOpen: true,
  isTimelineOpen: true,
  isStartMenuOpen: true,
  theme: prefersDark ? "dark" : "light",
  toggleToolbar: () =>
    set((state) => ({ isToolbarOpen: !state.isToolbarOpen })),
  toggleTimeline: () =>
    set((state) => ({ isTimelineOpen: !state.isTimelineOpen })),
  toggleTheme: () =>
    set((state) => ({ theme: state.theme === "dark" ? "light" : "dark" })),
  openStartMenu: () => set({ isStartMenuOpen: true }),
  closeStartMenu: () => set({ isStartMenuOpen: false }),
}));
