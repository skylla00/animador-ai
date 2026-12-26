use std::fs;
use std::path::{Path, PathBuf};

use tauri::{AppHandle, Manager};

#[tauri::command]
pub fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[tauri::command]
pub fn get_projects_dir(app: AppHandle) -> Result<String, String> {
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

    Ok(projects_dir.to_string_lossy().into_owned())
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
pub fn load_project_json(project_dir: String) -> Result<String, String> {
    fs::read_to_string(Path::new(&project_dir).join("project.json"))
        .map_err(|error| format!("Failed to read project JSON: {error}"))
}
