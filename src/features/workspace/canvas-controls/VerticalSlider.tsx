interface VerticalSliderProps {
  caption: string;
  valueLabel: string;
  ariaLabel: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  className?: string;
  onChange: (value: number) => void;
}

const THUMB = 15;

// O desenho é feito com divs; o input nativo fica invisível por cima
// e cuida do arraste, do teclado e da acessibilidade.
export default function VerticalSlider({
  caption,
  valueLabel,
  ariaLabel,
  value,
  min,
  max,
  step = 1,
  className = "",
  onChange,
}: VerticalSliderProps) {
  const ratio = Math.min(1, Math.max(0, (value - min) / (max - min)));
  const offset = `calc((100% - ${THUMB}px) * ${ratio})`;

  return (
    <div
      className={`flex min-h-0 w-full flex-col items-center gap-2 ${className}`}
    >
      <output className="text-[13px] leading-4 tabular-nums text-fg">
        {valueLabel}
      </output>
      <div className="pointer-events-auto relative min-h-0 w-[15px] flex-1">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-label={ariaLabel}
          aria-orientation="vertical"
          aria-valuetext={valueLabel}
          onChange={(event) => onChange(Number(event.currentTarget.value))}
          className="vertical-range peer absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
        />
        <div className="absolute inset-0 rounded-full bg-track peer-focus-visible:outline-2 peer-focus-visible:outline-accent" />
        <div
          className="absolute inset-x-0 bottom-0 rounded-full bg-surface-2"
          style={{ height: `calc(${offset} + ${THUMB}px)` }}
        />
        <div
          className="absolute left-0 h-[15px] w-[15px] rounded-full border border-line bg-surface-2 shadow-md"
          style={{ bottom: offset }}
        />
      </div>
      <span className="text-xs leading-4 text-muted">{caption}</span>
    </div>
  );
}
