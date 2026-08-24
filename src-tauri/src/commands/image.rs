//! 图片选择命令（对应 IPC.IMAGE_PICK）。
//! 弹出系统文件对话框选择图片，读取为 base64 dataURL（语义等价 Electron 实现）。

use base64::Engine;
use serde_json::json;
use tauri_plugin_dialog::DialogExt;

/// 打开系统文件选择对话框，返回 `{ dataUrl, name }`；取消或读取失败返回 `null`。
#[tauri::command]
pub fn image_pick(app: tauri::AppHandle) -> Result<Option<serde_json::Value>, String> {
    let file_path = app
        .dialog()
        .file()
        .add_filter(
            "图片",
            &["png", "jpg", "jpeg", "gif", "webp", "bmp", "ico"],
        )
        .blocking_pick_file();

    let Some(file_path) = file_path else {
        // 用户取消
        return Ok(None);
    };
    let path = file_path.into_path().map_err(|e| e.to_string())?;
    let name = path
        .file_name()
        .map(|s| s.to_string_lossy().into_owned())
        .unwrap_or_default();

    let buf = std::fs::read(&path).map_err(|e| e.to_string())?;

    // 按扩展名推断 MIME（与 Electron 版 mimeMap 一致）
    let ext = name
        .rsplit('.')
        .next()
        .map(|s| s.to_lowercase())
        .unwrap_or_default();
    let mime = match ext.as_str() {
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "bmp" => "image/bmp",
        "ico" => "image/x-icon",
        _ => "image/png",
    };
    let data_url = format!(
        "data:{mime};base64,{}",
        base64::engine::general_purpose::STANDARD.encode(&buf)
    );

    Ok(Some(json!({ "dataUrl": data_url, "name": name })))
}