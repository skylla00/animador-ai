import { create } from "zustand";

interface WorkspaceState {
  pinnedPopoverId: string | null;
  togglePinnedPopover: (id: string) => void;
}

export const useWorkspaceStore = create<WorkspaceState>((set) => ({
  pinnedPopoverId: null,
  togglePinnedPopover: (id) =>
    set((state) => ({
      pinnedPopoverId: state.pinnedPopoverId === id ? null : id,
    })),
}));
