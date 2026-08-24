//! 数据层：对应原 Electron `src/db/*` 的三个 JSON 存储 + 主进程逻辑
//! 文件名/结构与原磁盘数据完全一致 → 旧数据直接可读，无需迁移工具。

pub mod config;
pub mod debounce;
pub mod models;
pub mod notebook;
pub mod repository;
pub mod store;