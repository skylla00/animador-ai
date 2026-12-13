interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  ariaLabel: string;
  onChange: (value: number) => void;
}

export default function Slider({
  label,
  value,
  min,
  max,
  unit,
  ariaLabel,
  onChange,
}: SliderProps) {
  return (
    <label className="grid grid-cols-[76px_1fr_42px] items-center gap-2">
      <span className="text-[11px] text-muted">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        aria-label={ariaLabel}
        className="color-range"
        onChange={(event) => onChange(Number(event.currentTarget.value))}
      />
      <output className="text-right font-mono text-[10px] tabular-nums text-muted">
        {Math.round(value)}{unit}
      </output>
    </label>
  );
}
