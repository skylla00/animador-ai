import type { InputHTMLAttributes } from "react";

interface SliderProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> {
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  ariaLabel: string;
  /** Substitui o preenchimento branco (ex.: degradês de cor). */
  background?: string;
  onChange: (value: number) => void;
}

export default function Slider({
  label,
  value,
  min,
  max,
  unit,
  ariaLabel,
  background,
  onChange,
  ...inputProps
}: SliderProps) {
  const percent = max > min ? ((value - min) / (max - min)) * 100 : 0;

  return (
    <label className="grid gap-2">
      <span className="flex items-center justify-between gap-3 text-[11px] text-muted">
        {label}
        <output className="rounded-md bg-hover px-1.5 py-0.5 font-medium tabular-nums text-fg">
          {Math.round(value)}
          {unit}
        </output>
      </span>
      <input
        {...inputProps}
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        aria-label={ariaLabel}
        className="color-range w-full disabled:cursor-not-allowed disabled:opacity-40"
        style={{
          background:
            background ??
            `linear-gradient(to right, #fff ${percent}%, var(--c-track) 0)`,
        }}
        onChange={(event) => onChange(Number(event.currentTarget.value))}
      />
    </label>
  );
}