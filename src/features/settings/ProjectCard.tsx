import { useEffect, useRef, useState } from "react";
import {
  Copy,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Palette,
  Pencil,
  Trash2,
} from "lucide-react";
import { convertFileSrc } from "@tauri-apps/api/core";
import MiniButton from "../../components/ui/MiniButton";
import type { ProjectSummary } from "../../lib/tauri-bridge";

interface ProjectCardProps {
  project: ProjectSummary;
  onOpen: (project: ProjectSummary) => Promise<void>;
  onRename: (projectDir: string, newTitle: string) => Promise<void>;
  onDuplicate: (projectDir: string) => Promise<void>;
  onDelete: (projectDir: string) => Promise<void>;
}

const formatUpdatedAt = (timestamp: number) => {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "Data indisponível";
  return date.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export default function ProjectCard({
  project,
  onOpen,
  onRename,
  onDuplicate,
  onDelete,
}: ProjectCardProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [title, setTitle] = useState(project.title);
  const [draftTitle, setDraftTitle] = useState(project.title);
  const [thumbnailFailed, setThumbnailFailed] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setTitle(project.title);
    setDraftTitle(project.title);
  }, [project.title]);

  useEffect(() => {
    setThumbnailFailed(false);
  }, [project.thumbnail_path]);

  useEffect(() => {
    if (!isMenuOpen) return;

    const closeMenu = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", closeMenu);
    return () => document.removeEventListener("pointerdown", closeMenu);
  }, [isMenuOpen]);

  const runAction = async (action: () => Promise<void>) => {
    setIsPending(true);
    setError(null);
    try {
      await action();
    } catch {
      setError("Não foi possível concluir esta ação.");
    } finally {
      setIsPending(false);
    }
  };

  const saveTitle = async () => {
    const nextTitle = draftTitle.trim();
    if (!nextTitle) {
      setDraftTitle(title);
      setIsEditing(false);
      return;
    }

    setIsPending(true);
    setError(null);
    try {
      await onRename(project.project_dir, nextTitle);
      setTitle(nextTitle);
      setIsEditing(false);
    } catch {
      setDraftTitle(title);
      setError("Não foi possível renomear o projeto.");
    } finally {
      setIsPending(false);
    }
  };

  const openProject = () => {
    if (isEditing || isPending) return;
    void runAction(() => onOpen(project));
  };

  const modeLabel = project.mode === "animation" ? "Animação" : "Desenho";
  const ModeIcon = project.mode === "animation" ? Film : Palette;
  const resolution = `${project.width}×${project.height}`;
  const details =
    project.mode === "animation"
      ? `${resolution} • ${project.fps} FPS`
      : resolution;

  return (
    <article
      tabIndex={0}
      role="button"
      aria-label={`Abrir projeto ${title}`}
      onClick={openProject}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openProject();
        }
      }}
      className="group relative overflow-visible rounded-xl border border-line bg-surface-2 text-left transition-colors hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
    >
      <div className="aspect-[16/10] overflow-hidden rounded-t-[11px] bg-surface">
        {project.thumbnail_path && !thumbnailFailed ? (
          <img
            src={convertFileSrc(project.thumbnail_path)}
            alt=""
            className="h-full w-full object-cover"
            onError={() => setThumbnailFailed(true)}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-muted">
            <ImageIcon size={28} strokeWidth={1.5} />
          </div>
        )}
      </div>

      <div className="p-3">
        <div className="flex items-start justify-between gap-2">
          {isEditing ? (
            <input
              autoFocus
              value={draftTitle}
              aria-label="Novo título do projeto"
              className="h-7 min-w-0 flex-1 rounded-md border border-accent bg-surface-2 px-2 text-sm font-medium text-fg outline-none"
              onClick={(event) => event.stopPropagation()}
              onChange={(event) => setDraftTitle(event.currentTarget.value)}
              onBlur={() => void saveTitle()}
              onKeyDown={(event) => {
                event.stopPropagation();
                if (event.key === "Enter") {
                  event.preventDefault();
                  void saveTitle();
                } else if (event.key === "Escape") {
                  setDraftTitle(title);
                  setIsEditing(false);
                }
              }}
            />
          ) : (
            <h3 className="min-w-0 flex-1 truncate text-sm font-medium text-fg">
              {title}
            </h3>
          )}

          <div
            ref={menuRef}
            className="relative"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => event.stopPropagation()}
          >
            <MiniButton
              aria-label={`Ações para ${title}`}
              title="Ações"
              disabled={isPending}
              onClick={() => setIsMenuOpen((current) => !current)}
            >
              <span aria-hidden="true" className="text-base leading-none">
                …
              </span>
            </MiniButton>

            {isMenuOpen && (
              <div className="absolute right-0 top-full z-20 mt-1 w-36 rounded-lg border border-line bg-surface-2 p-1 text-sm shadow-lg">
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-fg hover:bg-hover"
                  onClick={() => {
                    setIsMenuOpen(false);
                    void runAction(() => onOpen(project));
                  }}
                >
                  <FolderOpen size={14} />
                  Abrir
                </button>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-fg hover:bg-hover"
                  onClick={() => {
                    setIsMenuOpen(false);
                    setDraftTitle(title);
                    setIsEditing(true);
                  }}
                >
                  <Pencil size={14} />
                  Renomear
                </button>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-fg hover:bg-hover"
                  onClick={() => {
                    setIsMenuOpen(false);
                    void runAction(() => onDuplicate(project.project_dir));
                  }}
                >
                  <Copy size={14} />
                  Duplicar
                </button>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-danger hover:bg-hover"
                  onClick={() => {
                    setIsMenuOpen(false);
                    if (
                      window.confirm(
                        `Excluir "${title}"? Esta ação não pode ser desfeita.`,
                      )
                    ) {
                      void runAction(() => onDelete(project.project_dir));
                    }
                  }}
                >
                  <Trash2 size={14} />
                  Excluir
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="mt-2 flex items-center gap-1.5 text-[11px] text-muted">
          <ModeIcon size={13} strokeWidth={1.75} />
          <span>{modeLabel}</span>
          <span aria-hidden="true">•</span>
          <span className="font-mono tabular-nums">{details}</span>
        </div>
        <p className="mt-1 text-[10px] text-muted">
          Atualizado em {formatUpdatedAt(project.updated_at)}
        </p>
        {error && <p className="mt-2 text-[10px] text-danger">{error}</p>}
      </div>
    </article>
  );
}
