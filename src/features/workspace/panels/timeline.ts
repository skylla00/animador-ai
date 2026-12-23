import type { Frame } from "../../../stores/useProjectStore";

// Medidas da timeline, em px.
export const UNIT_WIDTH = 115; // um tempo (1/fps)
export const CARD_GAP = 5;
export const CARD_HEIGHT = 80;

export const sumDurations = (frames: Frame[]) =>
  frames.reduce((total, frame) => total + frame.duration, 0);
