//! 窗口命令组（对应 IPC.WIN_*，主窗自绘标题栏的按钮操作）。
//! 每个命令通过 `tauri::Window` 参数拿到调用窗口（等价 Electron BrowserWindow.fromWebContents(e.sender)）。

use super::state::AppState;
use serde_json::json;
use std::sync::atomic::Ordering;
use tauri::{AppHandle, Emitter, State, Window};

/// 最大化状态变更事件（主进程 → 渲染进程，boolean = 是否最大化）
pub const EVT_WIN_MAXIMIZE: &str = "win:maximize-state";

/// 独立笔记窗口缺省尺寸（首次打开时的回退值）
const NOTE_WIN_DEFAULT_W: f64 = 420.0;
const NOTE_WIN_DEFAULT_H: f64 = 360.0;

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

/// 主窗口点击关闭（自绘标题栏 X / 系统菜单）：
/// 按 config.closeAction 决定——`tray` 隐藏到托盘，`quit` 先落盘再彻底退出。
/// 独立笔记窗口则放行 `window.close()`（渲染层 onCloseRequested 处理未保存确认）。
/// 全部在 Rust 侧决策，避免依赖渲染层 close-requested 往返（更稳定）。
#[tauri::command]
pub async fn win_close(
    app: AppHandle,
    window: Window,
    state: State<'_, AppState>,
) -> Result<bool, String> {
    if window.label() == "main" {
        let cfg = state.config.get_config().await;
        if cfg.close_action == "tray" {
            window.hide().map_err(|e| e.to_string())?;
        } else {
            // quit：先落盘笔记缓存，再彻底退出整个应用（含托盘/悬浮旗子）
            state.notes.flush().await;
            state.exiting_main.store(true, Ordering::Relaxed);
            app.exit(0);
        }
        return Ok(true);
    }
    // 独立笔记窗口：正常关闭（渲染层负责未保存确认）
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

/// 打开（或聚焦已存在的）独立笔记窗口。
/// 置顶状态取笔记自身的 pinned（每窗口独立），尺寸用回退缺省值。
#[tauri::command]
pub async fn win_open_note(
    app: AppHandle,
    state: State<'_, AppState>,
    note_id: String,
) -> Result<bool, String> {
    let pinned = state
        .notes
        .get_note(&note_id)
        .await
        .and_then(|n| n.pinned)
        .unwrap_or(false);
    state
        .windows
        .open_note_window(&app, &note_id, pinned, NOTE_WIN_DEFAULT_W, NOTE_WIN_DEFAULT_H)
        .map_err(|e| e.to_string())
}

/// 关闭某笔记的独立窗口（窗口经自绘标题栏或右键菜单关闭）。
#[tauri::command]
pub async fn win_close_note(
    app: AppHandle,
    state: State<'_, AppState>,
    note_id: String,
) -> Result<bool, String> {
    Ok(state.windows.close_note_window(&app, &note_id))
}