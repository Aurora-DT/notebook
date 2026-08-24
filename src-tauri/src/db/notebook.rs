//! 笔记本仓库（对应原 `src/db/notebook-repository.ts`）
//! 数据文件：notebooks.json；所有写操作为立即落盘，无防抖。

use super::models::{Notebook, NotebookCreate, NotebookPatch};
use super::store::{read_json, write_json};
use std::path::PathBuf;
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use tokio::sync::Mutex;

/// 首次启动创建的初始笔记本 ID（仅用于旧数据迁移，无特殊保护）
pub const INITIAL_NOTEBOOK_ID: &str = "default-notebook";

#[derive(Default, Clone, serde::Serialize, serde::Deserialize)]
struct NotebooksData {
    notebooks: Vec<Notebook>,
}

pub struct NotebookRepo {
    path: PathBuf,
    inner: Mutex<NotebooksData>,
    loaded: AtomicBool,
}

impl NotebookRepo {
    /// 打开（或首次创建）笔记本存储。懒加载缓存，首次调用任一方法时读盘。
    pub fn open(path: PathBuf) -> Arc<Self> {
        Arc::new(Self { path, inner: Mutex::new(NotebooksData::default()), loaded: AtomicBool::new(false) })
    }

    async fn load(&self) -> Vec<Notebook> {
        let mut guard = self.inner.lock().await;
        if self.loaded.load(Ordering::Relaxed) {
            return guard.notebooks.clone();
        }
        let mut data = read_json(&self.path, || NotebooksData { notebooks: Vec::new() }).await;
        let need_write = data.notebooks.is_empty();
        if need_write {
            // 首次启动：创建一个初始笔记本
            let now = now_ms();
            data.notebooks.push(Notebook {
                id: INITIAL_NOTEBOOK_ID.to_string(),
                name: "默认笔记本".to_string(),
                created_at: now,
                updated_at: now,
            });
        }
        let out = data.notebooks.clone();
        *guard = data;
        self.loaded.store(true, Ordering::Relaxed);
        drop(guard);
        if need_write {
            self.write_now().await;
        }
        out
    }

    async fn write_now(&self) {
        let data = self.inner.lock().await.clone();
        if let Err(e) = write_json(&self.path, &data).await {
            log::error!("[notebook] persist failed: {} : {}", self.path.display(), e);
        }
    }

    /// 列出全部笔记本（按创建时间正序）
    pub async fn list_notebooks(&self) -> Vec<Notebook> {
        let mut notebooks = self.load().await;
        notebooks.sort_by_key(|n| n.created_at);
        notebooks
    }

    pub async fn get_notebook(&self, id: &str) -> Option<Notebook> {
        self.load().await.into_iter().find(|n| n.id == id)
    }

    pub async fn create_notebook(&self, partial: &NotebookCreate) -> Notebook {
        let now = now_ms();
        let nb = Notebook {
            id: super::models::gen_id(),
            name: partial.name.clone().filter(|s| !s.is_empty()).unwrap_or_else(|| "新笔记本".into()),
            created_at: now,
            updated_at: now,
        };
        self.append(nb.clone()).await;
        nb
    }

    async fn append(&self, nb: Notebook) {
        let _ = self.load().await;
        let mut guard = self.inner.lock().await;
        guard.notebooks.push(nb.clone());
        drop(guard);
        self.write_now().await;
    }

    pub async fn update_notebook(&self, id: &str, patch: &NotebookPatch) -> Option<Notebook> {
        let _ = self.load().await;
        let mut guard = self.inner.lock().await;
        let idx = guard.notebooks.iter().position(|n| n.id == id)?;
        let next = {
            let cur = &mut guard.notebooks[idx];
            if let Some(name) = &patch.name {
                cur.name = name.clone();
            }
            cur.updated_at = now_ms();
            cur.clone()
        };
        drop(guard);
        self.write_now().await;
        Some(next)
    }

    pub async fn delete_notebook(&self, id: &str) -> bool {
        let _ = self.load().await;
        let mut guard = self.inner.lock().await;
        let before = guard.notebooks.len();
        guard.notebooks.retain(|n| n.id != id);
        let removed = guard.notebooks.len() != before;
        drop(guard);
        if removed {
            self.write_now().await;
        }
        removed
    }
}

fn now_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::test_rt;

    fn tmp_path(name: &str) -> PathBuf {
        std::env::temp_dir()
            .join("notebook_repo_test")
            .join(format!("{}_{}", name, super_tmp_suffix()))
    }

    fn super_tmp_suffix() -> String {
        use std::time::{SystemTime, UNIX_EPOCH};
        format!(
            "{:x}{:x}",
            SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos(),
            super_test_counter()
        )
    }

    fn super_test_counter() -> u32 {
        use std::sync::atomic::{AtomicU32, Ordering};
        static C: AtomicU32 = AtomicU32::new(0);
        C.fetch_add(1, Ordering::Relaxed)
    }

    #[test]
    fn first_run_creates_default_notebook() {
        test_rt::run_async(|| async move {
            let path = tmp_path("first");
            tokio::fs::create_dir_all(path.parent().unwrap()).await.unwrap();
            let repo = NotebookRepo::open(path.clone());

            let list = repo.list_notebooks().await;
            assert_eq!(list.len(), 1);
            assert_eq!(list[0].id, "default-notebook");
            assert_eq!(list[0].name, "默认笔记本");
            // 落盘确认
            let text = tokio::fs::read_to_string(&path).await.unwrap();
            assert!(text.contains("default-notebook"));

            tokio::fs::remove_dir_all(path.parent().unwrap()).await.ok();
        });
    }

    #[test]
    fn read_existing_old_library() {
        test_rt::run_async(|| async move {
            let dir = std::env::temp_dir().join(format!("notebook_repo_read_{}", super_tmp_suffix()));
            tokio::fs::create_dir_all(&dir).await.unwrap();
            let path = dir.join("notebooks.json");
            // 模拟旧库（含非默认笔记本）
            let old = serde_json::json!({
                "notebooks": [
                    {"id": "nb1", "name": "工作", "createdAt": 100, "updatedAt": 100},
                    {"id": "default-notebook", "name": "默认笔记本", "createdAt": 50, "updatedAt": 50}
                ]
            });
            tokio::fs::write(&path, serde_json::to_string(&old).unwrap()).await.unwrap();

            let repo = NotebookRepo::open(path.clone());
            let list = repo.list_notebooks().await;
            assert_eq!(list.len(), 2, "旧库应直接可读，不产生新默认笔记本");
            assert_eq!(list[0].id, "default-notebook", "按创建时间正序，default 应排最前");
            assert_eq!(list[1].id, "nb1");

            tokio::fs::remove_dir_all(&dir).await.ok();
        });
    }

    #[test]
    fn crud_works() {
        test_rt::run_async(|| async move {
            let path = tmp_path("crud");
            tokio::fs::create_dir_all(path.parent().unwrap()).await.unwrap();
            let repo = NotebookRepo::open(path.clone());

            let nb = repo.create_notebook(&NotebookCreate { name: Some("项目".into()) }).await;
            assert_eq!(nb.name, "项目");
            assert_ne!(nb.id, "default-notebook");

            let got = repo.get_notebook(&nb.id).await.unwrap();
            assert_eq!(got.name, "项目");

            let updated = repo.update_notebook(&nb.id, &NotebookPatch { name: Some("重大项目".into()) }).await.unwrap();
            assert_eq!(updated.name, "重大项目");
            assert!(updated.updated_at >= got.updated_at);

            assert!(repo.delete_notebook(&nb.id).await);
            assert!(repo.get_notebook(&nb.id).await.is_none());

            tokio::fs::remove_dir_all(path.parent().unwrap()).await.ok();
        });
    }
}