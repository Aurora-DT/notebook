//! IPC 命令注册：note / notebook / config 三组（P1 数据层）。

pub mod config;
pub mod image;
pub mod note;
pub mod notebook;
pub mod state;
pub mod win;

use crate::banner;

/// 在 `tauri::Builder` 上注册全部命令。
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn invoke_handler() -> impl Fn(
    tauri::ipc::Invoke<tauri::Wry>,
) -> bool + Send + Sync + 'static {
    tauri::generate_handler![
        note::note_list,
        note::note_get,
        note::note_create,
        note::note_update,
        note::note_delete,
        notebook::notebook_list,
        notebook::notebook_get,
        notebook::notebook_create,
        notebook::notebook_update,
        notebook::notebook_delete,
        config::config_get,
        config::config_set,
        config::config_set_debounced,
        config::app_flush,
        config::app_exit,
        win::win_toggle_top,
        win::win_set_top,
        win::win_minimize,
        win::win_toggle_maximize,
        win::win_close,
        win::win_toggle_sidebar,
        win::win_open_note,
        win::win_close_note,
        banner::banner_expand,
        banner::banner_collapse,
        banner::banner_drag_start,
        banner::banner_drag_end,
        banner::banner_move,
        banner::banner_click,
        image::image_pick,
    ]
}