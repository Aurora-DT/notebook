//! 系统级能力（P5）：系统托盘 + 全局快捷键 + 托盘/快捷键共用的「新建速记」逻辑。
//! - 托盘：显示主窗口 / 新建临时笔记 / 全部收起 / 退出
//! - 全局快捷键：Ctrl+Shift+N 唤起/隐藏主窗；Ctrl+Shift+T 新建临时笔记

use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{AppHandle, Emitter, Manager, Runtime};

use crate::commands::state::{AppState, EVT_NOTE};
use crate::db::models::NoteChangePayload;

/// 托盘 label：唯一标识，避免重复创建
const TRAY_ID: &str = "main-tray";

/// 在 setup 中创建系统托盘（Windows 任务栏右侧）。
pub fn setup_tray<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<()> {
    let show_main = |app: &AppHandle<R>| {
        if let Some(win) = app.get_webview_window("main") {
            let _ = win.unminimize();
            let _ = win.show();
            let _ = win.set_focus();
        }
    };

    let menu = Menu::with_items(
        app,
        &[
            &MenuItem::with_id(app, "tray-show", "显示主窗口", true, None::<&str>)?,
            &MenuItem::with_id(app, "tray-quick-note", "新建临时笔记", true, None::<&str>)?,
            &PredefinedMenuItem::separator(app)?,
            &MenuItem::with_id(app, "tray-hide-all", "全部收起", true, None::<&str>)?,
            &PredefinedMenuItem::separator(app)?,
            &MenuItem::with_id(app, "tray-quit", "退出", true, None::<&str>)?,
        ],
    )?;

    let icon = app
        .default_window_icon()
        .cloned()
        .ok_or(tauri::Error::WindowNotFound)?;

    let _tray = TrayIconBuilder::with_id(TRAY_ID)
        .icon(icon)
        .tooltip("桌面记事本")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(move |app, event| match event.id.as_ref() {
            "tray-show" => show_main(app),
            "tray-quick-note" => {
                let _ = spawn_quick_note(app);
                show_main(app);
            }
            "tray-hide-all" => hide_all(app),
            "tray-quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(move |tray, event| {
            // 左键单击：始终显示并聚焦主窗口（幂等）。
            // 注意不能用 toggle_main_window：Windows 上单次点击可能触发多次 Click 事件，
            // 会导致「出现又立刻消失」的翻转闪屏。
            if let tauri::tray::TrayIconEvent::Click { .. } = event {
                let app = tray.app_handle();
                show_main(app);
            }
        })
        .build(app)?;

    Ok(())
}

/// 隐藏所有已知窗口（独立笔记窗 + 主窗）。
fn hide_all<R: Runtime>(app: &AppHandle<R>) {
    for win in app.webview_windows().values() {
        let _ = win.hide();
    }
}

/// 新建一条笔记并广播 `note:broadcast`（等价 Electron createNote + 广播）。
/// 建笔记是异步落盘，用 Tauri 全局 async runtime 阻塞等待结果。
fn spawn_quick_note<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<()> {
    let app = app.clone();
    crate::db::debounce::spawn_background(async move {
        let state = app.state::<AppState>();
        let note = state.notes.create_note(&Default::default()).await;
        let _ = app.emit(EVT_NOTE, NoteChangePayload::create(note));
    });
    Ok(())
}

/// 唤起 / 隐藏主窗口（Ctrl+Shift+N / 托盘左键）：可见且聚焦时隐藏，否则显示并聚焦。
fn toggle_main_window<R: Runtime>(app: &AppHandle<R>) {
    let Some(win) = app.get_webview_window("main") else { return };
    if let (Ok(visible), Ok(focused)) = (win.is_visible(), win.is_focused()) {
        if visible && focused {
            let _ = win.hide();
        } else {
            if visible {
                let _ = win.unminimize();
            }
            let _ = win.show();
            let _ = win.set_focus();
        }
    }
}

/// 注册全局快捷键：Ctrl+Shift+N / Ctrl+Shift+T。
/// 需在 `.plugin(global_shortcut::Builder::new().build())` 之后调用 register 才生效。
pub fn register_global_shortcuts<R: Runtime>(
    app: &AppHandle<R>,
) -> Result<(), Box<dyn std::error::Error>> {
    use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

    let ctrl_shift_n = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::KeyN);
    let ctrl_shift_t = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::KeyT);

    app.global_shortcut()
        .on_shortcut(ctrl_shift_n.clone(), move |app, _shortcut, event| {
            if matches!(event.state(), ShortcutState::Pressed) {
                toggle_main_window(app);
            }
        })?;

    app.global_shortcut()
        .on_shortcut(ctrl_shift_t.clone(), move |app, _shortcut, event| {
            if matches!(event.state(), ShortcutState::Pressed) {
                let _ = spawn_quick_note(app);
                if let Some(win) = app.get_webview_window("main") {
                    let _ = win.unminimize();
                    let _ = win.show();
                    let _ = win.set_focus();
                }
            }
        })?;

    Ok(())
}