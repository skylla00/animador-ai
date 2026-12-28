import { AnimatePresence, motion } from "motion/react";
import Slider from "../../../components/ui/Slider";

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
          initial={{ opacity: 0, y: 10, scale: 0.9, filter: "blur(6px)" }}
          animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
          exit={{ opacity: 0, y: 10, scale: 0.9, filter: "blur(6px)", transition: { duration: 0.14 } }}
          transition={{ type: "spring", stiffness: 420, damping: 30 }}
          style={{ transformOrigin: "bottom center" }}
          className={`absolute bottom-full ${align} z-[1000] mb-2 w-60 rounded-2xl border border-line bg-surface p-4 text-sm text-fg shadow-[0_12px_32px_rgb(0_0_0/0.16)]`}
        >
          <Slider
            label={title}
            value={value}
            min={1}
            max={max}
            // valueLabel chega como "12 fps" ou "2x"; aqui só interessa a unidade.
            unit={valueLabel.replace(String(value), "")}
            ariaLabel={label}
            disabled={disabled}
            onChange={onChange}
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