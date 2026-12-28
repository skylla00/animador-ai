mod commands;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            commands::greet,
            commands::get_projects_dir,
            commands::save_project_json,
            commands::save_binary_file,
            commands::read_binary_file,
            commands::load_project_json,
            commands::list_projects,
            commands::rename_project,
            commands::duplicate_project,
            commands::delete_project,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
