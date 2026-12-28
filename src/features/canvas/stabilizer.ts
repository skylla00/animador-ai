import type { BrushStrokePoint } from "./brushes";

// Tempo de resposta (ms) com o slider em 100%. Sempre finito: nunca trava.
const MAX_TAU_MS = 140;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mix = (
  a: BrushStrokePoint,
  b: BrushStrokePoint,
  t: number,
): BrushStrokePoint => ({
  x: lerp(a.x, b.x, t),
  y: lerp(a.y, b.y, t),
  pressure: lerp(a.pressure, b.pressure, t),
});

/**
 * Suavização baseada em tempo (independe de 60 ou 240 Hz) com curvas
 * quadráticas entre os pontos médios. Cada método devolve os novos pontos,
 * a serem ligados em sequência.
 */
export function createStabilizer(
  start: BrushStrokePoint,
  amount: number,
  time: number,
) {
  const strength = Math.max(0, Math.min(1, amount));
  const tau = MAX_TAU_MS * strength * strength;
  let target = start; // posição real do cursor
  let smooth = start; // posição filtrada
  let drawn = start; // fim do que já foi desenhado
  let clock = time;

  const curveTo = (next: BrushStrokePoint) => {
    const from = drawn;
    const control = smooth;
    const end = mix(smooth, next, 0.5);
    const length =
      Math.hypot(control.x - from.x, control.y - from.y) +
      Math.hypot(end.x - control.x, end.y - control.y);
    const steps = Math.max(1, Math.ceil(length / 2));
    const points: BrushStrokePoint[] = [];
    for (let step = 1; step <= steps; step += 1) {
      const t = step / steps;
      points.push(mix(mix(from, control, t), mix(control, end, t), t));
    }
    smooth = next;
    drawn = end;
    return points;
  };

  // Aproxima o traço da posição atual do cursor até o instante `now`.
  const advance = (now: number) => {
    const dt = now - clock;
    if (dt <= 0) return [];
    clock = now;
    const alpha = tau > 0 ? 1 - Math.exp(-dt / tau) : 1;
    const next = mix(smooth, target, alpha);
    if (Math.hypot(next.x - smooth.x, next.y - smooth.y) < 0.05) return [];
    return curveTo(next);
  };

  return {
    advance,
    move(point: BrushStrokePoint, now: number) {
      target = point;
      return advance(now);
    },
    // Ao soltar a caneta: o traço termina exatamente onde o cursor parou.
    finish() {
      const points = curveTo(target);
      points.push(target);
      drawn = smooth = target;
      return points;
    },
  };
}
