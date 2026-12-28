import { useCallback, useEffect, useMemo, useState } from "react";
import { Film, LayoutGrid, Palette, Plus, Search, X } from "lucide-react";
import {
  deleteProject,
  duplicateProject,
  listProjects,
  renameProject,
} from "../../lib/tauri-bridge";
import type { ProjectSummary } from "../../lib/tauri-bridge";
import { useProjectStore } from "../../stores/useProjectStore";
import type { NewProjectConfig } from "../../stores/useProjectStore";
import NewProjectModal from "./NewProjectModal";
import ProjectCard from "./ProjectCard";

interface StartMenuDialogProps {
  isOpen: boolean;
  canClose: boolean;
  onClose: () => void;
  loadProject: (projectDir: string) => Promise<void>;
}

type ProjectFilter = "all" | "animation" | "illustration";

const FILTERS = [
  { value: "all", label: "Todos", Icon: LayoutGrid },
  { value: "animation", label: "Animações", Icon: Film },
  { value: "illustration", label: "Desenhos", Icon: Palette },
] as const;

export default function StartMenuDialog({
  isOpen,
  canClose,
  onClose,
  loadProject,
}: StartMenuDialogProps) {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filter, setFilter] = useState<ProjectFilter>("all");
  const [search, setSearch] = useState("");
  const [isNewProjectOpen, setIsNewProjectOpen] = useState(false);

  const refreshProjects = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      setProjects(await listProjects());
    } catch {
      setLoadError("Não foi possível carregar os projetos salvos.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setFilter("all");
    setSearch("");
    void refreshProjects();
  }, [isOpen, refreshProjects]);

  useEffect(() => {
    if (!isOpen) setIsNewProjectOpen(false);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || isNewProjectOpen || !canClose) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [canClose, isNewProjectOpen, isOpen, onClose]);

  const filteredProjects = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return projects.filter((project) => {
      const matchesFilter = filter === "all" || project.mode === filter;
      const matchesSearch =
        !query || project.title.toLocaleLowerCase().includes(query);
      return matchesFilter && matchesSearch;
    });
  }, [filter, projects, search]);

  const handleCreateProject = (config: NewProjectConfig) => {
    useProjectStore.getState().createNewProject(config);
    onClose();
  };

  const handleOpenProject = async (project: ProjectSummary) => {
    try {
      await loadProject(project.project_dir);
      onClose();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      window.alert(`Não foi possível abrir o projeto.\n\n${message}`);
      throw error;
    }
  };

  const handleRename = async (projectDir: string, newTitle: string) => {
    await renameProject(projectDir, newTitle);
    setProjects((current) =>
      current.map((project) =>
        project.project_dir === projectDir
          ? { ...project, title: newTitle }
          : project,
      ),
    );
  };

  const handleDuplicate = async (projectDir: string) => {
    const copy = await duplicateProject(projectDir);
    setProjects((current) => [copy, ...current]);
  };

  const handleDelete = async (projectDir: string) => {
    await deleteProject(projectDir);
    setProjects((current) =>
      current.filter((project) => project.project_dir !== projectDir),
    );
  };

  if (!isOpen) return null;

  const activeLabel = FILTERS.find((item) => item.value === filter)?.label;

  return (
    <>
      <div
        className="fixed inset-0 z-40 flex items-center justify-center bg-black/15 p-6"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget && canClose) onClose();
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 backdrop-blur-md"
        />

        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="start-menu-title"
          className="relative flex h-[min(620px,calc(100dvh-48px))] w-full max-w-[960px] flex-col overflow-hidden rounded-2xl border border-white/50 bg-app/40 shadow-[0_24px_80px_rgb(0_0_0/0.30),inset_0_1px_0_rgb(255_255_255/0.6)] backdrop-blur-2xl dark:border-white/15 dark:shadow-[0_24px_80px_rgb(0_0_0/0.55),inset_0_1px_0_rgb(255_255_255/0.08)] backdrop-saturate-150 sm:flex-row"
        >
          <aside className="flex shrink-0 flex-col border-b border-line p-3 sm:w-48 sm:border-b-0 sm:border-r">
            <h1
              id="start-menu-title"
              className="px-2 pt-1 text-[15px] font-semibold tracking-tight text-fg"
            >
              Saturn
            </h1>

            <nav
              aria-label="Filtrar projetos"
              className="mt-3 flex gap-1 sm:flex-col sm:gap-0.5"
            >
              {FILTERS.map(({ value, label, Icon }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={filter === value}
                  onClick={() => setFilter(value)}
                  className={`flex h-8 items-center gap-2 rounded-lg px-2 text-[13px] text-fg transition-colors ${
                    filter === value
                      ? "bg-accent-soft font-medium"
                      : "hover:bg-hover"
                  }`}
                >
                  <Icon size={15} strokeWidth={1.75} className="text-accent" />
                  {label}
                </button>
              ))}
            </nav>
          </aside>

          <section className="flex min-h-0 min-w-0 flex-1 flex-col">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
              <h2 className="text-[15px] font-semibold text-fg">
                {activeLabel}
              </h2>

              <div className="flex items-center gap-2">
                <label className="relative block w-52">
                  <Search
                    size={14}
                    className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted"
                  />
                  <input
                    type="search"
                    value={search}
                    placeholder="Buscar"
                    aria-label="Buscar projetos"
                    className="h-8 w-full rounded-lg border border-line bg-surface-2/45 pl-8 pr-2 text-[13px] text-fg outline-none placeholder:text-muted focus:border-accent focus:ring-4 focus:ring-accent/25"
                    onChange={(event) => setSearch(event.currentTarget.value)}
                  />
                </label>

                <button
                  type="button"
                  onClick={() => setIsNewProjectOpen(true)}
                  className="flex h-8 items-center gap-1.5 rounded-lg bg-accent px-3 text-[13px] font-medium text-white shadow-[0_1px_3px_rgb(0_0_0/0.25),inset_0_1px_0_rgb(255_255_255/0.25)] hover:brightness-110 active:brightness-95"
                >
                  <Plus size={15} />
                  Novo Projeto
                </button>

                {canClose && (
                  <button
                    type="button"
                    aria-label="Fechar Menu Iniciar"
                    title="Fechar (Esc)"
                    onClick={onClose}
                    className="flex size-8 items-center justify-center rounded-lg text-muted hover:bg-hover hover:text-fg"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
            </header>

            <div className="min-h-0 flex-1 overflow-y-auto p-5">
              {isLoading ? (
                <p className="mx-auto mt-12 w-fit rounded-lg bg-surface-2 px-4 py-3 text-center text-sm text-muted shadow-sm">
                  Carregando projetos…
                </p>
              ) : loadError ? (
                <div className="mx-auto mt-12 w-fit rounded-lg bg-surface-2 px-6 py-4 text-center shadow-sm">
                  <p className="text-sm text-danger">{loadError}</p>
                  <button
                    type="button"
                    onClick={() => void refreshProjects()}
                    className="mt-3 text-xs font-medium text-accent hover:underline"
                  >
                    Tentar novamente
                  </button>
                </div>
              ) : filteredProjects.length === 0 ? (
                <p className="mx-auto mt-12 w-fit rounded-lg bg-surface-2 px-4 py-3 text-center text-sm text-muted shadow-sm">
                  {projects.length === 0
                    ? "Nenhum projeto salvo ainda. Clique em Novo Projeto para começar."
                    : "Nenhum projeto corresponde aos filtros atuais."}
                </p>
              ) : (
                <div
                  className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4"
                >
                  {filteredProjects.map((project) => (
                    <ProjectCard
                      key={project.id}
                      project={project}
                      onOpen={handleOpenProject}
                      onRename={handleRename}
                      onDuplicate={handleDuplicate}
                      onDelete={handleDelete}
                    />
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      <NewProjectModal
        isOpen={isNewProjectOpen}
        onClose={() => setIsNewProjectOpen(false)}
        onConfirm={handleCreateProject}
      />
    </>
  );
}