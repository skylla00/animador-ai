import { create } from "zustand";

export interface Layer {
  id: string;
  name: string;
  visible: boolean;
  opacity: number;
  alphaLock: boolean;
}

interface ProjectState {
  canvasWidth: number;
  canvasHeight: number;
  layers: Layer[];
  activeLayerId: string;
  setCanvasSize: (width: number, height: number) => void;
  addLayer: () => void;
  removeLayer: (id: string) => void;
  setActiveLayer: (id: string) => void;
  toggleLayerVisibility: (id: string) => void;
  setLayerOpacity: (layerId: string, opacity: number) => void;
  toggleLayerAlphaLock: (layerId: string) => void;
  moveLayer: (id: string, direction: "up" | "down") => void;
}

export const useProjectStore = create<ProjectState>((set) => ({
  canvasWidth: 1920,
  canvasHeight: 1080,
  layers: [
    {
      id: "layer-1",
      name: "Camada 1",
      visible: true,
      opacity: 1,
      alphaLock: false,
    },
  ],
  activeLayerId: "layer-1",
  setCanvasSize: (canvasWidth, canvasHeight) =>
    set({ canvasWidth, canvasHeight }),
  addLayer: () =>
    set((state) => {
      let nextNumber = 1;
      while (state.layers.some((layer) => layer.id === `layer-${nextNumber}`)) {
        nextNumber += 1;
      }

      const layer = {
        id: `layer-${nextNumber}`,
        name: `Camada ${nextNumber}`,
        visible: true,
        opacity: 1,
        alphaLock: false,
      };
      const activeIndex = state.layers.findIndex(
        ({ id }) => id === state.activeLayerId,
      );
      const layers = [...state.layers];
      layers.splice(activeIndex + 1, 0, layer);

      return { layers, activeLayerId: layer.id };
    }),
  removeLayer: (id) =>
    set((state) => {
      if (state.layers.length <= 1) return state;

      const removedIndex = state.layers.findIndex((layer) => layer.id === id);
      if (removedIndex < 0) return state;

      const layers = state.layers.filter((layer) => layer.id !== id);
      return {
        layers,
        activeLayerId:
          state.activeLayerId === id
            ? layers[Math.max(0, removedIndex - 1)].id
            : state.activeLayerId,
      };
    }),
  setActiveLayer: (id) =>
    set((state) =>
      state.layers.some((layer) => layer.id === id)
        ? { activeLayerId: id }
        : state,
    ),
  toggleLayerVisibility: (id) =>
    set((state) => ({
      layers: state.layers.map((layer) =>
        layer.id === id ? { ...layer, visible: !layer.visible } : layer,
      ),
    })),
  setLayerOpacity: (layerId, opacity) =>
    set((state) => ({
      layers: state.layers.map((layer) =>
        layer.id === layerId
          ? {
              ...layer,
              opacity: Number.isFinite(opacity)
                ? Math.min(1, Math.max(0, opacity))
                : layer.opacity,
            }
          : layer,
      ),
    })),
  toggleLayerAlphaLock: (layerId) =>
    set((state) => ({
      layers: state.layers.map((layer) =>
        layer.id === layerId ? { ...layer, alphaLock: !layer.alphaLock } : layer,
      ),
    })),
  moveLayer: (id, direction) =>
    set((state) => {
      const index = state.layers.findIndex((layer) => layer.id === id);
      const targetIndex = index + (direction === "up" ? 1 : -1);
      if (index < 0 || targetIndex < 0 || targetIndex >= state.layers.length) {
        return state;
      }

      const layers = [...state.layers];
      [layers[index], layers[targetIndex]] = [layers[targetIndex], layers[index]];
      return { layers };
    }),
}));
