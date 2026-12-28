import { useCallback, useRef } from "react";
import type { Layer } from "../../stores/useProjectStore";
import {
  clearFrameThumbnails,
  captureFrameThumbnail,
  copyFrameThumbnail,
  deleteFrameThumbnail,
} from "./frameThumbnails";

type LayerCanvases = ReadonlyMap<string, HTMLCanvasElement>;

const framePixelsCache = new Map<string, ImageData>();

export function getCachedFramePixels(
  frameId: string,
  layers: readonly { id: string }[],
): ReadonlyMap<string, ImageData> {
  const pixels = new Map<string, ImageData>();
  for (const layer of layers) {
    const imageData = framePixelsCache.get(`${frameId}:${layer.id}`);
    if (imageData) pixels.set(layer.id, imageData);
  }
  return pixels;
}

export function useFrameManager() {
  const framePixels = useRef(framePixelsCache);

  const saveCurrentFramePixels = useCallback(
    (
      frameId: string,
      layers: readonly Layer[],
      layerCanvases: LayerCanvases,
    ) => {
      for (const layer of layers) {
        const canvas = layerCanvases.get(layer.id);
        if (!canvas) {
          throw new Error(`O canvas da camada "${layer.id}" não está disponível.`);
        }

        const context = canvas.getContext("2d");
        if (!context) {
          throw new Error("Não foi possível obter o contexto 2D do canvas.");
        }

        framePixels.current.set(
          `${frameId}:${layer.id}`,
          context.getImageData(0, 0, canvas.width, canvas.height),
        );
      }
      captureFrameThumbnail(frameId, layers, layerCanvases);
    },
    [],
  );

  const loadFramePixels = useCallback(
    (
      frameId: string,
      layers: readonly Layer[],
      layerCanvases: LayerCanvases,
      width: number,
      height: number,
    ) => {
      for (const layer of layers) {
        const canvas = layerCanvases.get(layer.id);
        if (!canvas) {
          throw new Error(`O canvas da camada "${layer.id}" não está disponível.`);
        }

        const context = canvas.getContext("2d");
        if (!context) {
          throw new Error("Não foi possível obter o contexto 2D do canvas.");
        }

        context.clearRect(0, 0, width, height);
        const imageData = framePixels.current.get(`${frameId}:${layer.id}`);
        if (imageData) context.putImageData(imageData, 0, 0);
      }
    },
    [],
  );

  const getFramePixels = useCallback(
    (frameId: string, layers: readonly Layer[]): ReadonlyMap<string, ImageData> => {
      const pixels = new Map<string, ImageData>();
      for (const layer of layers) {
        const imageData = framePixels.current.get(`${frameId}:${layer.id}`);
        if (imageData) pixels.set(layer.id, imageData);
      }
      return pixels;
    },
    [],
  );

  const duplicateFramePixels = useCallback(
    (
      sourceFrameId: string,
      targetFrameId: string,
      layers: readonly Layer[],
    ) => {
      for (const layer of layers) {
        const imageData = framePixels.current.get(
          `${sourceFrameId}:${layer.id}`,
        );
        if (!imageData) continue;

        framePixels.current.set(
          `${targetFrameId}:${layer.id}`,
          new ImageData(
            imageData.data.slice(),
            imageData.width,
            imageData.height,
          ),
        );
      }
      copyFrameThumbnail(sourceFrameId, targetFrameId, layers);
    },
    [],
  );

  const deleteFramePixels = useCallback(
    (frameId: string, layers: readonly Layer[]) => {
      for (const layer of layers) {
        framePixels.current.delete(`${frameId}:${layer.id}`);
      }
      deleteFrameThumbnail(frameId, layers);
    },
    [],
  );

  const deleteLayerPixels = useCallback((layerId: string) => {
    const suffix = `:${layerId}`;
    for (const key of framePixels.current.keys()) {
      if (key.endsWith(suffix)) {
        framePixels.current.delete(key);
      }
    }
  }, []);

  const resetFramePixels = useCallback(() => {
    framePixels.current.clear();
    clearFrameThumbnails();
  }, []);

  return {
    saveCurrentFramePixels,
    loadFramePixels,
    getFramePixels,
    duplicateFramePixels,
    deleteFramePixels,
    deleteLayerPixels,
    resetFramePixels,
  };
}
