#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
      // 单实例锁：二次启动时唤起主窗口（对应 Electron requestSingleInstanceLock + second-instance）
      if let Some(win) = app.get_webview_window("main") {
        let _ = win.unminimize();
        let _ = win.show();
        let _ = win.set_focus();
      }
    }))
    .plugin(tauri_plugin_global_shortcut::Builder::new().build())
    .plugin(tauri_plugin_dialog::init())
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      init_state(app)?;
      // P5：系统托盘 + 全局快捷键
      let handle = app.handle().clone();
      let _ = system::setup_tray(&handle);
      let _ = system::register_global_shortcuts(&handle);
      // P4：启动时按配置同步悬浮旗子（showQuickNote）。
      // 注意：sync_banner 是 async 函数，必须 .await，否则 future 被丢弃、启动时根本不创建 banner。
      {
        let handle = app.handle().clone();
        tauri::async_runtime::spawn(async move {
          let cfg = handle.state::<AppState>().config.get_config().await;
          let _ = banner::sync_banner(&handle, &cfg).await;
        });
      }
      Ok(())
    })
    // 把窗口事件路由到窗口注册表：原生改动（双击标题栏、贴靠）导致的最大化/还原态翻转推送 `win:maximize-state`；
    // 窗口销毁时清理注册表（独立笔记窗口 label 均以 `note-` 为前缀）
    .on_window_event(|window, event| {
      let state = window.app_handle().state::<AppState>();
      // 主窗口的关闭请求（Alt+F4 / 系统菜单关闭，不含自绘 X——X 走 win_close 命令）：
      // 按 config.closeAction 决定收起托盘或完全退出。异步读配置，先 prevent_close 再决策。
      if window.label() == "main" && matches!(event, tauri::WindowEvent::CloseRequested { .. }) {
        if let tauri::WindowEvent::CloseRequested { api, .. } = event {
          // 已在完全退出流程（win_close quit 已置位）：放行原生关闭，避免递归
          if state.exiting_main.load(std::sync::atomic::Ordering::Relaxed) {
            return;
          }
          // 先阻止默认关闭，再异步按配置决定收起托盘或完全退出
          api.prevent_close();
          let app = window.app_handle().clone();
          let win = window.clone();
          let config = state.config.clone();
          let notes = state.notes.clone();
          let exiting = state.exiting_main.clone();
          tauri::async_runtime::spawn(async move {
            let cfg = config.get_config().await;
            if cfg.close_action == "tray" {
              let _ = win.hide();
            } else {
              notes.flush().await;
              exiting.store(true, std::sync::atomic::Ordering::Relaxed);
              app.exit(0);
            }
          });
          return;
        }
      }
      if matches!(event, tauri::WindowEvent::Destroyed) {
        state.windows.on_window_destroyed(window.label());
      } else {
        state.windows.handle_window_event(window, event);
      }
    })
    .invoke_handler(commands::invoke_handler())
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}

mod banner;
mod commands;
mod db;
mod system;
mod window_state;

use commands::state::AppState;
use tauri::Manager;

/// 测试用运行时：单线程 + 启用时间驱动，替代 `#[tokio::test]`（避免 tokio-macros 依赖）。
#[cfg(test)]
pub mod test_rt {
    pub fn run(fut: std::pin::Pin<Box<dyn std::future::Future<Output = ()> + Send>>) {
        let rt = tokio::runtime::Builder::new_current_thread()
            .enable_time()
            .build()
            .expect("build test runtime");
        rt.block_on(fut);
    }
    /// 把 async 闭包装箱为可运行的 future。
    pub fn run_async<F, Fut>(f: F)
    where
        F: FnOnce() -> Fut + 'static,
        Fut: std::future::Future<Output = ()> + Send + 'static,
    {
        run(Box::pin(f()));
    }
}

/// 初始化数据层单例（三文件与旧 Electron 磁盘数据同目录同名同构）。
/// 数据目录取 `app_config_dir`，与 Electron `userData` 等价位置。
fn init_state(app: &tauri::App) -> tauri::Result<()> {
  let dir = app.path().app_config_dir()?;
  std::fs::create_dir_all(&dir)?;

  let notes = db::repository::NotesRepo::open(dir.join("notes.json"));
  let notebooks = db::notebook::NotebookRepo::open(dir.join("notebooks.json"));
  let config = db::config::ConfigManager::open(dir.join("config.json"));

  // 窗口注册表：注册主窗口（label="main"），主窗由 tauri.conf.json 的 windows 创建
  let windows = window_state::WindowState::default();
  windows.register_main("main");

  app.manage(AppState {
    notes,
    notebooks,
    config,
    windows: std::sync::Arc::new(windows),
    exiting_main: std::sync::Arc::new(std::sync::atomic::AtomicBool::new(false)),
  });
  Ok(())
}
