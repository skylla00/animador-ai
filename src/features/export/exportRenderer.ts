import { open, save } from "@tauri-apps/plugin-dialog";
import {
  cleanupExportTempDir,
  encodeVideoOrGif,
  loadDiskImageToCanvas,
  prepareExportTempDir,
  saveExportedFile,
  saveExportFrame,
} from "../../lib/tauri-bridge";
import type { FrameDiskMetadata } from "../../lib/tauri-bridge";
import { useProjectStore } from "../../stores/useProjectStore";
import {
  getLiveLayerCanvas,
} from "../animating/frameThumbnails";
import { getCachedFramePixels } from "../animating/useFrameManager";
import type { ExportOptions, ExportProgress } from "./types";

const joinProjectPath = (projectDir: string, relativePath: string) =>
  `${projectDir.replace(/[\\/]+$/, "")}/${relativePath.replace(/^[/\\]+/, "")}`;

const getDialogFilter = (format: ExportOptions["format"]) => {
  switch (format) {
    case "png":
      return { name: "PNG", extensions: ["png"] };
    case "jpeg":
      return { name: "JPEG", extensions: ["jpg", "jpeg"] };
    case "mp4":
      return { name: "MP4", extensions: ["mp4"] };
    case "gif":
      return { name: "GIF", extensions: ["gif"] };
    case "png-sequence":
      return null;
  }
};

const getDefaultOutputName = (format: ExportOptions["format"]) => {
  switch (format) {
    case "png":
      return "Saturn.png";
    case "jpeg":
      return "Saturn.jpg";
    case "mp4":
      return "Saturn.mp4";
    case "gif":
      return "Saturn.gif";
    case "png-sequence":
      return undefined;
  }
};

const validateOptions = (options: ExportOptions) => {
  if (!Number.isInteger(options.fps) || options.fps <= 0) {
    throw new Error("O FPS da exportação deve ser um número inteiro positivo.");
  }
  if (
    !Number.isFinite(options.jpegQuality) ||
    options.jpegQuality < 0 ||
    options.jpegQuality > 100
  ) {
    throw new Error("A qualidade JPEG deve estar entre 0 e 100.");
  }
};

const throwIfAborted = (abortSignal?: AbortSignal) => {
  if (abortSignal?.aborted) {
    throw new DOMException("Exportação cancelada.", "AbortError");
  }
};

const isAbortError = (error: unknown): boolean =>
  error instanceof DOMException && error.name === "AbortError";

const canvasToBytes = async (
  canvas: HTMLCanvasElement,
  format: "png" | "jpeg",
  quality: number,
): Promise<Uint8Array> => {
  const mimeType = format === "jpeg" ? "image/jpeg" : "image/png";
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) {
          resolve(result);
        } else {
          reject(new Error("Não foi possível converter o canvas exportado."));
        }
      },
      mimeType,
      format === "jpeg" ? quality : undefined,
    );
  });

  return new Uint8Array(await blob.arrayBuffer());
};

const createLayerCanvas = (
  ownerDocument: Document,
  width: number,
  height: number,
): HTMLCanvasElement => {
  const canvas = ownerDocument.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
};

const getDiskLayerCanvas = async (
  ownerDocument: Document,
  projectDir: string,
  filePath: string,
  width: number,
  height: number,
): Promise<HTMLCanvasElement> => {
  const canvas = createLayerCanvas(ownerDocument, width, height);
  await loadDiskImageToCanvas(
    joinProjectPath(projectDir, filePath),
    canvas,
  );
  return canvas;
};

const getFrameLayerCanvas = async (
  ownerDocument: Document,
  frameId: string,
  layerId: string,
  activeFrameId: string,
  projectDir: string | null,
  filePath: string,
  width: number,
  height: number,
): Promise<HTMLCanvasElement | null> => {
  if (frameId === activeFrameId) {
    const liveCanvas = getLiveLayerCanvas(layerId);
    if (!liveCanvas) {
      throw new Error(
        `O canvas ativo da camada "${layerId}" não está disponível.`,
      );
    }
    return liveCanvas;
  }

  const cachedPixels = getCachedFramePixels(frameId, [
    { id: layerId },
  ] as const);
  const imageData = cachedPixels.get(layerId);
  if (imageData) {
    const canvas = createLayerCanvas(
      ownerDocument,
      imageData.width,
      imageData.height,
    );
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Não foi possível criar o canvas do frame.");
    }
    context.putImageData(imageData, 0, 0);
    return canvas;
  }

  if (projectDir) {
    const dirtyFrameIds = useProjectStore.getState().dirtyFrameIds;
    if (dirtyFrameIds.has(frameId)) {
      return null;
    }
    return getDiskLayerCanvas(
      ownerDocument,
      projectDir,
      filePath,
      width,
      height,
    );
  }

  return null;
};

export async function composeExportFrame(
  options: ExportOptions,
  frameId: string,
  frameMetadata: FrameDiskMetadata,
  activeFrameId: string,
): Promise<HTMLCanvasElement> {
  const state = useProjectStore.getState();
  const ownerDocument =
    getLiveLayerCanvas(state.layers[0]?.id ?? "")?.ownerDocument ??
    document;
  const outputCanvas = createLayerCanvas(
    ownerDocument,
    state.canvasWidth * options.scale,
    state.canvasHeight * options.scale,
  );
  const outputContext = outputCanvas.getContext("2d");
  if (!outputContext) {
    throw new Error("Não foi possível criar o contexto do frame exportado.");
  }

  const opaque =
    !options.transparentBackground ||
    options.format === "jpeg" ||
    options.format === "mp4";
  if (opaque) {
    outputContext.fillStyle = options.backgroundColor || "#ffffff";
    outputContext.fillRect(0, 0, outputCanvas.width, outputCanvas.height);
  }

  outputContext.scale(options.scale, options.scale);
  outputContext.globalCompositeOperation = "source-over";

  const layerMetadata = new Map(
    frameMetadata.layers.map((layer) => [layer.id, layer]),
  );
  const orderedLayers = state.layers
    .map((layer) => ({
      layer,
      metadata: layerMetadata.get(layer.id),
    }))
    .filter(
      (
        entry,
      ): entry is {
        layer: (typeof state.layers)[number];
        metadata: FrameDiskMetadata["layers"][number];
      } => entry.metadata !== undefined,
    )
    .sort((left, right) =>
      left.metadata.kind === right.metadata.kind
        ? 0
        : left.metadata.kind === "Color"
          ? -1
          : 1,
    );

  for (const { layer, metadata } of orderedLayers) {
    if (!metadata.visible || metadata.opacity <= 0) continue;

    const sourceCanvas = await getFrameLayerCanvas(
      ownerDocument,
      frameId,
      layer.id,
      activeFrameId,
      state.projectDir,
      metadata.filePath,
      state.canvasWidth,
      state.canvasHeight,
    );
    if (!sourceCanvas) continue;

    outputContext.globalAlpha = metadata.opacity;
    outputContext.drawImage(
      sourceCanvas,
      0,
      0,
      state.canvasWidth,
      state.canvasHeight,
    );
  }

  outputContext.globalAlpha = 1;
  return outputCanvas;
}

const renderFrameBytes = async (
  options: ExportOptions,
  frameId: string,
  frameMetadata: FrameDiskMetadata,
  activeFrameId: string,
): Promise<Uint8Array> => {
  const canvas = await composeExportFrame(
    options,
    frameId,
    frameMetadata,
    activeFrameId,
  );
  const format =
    options.format === "jpeg" ? "jpeg" : "png";
  return canvasToBytes(
    canvas,
    format,
    options.jpegQuality / 100,
  );
};

const createExpandedFrameIds = (
  frames: readonly { id: string; duration: number }[],
): string[] =>
  frames.flatMap(({ id, duration }) =>
    Array.from({ length: duration }, () => id),
  );

const reportProgress = (
  onProgress: (progress: ExportProgress) => void,
  currentFrame: number,
  totalFrames: number,
  phase: ExportProgress["phase"],
  message: string,
) => {
  onProgress({ currentFrame, totalFrames, phase, message });
};

export async function runProjectExport(
  options: ExportOptions,
  onProgress: (progress: ExportProgress) => void,
  abortSignal?: AbortSignal,
): Promise<boolean> {
  validateOptions(options);
  const state = useProjectStore.getState();
  const activeFrame = state.frames[state.activeFrameIndex];
  if (!activeFrame) {
    throw new Error("Nenhum frame ativo está disponível.");
  }

  const metadata = state.toDiskMetadata();
  const frameMetadata = new Map(
    metadata.frames.map((frame) => [frame.id, frame]),
  );
  const activeFrameId = activeFrame.id;
  let totalFrames = 1;
  let tempDir: string | null = null;
  let exportError: unknown = null;

  try {
    if (options.format === "png-sequence") {
      const selected = await open({
        title: "Escolher pasta para sequência PNG",
        directory: true,
        multiple: false,
        canCreateDirectories: true,
      });
      if (typeof selected !== "string") return false;

      const frameIds = createExpandedFrameIds(state.frames);
      totalFrames = frameIds.length;
      reportProgress(
        onProgress,
        0,
        frameIds.length,
        "rendering",
        "Renderizando sequência...",
      );

      for (let index = 0; index < frameIds.length; index += 1) {
        throwIfAborted(abortSignal);
        const frameId = frameIds[index];
        const currentMetadata = frameMetadata.get(frameId);
        if (!currentMetadata) {
          throw new Error(`Metadados do frame "${frameId}" não encontrados.`);
        }
        const bytes = await renderFrameBytes(
          options,
          frameId,
          currentMetadata,
          activeFrameId,
        );
        const fileName = `frame_${String(index + 1).padStart(4, "0")}.png`;
        await saveExportFrame(selected, fileName, bytes);
        reportProgress(
          onProgress,
          index + 1,
          frameIds.length,
          "rendering",
          `Renderizando frame ${index + 1} de ${frameIds.length}`,
        );
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      }
    } else if (options.format === "png" || options.format === "jpeg") {
      const filter = getDialogFilter(options.format);
      if (!filter) {
        throw new Error("Filtro de diálogo inválido.");
      }
      const outputPath = await save({
        title: "Salvar imagem exportada",
        filters: [filter],
        defaultPath: getDefaultOutputName(options.format),
      });
      if (!outputPath) return false;
      throwIfAborted(abortSignal);

      const currentMetadata = frameMetadata.get(activeFrameId);
      if (!currentMetadata) {
        throw new Error("Metadados do frame ativo não encontrados.");
      }
      reportProgress(onProgress, 1, 1, "rendering", "Renderizando imagem...");
      const bytes = await renderFrameBytes(
        options,
        activeFrameId,
        currentMetadata,
        activeFrameId,
      );
      await saveExportedFile(outputPath, bytes);
    } else {
      const filter = getDialogFilter(options.format);
      if (!filter) {
        throw new Error("Filtro de diálogo inválido.");
      }
      const outputPath = await save({
        title: "Salvar vídeo ou GIF",
        filters: [filter],
        defaultPath: getDefaultOutputName(options.format),
      });
      if (!outputPath) return false;
      throwIfAborted(abortSignal);

      const frameIds = createExpandedFrameIds(state.frames);
      totalFrames = frameIds.length;
      tempDir = await prepareExportTempDir(
        `export-${crypto.randomUUID()}`,
      );
      reportProgress(
        onProgress,
        0,
        frameIds.length,
        "rendering",
        "Renderizando quadros...",
      );

      for (let index = 0; index < frameIds.length; index += 1) {
        throwIfAborted(abortSignal);
        const frameId = frameIds[index];
        const currentMetadata = frameMetadata.get(frameId);
        if (!currentMetadata) {
          throw new Error(`Metadados do frame "${frameId}" não encontrados.`);
        }
        const bytes = await renderFrameBytes(
          options,
          frameId,
          currentMetadata,
          activeFrameId,
        );
        const fileName = `frame_${String(index + 1).padStart(4, "0")}.png`;
        await saveExportFrame(tempDir, fileName, bytes);
        reportProgress(
          onProgress,
          index + 1,
          frameIds.length,
          "rendering",
          `Renderizando frame ${index + 1} de ${frameIds.length}`,
        );
        await new Promise<void>((resolve) => setTimeout(resolve, 0));
      }

      throwIfAborted(abortSignal);
      reportProgress(
        onProgress,
        frameIds.length,
        frameIds.length,
        "encoding",
        "Codificando com FFmpeg...",
      );
      await encodeVideoOrGif(
        tempDir,
        outputPath,
        options.format,
        options.fps,
        options.loopGif,
      );
    }

    reportProgress(
      onProgress,
      totalFrames,
      totalFrames,
      "done",
      "Exportação concluída.",
    );
    return true;
  } catch (error) {
    exportError = error;
    if (isAbortError(error)) return false;
    throw error;
  } finally {
    if (tempDir) {
      try {
        await cleanupExportTempDir(tempDir);
      } catch (cleanupError) {
        if (exportError && !isAbortError(exportError)) {
          const primaryMessage =
            exportError instanceof Error
              ? exportError.message
              : String(exportError);
          throw new Error(
            `${primaryMessage}; Falha ao limpar arquivos temporários: ${String(cleanupError)}`,
          );
        }
        throw cleanupError;
      }
    }
  }
}
