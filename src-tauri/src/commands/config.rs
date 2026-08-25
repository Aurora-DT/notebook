//! 配置命令组（对应 IPC.CONFIG_*）。写成功后广播 `config:broadcast`（全窗口）。

use super::state::{AppState, EVT_CONFIG};
use crate::db::models::AppConfig;
use serde_json::Value;
use tauri::{AppHandle, Emitter, State};

#[tauri::command]
pub async fn config_get(state: State<'_, AppState>) -> Result<AppConfig, String> {
    Ok(state.config.get_config().await)
}

/// 立即写入并广播。`patch` 为扁平 Partial<AppConfig> 对象。
#[tauri::command]
pub async fn config_set(
    app: AppHandle,
    state: State<'_, AppState>,
    patch: Value,
) -> Result<AppConfig, String> {
    let cfg = state.config.set_config(patch).await;
    let _ = app.emit(EVT_CONFIG, cfg.clone());
    // 速记入口（悬浮旗子）开关即时生效
    let _ = crate::banner::sync_banner(&app, &cfg).await;
    Ok(cfg)
}

/// 高频字段（如 sidebarWidth）防抖落盘后广播。
#[tauri::command]
pub async fn config_set_debounced(
    app: AppHandle,
    state: State<'_, AppState>,
    patch: Value,
) -> Result<AppConfig, String> {
    let cfg = state.config.set_config_debounced(patch).await;
    let _ = app.emit(EVT_CONFIG, cfg.clone());
    // 速记入口（悬浮旗子）开关即时生效
    let _ = crate::banner::sync_banner(&app, &cfg).await;
    Ok(cfg)
}

/// 强制落盘笔记缓存（对应 app:flush / Ctrl+S）。
#[tauri::command]
pub async fn app_flush(state: State<'_, AppState>) -> Result<bool, String> {
    state.notes.flush().await;
    Ok(true)
}

/// 完全退出整个应用（closeAction=quit 时点击主窗口关闭按钮）。
/// 不能只销毁主窗口，否则悬浮旗子/托盘会让进程驻留且 main 句柄失效。
#[tauri::command]
pub fn app_exit(app: AppHandle) -> Result<bool, String> {
    app.exit(0);
    Ok(true)
}