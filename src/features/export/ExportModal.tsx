import { useEffect, useMemo, useRef, useState } from "react";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import Slider from "../../components/ui/Slider";
import { useProjectStore } from "../../stores/useProjectStore";
import { runProjectExport } from "./exportRenderer";
import type {
  ExportFormat,
  ExportOptions,
  ExportProgress,
  ExportScale,
} from "./types";

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface FormatOption {
  format: ExportFormat;
  label: string;
  description: string;
}

const ANIMATION_FORMATS: readonly FormatOption[] = [
  {
    format: "mp4",
    label: "MP4",
    description: "Vídeo universal",
  },
  {
    format: "gif",
    label: "GIF",
    description: "Animado",
  },
  {
    format: "png-sequence",
    label: "Sequência PNG",
    description: "Um PNG por quadro",
  },
  {
    format: "png",
    label: "PNG",
    description: "Quadro atual",
  },
  {
    format: "jpeg",
    label: "JPEG",
    description: "Quadro atual",
  },
];

const ILLUSTRATION_FORMATS: readonly FormatOption[] = [
  {
    format: "png",
    label: "PNG",
    description: "Imagem com transparência",
  },
  {
    format: "jpeg",
    label: "JPEG",
    description: "Imagem compactada",
  },
];

const formatSupportsTransparency = (format: ExportFormat) =>
  format === "png" || format === "png-sequence" || format === "gif";

const getErrorMessage = (error: unknown) =>
  error instanceof Error
    ? error.message
    : "Não foi possível concluir a exportação.";

export default function ExportModal({
  isOpen,
  onClose,
}: ExportModalProps) {
  const projectMode = useProjectStore((state) => state.projectMode);
  const canvasWidth = useProjectStore((state) => state.canvasWidth);
  const canvasHeight = useProjectStore((state) => state.canvasHeight);
  const projectFps = useProjectStore((state) => state.fps);
  const formatOptions = useMemo(
    () =>
      projectMode === "illustration"
        ? ILLUSTRATION_FORMATS
        : ANIMATION_FORMATS,
    [projectMode],
  );

  const [format, setFormat] = useState<ExportFormat>(
    projectMode === "illustration" ? "png" : "mp4",
  );
  const [scale, setScale] = useState<ExportScale>(1);
  const [transparentBackground, setTransparentBackground] = useState(true);
  const [backgroundColor, setBackgroundColor] = useState("#ffffff");
  const [jpegQuality, setJpegQuality] = useState(92);
  const [fps, setFps] = useState(projectFps);
  const [loopGif, setLoopGif] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setFormat(projectMode === "illustration" ? "png" : "mp4");
    setScale(1);
    setTransparentBackground(true);
    setBackgroundColor("#ffffff");
    setJpegQuality(92);
    setFps(projectFps);
    setLoopGif(true);
    setProgress(null);
    setError(null);
  }, [isOpen, projectFps, projectMode]);

  useEffect(
    () => () => {
      abortControllerRef.current?.abort();
    },
    [],
  );

  const selectFormat = (nextFormat: ExportFormat) => {
    setFormat(nextFormat);
    setError(null);
    if (!formatSupportsTransparency(nextFormat)) {
      setTransparentBackground(false);
    }
  };

  const handleExport = async () => {
    setError(null);
    setProgress({
      currentFrame: 0,
      totalFrames: 0,
      phase: "rendering",
      message: "Preparando exportação...",
    });
    setIsExporting(true);

    const abortController = new AbortController();
    abortControllerRef.current = abortController;
    const options: ExportOptions = {
      format,
      scale,
      transparentBackground:
        formatSupportsTransparency(format) && transparentBackground,
      backgroundColor,
      jpegQuality,
      fps,
      loopGif,
    };

    try {
      const completed = await runProjectExport(
        options,
        setProgress,
        abortController.signal,
      );
      if (completed && !abortController.signal.aborted) {
        onClose();
      }
    } catch (exportError) {
      console.error("Falha ao exportar:", exportError);
      setError(getErrorMessage(exportError));
    } finally {
      abortControllerRef.current = null;
      setIsExporting(false);
      if (abortController.signal.aborted) {
        setProgress(null);
      }
    }
  };

  const cancelExport = () => {
    abortControllerRef.current?.abort();
  };

  const outputWidth = canvasWidth * scale;
  const outputHeight = canvasHeight * scale;
  const progressPercent =
    progress?.phase === "encoding"
      ? 100
      : progress && progress.totalFrames > 0
        ? Math.round(
            (progress.currentFrame / progress.totalFrames) * 100,
          )
        : 0;

  const footer = isExporting ? (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="truncate text-xs text-muted">{progress?.message}</p>
        <div
          role="progressbar"
          aria-label="Progresso da exportação"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progressPercent}
          className="mt-2 h-1.5 overflow-hidden rounded-full bg-track"
        >
          <div
            className="h-full rounded-full bg-accent transition-[width]"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>
      <Button variant="danger" onClick={cancelExport}>
        Cancelar
      </Button>
    </div>
  ) : (
    <div className="flex items-center justify-end gap-2">
      <Button className="h-7! min-w-20 text-[13px]!" onClick={onClose}>
        Cancelar
      </Button>
      <Button
        variant="primary"
        className="h-7! min-w-20 text-[13px]!"
        onClick={handleExport}
      >
        Exportar
      </Button>
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      title="Exportar"
      description="Escolha o formato e ajuste a saída."
      closeDisabled={isExporting}
      onClose={onClose}
      footer={footer}
    >
      {isExporting ? (
        <div className="grid min-h-24 place-items-center text-center">
          <div>
            <p className="text-sm font-medium text-fg">
              {progress?.phase === "encoding"
                ? "Codificando vídeo/GIF..."
                : progress?.message}
            </p>
            <p className="mt-1 text-xs tabular-nums text-muted">
              {progressPercent}% concluído
            </p>
          </div>
        </div>
      ) : (
        <div className="grid gap-4">
          <fieldset>
            <legend className="mb-1.5 text-xs font-medium text-muted">
              Formato
            </legend>
            <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
              {formatOptions.map((option) => {
                const selected = option.format === format;
                return (
                  <button
                    key={option.format}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => selectFormat(option.format)}
                    className={`flex w-full items-center gap-3 px-3 py-1.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent ${
                      selected ? "bg-accent-soft" : "hover:bg-hover"
                    }`}
                  >
                    <span className="text-[13px] text-fg">{option.label}</span>
                    <span className="ml-auto text-xs text-muted">
                      {option.description}
                    </span>
                    <span aria-hidden="true" className="w-3 text-[13px] text-accent">
                      {selected ? "✓" : ""}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="flex items-center justify-between gap-4">
            <legend className="sr-only">Escala</legend>
            <div>
              <p aria-hidden="true" className="text-[13px] text-fg">
                Escala
              </p>
              <p className="text-xs tabular-nums text-muted">
                {outputWidth} × {outputHeight} pixels
              </p>
            </div>
            <div className="grid w-32 grid-cols-2 rounded-lg bg-hover p-0.5">
              {([1, 2] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={scale === option}
                  onClick={() => setScale(option)}
                  className={`rounded-md py-0.5 text-[13px] focus-visible:outline-2 focus-visible:outline-accent ${
                    scale === option
                      ? "bg-surface-2 text-fg shadow-sm dark:bg-track"
                      : "text-muted hover:text-fg"
                  }`}
                >
                  {option}x
                </button>
              ))}
            </div>
          </fieldset>

          <div className="divide-y divide-line rounded-lg border border-line bg-surface px-3 empty:hidden">
          {formatSupportsTransparency(format) ? (
            <div className="flex items-center justify-between gap-4 py-2">
              <div>
                <p className="text-[13px] text-fg">
                  Fundo transparente
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  Mantém o canal alfa do PNG.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={transparentBackground}
                onClick={() =>
                  setTransparentBackground((current) => !current)
                }
                className={`relative h-[22px] w-[38px] shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  transparentBackground
                    ? "bg-accent"
                    : "bg-track"
                }`}
              >
                <span
                  className={`absolute left-0.5 top-0.5 size-[18px] rounded-full bg-white shadow-sm transition-transform ${
                    transparentBackground
                      ? "translate-x-4"
                      : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          ) : null}

          {!transparentBackground ||
          !formatSupportsTransparency(format) ? (
            <label className="flex items-center justify-between gap-4 py-2">
              <span>
                <span className="block text-[13px] text-fg">
                  Cor de fundo
                </span>
                <span className="mt-0.5 block text-xs text-muted">
                  Aplicada à saída final.
                </span>
              </span>
              <span className="flex items-center gap-2">
                <input
                  type="color"
                  value={backgroundColor}
                  aria-label="Cor de fundo"
                  onChange={(event) =>
                    setBackgroundColor(event.currentTarget.value)
                  }
                  className="h-6 w-10 cursor-pointer rounded-md border border-line bg-surface-2 p-0.5"
                />
                <code className="text-xs uppercase text-muted">
                  {backgroundColor}
                </code>
              </span>
            </label>
          ) : null}

          {format === "jpeg" && (
            <div className="py-2">
              <Slider
                label="Qualidade JPEG"
                value={jpegQuality}
                min={70}
                max={100}
                unit="%"
                ariaLabel="Qualidade JPEG"
                onChange={setJpegQuality}
              />
            </div>
          )}

          {(format === "mp4" || format === "gif") && (
            <div className="py-2">
              <Slider
                label="FPS"
                value={fps}
                min={1}
                max={60}
                unit=""
                ariaLabel="FPS da exportação"
                onChange={setFps}
              />
            </div>
          )}

          {format === "gif" && (
            <div className="flex items-center justify-between gap-4 py-2">
              <div>
                <p className="text-[13px] text-fg">
                  Repetir continuamente
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  Define o GIF como loop infinito.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={loopGif}
                onClick={() => setLoopGif((current) => !current)}
                className={`relative h-[22px] w-[38px] shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  loopGif
                    ? "bg-accent"
                    : "bg-track"
                }`}
              >
                <span
                  className={`absolute left-0.5 top-0.5 size-[18px] rounded-full bg-white shadow-sm transition-transform ${
                    loopGif
                      ? "translate-x-4"
                      : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          )}

          </div>

          {error && (
            <p role="alert" className="text-sm leading-5 text-danger">
              {error}
            </p>
          )}
        </div>
      )}
    </Modal>
  );
}
