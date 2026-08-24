#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }
      init_state(app)?;
      Ok(())
    })
    .invoke_handler(commands::invoke_handler())
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}

mod commands;
mod db;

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

  app.manage(AppState { notes, notebooks, config });
  Ok(())
}
