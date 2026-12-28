import { useEffect, useState } from "react";
import { ArrowLeftRight, Film, Palette } from "lucide-react";
import type { ProjectMode } from "../../lib/tauri-bridge";
import type { NewProjectConfig } from "../../stores/useProjectStore";
import {
  MAX_PROJECT_DIMENSION,
  MIN_PROJECT_DIMENSION,
  PROJECT_RESOLUTION_PRESETS,
} from "./projectPresets";

interface NewProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (config: NewProjectConfig) => void;
}

const DEFAULT_WIDTH = 1920;
const DEFAULT_HEIGHT = 1080;
const DEFAULT_FPS = 12;
const FPS_OPTIONS = [12, 24, 30, 60] as const;
const CUSTOM_PRESET = "custom";

const clampDimension = (value: number) =>
  Math.round(
    Math.min(MAX_PROJECT_DIMENSION, Math.max(MIN_PROJECT_DIMENSION, value)),
  );

const controlClass =
  "h-8 rounded-lg border border-black/10 bg-white/60 px-3 text-[13px] text-fg outline-none placeholder:text-muted focus:border-accent focus:ring-4 focus:ring-accent/25 dark:border-white/10 dark:bg-black/20";
const labelClass = "mb-1.5 block text-xs font-medium text-muted";
// Controle segmentado no estilo macOS.
const segmentGroupClass =
  "grid gap-0.5 rounded-lg bg-black/[0.07] p-0.5 dark:bg-black/30";
const segmentClass = (active: boolean) =>
  `flex h-7 items-center justify-center gap-1.5 rounded-md text-[13px] text-fg transition-all ${
    active
      ? "bg-white font-medium shadow-[0_1px_3px_rgb(0_0_0/0.2)] dark:bg-white/20"
      : "hover:bg-black/5 dark:hover:bg-white/10"
  }`;
const choiceClass = (active: boolean) =>
  `rounded-xl border transition-colors ${
    active
      ? "border-accent bg-accent/10 ring-1 ring-accent"
      : "border-black/10 bg-white/50 hover:bg-white/90 dark:border-white/10 dark:bg-white/[0.06] dark:hover:bg-white/[0.12]"
  }`;

export default function NewProjectModal({
  isOpen,
  onClose,
  onConfirm,
}: NewProjectModalProps) {
  const [mode, setMode] = useState<ProjectMode>("animation");
  const [title, setTitle] = useState("");
  const [selectedPreset, setSelectedPreset] = useState("Full HD (16:9)");
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const [height, setHeight] = useState(DEFAULT_HEIGHT);
  const [fps, setFps] = useState(DEFAULT_FPS);

  useEffect(() => {
    if (!isOpen) return;

    setMode("animation");
    setTitle("");
    setSelectedPreset("Full HD (16:9)");
    setWidth(DEFAULT_WIDTH);
    setHeight(DEFAULT_HEIGHT);
    setFps(DEFAULT_FPS);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const selectPreset = (
    presetName: string,
    presetWidth: number,
    presetHeight: number,
  ) => {
    setSelectedPreset(presetName);
    setWidth(presetWidth);
    setHeight(presetHeight);
  };

  const updateDimension = (axis: "width" | "height", value: number) => {
    const dimension = clampDimension(value);
    setSelectedPreset(CUSTOM_PRESET);
    if (axis === "width") {
      setWidth(dimension);
    } else {
      setHeight(dimension);
    }
  };

  const handleConfirm = () => {
    onConfirm({
      title: title.trim() || "Sem título",
      mode,
      width,
      height,
      fps,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 backdrop-blur-sm"
        />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-project-title"
        className="relative flex max-h-[calc(100dvh-48px)] w-full max-w-[500px] flex-col overflow-hidden rounded-2xl border border-white/50 bg-app/55 shadow-[0_32px_90px_rgb(0_0_0/0.35),inset_0_1px_0_rgb(255_255_255/0.6)] backdrop-blur-2xl backdrop-saturate-150 dark:border-white/15 dark:shadow-[0_32px_90px_rgb(0_0_0/0.55),inset_0_1px_0_rgb(255_255_255/0.08)]"
      >
        <div className="px-6 pb-1 pt-5 text-center">
          <h2
            id="new-project-title"
            className="text-[15px] font-semibold tracking-tight text-fg"
          >
            Novo projeto
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Configure o formato antes de começar.
          </p>
        </div>

        <div className="min-h-0 space-y-4 overflow-y-auto px-6 py-4">
          <div
            role="group"
            aria-label="Tipo do projeto"
            className={`${segmentGroupClass} grid-cols-2`}
          >
            {(
              [
                ["animation", "Animação", Film],
                ["illustration", "Desenho", Palette],
              ] as const
            ).map(([value, label, Icon]) => (
              <button
                key={value}
                type="button"
                aria-pressed={mode === value}
                onClick={() => setMode(value)}
                className={segmentClass(mode === value)}
              >
                <Icon size={14} strokeWidth={1.75} />
                {label}
              </button>
            ))}
          </div>

          <label className="block">
            <span className={labelClass}>Nome do projeto</span>
            <input
              type="text"
              autoFocus
              value={title}
              placeholder="Sem título"
              className={`${controlClass} w-full`}
              onChange={(event) => setTitle(event.currentTarget.value)}
            />
          </label>

          <div>
            <span className={labelClass}>Formato</span>
            <div className="grid grid-cols-2 gap-2">
              {PROJECT_RESOLUTION_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  aria-pressed={selectedPreset === preset.name}
                  onClick={() =>
                    selectPreset(preset.name, preset.width, preset.height)
                  }
                  className={`${choiceClass(selectedPreset === preset.name)} px-3 py-2 text-left`}
                >
                  <span className="block text-xs font-medium text-fg">
                    {preset.name}
                  </span>
                  <span className="mt-0.5 block text-[11px] tabular-nums text-muted">
                    {preset.width} × {preset.height} px
                  </span>
                </button>
              ))}
              <button
                type="button"
                aria-pressed={selectedPreset === CUSTOM_PRESET}
                onClick={() => setSelectedPreset(CUSTOM_PRESET)}
                className={`${choiceClass(selectedPreset === CUSTOM_PRESET)} col-span-2 h-8 text-xs font-medium text-fg`}
              >
                Personalizado
              </button>
            </div>
          </div>

          <div className="grid grid-cols-[1fr_32px_1fr] items-end gap-2">
            <label>
              <span className={labelClass}>Largura (px)</span>
              <input
                type="number"
                min={MIN_PROJECT_DIMENSION}
                max={MAX_PROJECT_DIMENSION}
                step={1}
                value={width}
                className={`${controlClass} w-full tabular-nums`}
                onChange={(event) =>
                  updateDimension("width", Number(event.currentTarget.value))
                }
              />
            </label>
            <button
              type="button"
              aria-label="Inverter largura e altura"
              title="Inverter orientação"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-black/10 hover:text-fg dark:hover:bg-white/10"
              onClick={() => {
                setWidth(height);
                setHeight(width);
                setSelectedPreset(CUSTOM_PRESET);
              }}
            >
              <ArrowLeftRight size={14} />
            </button>
            <label>
              <span className={labelClass}>Altura (px)</span>
              <input
                type="number"
                min={MIN_PROJECT_DIMENSION}
                max={MAX_PROJECT_DIMENSION}
                step={1}
                value={height}
                className={`${controlClass} w-full tabular-nums`}
                onChange={(event) =>
                  updateDimension("height", Number(event.currentTarget.value))
                }
              />
            </label>
          </div>

          {mode === "animation" && (
            <div>
              <span className={labelClass}>Taxa de quadros</span>
              <div
                role="group"
                aria-label="Taxa de quadros"
                className={`${segmentGroupClass} grid-cols-4`}
              >
                {FPS_OPTIONS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={fps === option}
                    onClick={() => setFps(option)}
                    className={segmentClass(fps === option)}
                  >
                    {option} FPS
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-black/10 px-6 py-3 dark:border-white/10">
          <button
            type="button"
            onClick={onClose}
            className="h-8 rounded-lg border border-black/10 bg-white/70 px-4 text-[13px] text-fg shadow-sm hover:bg-white dark:border-white/10 dark:bg-white/10 dark:hover:bg-white/15"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="h-8 rounded-lg bg-accent px-4 text-[13px] font-medium text-white shadow-[0_1px_3px_rgb(0_0_0/0.25),inset_0_1px_0_rgb(255_255_255/0.25)] hover:brightness-110 active:brightness-95"
          >
            Criar Projeto
          </button>
        </div>
      </div>
    </div>
  );
}