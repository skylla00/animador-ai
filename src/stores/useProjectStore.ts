import { create } from "zustand";
import type {
  FrameDiskMetadata,
  LayerDiskMetadata,
  ProjectDiskMetadata,
  ProjectMode,
} from "../lib/tauri-bridge";
import {
  MAX_PROJECT_DIMENSION,
  MIN_PROJECT_DIMENSION,
} from "../features/settings/projectPresets";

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
  projectId: string;
  projectTitle: string;
  projectMode: ProjectMode;
  projectDir: string | null;
  hasActiveProject: boolean;
  isSaving: boolean;
  lastSavedAt: number | null;
  referenceFrameId: string | null;
  dirtyFrameIds: Set<string>;
  hasUnsavedChanges: boolean;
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
  setProjectInfo: (info: ProjectInfo) => void;
  setReferenceFrameId: (frameId: string | null) => void;
  markFrameDirty: (frameId: string) => void;
  markMetadataDirty: () => void;
  clearDirtyState: () => void;
  setSaving: (isSaving: boolean) => void;
  completeSave: () => void;
  restoreProject: (
    metadata: ProjectDiskMetadata,
    projectDir: string,
  ) => void;
  toDiskMetadata: () => ProjectDiskMetadata;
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
  createNewProject: (config: NewProjectConfig) => void;
}

interface ProjectInfo {
  projectId?: string;
  projectTitle?: string;
  projectMode?: ProjectMode;
  projectDir?: string | null;
}

export interface NewProjectConfig {
  title: string;
  mode: ProjectMode;
  width: number;
  height: number;
  fps: number;
}

const createProjectId = () =>
  `project-${Date.now()}-${Math.random().toString(36).slice(2)}`;

const normalizeDimension = (dimension: number) =>
  Math.round(
    Math.min(
      MAX_PROJECT_DIMENSION,
      Math.max(MIN_PROJECT_DIMENSION, dimension),
    ),
  );

const getProjectIdFromDir = (projectDir: string) =>
  projectDir
    .replace(/[\\/]+$/, "")
    .split(/[\\/]/)
    .pop() ?? "project";

const createNextFrameId = (frames: Frame[]) => {
  let nextNumber = 1;
  while (frames.some((frame) => frame.id === `frame-${nextNumber}`)) {
    nextNumber += 1;
  }
  return `frame-${nextNumber}`;
};

export const useProjectStore = create<ProjectState>((set, get) => ({
  projectId: createProjectId(),
  projectTitle: "Sem título",
  projectMode: "animation",
  projectDir: null,
  hasActiveProject: false,
  isSaving: false,
  lastSavedAt: null,
  referenceFrameId: null,
  dirtyFrameIds: new Set(),
  hasUnsavedChanges: false,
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
  setProjectInfo: (info) =>
    set((state) => {
      const projectId = info.projectId ?? state.projectId;
      const projectTitle = info.projectTitle ?? state.projectTitle;
      const projectMode = info.projectMode ?? state.projectMode;
      const projectDir =
        "projectDir" in info ? (info.projectDir ?? null) : state.projectDir;

      if (
        projectId === state.projectId &&
        projectTitle === state.projectTitle &&
        projectMode === state.projectMode &&
        projectDir === state.projectDir
      ) {
        return state;
      }

      return {
        projectId,
        projectTitle,
        projectMode,
        projectDir,
        hasActiveProject: projectDir !== null || state.hasActiveProject,
        hasUnsavedChanges: true,
      };
    }),
  setReferenceFrameId: (referenceFrameId) =>
    set((state) => {
      if (
        referenceFrameId !== null &&
        !state.frames.some(({ id }) => id === referenceFrameId)
      ) {
        return state;
      }

      if (referenceFrameId === state.referenceFrameId) return state;
      return {
        referenceFrameId,
        hasUnsavedChanges: true,
      };
    }),
  markFrameDirty: (frameId) =>
    set((state) => {
      if (!state.frames.some(({ id }) => id === frameId)) return state;

      const dirtyFrameIds = new Set(state.dirtyFrameIds);
      dirtyFrameIds.add(frameId);
      return { dirtyFrameIds, hasUnsavedChanges: true };
    }),
  markMetadataDirty: () => set({ hasUnsavedChanges: true }),
  clearDirtyState: () =>
    set({ dirtyFrameIds: new Set(), hasUnsavedChanges: false }),
  setSaving: (isSaving) => set({ isSaving }),
  completeSave: () =>
    set({
      isSaving: false,
      lastSavedAt: Date.now(),
      dirtyFrameIds: new Set(),
      hasUnsavedChanges: false,
    }),
  restoreProject: (metadata, projectDir) =>
    set(() => {
      const projectId = metadata.id ?? getProjectIdFromDir(projectDir);
      const frames = metadata.frames.map(({ id, duration }) => ({
        id,
        duration,
      }));
      const layers = metadata.frames[0]?.layers.map(
        ({ id, name, visible, opacity, alphaLock }: LayerDiskMetadata) => ({
          id,
          name,
          visible,
          opacity,
          alphaLock,
        }),
      ) ?? [];
      const activeLayerId = layers[0]?.id ?? "";

      return {
        projectId,
        projectTitle: metadata.title ?? projectId,
        projectMode: metadata.mode,
        projectDir,
        hasActiveProject: true,
        isSaving: false,
        lastSavedAt: null,
        referenceFrameId:
          metadata.referenceFrameId &&
          metadata.frames.some(
            ({ id }: FrameDiskMetadata) => id === metadata.referenceFrameId,
          )
            ? metadata.referenceFrameId
            : null,
        dirtyFrameIds: new Set(),
        hasUnsavedChanges: false,
        canvasWidth: metadata.canvasWidth,
        canvasHeight: metadata.canvasHeight,
        layers,
        activeLayerId,
        frames,
        activeFrameIndex: 0,
        fps: metadata.fps,
        isPlaying: false,
      };
    }),
  toDiskMetadata: (): ProjectDiskMetadata => {
    const state = get();
    return {
      id: state.projectId,
      title: state.projectTitle,
      mode: state.projectMode,
      canvasWidth: state.canvasWidth,
      canvasHeight: state.canvasHeight,
      fps: state.fps,
      referenceFrameId: state.referenceFrameId,
      frames: state.frames.map((frame) => ({
        id: frame.id,
        duration: frame.duration,
        layers: state.layers.map((layer, index) => ({
          id: layer.id,
          name: layer.name,
          kind: index === 0 ? "Lineart" : "Color",
          filePath: `frames/${frame.id}/${index === 0 ? "lineart" : "color"}.png`,
          visible: layer.visible,
          opacity: layer.opacity,
          alphaLock: layer.alphaLock,
        })),
      })),
    };
  },
  setCanvasSize: (canvasWidth, canvasHeight) =>
    set((state) => {
      if (!Number.isFinite(canvasWidth) || !Number.isFinite(canvasHeight)) {
        return state;
      }
      return {
        canvasWidth: normalizeDimension(canvasWidth),
        canvasHeight: normalizeDimension(canvasHeight),
        dirtyFrameIds: new Set(state.frames.map(({ id }) => id)),
        hasUnsavedChanges: true,
      };
    }),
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

      return {
        layers,
        activeLayerId: layer.id,
        dirtyFrameIds: new Set(state.frames.map(({ id }) => id)),
        hasUnsavedChanges: true,
      };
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
        dirtyFrameIds: new Set(state.frames.map(({ id }) => id)),
        hasUnsavedChanges: true,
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
        hasUnsavedChanges: true,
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
      hasUnsavedChanges: true,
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
      hasUnsavedChanges: true,
    })),
  toggleLayerAlphaLock: (layerId) =>
    set((state) => ({
      layers: state.layers.map((layer) =>
        layer.id === layerId ? { ...layer, alphaLock: !layer.alphaLock } : layer,
      ),
      hasUnsavedChanges: true,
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
      return { layers, hasUnsavedChanges: true };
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
      const dirtyFrameIds = new Set(state.dirtyFrameIds);
      dirtyFrameIds.add(frame.id);
      return {
        frames,
        activeFrameIndex: state.activeFrameIndex + 1,
        dirtyFrameIds,
        hasUnsavedChanges: true,
      };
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
      const dirtyFrameIds = new Set(state.dirtyFrameIds);
      dirtyFrameIds.add(frame.id);
      return {
        frames,
        activeFrameIndex: state.activeFrameIndex + 1,
        dirtyFrameIds,
        hasUnsavedChanges: true,
      };
    }),
  removeFrame: () =>
    set((state) => {
      if (state.frames.length <= 1) return state;

      const frames = state.frames.filter(
        (_, index) => index !== state.activeFrameIndex,
      );
      const removedFrame = state.frames[state.activeFrameIndex];
      const dirtyFrameIds = new Set(state.dirtyFrameIds);
      if (removedFrame) dirtyFrameIds.delete(removedFrame.id);
      return {
        frames,
        activeFrameIndex: Math.min(
          state.activeFrameIndex,
          frames.length - 1,
        ),
        referenceFrameId:
          removedFrame && state.referenceFrameId === removedFrame.id
            ? null
            : state.referenceFrameId,
        dirtyFrameIds,
        hasUnsavedChanges: true,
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
      return {
        frames,
        activeFrameIndex: targetIndex,
        hasUnsavedChanges: true,
      };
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
      return { frames, hasUnsavedChanges: true };
    }),
  setFps: (fps) =>
    set((state) => ({
      fps: Number.isFinite(fps)
        ? Math.min(60, Math.max(1, fps))
        : state.fps,
      hasUnsavedChanges: true,
    })),
  setIsPlaying: (isPlaying) => set({ isPlaying }),
  toggleLoop: () =>
    set((state) => ({ loopEnabled: !state.loopEnabled })),
  toggleOnionSkin: () =>
    set((state) => ({ onionSkinEnabled: !state.onionSkinEnabled })),
  createNewProject: ({ title, mode, width, height, fps }) =>
    set(() => {
      if (
        !Number.isFinite(width) ||
        !Number.isFinite(height) ||
        !Number.isFinite(fps)
      ) {
        throw new Error("As dimensões e o FPS do projeto devem ser válidos.");
      }

      const normalizedTitle = title.trim();
      if (!normalizedTitle) {
        throw new Error("O título do projeto não pode estar vazio.");
      }

      return {
        projectId: createProjectId(),
        projectTitle: normalizedTitle,
        projectMode: mode,
        projectDir: null,
        hasActiveProject: true,
        isSaving: false,
        lastSavedAt: null,
        referenceFrameId: null,
        dirtyFrameIds: new Set(),
        hasUnsavedChanges: true,
        canvasWidth: normalizeDimension(width),
        canvasHeight: normalizeDimension(height),
        layers: [
          {
            id: "layer-1",
            name: "Lineart",
            visible: true,
            opacity: 1,
            alphaLock: false,
          },
          {
            id: "layer-2",
            name: "Color",
            visible: true,
            opacity: 1,
            alphaLock: false,
          },
        ],
        activeLayerId: "layer-1",
        frames: [{ id: "frame-1", duration: 1 }],
        activeFrameIndex: 0,
        fps: Math.min(60, Math.max(1, fps)),
        isPlaying: false,
        loopEnabled: true,
        onionSkinEnabled: true,
      };
    }),
}));
