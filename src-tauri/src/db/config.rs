//! 应用配置管理器（对应原 Electron `src/db/config.ts`）
//! - 主进程唯一持有配置 truth：读盘 → resolveConfig（校验+补默认+迁移） → cache
//! - get 懒加载；set 立即落盘；set_debounced（300ms 防抖合并）等待落盘后返回
//! - 版本迁移 + 校验规则复刻 TS schema.ts，双端保持同步

use super::debounce;
use super::models::{AppConfig, CONFIG_VERSION};
use super::store::{read_json, write_json};
use serde_json::{Map, Value};
use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::{Mutex, Notify, watch};

const DEBOUNCE_MS: u64 = 300;

struct ConfigInner {
    cfg: AppConfig,
    /// 防抖期间已合并、待落盘的完整配置
    pending: Option<AppConfig>,
    /// 已完成落盘的轮次号（每次 flush 自增）
    seq: u64,
    loaded: bool,
}

pub struct ConfigManager {
    path: PathBuf,
    inner: Mutex<ConfigInner>,
    notify: Notify,
    flushed: watch::Sender<(u64, AppConfig)>,
}

impl ConfigManager {
    /// 打开配置管理并启动后台防抖落盘循环。
    pub fn open(path: PathBuf) -> Arc<Self> {
        let (tx, _rx) = watch::channel((0u64, AppConfig::default()));
        let mgr = Arc::new(Self {
            path,
            inner: Mutex::new(ConfigInner {
                cfg: AppConfig::default(),
                pending: None,
                seq: 0,
                loaded: false,
            }),
            notify: Notify::new(),
            flushed: tx,
        });
        {
            let me = mgr.clone();
            debounce::spawn_background(async move { me.writer_loop().await });
        }
        mgr
    }

    async fn load_once(&self) -> AppConfig {
        let mut guard = self.inner.lock().await;
        if guard.loaded {
            return guard.cfg.clone();
        }
        let raw = read_json(&self.path, || Value::Object(Map::new())).await;
        let cfg = resolve_config(raw);
        guard.cfg = cfg.clone();
        guard.loaded = true;
        drop(guard);
        cfg
    }

    pub async fn get_config(&self) -> AppConfig {
        self.load_once().await
    }

    /// 立即写入并落盘。`patch` 为渲染层传入的扁平 Partial<AppConfig>（浅合并覆盖）。
    pub async fn set_config(&self, patch: Value) -> AppConfig {
        let cfg = {
            let mut guard = self.inner.lock().await;
            debug_assert!(guard.loaded);
            let base = serde_json::to_value(&guard.cfg).expect("cfg to json");
            let cfg = resolve_config(overlay(base, &patch));
            guard.cfg = cfg.clone();
            cfg
        };
        self.write_cfg(&cfg).await;
        cfg
    }

    /// 防抖写入：多次 set_debounced 合并为一次 300ms 静默期后的落盘；
    /// 返回的是最终合并落盘后的配置。
    pub async fn set_config_debounced(&self, patch: Value) -> AppConfig {
        let target_seq = {
            let mut guard = self.inner.lock().await;
            debug_assert!(guard.loaded);
            // 基于当前 pending（防抖未落盘部分）叠加
            let base_value = match &guard.pending {
                Some(p) => serde_json::to_value(p).expect("cfg to json"),
                None => serde_json::to_value(&guard.cfg).expect("cfg to json"),
            };
            let cfg = resolve_config(overlay(base_value, &patch));
            guard.pending = Some(cfg.clone());
            guard.cfg = cfg.clone();
            guard.seq
        };
        self.notify.notify_one();
        // 等待下一次该 patch 对应的落盘
        let mut rx = self.flushed.subscribe();
        loop {
            rx.changed().await.ok();
            let (seq, cfg) = rx.borrow().clone();
            if seq > target_seq {
                return cfg;
            }
        }
    }

    async fn write_cfg(&self, cfg: &AppConfig) {
        if let Err(e) = write_json(&self.path, cfg).await {
            log::error!("[config] persist failed: {} : {}", self.path.display(), e);
        }
    }

    async fn writer_loop(&self) {
        loop {
            debounce::wait_quiet(&self.notify, Duration::from_millis(DEBOUNCE_MS)).await;
            let (seq, cfg) = {
                let mut guard = self.inner.lock().await;
                if let Some(p) = guard.pending.take() {
                    guard.cfg = p.clone();
                    guard.seq += 1;
                    (guard.seq, p)
                } else {
                    (guard.seq, guard.cfg.clone())
                }
            };
            self.write_cfg(&cfg).await;
            let _ = self.flushed.send((seq, cfg));
        }
    }
}

/// 浅合并：把 `patch` 的对象键覆盖到 `base` 之上（顶层替换，等价 TS `{...a,...b}`）。
fn overlay(mut base: Value, patch: &Value) -> Value {
    if let (Value::Object(b), Value::Object(p)) = (&mut base, patch) {
        for (k, v) in p.iter() {
            b.insert(k.clone(), v.clone());
        }
    }
    base
}

/// 复刻 TS `resolveConfig`：migrateConfig → 丢弃未知字段 + 缺省补默认（serde 完成）→ normalize 校验。
fn resolve_config(raw: Value) -> AppConfig {
    let migrated = migrate_config(raw);
    let mut cfg: AppConfig = serde_json::from_value(migrated).unwrap_or_default();
    cfg.normalize();
    cfg
}

/// 复刻 TS `migrateConfig`：逐级迁移到 CONFIG_VERSION（当前仅 v2 删除 sidebarView），
/// 并回写 version。无对应迁移步骤时直接终止（等同 TS 的 find 不到就 break）。
fn migrate_config(raw: Value) -> Value {
    let mut obj = match raw {
        Value::Object(m) => m,
        _ => Map::new(),
    };
    let version = obj.get("version").and_then(Value::as_u64).unwrap_or(0);
    let mut ver = version;
    while ver < CONFIG_VERSION as u64 {
        // 仅当存在 `toVersion == ver+1` 的迁移步骤才执行
        match ver + 1 {
            2 => {
                obj.remove("sidebarView");
                ver = 2;
            }
            _ => break,
        }
    }
    obj.insert("version".into(), Value::from(CONFIG_VERSION));
    Value::Object(obj)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::test_rt;

    fn tmp_suffix() -> String {
        use std::sync::atomic::{AtomicU32, Ordering};
        static C: AtomicU32 = AtomicU32::new(0);
        format!(
            "{:x}{}",
            std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos(),
            C.fetch_add(1, Ordering::Relaxed)
        )
    }

    fn tmp_path(name: &str) -> PathBuf {
        std::env::temp_dir().join(format!("config_test_{}", tmp_suffix())).join(name)
    }

    #[test]
    fn get_returns_defaults_when_missing() {
        test_rt::run_async(|| async move {
            let path = tmp_path("defaults");
            tokio::fs::create_dir_all(path.parent().unwrap()).await.unwrap();
            let mgr = ConfigManager::open(path.clone());
            let cfg = mgr.get_config().await;
            assert_eq!(cfg.version, CONFIG_VERSION);
            assert_eq!(cfg.theme, "system");
            assert_eq!(cfg.palette, "warm");
            assert_eq!(cfg.auto_save_delay, 2000);
            assert_eq!(cfg.sidebar_width, 220);
            assert_eq!(cfg.window_bounds, None);
            tokio::fs::remove_dir_all(path.parent().unwrap()).await.ok();
        });
    }

    #[test]
    fn set_persists_immediately() {
        test_rt::run_async(|| async move {
            let path = tmp_path("set");
            tokio::fs::create_dir_all(path.parent().unwrap()).await.unwrap();
            let mgr = ConfigManager::open(path.clone());
            let _ = mgr.get_config().await;

            let cfg = mgr
                .set_config(serde_json::json!({"theme": "dark", "sidebarWidth": 260}))
                .await;
            assert_eq!(cfg.theme, "dark");
            assert_eq!(cfg.sidebar_width, 260);

            let text = tokio::fs::read_to_string(&path).await.unwrap();
            assert!(text.contains("\"dark\""));
            assert!(text.contains("\"sidebarWidth\": 260"));
            tokio::fs::remove_dir_all(path.parent().unwrap()).await.ok();
        });
    }

    #[test]
    fn migrate_v1_removes_sidebar_view_and_sets_version() {
        let old = serde_json::json!({
            "version": 1,
            "sidebarView": "notes",
            "theme": "light"
        });
        let cfg = resolve_config(old);
        assert_eq!(cfg.version, CONFIG_VERSION);
        assert_eq!(cfg.theme, "light");
        // sidebarView 已被丢弃
        let s = serde_json::to_string(&cfg).unwrap();
        assert!(!s.contains("sidebarView"));
        // version 0 态（无迁移步骤触达）也应回写版本
        let cfg0 = resolve_config(serde_json::json!({"version": 0}));
        assert_eq!(cfg0.version, CONFIG_VERSION);
    }

    #[test]
    fn debounced_set_coalesces_and_persists() {
        test_rt::run_async(|| async move {
            let path = tmp_path("deb");
            tokio::fs::create_dir_all(path.parent().unwrap()).await.unwrap();
            let mgr = ConfigManager::open(path.clone());
            let _ = mgr.get_config().await;

            let a = mgr
                .set_config_debounced(serde_json::json!({"sidebarWidth": 140}))
                .await;
            let b = mgr
                .set_config_debounced(serde_json::json!({"autoSaveDelay": 5000}))
                .await;
            // 两次合并，返回为最终合并配置
            assert_eq!(a.sidebar_width, 140);
            assert_eq!(b.auto_save_delay, 5000);
            assert_eq!(b.sidebar_width, 140);

            let text = tokio::fs::read_to_string(&path).await.unwrap();
            assert!(text.contains("\"sidebarWidth\": 140"));
            assert!(text.contains("\"autoSaveDelay\": 5000"));
            tokio::fs::remove_dir_all(path.parent().unwrap()).await.ok();
        });
    }

    #[test]
    fn invalid_enum_and_out_of_range_fixed_on_set() {
        test_rt::run_async(|| async move {
            let path = tmp_path("validate");
            tokio::fs::create_dir_all(path.parent().unwrap()).await.unwrap();
            let mgr = ConfigManager::open(path.clone());
            let _ = mgr.get_config().await;
            let cfg = mgr
                .set_config(serde_json::json!({"palette": "hotpink", "fontSize": 999}))
                .await;
            assert_eq!(cfg.palette, "warm", "非法枚举回退默认");
            assert_eq!(cfg.font_size, 28, "字号裁剪到上限");
            tokio::fs::remove_dir_all(path.parent().unwrap()).await.ok();
        });
    }
}