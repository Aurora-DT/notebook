//! 窗口命令组（对应 IPC.WIN_*，主窗自绘标题栏的按钮操作）。
//! 每个命令通过 `tauri::Window` 参数拿到调用窗口（等价 Electron BrowserWindow.fromWebContents(e.sender)）。

use super::state::AppState;
use serde_json::json;
use tauri::{Emitter, State, Window};

/// 最大化状态变更事件（主进程 → 渲染进程，boolean = 是否最大化）
pub const EVT_WIN_MAXIMIZE: &str = "win:maximize-state";

#[tauri::command]
pub fn win_toggle_top(window: Window) -> Result<bool, String> {
    let current = window.is_always_on_top().map_err(|e| e.to_string())?;
    let next = !current;
    window.set_always_on_top(next).map_err(|e| e.to_string())?;
    Ok(next)
}

#[tauri::command]
pub fn win_set_top(window: Window, value: bool) -> Result<bool, String> {
    window.set_always_on_top(value).map_err(|e| e.to_string())?;
    Ok(value)
}

#[tauri::command]
pub fn win_minimize(window: Window) -> Result<bool, String> {
    window.minimize().map_err(|e| e.to_string())?;
    Ok(true)
}

#[tauri::command]
pub fn win_toggle_maximize(window: Window) -> Result<bool, String> {
    let maximized = window.is_maximized().map_err(|e| e.to_string())?;
    let next = !maximized;
    if next {
        window.maximize().map_err(|e| e.to_string())?;
    } else {
        window.unmaximize().map_err(|e| e.to_string())?;
    }
    let _ = window.emit(EVT_WIN_MAXIMIZE, next);
    Ok(next)
}

#[tauri::command]
pub fn win_close(window: Window) -> Result<bool, String> {
    window.close().map_err(|e| e.to_string())?;
    Ok(true)
}

/// 翻转 config.sidebarCollapsed 并落盘（持久化），返回新值。
#[tauri::command]
pub async fn win_toggle_sidebar(
    window: Window,
    state: State<'_, AppState>,
) -> Result<bool, String> {
    let cfg = state.config.get_config().await;
    let next = !cfg.sidebar_collapsed;
    let _ = state.config.set_config(json!({ "sidebarCollapsed": next })).await;
    let _ = window.emit("win:toggle-sidebar", next);
    Ok(next)
}