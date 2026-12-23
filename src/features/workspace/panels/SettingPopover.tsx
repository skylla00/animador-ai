import { AnimatePresence, motion } from "motion/react";

interface SettingPopoverProps {
  isOpen: boolean;
  label: string;
  title: string;
  valueLabel: string;
  value: number;
  max: number;
  presets: number[];
  presetSuffix?: string;
  columns: string;
  align: string;
  disabled?: boolean;
  footer?: string;
  onChange: (value: number) => void;
}

export default function SettingPopover({
  isOpen,
  label,
  title,
  valueLabel,
  value,
  max,
  presets,
  presetSuffix = "",
  columns,
  align,
  disabled,
  footer,
  onChange,
}: SettingPopoverProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="dialog"
          aria-label={label}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 6 }}
          transition={{ duration: 0.14 }}
          className={`absolute bottom-full ${align} z-[1000] mb-2 w-64 rounded-xl border border-line bg-surface p-4 text-sm text-fg shadow-xl`}
        >
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">{title}</h3>
            <output className="tabular-nums text-muted">{valueLabel}</output>
          </div>
          <input
            type="range"
            min={1}
            max={max}
            step={1}
            value={value}
            aria-label={label}
            disabled={disabled}
            onChange={(event) => onChange(Number(event.currentTarget.value))}
            className="mt-3 w-full"
          />
          <div className={`mt-3 grid ${columns} gap-1`}>
            {presets.map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={disabled}
                onClick={() => onChange(preset)}
                className={`h-8 rounded-lg border text-xs tabular-nums disabled:opacity-40 ${
                  value === preset
                    ? "border-accent/40 bg-accent-soft text-accent"
                    : "border-line bg-surface-2 text-muted"
                }`}
              >
                {preset}
                {presetSuffix}
              </button>
            ))}
          </div>
          {footer && <p className="mt-3 text-xs text-muted">{footer}</p>}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
