import { useEffect, useRef, useState } from "react";
import {
  Copy,
  Ellipsis,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Palette,
  Pencil,
  Trash2,
} from "lucide-react";
import { convertFileSrc } from "@tauri-apps/api/core";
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

  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Editado hoje";
  if (date.toDateString() === yesterday.toDateString()) return "Editado ontem";

  return `Editado em ${date.toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "short",
    year: date.getFullYear() === today.getFullYear() ? undefined : "numeric",
  })}`;
};

const menuItemClass =
  "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] hover:bg-accent hover:text-white focus-visible:bg-accent focus-visible:text-white focus-visible:outline-none";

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

  const isAnimation = project.mode === "animation";
  const ModeIcon = isAnimation ? Film : Palette;
  const resolution = `${project.width}×${project.height}`;
  const details = isAnimation ? `${resolution}, ${project.fps} FPS` : resolution;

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
      className={`group relative rounded-2xl border border-white/60 bg-surface-2/55 p-1.5 text-left shadow-[0_1px_3px_rgb(0_0_0/0.08)] transition duration-200 hover:-translate-y-0.5 hover:bg-surface-2/80 hover:shadow-[0_10px_28px_rgb(0_0_0/0.14)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent motion-reduce:transform-none dark:border-white/10 ${
        isMenuOpen ? "z-20" : ""
      }`}
    >
      <div className="relative">
        {/* Área 16:9; outros formatos ficam centralizados, sem cortes. */}
        <div className="flex aspect-video items-center justify-center overflow-hidden rounded-xl bg-black/5 dark:bg-black/25">
          {project.thumbnail_path && !thumbnailFailed ? (
            <img
              src={convertFileSrc(project.thumbnail_path)}
              alt=""
              style={{ aspectRatio: `${project.width} / ${project.height}` }}
              className={`bg-white object-contain ${
                project.width / project.height >= 16 / 9 ? "w-full" : "h-full"
              }`}
              onError={() => setThumbnailFailed(true)}
            />
          ) : (
            <ImageIcon size={28} strokeWidth={1.5} className="text-muted" />
          )}
        </div>

        <span className="absolute bottom-1.5 left-1.5 flex items-center gap-1 rounded-full border border-white/40 bg-black/45 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur-md">
          <ModeIcon size={11} strokeWidth={2} />
          {isAnimation ? "Animação" : "Desenho"}
        </span>

        <div
          ref={menuRef}
          className="absolute right-1.5 top-1.5"
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            aria-label={`Ações para ${title}`}
            aria-expanded={isMenuOpen}
            title="Ações"
            disabled={isPending}
            onClick={() => setIsMenuOpen((current) => !current)}
            className={`flex size-7 items-center justify-center rounded-full border border-white/40 bg-black/45 text-white backdrop-blur-md transition-opacity hover:bg-black/60 focus-visible:opacity-100 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100 ${
              isMenuOpen ? "opacity-100" : "opacity-0"
            }`}
          >
            <Ellipsis size={16} />
          </button>

          {isMenuOpen && (
            <div className="absolute right-0 top-full z-20 mt-1 w-40 rounded-xl border border-white/50 bg-surface-2/75 p-1 text-fg shadow-lg backdrop-blur-xl dark:border-white/15">
              <button
                type="button"
                className={menuItemClass}
                onClick={() => {
                  setIsMenuOpen(false);
                  openProject();
                }}
              >
                <FolderOpen size={14} />
                Abrir
              </button>
              <button
                type="button"
                className={menuItemClass}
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
                className={menuItemClass}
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
                className={`${menuItemClass} text-danger! hover:bg-danger hover:text-white! focus-visible:bg-danger focus-visible:text-white!`}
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

      <div className="px-1.5 pb-1 pt-2">
        {isEditing ? (
          <input
            autoFocus
            value={draftTitle}
            aria-label="Novo título do projeto"
            className="h-6 w-full rounded-md border border-accent bg-surface-2 px-1.5 text-[13px] font-medium text-fg outline-none"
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
          <h3 className="truncate text-[13px] font-semibold leading-6 text-fg">
            {title}
          </h3>
        )}
        <div className="flex flex-wrap justify-between gap-x-2 text-[11px] tabular-nums text-muted">
          <span>{details}</span>
          <span>{formatUpdatedAt(project.updated_at)}</span>
        </div>
        {error && <p className="mt-1 text-[11px] text-danger">{error}</p>}
      </div>
    </article>
  );
}