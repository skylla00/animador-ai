use std::fs;
use std::path::{Component, Path, PathBuf};

use tauri::{AppHandle, Manager};
use tauri_plugin_shell::ShellExt;

const EXPORT_TEMP_PREFIX: &str = "saturn_export_";

fn validate_export_id(export_id: &str) -> Result<(), String> {
    if export_id.is_empty()
        || !export_id
            .chars()
            .all(|character| character.is_ascii_alphanumeric() || matches!(character, '-' | '_'))
    {
        return Err("Export ID contains invalid characters".to_string());
    }
    Ok(())
}

fn validate_frame_file_name(file_name: &str) -> Result<(), String> {
    let path = Path::new(file_name);
    let mut components = path.components();
    match (components.next(), components.next()) {
        (Some(Component::Normal(_)), None) => Ok(()),
        _ => Err("Frame file name must not contain a directory".to_string()),
    }
}

fn resolve_export_temp_root(app: &AppHandle) -> Result<PathBuf, String> {
    let temp_root = app
        .path()
        .temp_dir()
        .map_err(|error| format!("Failed to resolve system temp directory: {error}"))?;
    fs::create_dir_all(&temp_root)
        .map_err(|error| format!("Failed to create system temp directory: {error}"))?;
    fs::canonicalize(&temp_root)
        .map_err(|error| format!("Failed to resolve system temp directory: {error}"))
}

fn validate_export_temp_dir(app: &AppHandle, temp_dir: &str) -> Result<PathBuf, String> {
    let temp_root = resolve_export_temp_root(app)?;
    let temp_dir = PathBuf::from(temp_dir);
    if !temp_dir.is_absolute() {
        return Err("Export temp directory must be an absolute path".to_string());
    }

    let canonical_temp_dir = fs::canonicalize(&temp_dir)
        .map_err(|error| format!("Failed to resolve export temp directory: {error}"))?;
    let dir_name = canonical_temp_dir
        .file_name()
        .and_then(|name| name.to_str())
        .ok_or_else(|| "Failed to resolve export temp directory name".to_string())?;

    if canonical_temp_dir == temp_root
        || !canonical_temp_dir.starts_with(&temp_root)
        || !dir_name.starts_with(EXPORT_TEMP_PREFIX)
    {
        return Err("Export temp directory is outside the allowed temp location".to_string());
    }

    Ok(canonical_temp_dir)
}

fn cleanup_export_temp_dir_inner(app: &AppHandle, temp_dir: &str) -> Result<(), String> {
    let temp_dir = PathBuf::from(temp_dir);
    if !temp_dir.exists() {
        return Ok(());
    }

    let temp_dir = validate_export_temp_dir(app, temp_dir.to_string_lossy().as_ref())?;
    fs::remove_dir_all(temp_dir)
        .map_err(|error| format!("Failed to clean export temp directory: {error}"))
}

fn ffmpeg_error(stderr: &[u8]) -> String {
    let stderr = String::from_utf8_lossy(stderr);
    let stderr = stderr.trim();
    if stderr.is_empty() {
        "FFmpeg exited with an error".to_string()
    } else {
        format!("FFmpeg exited with an error: {stderr}")
    }
}

#[tauri::command]
pub fn save_exported_file(output_path: String, bytes: Vec<u8>) -> Result<(), String> {
    let output_path = PathBuf::from(output_path);
    if let Some(parent_dir) = output_path
        .parent()
        .filter(|parent_dir| !parent_dir.as_os_str().is_empty())
    {
        fs::create_dir_all(parent_dir)
            .map_err(|error| format!("Failed to create export output directory: {error}"))?;
    }

    fs::write(output_path, bytes).map_err(|error| format!("Failed to save exported file: {error}"))
}

#[tauri::command]
pub fn prepare_export_temp_dir(app: AppHandle, export_id: String) -> Result<String, String> {
    validate_export_id(&export_id)?;
    let temp_root = resolve_export_temp_root(&app)?;
    let temp_dir = temp_root.join(format!("{EXPORT_TEMP_PREFIX}{export_id}"));

    if temp_dir.exists() {
        fs::remove_dir_all(&temp_dir)
            .map_err(|error| format!("Failed to clear existing export temp directory: {error}"))?;
    }
    fs::create_dir(&temp_dir)
        .map_err(|error| format!("Failed to create export temp directory: {error}"))?;

    Ok(temp_dir.to_string_lossy().into_owned())
}

#[tauri::command]
pub fn save_export_frame(
    target_dir: String,
    file_name: String,
    bytes: Vec<u8>,
) -> Result<(), String> {
    validate_frame_file_name(&file_name)?;
    let target_dir = PathBuf::from(target_dir);
    fs::create_dir_all(&target_dir)
        .map_err(|error| format!("Failed to create export frame directory: {error}"))?;

    fs::write(target_dir.join(file_name), bytes)
        .map_err(|error| format!("Failed to save export frame: {error}"))
}

#[tauri::command]
pub async fn encode_video_or_gif(
    app: AppHandle,
    temp_dir: String,
    output_path: String,
    format: String,
    fps: u32,
    loop_gif: bool,
) -> Result<(), String> {
    let encode_result = async {
        if fps == 0 {
            return Err("FPS must be greater than zero".to_string());
        }

        let input_pattern = Path::new(&temp_dir)
            .join("frame_%04d.png")
            .to_string_lossy()
            .into_owned();
        let args = match format.as_str() {
            "mp4" => vec![
                "-y".to_string(),
                "-framerate".to_string(),
                fps.to_string(),
                "-i".to_string(),
                input_pattern.clone(),
                "-vf".to_string(),
                "pad=ceil(iw/2)*2:ceil(ih/2)*2".to_string(),
                "-c:v".to_string(),
                "libx264".to_string(),
                "-pix_fmt".to_string(),
                "yuv420p".to_string(),
                "-crf".to_string(),
                "18".to_string(),
                "-movflags".to_string(),
                "+faststart".to_string(),
                output_path,
            ],
            "gif" => vec![
                "-y".to_string(),
                "-framerate".to_string(),
                fps.to_string(),
                "-i".to_string(),
                input_pattern,
                "-vf".to_string(),
                "split[s0][s1];[s0]palettegen=stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=5"
                    .to_string(),
                "-loop".to_string(),
                if loop_gif { "0" } else { "-1" }.to_string(),
                output_path,
            ],
            _ => return Err(format!("Unsupported export format: {format}")),
        };

        let command_result = app
            .shell()
            .sidecar("ffmpeg")
            .map_err(|error| format!("Failed to resolve FFmpeg sidecar: {error}"))?
            .args(args)
            .output()
            .await;

        match command_result {
            Ok(output) if output.status.success() => Ok(()),
            Ok(output) => Err(ffmpeg_error(&output.stderr)),
            Err(error) => Err(format!("Failed to run FFmpeg sidecar: {error}")),
        }
    }
    .await;

    let cleanup_result = cleanup_export_temp_dir_inner(&app, &temp_dir);
    match (encode_result, cleanup_result) {
        (Ok(()), Ok(())) => Ok(()),
        (Err(error), Ok(())) => Err(error),
        (Ok(()), Err(error)) => Err(error),
        (Err(error), Err(cleanup_error)) => Err(format!("{error}; {cleanup_error}")),
    }
}

#[tauri::command]
pub fn cleanup_export_temp_dir(app: AppHandle, temp_dir: String) -> Result<(), String> {
    cleanup_export_temp_dir_inner(&app, &temp_dir)
}
