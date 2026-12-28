mod commands;
mod export;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_shell::init())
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
            export::save_exported_file,
            export::prepare_export_temp_dir,
            export::save_export_frame,
            export::encode_video_or_gif,
            export::cleanup_export_temp_dir,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
