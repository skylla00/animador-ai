export interface ProjectResolutionPreset {
  name: string;
  width: number;
  height: number;
}

export const MIN_PROJECT_DIMENSION = 64;
export const MAX_PROJECT_DIMENSION = 4096;

export const PROJECT_RESOLUTION_PRESETS = [
  { name: "Full HD (16:9)", width: 1920, height: 1080 },
  { name: "HD (16:9)", width: 1280, height: 720 },
  { name: "Quadrado (1:1)", width: 1080, height: 1080 },
  { name: "Vertical / Reels (9:16)", width: 1080, height: 1920 },
] as const satisfies readonly ProjectResolutionPreset[];
