import { create } from "zustand";

interface WorkspaceState {
  pinnedPopoverId: string | null;
  closeRequest: number;
  togglePinnedPopover: (id: string) => void;
  closePinnedPopover: () => void;
}

export const useWorkspaceStore = create<WorkspaceState>((set) => ({
  pinnedPopoverId: null,
  closeRequest: 0,
  togglePinnedPopover: (id) =>
    set((state) => ({
      pinnedPopoverId: state.pinnedPopoverId === id ? null : id,
      closeRequest: state.closeRequest + 1,
    })),
  closePinnedPopover: () =>
    set((state) => ({
      pinnedPopoverId: null,
      closeRequest: state.closeRequest + 1,
    })),
}));
