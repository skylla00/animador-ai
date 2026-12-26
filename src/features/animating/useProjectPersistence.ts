import { useCallback } from "react";
import type { RefObject } from "react";
import {
  getProjectsRootDir,
  loadProjectMetadata,
  saveCanvasLayerToDisk,
  saveProjectMetadata,
  loadDiskImageToCanvas,
} from "../../lib/tauri-bridge";
import { useProjectStore } from "../../stores/useProjectStore";
import type { Layer } from "../../stores/useProjectStore";

type LayerCanvasesRef = RefObject<Map<string, HTMLCanvasElement>>;

type ProjectPersistenceOptions = {
  layerCanvasesRef: LayerCanvasesRef;
  saveCurrentFramePixels: (
    frameId: string,
    layers: readonly Layer[],
    layerCanvases: ReadonlyMap<string, HTMLCanvasElement>,
  ) => void;
  getFramePixels: (
    frameId: string,
    layers: readonly Layer[],
  ) => ReadonlyMap<string, ImageData>;
  loadFramePixels: (
    frameId: string,
    layers: readonly Layer[],
    layerCanvases: ReadonlyMap<string, HTMLCanvasElement>,
    width: number,
    height: number,
  ) => void;
  resetFramePixels: () => void;
};

const joinProjectPath = (projectDir: string, relativePath: string) =>
  `${projectDir.replace(/[\\/]+$/, "")}/${relativePath.replace(/^[/\\]+/, "")}`;

const createCanvasFromImageData = (
  ownerDocument: Document,
  imageData: ImageData,
): HTMLCanvasElement => {
  const canvas = ownerDocument.createElement("canvas");
  canvas.width = imageData.width;
  canvas.height = imageData.height;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Não foi possível criar o canvas para o frame.");
  }
  context.putImageData(imageData, 0, 0);
  return canvas;
};

const createThumbnailCanvas = (
  sourceCanvas: HTMLCanvasElement,
  maxWidth = 320,
): HTMLCanvasElement => {
  const width = Math.max(1, Math.round(Math.min(maxWidth, sourceCanvas.width)));
  const height = Math.max(
    1,
    Math.round((sourceCanvas.height * width) / sourceCanvas.width),
  );
  const thumbnailCanvas =
    sourceCanvas.ownerDocument.createElement("canvas");
  thumbnailCanvas.width = width;
  thumbnailCanvas.height = height;
  const context = thumbnailCanvas.getContext("2d");
  if (!context) {
    throw new Error("Não foi possível criar o canvas da miniatura.");
  }
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(sourceCanvas, 0, 0, width, height);
  return thumbnailCanvas;
};

export function useProjectPersistence({
  layerCanvasesRef,
  saveCurrentFramePixels,
  getFramePixels,
  loadFramePixels,
  resetFramePixels,
}: ProjectPersistenceOptions) {
  const saveProject = useCallback(async (): Promise<void> => {
    const store = useProjectStore.getState();
    if (store.isSaving) return;
    store.setSaving(true);

    try {
      const isFirstSave = store.projectDir === null;
      let projectDir = store.projectDir;
      if (!projectDir) {
        const projectsRootDir = await getProjectsRootDir();
        projectDir = joinProjectPath(projectsRootDir, store.projectId);
        useProjectStore.getState().setProjectInfo({ projectDir });
      }

      const currentFrame = store.frames[store.activeFrameIndex];
      if (currentFrame) {
        saveCurrentFramePixels(
          currentFrame.id,
          store.layers,
          layerCanvasesRef.current,
        );
      }

      const currentState = useProjectStore.getState();
      const frameIds = isFirstSave
        ? currentState.frames.map(({ id }) => id)
        : [...currentState.dirtyFrameIds];
      const metadata = currentState.toDiskMetadata();
      const ownerDocument =
        layerCanvasesRef.current.values().next().value?.ownerDocument;
      if (!ownerDocument) {
        throw new Error("Nenhum canvas de camada está disponível.");
      }

      for (const frameId of frameIds) {
        const frameMetadata = metadata.frames.find(
          ({ id }) => id === frameId,
        );
        if (!frameMetadata) continue;

        const framePixels = getFramePixels(frameId, currentState.layers);
        for (const layerMetadata of frameMetadata.layers) {
          const imageData = framePixels.get(layerMetadata.id);
          if (!imageData) {
            throw new Error(
              `Os pixels do frame "${frameId}" e da camada "${layerMetadata.id}" não estão disponíveis.`,
            );
          }
          const layerCanvas = createCanvasFromImageData(
            ownerDocument,
            imageData,
          );
          await saveCanvasLayerToDisk(
            projectDir,
            layerMetadata.filePath,
            layerCanvas,
          );
        }
      }

      const firstFrame = metadata.frames[0];
      if (firstFrame) {
        const firstFramePixels = getFramePixels(
          firstFrame.id,
          currentState.layers,
        );
        const compositeCanvas = ownerDocument.createElement("canvas");
        compositeCanvas.width = currentState.canvasWidth;
        compositeCanvas.height = currentState.canvasHeight;
        const compositeContext = compositeCanvas.getContext("2d");
        if (!compositeContext) {
          throw new Error("Não foi possível criar o canvas da miniatura.");
        }

        for (const layerMetadata of firstFrame.layers) {
          if (!layerMetadata.visible) continue;
          const imageData = firstFramePixels.get(layerMetadata.id);
          if (!imageData) {
            throw new Error(
              `Os pixels da miniatura da camada "${layerMetadata.id}" não estão disponíveis.`,
            );
          }
          const layerCanvas = createCanvasFromImageData(
            ownerDocument,
            imageData,
          );
          compositeContext.globalAlpha = layerMetadata.opacity;
          compositeContext.drawImage(layerCanvas, 0, 0);
        }
        compositeContext.globalAlpha = 1;

        const thumbnailCanvas = createThumbnailCanvas(compositeCanvas);
        await saveCanvasLayerToDisk(
          projectDir,
          "thumbnail.png",
          thumbnailCanvas,
        );
      }

      await saveProjectMetadata(projectDir, metadata);
      useProjectStore.getState().completeSave();
    } catch (error) {
      useProjectStore.getState().setSaving(false);
      throw error;
    }
  }, [getFramePixels, layerCanvasesRef, saveCurrentFramePixels]);

  const loadProject = useCallback(
    async (projectDir: string): Promise<void> => {
      const metadata = await loadProjectMetadata(projectDir);
      resetFramePixels();
      useProjectStore.getState().restoreProject(metadata, projectDir);

      await new Promise<void>((resolve) =>
        window.requestAnimationFrame(() => resolve()),
      );

      const state = useProjectStore.getState();
      for (const frame of metadata.frames) {
        for (const layer of frame.layers) {
          const canvas = layerCanvasesRef.current.get(layer.id);
          if (!canvas) {
            throw new Error(
              `O canvas da camada "${layer.id}" não está disponível.`,
            );
          }
          await loadDiskImageToCanvas(
            joinProjectPath(projectDir, layer.filePath),
            canvas,
          );
        }
        saveCurrentFramePixels(
          frame.id,
          state.layers,
          layerCanvasesRef.current,
        );
      }

      const activeFrame = state.frames[state.activeFrameIndex];
      if (activeFrame) {
        loadFramePixels(
          activeFrame.id,
          state.layers,
          layerCanvasesRef.current,
          state.canvasWidth,
          state.canvasHeight,
        );
      }
    },
    [
      layerCanvasesRef,
      loadFramePixels,
      resetFramePixels,
      saveCurrentFramePixels,
    ],
  );

  return { saveProject, loadProject };
}
