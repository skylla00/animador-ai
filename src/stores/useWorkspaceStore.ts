import { create } from "zustand";

interface WorkspaceState {
  openPopoverId: string | null;
  openPopover: (id: string) => void;
  togglePopover: (id: string) => void;
  /** Sem id, fecha qualquer popover; com id, só se for ele o aberto. */
  closePopover: (id?: string) => void;
}

export const useWorkspaceStore = create<WorkspaceState>((set) => ({
  openPopoverId: null,
  openPopover: (id) => set({ openPopoverId: id }),
  togglePopover: (id) =>
    set((state) => ({
      openPopoverId: state.openPopoverId === id ? null : id,
    })),
  closePopover: (id) =>
    set((state) =>
      id && state.openPopoverId !== id ? state : { openPopoverId: null },
    ),
}));
