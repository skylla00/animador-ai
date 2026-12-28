use std::fs;
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

use serde::Deserialize;
use tauri::{AppHandle, Manager};
use uuid::Uuid;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ProjectJson {
    id: Option<String>,
    title: Option<String>,
    mode: ProjectMode,
    canvas_width: u32,
    canvas_height: u32,
    fps: u32,
    frames: Vec<serde_json::Value>,
}

#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "lowercase")]
enum ProjectMode {
    Animation,
    Illustration,
}

impl ProjectMode {
    fn as_str(self) -> &'static str {
        match self {
            Self::Animation => "animation",
            Self::Illustration => "illustration",
        }
    }
}

#[derive(serde::Serialize)]
pub struct ProjectSummary {
    id: String,
    title: String,
    mode: String,
    project_dir: String,
    thumbnail_path: Option<String>,
    width: u32,
    height: u32,
    fps: u32,
    frame_count: usize,
    updated_at: u64,
}

fn resolve_projects_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let documents_dir = app
        .path()
        .document_dir()
        .map_err(|error| format!("Failed to resolve Documents directory: {error}"))?;
    let app_name = app
        .config()
        .product_name
        .as_deref()
        .unwrap_or(env!("CARGO_PKG_NAME"));
    let projects_dir = documents_dir.join(app_name).join("Projects");

    fs::create_dir_all(&projects_dir)
        .map_err(|error| format!("Failed to create projects directory: {error}"))?;

    Ok(projects_dir)
}

fn validate_project_dir(app: &AppHandle, project_dir: &str) -> Result<PathBuf, String> {
    let projects_dir = resolve_projects_dir(app)?;
    let canonical_projects_dir = fs::canonicalize(&projects_dir)
        .map_err(|error| format!("Failed to resolve projects directory: {error}"))?;
    let project_dir = PathBuf::from(project_dir);

    if !project_dir.is_absolute() {
        return Err("Project directory must be an absolute path".to_string());
    }

    let canonical_project_dir = fs::canonicalize(&project_dir)
        .map_err(|error| format!("Failed to resolve project directory: {error}"))?;

    if !canonical_project_dir.is_dir()
        || canonical_project_dir == canonical_projects_dir
        || !canonical_project_dir.starts_with(&canonical_projects_dir)
    {
        return Err("Project directory is outside the projects directory".to_string());
    }

    Ok(canonical_project_dir)
}

fn validate_file_in_projects(app: &AppHandle, full_path: &str) -> Result<PathBuf, String> {
    let projects_dir = resolve_projects_dir(app)?;
    let canonical_projects_dir = fs::canonicalize(&projects_dir)
        .map_err(|error| format!("Failed to resolve projects directory: {error}"))?;
    let file_path = PathBuf::from(full_path);

    if !file_path.is_absolute() {
        return Err("File path must be an absolute path".to_string());
    }

    let canonical_file_path = fs::canonicalize(&file_path)
        .map_err(|error| format!("Failed to resolve file path: {error}"))?;

    if !canonical_file_path.is_file()
        || !canonical_file_path.starts_with(&canonical_projects_dir)
    {
        return Err("File path is outside the projects directory".to_string());
    }

    Ok(canonical_file_path)
}

fn project_summary_from_dir(project_dir: &Path) -> Result<ProjectSummary, String> {
    let project_path = project_dir.join("project.json");
    let json_content = fs::read_to_string(&project_path)
        .map_err(|error| format!("Failed to read project JSON: {error}"))?;
    let project_json: ProjectJson = serde_json::from_str(&json_content)
        .map_err(|error| format!("Failed to parse project JSON: {error}"))?;
    let fallback_id = project_dir
        .file_name()
        .and_then(|name| name.to_str())
        .ok_or_else(|| "Failed to resolve project directory name".to_string())?
        .to_string();
    let thumbnail_path = project_dir.join("thumbnail.png");
    let modified = fs::metadata(&project_path)
        .and_then(|metadata| metadata.modified())
        .map_err(|error| format!("Failed to read project JSON metadata: {error}"))?;
    let updated_at = modified
        .duration_since(UNIX_EPOCH)
        .map_err(|error| format!("Failed to read project update timestamp: {error}"))?
        .as_millis() as u64;

    Ok(ProjectSummary {
        id: project_json.id.unwrap_or(fallback_id.clone()),
        title: project_json.title.unwrap_or(fallback_id),
        mode: project_json.mode.as_str().to_string(),
        project_dir: project_dir.to_string_lossy().into_owned(),
        thumbnail_path: thumbnail_path
            .is_file()
            .then(|| thumbnail_path.to_string_lossy().into_owned()),
        width: project_json.canvas_width,
        height: project_json.canvas_height,
        fps: project_json.fps,
        frame_count: project_json.frames.len(),
        updated_at,
    })
}

fn write_project_json_atomic(
    project_dir: &Path,
    project_json: &serde_json::Value,
) -> Result<(), String> {
    let temporary_path = project_dir.join("project.json.tmp");
    let project_path = project_dir.join("project.json");
    let json_content = serde_json::to_vec_pretty(project_json)
        .map_err(|error| format!("Failed to serialize project JSON: {error}"))?;

    fs::write(&temporary_path, json_content)
        .map_err(|error| format!("Failed to write temporary project JSON: {error}"))?;
    fs::rename(&temporary_path, &project_path)
        .map_err(|error| format!("Failed to finalize project JSON: {error}"))
}

fn copy_dir_recursive(source: &Path, destination: &Path) -> Result<(), String> {
    fs::create_dir_all(destination)
        .map_err(|error| format!("Failed to create copied project directory: {error}"))?;

    for entry in fs::read_dir(source)
        .map_err(|error| format!("Failed to read project directory: {error}"))?
    {
        let entry = entry.map_err(|error| format!("Failed to read project entry: {error}"))?;
        let source_path = entry.path();
        let destination_path = destination.join(entry.file_name());
        let file_type = entry
            .file_type()
            .map_err(|error| format!("Failed to inspect project entry: {error}"))?;

        if file_type.is_dir() {
            copy_dir_recursive(&source_path, &destination_path)?;
        } else {
            fs::copy(&source_path, &destination_path)
                .map_err(|error| format!("Failed to copy project file: {error}"))?;
        }
    }

    Ok(())
}

fn cleanup_failed_copy(project_dir: &Path, error: String) -> String {
    match fs::remove_dir_all(project_dir) {
        Ok(()) => error,
        Err(cleanup_error) => format!(
            "{error}; additionally failed to remove incomplete project copy: {cleanup_error}"
        ),
    }
}

#[tauri::command]
pub fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[tauri::command]
pub fn get_projects_dir(app: AppHandle) -> Result<String, String> {
    Ok(resolve_projects_dir(&app)?.to_string_lossy().into_owned())
}

#[tauri::command]
pub fn save_project_json(project_dir: String, json_content: String) -> Result<(), String> {
    let project_dir = PathBuf::from(project_dir);
    fs::create_dir_all(project_dir.join("frames"))
        .map_err(|error| format!("Failed to create project directories: {error}"))?;

    let temporary_path = project_dir.join("project.json.tmp");
    let project_path = project_dir.join("project.json");

    fs::write(&temporary_path, json_content)
        .map_err(|error| format!("Failed to write temporary project JSON: {error}"))?;
    fs::rename(&temporary_path, &project_path)
        .map_err(|error| format!("Failed to finalize project JSON: {error}"))
}

#[tauri::command]
pub fn save_binary_file(
    project_dir: String,
    relative_path: String,
    bytes: Vec<u8>,
) -> Result<(), String> {
    let file_path = Path::new(&project_dir).join(relative_path);
    if let Some(parent_dir) = file_path.parent() {
        fs::create_dir_all(parent_dir)
            .map_err(|error| format!("Failed to create binary file directory: {error}"))?;
    }

    fs::write(file_path, bytes).map_err(|error| format!("Failed to write binary file: {error}"))
}

#[tauri::command]
pub fn read_binary_file(app: AppHandle, full_path: String) -> Result<Vec<u8>, String> {
    let file_path = validate_file_in_projects(&app, &full_path)?;
    fs::read(file_path).map_err(|error| format!("Failed to read binary file: {error}"))
}

#[tauri::command]
pub fn load_project_json(project_dir: String) -> Result<String, String> {
    fs::read_to_string(Path::new(&project_dir).join("project.json"))
        .map_err(|error| format!("Failed to read project JSON: {error}"))
}

#[tauri::command]
pub fn list_projects(app: AppHandle) -> Result<Vec<ProjectSummary>, String> {
    let projects_dir = resolve_projects_dir(&app)?;
    let entries = fs::read_dir(&projects_dir)
        .map_err(|error| format!("Failed to read projects directory: {error}"))?;
    let mut projects = Vec::new();

    for entry in entries {
        let Ok(entry) = entry else {
            continue;
        };
        let Ok(file_type) = entry.file_type() else {
            continue;
        };
        if !file_type.is_dir() {
            continue;
        }
        if let Ok(project) = project_summary_from_dir(&entry.path()) {
            projects.push(project);
        }
    }

    projects.sort_by(|left, right| right.updated_at.cmp(&left.updated_at));
    Ok(projects)
}

#[tauri::command]
pub fn rename_project(
    app: AppHandle,
    project_dir: String,
    new_title: String,
) -> Result<(), String> {
    let project_dir = validate_project_dir(&app, &project_dir)?;
    let project_path = project_dir.join("project.json");
    let json_content = fs::read_to_string(&project_path)
        .map_err(|error| format!("Failed to read project JSON: {error}"))?;
    let mut project_json: serde_json::Value = serde_json::from_str(&json_content)
        .map_err(|error| format!("Failed to parse project JSON: {error}"))?;
    let project_object = project_json
        .as_object_mut()
        .ok_or_else(|| "Project JSON must contain an object".to_string())?;
    project_object.insert("title".to_string(), serde_json::Value::String(new_title));

    write_project_json_atomic(&project_dir, &project_json)
}

#[tauri::command]
pub fn duplicate_project(app: AppHandle, project_dir: String) -> Result<ProjectSummary, String> {
    let source_dir = validate_project_dir(&app, &project_dir)?;
    let source_summary = project_summary_from_dir(&source_dir)?;
    let projects_dir = resolve_projects_dir(&app)?;
    let mut destination_dir = None;

    for _ in 0..10 {
        let candidate = projects_dir.join(Uuid::new_v4().to_string());
        match fs::create_dir(&candidate) {
            Ok(()) => {
                destination_dir = Some(candidate);
                break;
            }
            Err(error) if error.kind() == std::io::ErrorKind::AlreadyExists => continue,
            Err(error) => {
                return Err(format!(
                    "Failed to create copied project directory: {error}"
                ));
            }
        }
    }

    let destination_dir = destination_dir
        .ok_or_else(|| "Failed to allocate a unique project directory".to_string())?;
    let new_id = destination_dir
        .file_name()
        .and_then(|name| name.to_str())
        .ok_or_else(|| "Failed to resolve copied project directory name".to_string())?
        .to_string();

    if let Err(error) = copy_dir_recursive(&source_dir, &destination_dir) {
        return Err(cleanup_failed_copy(&destination_dir, error));
    }

    let project_path = destination_dir.join("project.json");
    let json_content = fs::read_to_string(&project_path)
        .map_err(|error| format!("Failed to read copied project JSON: {error}"))?;
    let mut project_json: serde_json::Value = serde_json::from_str(&json_content)
        .map_err(|error| format!("Failed to parse copied project JSON: {error}"))?;
    let project_object = project_json
        .as_object_mut()
        .ok_or_else(|| "Copied project JSON must contain an object".to_string())?;
    project_object.insert("id".to_string(), serde_json::Value::String(new_id));
    project_object.insert(
        "title".to_string(),
        serde_json::Value::String(format!("{} (Cópia)", source_summary.title)),
    );

    if let Err(error) = write_project_json_atomic(&destination_dir, &project_json) {
        return Err(cleanup_failed_copy(&destination_dir, error));
    }

    project_summary_from_dir(&destination_dir)
        .map_err(|error| cleanup_failed_copy(&destination_dir, error))
}

#[tauri::command]
pub fn delete_project(app: AppHandle, project_dir: String) -> Result<(), String> {
    let project_dir = validate_project_dir(&app, &project_dir)?;
    fs::remove_dir_all(&project_dir).map_err(|error| format!("Failed to delete project: {error}"))
}
