//! 窗口注册表（对应原 Electron `window-manager.ts`）。
//! - 维护主窗口（label="main"）与独立笔记窗口（label=`note-{noteId}`）的关系
//! - 提供按笔记 ID 打开/聚焦/关闭独立笔记窗口
//! - 跟踪各窗口最大化状态，供原生改动（贴靠、双击标题栏等）对账推送

use std::collections::HashMap;
use std::sync::Mutex;

use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindowBuilder};

use crate::commands::win::EVT_WIN_MAXIMIZE;

/// 独立笔记窗口 label 前缀
const NOTE_LABEL_PREFIX: &str = "note-";

pub fn note_label(note_id: &str) -> String {
    format!("{NOTE_LABEL_PREFIX}{note_id}")
}

#[derive(Default)]
pub struct WindowState {
    /// 打开的独立笔记窗口：noteId -> WebviewWindow label
    note_windows: Mutex<HashMap<String, String>>,
    /// 各窗口最近一次已知最大化状态：label -> is_maximized。
    /// 用于在原生改动（贴靠/双击）时只在状态翻转后推送一次。
    maximized: Mutex<HashMap<String, bool>>,
}

impl WindowState {
    /// 注册主窗口（启动时调用）。
    pub fn register_main(&self, label: &str) {
        self.maximized.lock().unwrap().insert(label.to_string(), false);
    }

    /// 按笔记 ID 聚焦已打开的独立窗口；已存在则还原并聚焦。
    pub fn focus_note_window(&self, app: &AppHandle, note_id: &str) -> bool {
        let label = {
            let map = self.note_windows.lock().unwrap();
            map.get(note_id).cloned()
        };
        let Some(label) = label else { return false };
        if let Some(win) = app.get_webview_window(&label) {
            let _ = win.unminimize();
            let _ = win.set_focus();
            return true;
        }
        // 窗口已被外部销毁，清理注册表
        self.note_windows.lock().unwrap().remove(note_id);
        false
    }

    /// 打开或聚焦一个独立笔记窗口。
    /// `pinned` 为该笔记的置顶状态（每个窗口相互独立，不随全局配置）。
    pub fn open_note_window(
        &self,
        app: &AppHandle,
        note_id: &str,
        pinned: bool,
        width: f64,
        height: f64,
    ) -> tauri::Result<bool> {
        if self.focus_note_window(app, note_id) {
            return Ok(true);
        }

        let label = note_label(note_id);
        // 数据用初始化脚本注入 hash 路由（与 Electron 的 additionalArguments + hash 等价）
        let init_script = format!("window.location.hash = '/note/{note_id}';");

        let win = WebviewWindowBuilder::new(
            app,
            label.clone(),
            WebviewUrl::App("index.html".into()),
        )
        .title("笔记窗口")
        .inner_size(width, height)
        .min_inner_size(140.0, 80.0)
        .decorations(false)
        .maximizable(true)
        .initialization_script(init_script)
        .build()?;

        // 按笔记自身置顶状态设置
        let _ = win.set_always_on_top(pinned);

        self.note_windows
            .lock()
            .unwrap()
            .insert(note_id.to_string(), label.clone());
        self.maximized
            .lock()
            .unwrap()
            .insert(label, false);
        Ok(true)
    }

    /// 关闭某笔记的独立窗口。
    pub fn close_note_window(&self, app: &AppHandle, note_id: &str) -> bool {
        let label = {
            let mut map = self.note_windows.lock().unwrap();
            map.remove(note_id)
        };
        if let Some(label) = label {
            if let Some(win) = app.get_webview_window(&label) {
                let _ = win.close();
                return true;
            }
        }
        false
    }

    /// 窗口被销毁时的清理（移除注册表条目）。
    pub fn on_window_destroyed(&self, label: &str) {
        self.note_windows
            .lock()
            .unwrap()
            .remove_entry(label.strip_prefix(NOTE_LABEL_PREFIX).unwrap_or(label));
        self.maximized.lock().unwrap().remove(label);
    }

    /// 处理窗口事件：Main 与 note 窗口遇到最大化/还原（含贴靠、双击）时，
    /// 若状态翻转则向该窗口推送 `win:maximize-state`。
    pub fn handle_window_event(&self, window: &tauri::Window, event: &tauri::WindowEvent) {
        if let tauri::WindowEvent::Resized(_) = event {
            let label = window.label().to_string();
            if let Ok(maximized) = window.is_maximized() {
                let mut map = self.maximized.lock().unwrap();
                let prev = map.get(&label).copied().unwrap_or(false);
                if prev != maximized {
                    map.insert(label.clone(), maximized);
                    let _ = window.emit(EVT_WIN_MAXIMIZE, maximized);
                }
            }
        }
    }
}