//! 全局共享状态：三个数据层单例（由 tauri manage 注入命令）。

use crate::db::repository::NotesRepo;
use crate::db::notebook::NotebookRepo;
use crate::db::config::ConfigManager;
use crate::window_state::WindowState;
use std::sync::atomic::AtomicBool;
use std::sync::Arc;

pub struct AppState {
    pub notes: Arc<NotesRepo>,
    pub notebooks: Arc<NotebookRepo>,
    pub config: Arc<ConfigManager>,
    pub windows: Arc<WindowState>,
    /// 主窗口关闭流程是否已在退出到托盘/完全退出过程中（防止 app.exit 触发的
    /// 再次 CloseRequested 造成递归）。
    pub exiting_main: Arc<AtomicBool>,
}

pub const EVT_NOTE: &str = "note:broadcast";
pub const EVT_NOTEBOOK: &str = "notebook:broadcast";
pub const EVT_CONFIG: &str = "config:broadcast";