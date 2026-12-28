import type { Layer } from "../../stores/useProjectStore";

export const THUMBNAIL_WIDTH = 512;
export const LAYER_THUMBNAIL_WIDTH = 320;
export const LAYER_CANVAS_UPDATED_EVENT = "layer-canvas-updated";

export function notifyLayerCanvasUpdated() {
  window.dispatchEvent(new Event(LAYER_CANVAS_UPDATED_EVENT));
}

type LayerCanvases = ReadonlyMap<string, HTMLCanvasElement>;

// Miniatura reduzida de cada camada de cada quadro, gerada quando o quadro é salvo.
const layerThumbnails = new Map<
  string,
  Map<string, HTMLCanvasElement>
>();
// Canvases "ao vivo" do quadro ativo (registrados pelo DrawingCanvas).
const liveLayerCanvases = new Map<string, HTMLCanvasElement>();
let layerThumbnailCanvas: HTMLCanvasElement | null = null;

export function registerLiveLayerCanvas(
  layerId: string,
  canvas: HTMLCanvasElement | null,
) {
  if (canvas) {
    liveLayerCanvases.set(layerId, canvas);
  } else {
    liveLayerCanvases.delete(layerId);
  }
}

export function getLiveLayerCanvas(
  layerId: string,
): HTMLCanvasElement | undefined {
  return liveLayerCanvases.get(layerId);
}

export function captureLiveLayerThumbnails(
  layers: readonly Layer[],
): Record<string, string> {
  const firstSource = layers
    .map(({ id }) => liveLayerCanvases.get(id))
    .find((canvas) => canvas !== undefined);
  if (!firstSource) return {};

  if (!layerThumbnailCanvas) {
    layerThumbnailCanvas = firstSource.ownerDocument.createElement("canvas");
    layerThumbnailCanvas.width = LAYER_THUMBNAIL_WIDTH;
  }

  const context = layerThumbnailCanvas.getContext("2d");
  if (!context) {
    throw new Error("Não foi possível obter o contexto 2D da miniatura da camada.");
  }

  const thumbnails: Record<string, string> = {};
  for (const layer of layers) {
    const source = liveLayerCanvases.get(layer.id);
    if (!source) continue;

    const height = Math.max(
      1,
      Math.round((LAYER_THUMBNAIL_WIDTH * source.height) / source.width),
    );
    if (layerThumbnailCanvas.height !== height) {
      layerThumbnailCanvas.height = height;
    }
    context.imageSmoothingEnabled = true;
    context.clearRect(0, 0, LAYER_THUMBNAIL_WIDTH, height);
    context.fillStyle = "#FFFFFF";
    context.fillRect(0, 0, LAYER_THUMBNAIL_WIDTH, height);
    context.imageSmoothingQuality = "high";
    context.drawImage(source, 0, 0, LAYER_THUMBNAIL_WIDTH, height);
    thumbnails[layer.id] = layerThumbnailCanvas.toDataURL("image/png");
  }

  return thumbnails;
}

export function captureFrameThumbnail(
  frameId: string,
  layers: readonly Layer[],
  layerCanvases: LayerCanvases,
) {
  for (const layer of layers) {
    const source = layerCanvases.get(layer.id);
    if (!source) continue;

    let frameThumbnails = layerThumbnails.get(frameId);
    if (!frameThumbnails) {
      frameThumbnails = new Map();
      layerThumbnails.set(frameId, frameThumbnails);
    }

    let thumbnail = frameThumbnails.get(layer.id);
    if (!thumbnail) {
      thumbnail = source.ownerDocument.createElement("canvas");
      frameThumbnails.set(layer.id, thumbnail);
    }

    thumbnail.width = THUMBNAIL_WIDTH;
    thumbnail.height = Math.max(
      1,
      Math.round((THUMBNAIL_WIDTH * source.height) / source.width),
    );
    const context = thumbnail.getContext("2d");
    if (!context) continue;
    context.imageSmoothingQuality = "high";
    context.drawImage(source, 0, 0, thumbnail.width, thumbnail.height);
  }
}

export function copyFrameThumbnail(
  sourceFrameId: string,
  targetFrameId: string,
  layers: readonly Layer[],
) {
  for (const layer of layers) {
    const source = layerThumbnails.get(sourceFrameId)?.get(layer.id);
    if (!source) continue;

    const copy = source.ownerDocument.createElement("canvas");
    copy.width = source.width;
    copy.height = source.height;
    copy.getContext("2d")?.drawImage(source, 0, 0);

    let targetThumbnails = layerThumbnails.get(targetFrameId);
    if (!targetThumbnails) {
      targetThumbnails = new Map();
      layerThumbnails.set(targetFrameId, targetThumbnails);
    }
    targetThumbnails.set(layer.id, copy);
  }
}

export function deleteFrameThumbnail(
  frameId: string,
  layers: readonly Layer[],
) {
  const frameThumbnails = layerThumbnails.get(frameId);
  if (!frameThumbnails) return;

  for (const layer of layers) {
    frameThumbnails.delete(layer.id);
  }
  if (frameThumbnails.size === 0) {
    layerThumbnails.delete(frameId);
  }
}

export function deleteLayerThumbnails(layerId: string) {
  for (const [frameId, frameThumbnails] of layerThumbnails) {
    frameThumbnails.delete(layerId);
    if (frameThumbnails.size === 0) {
      layerThumbnails.delete(frameId);
    }
  }

}

export function clearFrameThumbnails() {
  layerThumbnails.clear();
}

/** Desenha o quadro em `target`: o ativo vem dos canvases ao vivo, os demais do cache. */
export function drawFrameThumbnail(
  target: HTMLCanvasElement,
  frameId: string,
  activeFrameId: string | null,
  layers: readonly Layer[],
) {
  const context = target.getContext("2d");
  if (!context) return;

  context.globalAlpha = 1;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, target.width, target.height);
  context.imageSmoothingQuality = "high";

  for (const layer of layers) {
    if (!layer.visible || layer.opacity <= 0) continue;

    const source =
      frameId === activeFrameId
        ? liveLayerCanvases.get(layer.id)
        : layerThumbnails.get(frameId)?.get(layer.id);
    if (!source) continue;

    context.globalAlpha = layer.opacity;
    context.drawImage(source, 0, 0, target.width, target.height);
  }
  context.globalAlpha = 1;
}
