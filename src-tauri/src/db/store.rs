//! 简易 JSON 文件存储（对应原 Electron `src/db/store.ts`）
//! - 读：文件不存在或损坏 → 返回默认数据
//! - 写：原子写入（tmp + rename）+ 格式化 JSON

use serde::Serialize;
use std::path::Path;

/// 原子写入：先写唯一临时文件再 rename，避免并发/中断导致半截文件。
/// `data_root` 需已存在（由上层确保 / 递归创建）。
pub async fn write_json<T: Serialize>(full: &Path, data: &T) -> std::io::Result<()> {
    // 唯一 tmp 文件名：避免并发写入时 rename 冲突
    let tmp = full.with_extension(format!(
        "json.{}.{}.tmp",
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or_default(),
        rand_suffix()
    ));
    let text = serde_json::to_string_pretty(data).map_err(|e| {
        std::io::Error::new(std::io::ErrorKind::InvalidData, e.to_string())
    })?;
    tokio::fs::write(&tmp, text).await?;
    tokio::fs::rename(&tmp, full).await?;
    Ok(())
}

/// 读取 JSON；文件不存在或解析失败时返回 `fallback`。
pub async fn read_json<T, F>(full: &Path, fallback: F) -> T
where
    T: serde::de::DeserializeOwned,
    F: FnOnce() -> T,
{
    let text = match tokio::fs::read_to_string(full).await {
        Ok(t) => t,
        Err(_) => return fallback(), // 不存在
    };
    match serde_json::from_str(&text) {
        Ok(v) => v,
        Err(e) => {
            log::error!("[store] read failed: {} : {}", full.display(), e);
            fallback()
        }
    }
}

fn rand_suffix() -> String {
    use std::time::{SystemTime, UNIX_EPOCH};
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.subsec_nanos())
        .unwrap_or_default();
    // 简易伪随机（进程内足够）
    let mut x = nanos ^ (nanos << 13);
    x ^= x >> 7;
    x ^= x << 17;
    format!("{:08x}", x)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::test_rt;

    #[test]
    fn read_missing_returns_fallback() {
        test_rt::run_async(|| async move {
            let dir = std::env::temp_dir().join(format!("store_test_{}", rand_suffix()));
            tokio::fs::create_dir_all(&dir).await.unwrap();
            let path = dir.join("missing.json");

            let v: serde_json::Value = read_json(&path, || serde_json::json!({"a": 1})).await;
            assert_eq!(v["a"], 1);

            tokio::fs::remove_dir_all(&dir).await.ok();
        });
    }

    #[test]
    fn read_corrupt_returns_fallback() {
        test_rt::run_async(|| async move {
            let dir = std::env::temp_dir().join(format!("store_test_{}", rand_suffix()));
            tokio::fs::create_dir_all(&dir).await.unwrap();
            let path = dir.join("bad.json");
            tokio::fs::write(&path, "{ not json !!!").await.unwrap();

            let v: serde_json::Value = read_json(&path, || serde_json::json!({"a": 1})).await;
            assert_eq!(v["a"], 1);

            tokio::fs::remove_dir_all(&dir).await.ok();
        });
    }

    #[test]
    fn write_then_read_roundtrip() {
        test_rt::run_async(|| async move {
            let dir = std::env::temp_dir().join(format!("store_test_{}", rand_suffix()));
            tokio::fs::create_dir_all(&dir).await.unwrap();
            let path = dir.join("data.json");

            write_json(&path, &serde_json::json!({"k": "v", "n": 42})).await.unwrap();

            let text = tokio::fs::read_to_string(&path).await.unwrap();
            assert!(text.contains("\n"), "应写入格式化 JSON");
            let v: serde_json::Value = serde_json::from_str(&text).unwrap();
            assert_eq!(v["n"], 42);

            tokio::fs::remove_dir_all(&dir).await.ok();
        });
    }

    #[test]
    fn write_creates_no_temp_leftover() {
        test_rt::run_async(|| async move {
            let dir = std::env::temp_dir().join(format!("store_test_{}", rand_suffix()));
            tokio::fs::create_dir_all(&dir).await.unwrap();
            let path = dir.join("data.json");
            write_json(&path, &serde_json::json!({"x": 1})).await.unwrap();

            let mut entries = tokio::fs::read_dir(&dir).await.unwrap();
            let mut count = 0;
            while entries.next_entry().await.unwrap().is_some() {
                count += 1;
            }
            assert_eq!(count, 1, "写入后只应剩 data.json，tmp 已被 rename");

            tokio::fs::remove_dir_all(&dir).await.ok();
        });
    }
}