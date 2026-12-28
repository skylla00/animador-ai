import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import SurfacePanel from "../../components/ui/SurfacePanel";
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
      const message =
        error instanceof Error ? error.message : String(error);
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

  return (
    <>
      <div
        className="fixed inset-0 z-40 flex items-center justify-center bg-black/35 p-6"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget && canClose) onClose();
        }}
      >
        <SurfacePanel
          role="dialog"
          aria-modal="true"
          aria-labelledby="start-menu-title"
          className="flex h-[min(760px,calc(100dvh-48px))] w-full max-w-[1080px] flex-col overflow-hidden bg-surface-2 shadow-[0_24px_80px_rgb(0_0_0/0.24)]"
        >
          <header className="border-b border-line px-6 py-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h1
                  id="start-menu-title"
                  className="text-lg font-semibold text-fg"
                >
                  Animador AI
                </h1>
                <p className="mt-0.5 text-xs text-muted">
                  Seus projetos locais
                </p>
              </div>
              {canClose && (
                <button
                  type="button"
                  aria-label="Fechar Menu Iniciar"
                  onClick={onClose}
                  className="h-8 w-8 rounded-md text-xl text-muted hover:bg-hover hover:text-fg"
                >
                  ×
                </button>
              )}
            </div>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div
                role="group"
                aria-label="Filtrar projetos"
                className="inline-flex rounded-lg border border-line bg-surface p-1"
              >
                {([
                  ["all", "Todos"],
                  ["animation", "Animações"],
                  ["illustration", "Desenhos"],
                ] as const).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={filter === value}
                    onClick={() => setFilter(value)}
                    className={`h-8 rounded-md px-3 text-xs font-medium transition-colors ${
                      filter === value
                        ? "bg-surface-2 text-fg shadow-sm"
                        : "text-muted hover:text-fg"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <label className="relative block w-full sm:w-64">
                <Search
                  size={15}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                />
                <input
                  type="search"
                  value={search}
                  placeholder="Buscar projetos"
                  aria-label="Buscar projetos"
                  className="h-9 w-full rounded-md border border-line bg-surface-2 pl-9 pr-3 text-sm text-fg outline-none placeholder:text-muted focus:border-accent"
                  onChange={(event) => setSearch(event.currentTarget.value)}
                />
              </label>
            </div>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto p-6">
            {isLoading ? (
              <p className="py-16 text-center text-sm text-muted">
                Carregando projetos…
              </p>
            ) : loadError ? (
              <div className="py-16 text-center">
                <p className="text-sm text-danger">{loadError}</p>
                <button
                  type="button"
                  onClick={() => void refreshProjects()}
                  className="mt-3 text-xs font-medium text-accent hover:underline"
                >
                  Tentar novamente
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-4">
                <button
                  type="button"
                  onClick={() => setIsNewProjectOpen(true)}
                  className="flex min-h-56 flex-col items-center justify-center rounded-xl border border-dashed border-line bg-surface text-muted transition-colors hover:border-accent/50 hover:bg-hover hover:text-accent"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface-2">
                    <Plus size={22} strokeWidth={1.75} />
                  </span>
                  <span className="mt-3 text-sm font-medium">
                    Novo Projeto
                  </span>
                </button>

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

            {!isLoading &&
              !loadError &&
              projects.length === 0 && (
                <p className="mt-4 text-center text-xs text-muted">
                  Nenhum projeto salvo ainda. Crie o primeiro acima.
                </p>
              )}

            {!isLoading &&
              !loadError &&
              projects.length > 0 &&
              filteredProjects.length === 0 && (
                <p className="mt-4 text-center text-xs text-muted">
                  Nenhum projeto corresponde aos filtros atuais.
                </p>
              )}
          </div>
        </SurfacePanel>
      </div>

      <NewProjectModal
        isOpen={isNewProjectOpen}
        onClose={() => setIsNewProjectOpen(false)}
        onConfirm={handleCreateProject}
      />
    </>
  );
}
