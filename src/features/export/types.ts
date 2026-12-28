export type ExportFormat =
  | "png"
  | "jpeg"
  | "png-sequence"
  | "mp4"
  | "gif";

export type ExportScale = 1 | 2;

export interface ExportOptions {
  format: ExportFormat;
  scale: ExportScale;
  transparentBackground: boolean;
  backgroundColor: string;
  jpegQuality: number;
  fps: number;
  loopGif: boolean;
}

export interface ExportProgress {
  currentFrame: number;
  totalFrames: number;
  phase: "rendering" | "encoding" | "done";
  message: string;
}
