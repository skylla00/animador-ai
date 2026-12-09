export interface OnionSkinLayerImage {
  imageData: ImageData;
  opacity: number;
}

const createTintedComposite = (
  onionCanvas: HTMLCanvasElement,
  images: readonly OnionSkinLayerImage[],
  width: number,
  height: number,
  tint: string,
) => {
  if (images.length === 0) return null;

  const document = onionCanvas.ownerDocument;
  const compositeCanvas = document.createElement("canvas");
  compositeCanvas.width = width;
  compositeCanvas.height = height;
  const compositeContext = compositeCanvas.getContext("2d");
  if (!compositeContext) {
    throw new Error("Não foi possível obter o contexto 2D do Onion Skin.");
  }

  const layerCanvas = document.createElement("canvas");
  layerCanvas.width = width;
  layerCanvas.height = height;
  const layerContext = layerCanvas.getContext("2d");
  if (!layerContext) {
    throw new Error("Não foi possível obter o contexto 2D da camada temporária.");
  }

  for (const { imageData, opacity } of images) {
    if (opacity <= 0) continue;

    layerContext.clearRect(0, 0, width, height);
    layerContext.putImageData(imageData, 0, 0);
    compositeContext.globalAlpha = opacity;
    compositeContext.drawImage(layerCanvas, 0, 0);
  }

  compositeContext.globalAlpha = 1;
  compositeContext.globalCompositeOperation = "source-in";
  compositeContext.fillStyle = tint;
  compositeContext.fillRect(0, 0, width, height);
  compositeContext.globalCompositeOperation = "source-over";

  return compositeCanvas;
};

export function renderOnionSkin(
  onionCanvas: HTMLCanvasElement,
  prevFrameImages: readonly OnionSkinLayerImage[],
  nextFrameImages: readonly OnionSkinLayerImage[],
  width: number,
  height: number,
) {
  const context = onionCanvas.getContext("2d");
  if (!context) {
    throw new Error("Não foi possível obter o contexto 2D do Onion Skin.");
  }

  context.clearRect(0, 0, width, height);
  context.globalCompositeOperation = "source-over";
  context.globalAlpha = 0.25;

  const previous = createTintedComposite(
    onionCanvas,
    prevFrameImages,
    width,
    height,
    "#ef4444",
  );
  if (previous) context.drawImage(previous, 0, 0);

  const next = createTintedComposite(
    onionCanvas,
    nextFrameImages,
    width,
    height,
    "#3b82f6",
  );
  if (next) context.drawImage(next, 0, 0);

  context.globalAlpha = 1;
}
