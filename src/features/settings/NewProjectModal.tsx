import { useEffect, useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import MiniButton from "../../components/ui/MiniButton";
import SurfacePanel from "../../components/ui/SurfacePanel";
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
    Math.min(
      MAX_PROJECT_DIMENSION,
      Math.max(MIN_PROJECT_DIMENSION, value),
    ),
  );

const controlClass =
  "h-9 rounded-md border border-line bg-surface-2 px-3 text-sm text-fg outline-none transition-colors placeholder:text-muted focus:border-accent";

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

  const selectPreset = (presetName: string, presetWidth: number, presetHeight: number) => {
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-6 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <SurfacePanel
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-project-title"
        className="w-full max-w-[520px] overflow-hidden bg-surface-2 shadow-[0_24px_80px_rgb(0_0_0/0.24)]"
      >
        <div className="border-b border-line px-6 py-5">
          <h2 id="new-project-title" className="text-base font-semibold text-fg">
            Novo projeto
          </h2>
          <p className="mt-1 text-xs text-muted">
            Configure o formato antes de começar.
          </p>
        </div>

        <div className="space-y-5 px-6 py-5">
          <div>
            <span className="mb-2 block text-xs font-medium text-muted">
              Tipo
            </span>
            <div
              role="group"
              aria-label="Tipo do projeto"
              className="grid grid-cols-2 rounded-lg border border-line bg-surface p-1"
            >
              {([
                ["animation", "Animação"],
                ["illustration", "Desenho"],
              ] as const).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={mode === value}
                  onClick={() => setMode(value)}
                  className={`h-8 rounded-md text-sm transition-colors ${
                    mode === value
                      ? "bg-surface-2 text-fg shadow-sm"
                      : "text-muted hover:text-fg"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <span className="mb-2 block text-xs font-medium text-muted">
              Nome do projeto
            </span>
            <input
              type="text"
              value={title}
              placeholder="Sem título"
              className={`${controlClass} w-full`}
              onChange={(event) => setTitle(event.currentTarget.value)}
            />
          </label>

          <div>
            <span className="mb-2 block text-xs font-medium text-muted">
              Formato
            </span>
            <div className="grid grid-cols-2 gap-2">
              {PROJECT_RESOLUTION_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  aria-pressed={selectedPreset === preset.name}
                  onClick={() =>
                    selectPreset(preset.name, preset.width, preset.height)
                  }
                  className={`rounded-md border px-3 py-2 text-left transition-colors ${
                    selectedPreset === preset.name
                      ? "border-accent/50 bg-accent-soft text-accent"
                      : "border-line bg-surface-2 text-fg hover:bg-hover"
                  }`}
                >
                  <span className="block text-xs font-medium">{preset.name}</span>
                  <span className="mt-0.5 block font-mono text-[10px] text-muted">
                    {preset.width} × {preset.height} px
                  </span>
                </button>
              ))}
              <button
                type="button"
                aria-pressed={selectedPreset === CUSTOM_PRESET}
                onClick={() => setSelectedPreset(CUSTOM_PRESET)}
                className={`col-span-2 h-9 rounded-md border text-xs font-medium transition-colors ${
                  selectedPreset === CUSTOM_PRESET
                    ? "border-accent/50 bg-accent-soft text-accent"
                    : "border-line bg-surface-2 text-muted hover:bg-hover hover:text-fg"
                }`}
              >
                Personalizado
              </button>
            </div>
          </div>

          <div>
            <span className="mb-2 block text-xs font-medium text-muted">
              Dimensões em pixels
            </span>
            <div className="grid grid-cols-[1fr_32px_1fr] items-end gap-2">
              <label>
                <span className="mb-1 block text-[10px] text-muted">
                  Largura
                </span>
                <input
                  type="number"
                  min={MIN_PROJECT_DIMENSION}
                  max={MAX_PROJECT_DIMENSION}
                  step={1}
                  value={width}
                  className={`${controlClass} w-full font-mono tabular-nums`}
                  onChange={(event) =>
                    updateDimension("width", Number(event.currentTarget.value))
                  }
                />
              </label>
              <MiniButton
                aria-label="Inverter largura e altura"
                title="Inverter orientação"
                className="mb-px h-9 w-8"
                onClick={() => {
                  setWidth(height);
                  setHeight(width);
                  setSelectedPreset(CUSTOM_PRESET);
                }}
              >
                <ArrowLeftRight size={14} />
              </MiniButton>
              <label>
                <span className="mb-1 block text-[10px] text-muted">
                  Altura
                </span>
                <input
                  type="number"
                  min={MIN_PROJECT_DIMENSION}
                  max={MAX_PROJECT_DIMENSION}
                  step={1}
                  value={height}
                  className={`${controlClass} w-full font-mono tabular-nums`}
                  onChange={(event) =>
                    updateDimension("height", Number(event.currentTarget.value))
                  }
                />
              </label>
            </div>
          </div>

          {mode === "animation" && (
            <div>
              <span className="mb-2 block text-xs font-medium text-muted">
                Taxa de quadros
              </span>
              <div className="grid grid-cols-4 gap-2">
                {FPS_OPTIONS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={fps === option}
                    onClick={() => setFps(option)}
                    className={`h-9 rounded-md border text-xs font-medium transition-colors ${
                      fps === option
                        ? "border-accent/50 bg-accent-soft text-accent"
                        : "border-line bg-surface-2 text-muted hover:bg-hover hover:text-fg"
                    }`}
                  >
                    {option} FPS
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-line px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-md border border-line bg-surface-2 px-4 text-sm text-muted transition-colors hover:bg-hover hover:text-fg"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="h-9 rounded-md border border-accent bg-accent px-4 text-sm font-medium text-white transition-opacity hover:opacity-90"
          >
            Criar Projeto
          </button>
        </div>
      </SurfacePanel>
    </div>
  );
}
