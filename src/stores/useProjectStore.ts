import { create } from "zustand";

export interface Layer {
  id: string;
  name: string;
  visible: boolean;
  opacity: number;
  alphaLock: boolean;
}

export interface Frame {
  id: string;
  duration: number;
}

interface ProjectState {
  canvasWidth: number;
  canvasHeight: number;
  layers: Layer[];
  activeLayerId: string;
  frames: Frame[];
  activeFrameIndex: number;
  fps: number;
  isPlaying: boolean;
  loopEnabled: boolean;
  onionSkinEnabled: boolean;
  setCanvasSize: (width: number, height: number) => void;
  addLayer: () => void;
  removeLayer: (id: string) => void;
  setLayerName: (id: string, name: string) => void;
  setActiveLayer: (id: string) => void;
  toggleLayerVisibility: (id: string) => void;
  setLayerOpacity: (layerId: string, opacity: number) => void;
  toggleLayerAlphaLock: (layerId: string) => void;
  moveLayer: (id: string, direction: "up" | "down") => void;
  setActiveFrameIndex: (index: number) => void;
  addFrameAfterCurrent: () => void;
  duplicateCurrentFrame: () => void;
  removeFrame: () => void;
  moveActiveFrame: (direction: "left" | "right") => void;
  setActiveFrameDuration: (duration: number) => void;
  setFps: (fps: number) => void;
  setIsPlaying: (isPlaying: boolean) => void;
  toggleLoop: () => void;
  toggleOnionSkin: () => void;
}

const createNextFrameId = (frames: Frame[]) => {
  let nextNumber = 1;
  while (frames.some((frame) => frame.id === `frame-${nextNumber}`)) {
    nextNumber += 1;
  }
  return `frame-${nextNumber}`;
};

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
  frames: [{ id: "frame-1", duration: 1 }],
  activeFrameIndex: 0,
  fps: 12,
  isPlaying: false,
  loopEnabled: true,
  onionSkinEnabled: true,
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
  setLayerName: (id, name) =>
    set((state) => {
      const trimmedName = name.trim();
      if (!trimmedName || !state.layers.some((layer) => layer.id === id)) {
        return state;
      }

      return {
        layers: state.layers.map((layer) =>
          layer.id === id ? { ...layer, name: trimmedName } : layer,
        ),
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
  setActiveFrameIndex: (index) =>
    set((state) =>
      Number.isInteger(index) && index >= 0 && index < state.frames.length
        ? { activeFrameIndex: index }
        : state,
    ),
  addFrameAfterCurrent: () =>
    set((state) => {
      const frame = { id: createNextFrameId(state.frames), duration: 1 };
      const frames = [...state.frames];
      frames.splice(state.activeFrameIndex + 1, 0, frame);
      return { frames, activeFrameIndex: state.activeFrameIndex + 1 };
    }),
  duplicateCurrentFrame: () =>
    set((state) => {
      const activeFrame = state.frames[state.activeFrameIndex];
      if (!activeFrame) return state;

      const frame = {
        id: createNextFrameId(state.frames),
        duration: activeFrame.duration,
      };
      const frames = [...state.frames];
      frames.splice(state.activeFrameIndex + 1, 0, frame);
      return { frames, activeFrameIndex: state.activeFrameIndex + 1 };
    }),
  removeFrame: () =>
    set((state) => {
      if (state.frames.length <= 1) return state;

      const frames = state.frames.filter(
        (_, index) => index !== state.activeFrameIndex,
      );
      return {
        frames,
        activeFrameIndex: Math.min(
          state.activeFrameIndex,
          frames.length - 1,
        ),
      };
    }),
  moveActiveFrame: (direction) =>
    set((state) => {
      if (state.isPlaying) return state;

      const targetIndex =
        state.activeFrameIndex + (direction === "left" ? -1 : 1);
      if (targetIndex < 0 || targetIndex >= state.frames.length) return state;

      const frames = [...state.frames];
      [frames[state.activeFrameIndex], frames[targetIndex]] = [
        frames[targetIndex],
        frames[state.activeFrameIndex],
      ];
      return { frames, activeFrameIndex: targetIndex };
    }),
  setActiveFrameDuration: (duration) =>
    set((state) => {
      if (!Number.isFinite(duration)) return state;

      const activeFrame = state.frames[state.activeFrameIndex];
      if (!activeFrame) return state;

      const frames = [...state.frames];
      frames[state.activeFrameIndex] = {
        ...activeFrame,
        duration: Math.min(24, Math.max(1, Math.round(duration))),
      };
      return { frames };
    }),
  setFps: (fps) =>
    set((state) => ({
      fps: Number.isFinite(fps)
        ? Math.min(60, Math.max(1, fps))
        : state.fps,
    })),
  setIsPlaying: (isPlaying) => set({ isPlaying }),
  toggleLoop: () =>
    set((state) => ({ loopEnabled: !state.loopEnabled })),
  toggleOnionSkin: () =>
    set((state) => ({ onionSkinEnabled: !state.onionSkinEnabled })),
}));
