import { invoke } from "@tauri-apps/api/core";

export type ProjectMode = "animation" | "illustration";
export type DiskLayerKind = "Lineart" | "Color";

export interface ProjectSummary {
  id: string;
  title: string;
  mode: ProjectMode;
  project_dir: string;
  thumbnail_path: string | null;
  width: number;
  height: number;
  fps: number;
  frame_count: number;
  updated_at: number;
}

export interface LayerDiskMetadata {
  id: string;
  name: string;
  kind: DiskLayerKind;
  filePath: string;
  visible: boolean;
  opacity: number;
  alphaLock: boolean;
}

export interface FrameDiskMetadata {
  id: string;
  duration: number;
  layers: LayerDiskMetadata[];
}

export interface ProjectDiskMetadata {
  id?: string;
  title?: string;
  mode: ProjectMode;
  canvasWidth: number;
  canvasHeight: number;
  fps: number;
  referenceFrameId: string | null;
  frames: FrameDiskMetadata[];
}

export async function getProjectsRootDir(): Promise<string> {
  return invoke<string>("get_projects_dir");
}

export async function listProjects(): Promise<ProjectSummary[]> {
  return invoke<ProjectSummary[]>("list_projects");
}

export async function renameProject(
  projectDir: string,
  newTitle: string,
): Promise<void> {
  await invoke("rename_project", {
    projectDir,
    newTitle,
  });
}

export async function duplicateProject(
  projectDir: string,
): Promise<ProjectSummary> {
  return invoke<ProjectSummary>("duplicate_project", {
    projectDir,
  });
}

export async function deleteProject(projectDir: string): Promise<void> {
  await invoke("delete_project", {
    projectDir,
  });
}

export async function saveProjectMetadata(
  projectDir: string,
  metadata: ProjectDiskMetadata,
): Promise<void> {
  await invoke("save_project_json", {
    projectDir,
    jsonContent: JSON.stringify(metadata),
  });
}

export async function loadProjectMetadata(
  projectDir: string,
): Promise<ProjectDiskMetadata> {
  const jsonContent = await invoke<string>("load_project_json", {
    projectDir,
  });
  return JSON.parse(jsonContent) as ProjectDiskMetadata;
}

export async function canvasToPngBytes(
  canvas: HTMLCanvasElement,
): Promise<Uint8Array> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) {
        resolve(result);
      } else {
        reject(new Error("Não foi possível gerar o PNG do canvas."));
      }
    }, "image/png");
  });

  return new Uint8Array(await blob.arrayBuffer());
}

export async function saveCanvasLayerToDisk(
  projectDir: string,
  relativePath: string,
  canvas: HTMLCanvasElement,
): Promise<void> {
  const bytes = await canvasToPngBytes(canvas);
  await invoke("save_binary_file", {
    projectDir,
    relativePath,
    bytes,
  });
}

export async function generateThumbnailBytes(
  sourceCanvas: HTMLCanvasElement,
  maxWidth = 320,
): Promise<Uint8Array> {
  if (sourceCanvas.width <= 0 || sourceCanvas.height <= 0) {
    throw new Error("O canvas de origem não possui dimensões válidas.");
  }
  if (!Number.isFinite(maxWidth) || maxWidth <= 0) {
    throw new Error("A largura máxima da miniatura deve ser positiva.");
  }

  const width = Math.max(1, Math.round(Math.min(maxWidth, sourceCanvas.width)));
  const height = Math.max(
    1,
    Math.round((sourceCanvas.height * width) / sourceCanvas.width),
  );
  const thumbnailCanvas = sourceCanvas.ownerDocument.createElement("canvas");
  thumbnailCanvas.width = width;
  thumbnailCanvas.height = height;

  const context = thumbnailCanvas.getContext("2d");
  if (!context) {
    throw new Error("Não foi possível criar o contexto da miniatura.");
  }

  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(sourceCanvas, 0, 0, width, height);

  return canvasToPngBytes(thumbnailCanvas);
}

export async function loadDiskImageToCanvas(
  fullFilePath: string,
  targetCanvas: HTMLCanvasElement,
): Promise<void> {
  const bytes = await invoke<number[]>("read_binary_file", {
    fullPath: fullFilePath,
  });
  const imageBitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)]));

  const context = targetCanvas.getContext("2d");
  if (!context) {
    imageBitmap.close();
    throw new Error("Não foi possível obter o contexto 2D do canvas.");
  }

  try {
    context.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
    context.drawImage(
      imageBitmap,
      0,
      0,
      targetCanvas.width,
      targetCanvas.height,
    );
  } finally {
    imageBitmap.close();
  }
}

export async function saveExportedFile(
  outputPath: string,
  bytes: Uint8Array,
): Promise<void> {
  await invoke("save_exported_file", {
    outputPath,
    bytes,
  });
}

export async function prepareExportTempDir(
  exportId: string,
): Promise<string> {
  return invoke<string>("prepare_export_temp_dir", {
    exportId,
  });
}

export async function saveExportFrame(
  targetDir: string,
  fileName: string,
  bytes: Uint8Array,
): Promise<void> {
  await invoke("save_export_frame", {
    targetDir,
    fileName,
    bytes,
  });
}

export async function encodeVideoOrGif(
  tempDir: string,
  outputPath: string,
  format: "mp4" | "gif",
  fps: number,
  loopGif: boolean,
): Promise<void> {
  await invoke("encode_video_or_gif", {
    tempDir,
    outputPath,
    format,
    fps,
    loopGif,
  });
}

export async function cleanupExportTempDir(
  tempDir: string,
): Promise<void> {
  await invoke("cleanup_export_temp_dir", {
    tempDir,
  });
}
