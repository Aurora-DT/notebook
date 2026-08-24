//! 全局共享状态：三个数据层单例（由 tauri manage 注入命令）。

use crate::db::repository::NotesRepo;
use crate::db::notebook::NotebookRepo;
use crate::db::config::ConfigManager;
use crate::window_state::WindowState;
use std::sync::Arc;

pub struct AppState {
    pub notes: Arc<NotesRepo>,
    pub notebooks: Arc<NotebookRepo>,
    pub config: Arc<ConfigManager>,
    pub windows: Arc<WindowState>,
}

pub const EVT_NOTE: &str = "note:broadcast";
pub const EVT_NOTEBOOK: &str = "notebook:broadcast";
pub const EVT_CONFIG: &str = "config:broadcast";