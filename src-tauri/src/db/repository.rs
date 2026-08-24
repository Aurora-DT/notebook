//! 笔记仓库（对应原 Electron `src/db/repository.ts`）
//! 数据文件：notes.json
//! - update 走防抖 400ms（合并高频写盘）；create/delete/连带删除立即落盘
//! - 首启创建欢迎笔记；迁移缺失 notebookId 的旧笔记归入默认笔记本

use super::debounce::{DebouncedWriter, Dirty};
use super::models::{Note, NoteCreate, NotePatch};
use super::notebook::INITIAL_NOTEBOOK_ID;
use super::store::{read_json, write_json};
use std::path::PathBuf;
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use tokio::sync::Mutex;

const DEBOUNCE_MS: u64 = 400;

#[derive(Default, Clone, serde::Serialize, serde::Deserialize)]
struct NotesData {
    notes: Vec<Note>,
}

pub struct NotesRepo {
    path: PathBuf,
    inner: Mutex<NotesData>,
    loaded: AtomicBool,
    dirty: Dirty,
    debouncer: DebouncedWriter,
}

impl NotesRepo {
    /// 打开（或首次创建）笔记存储，并启动后台防抖写入循环。
    pub fn open(path: PathBuf) -> Arc<Self> {
        let repo = Arc::new(Self {
            path,
            inner: Mutex::new(NotesData::default()),
            loaded: AtomicBool::new(false),
            dirty: Dirty::new(),
            debouncer: DebouncedWriter::new(std::time::Duration::from_millis(DEBOUNCE_MS)),
        });
        {
            let me = repo.clone();
            repo.debouncer.start(move || {
                let me = me.clone();
                Box::pin(async move { me.persist_now().await })
            });
        }
        repo
    }

    /// 懒加载缓存：读盘 → 迁移缺失 notebookId → 首启欢迎笔记。
    async fn load(&self) -> Vec<Note> {
        let mut guard = self.inner.lock().await;
        if self.loaded.load(Ordering::Relaxed) {
            return guard.notes.clone();
        }
        let mut data = read_json(&self.path, || NotesData { notes: Vec::new() }).await;

        let mut migrated = false;
        for n in data.notes.iter_mut() {
            if n.notebook_id.is_none() {
                n.notebook_id = Some(INITIAL_NOTEBOOK_ID.to_string());
                migrated = true;
            }
        }
        let need_write = if data.notes.is_empty() {
            // 首次启动：创建一条欢迎笔记
            let now = now_ms();
            data.notes.push(welcome_note(now));
            true
        } else {
            migrated
        };

        let out = data.notes.clone();
        *guard = data;
        self.loaded.store(true, Ordering::Relaxed);
        drop(guard);

        if need_write {
            self.persist_now().await;
        }
        out
    }

    /// 立即落盘（读当前缓存写文件）。清除脏标记。
    async fn persist_now(&self) {
        let data = self.inner.lock().await.clone();
        self.dirty.test_and_clear();
        if let Err(e) = write_json(&self.path, &data).await {
            log::error!("[notes] persist failed: {} : {}", self.path.display(), e);
        }
    }

    /// 防抖持久化：高频 update 合并为一次写盘（400ms 静默期）。
    fn schedule_persist(&self) {
        self.dirty.set();
        self.debouncer.trigger();
    }

    /// 立即落盘（对应 Ctrl+S / app:flush）：清定时器若有脏标记则写盘。
    pub async fn flush(&self) {
        self.persist_now().await;
    }

    /// 列出全部笔记（按更新时间倒序）
    pub async fn list_notes(&self) -> Vec<Note> {
        let mut notes = self.load().await;
        notes.sort_by(|a, b| b.updated_at.cmp(&a.updated_at));
        notes
    }

    pub async fn list_notes_by_notebook(&self, notebook_id: &str) -> Vec<Note> {
        let mut notes: Vec<Note> = self
            .load()
            .await
            .into_iter()
            .filter(|n| n.notebook_id.as_deref() == Some(notebook_id))
            .collect();
        notes.sort_by(|a, b| b.updated_at.cmp(&a.updated_at));
        notes
    }

    pub async fn get_note(&self, id: &str) -> Option<Note> {
        self.load().await.into_iter().find(|n| n.id == id)
    }

    pub async fn create_note(&self, partial: &NoteCreate) -> Note {
        let now = now_ms();
        let def_notebook = partial
            .notebook_id
            .clone()
            .unwrap_or_else(|| INITIAL_NOTEBOOK_ID.to_string());
        let note = Note {
            id: super::models::gen_id(),
            title: partial.title.clone().unwrap_or_else(|| "无标题".into()),
            content: partial.content.clone().unwrap_or_default(),
            created_at: now,
            updated_at: now,
            pinned: partial.pinned,
            tags: partial.tags.clone(),
            notebook_id: Some(def_notebook),
            title_custom: None,
        };
        self.push(note.clone()).await;
        note
    }

    async fn push(&self, note: Note) {
        let _ = self.load().await;
        let mut guard = self.inner.lock().await;
        guard.notes.push(note.clone());
        drop(guard);
        self.persist_now().await;
    }

    pub async fn update_note(&self, id: &str, patch: &NotePatch) -> Option<Note> {
        let _ = self.load().await;
        {
            let mut guard = self.inner.lock().await;
            let idx = guard.notes.iter().position(|n| n.id == id)?;
            let cur = &mut guard.notes[idx];
            if let Some(title) = &patch.title {
                cur.title = title.clone();
            }
            if let Some(content) = &patch.content {
                cur.content = content.clone();
            }
            if let Some(pinned) = &patch.pinned {
                cur.pinned = Some(*pinned);
            }
            if let Some(tags) = &patch.tags {
                cur.tags = Some(tags.clone());
            }
            if let Some(nb_id) = &patch.notebook_id {
                cur.notebook_id = Some(nb_id.clone());
            }
            if let Some(tc) = &patch.title_custom {
                cur.title_custom = Some(*tc);
            }
            cur.updated_at = now_ms();
            let next = cur.clone();
            drop(guard);
            self.schedule_persist(); // 自动保存走防抖
            return Some(next);
        }
    }

    pub async fn delete_note(&self, id: &str) -> bool {
        let _ = self.load().await;
        let mut guard = self.inner.lock().await;
        let before = guard.notes.len();
        guard.notes.retain(|n| n.id != id);
        let removed = guard.notes.len() != before;
        drop(guard);
        if removed {
            self.persist_now().await;
        }
        removed
    }

    /// 删除指定笔记本下所有笔记，返回被删除的 note id 列表。
    pub async fn delete_notes_by_notebook(&self, notebook_id: &str) -> Vec<String> {
        let _ = self.load().await;
        let mut guard = self.inner.lock().await;
        let mut removed = Vec::new();
        guard.notes.retain(|n| {
            if n.notebook_id.as_deref() == Some(notebook_id) {
                removed.push(n.id.clone());
                false
            } else {
                true
            }
        });
        drop(guard);
        if !removed.is_empty() {
            self.persist_now().await;
        }
        removed
    }
}

fn welcome_note(now: u64) -> Note {
    Note {
        id: super::models::gen_id(),
        title: "欢迎使用桌面记事本".into(),
        content: [
            "# 欢迎使用桌面记事本",
            "",
            "- 点击左上角 [+] 新建笔记",
            "- Ctrl+N 新建，Ctrl+S 保存，Ctrl+F 查找",
            "- 侧边栏顶部可切换笔记本与笔记列表",
            "- 侧边栏可拖拽边缘调整宽度，点击按钮收缩",
            "",
            "所有内容会自动保存到本地。",
        ]
        .join("\n"),
        created_at: now,
        updated_at: now,
        pinned: None,
        tags: None,
        notebook_id: Some(INITIAL_NOTEBOOK_ID.to_string()),
        title_custom: None,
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
        std::env::temp_dir().join(format!("notes_repo_test_{}", tmp_suffix())).join(name)
    }

    #[test]
    fn first_run_creates_welcome_note() {
        test_rt::run_async(|| async move {
            let path = tmp_path("welcome");
            tokio::fs::create_dir_all(path.parent().unwrap()).await.unwrap();
            let repo = NotesRepo::open(path.clone());

            let list = repo.list_notes().await;
            assert_eq!(list.len(), 1);
            assert_eq!(list[0].title, "欢迎使用桌面记事本");
            assert_eq!(list[0].notebook_id.as_deref(), Some(INITIAL_NOTEBOOK_ID));
            // 落盘确认
            let text = tokio::fs::read_to_string(&path).await.unwrap();
            assert!(text.contains("欢迎使用桌面记事本"));

            tokio::fs::remove_dir_all(path.parent().unwrap()).await.ok();
        });
    }

    #[test]
    fn migrate_missing_notebook_id() {
        test_rt::run_async(|| async move {
            let dir = std::env::temp_dir().join(format!("notes_repo_migrate_{}", tmp_suffix()));
            tokio::fs::create_dir_all(&dir).await.unwrap();
            let path = dir.join("notes.json");
            let old = serde_json::json!({
                "notes": [{
                    "id": "n1", "title": "旧笔记", "content": "x",
                    "createdAt": 10, "updatedAt": 10
                }]
            });
            tokio::fs::write(&path, serde_json::to_string(&old).unwrap()).await.unwrap();

            let repo = NotesRepo::open(path.clone());
            let note = repo.get_note("n1").await.unwrap();
            assert_eq!(note.notebook_id.as_deref(), Some(INITIAL_NOTEBOOK_ID), "缺失 notebookId 应补默认");

            // 迁移应已落盘
            let text = tokio::fs::read_to_string(&path).await.unwrap();
            assert!(text.contains("default-notebook"));

            tokio::fs::remove_dir_all(&dir).await.ok();
        });
    }

    #[test]
    fn crud_and_cascade() {
        test_rt::run_async(|| async move {
            let path = tmp_path("crud");
            tokio::fs::create_dir_all(path.parent().unwrap()).await.unwrap();
            let repo = NotesRepo::open(path.clone());

            // 清掉欢迎笔记便于断言
            for n in repo.list_notes().await {
                repo.delete_note(&n.id).await;
            }

            let nb = repo
                .create_note(&NoteCreate {
                    title: Some("标题".into()),
                    content: Some("内容".into()),
                    notebook_id: Some("nb1".into()),
                    ..Default::default()
                })
                .await;
            assert_eq!(nb.title, "标题");
            assert_eq!(nb.pinned, None);

            let updated = repo
                .update_note(&nb.id, &NotePatch { title: Some("新标题".into()), pinned: Some(true), ..Default::default() })
                .await
                .unwrap();
            assert_eq!(updated.title, "新标题");
            assert_eq!(updated.pinned, Some(true));
            // update 走防抖：立即 flush 保证落盘
            repo.flush().await;
            let text = tokio::fs::read_to_string(&path).await.unwrap();
            assert!(text.contains("新标题"));

            let by_nb = repo.list_notes_by_notebook("nb1").await;
            assert_eq!(by_nb.len(), 1);

            // 连带删除
            let removed = repo.delete_notes_by_notebook("nb1").await;
            assert_eq!(removed, vec![nb.id.clone()]);
            assert!(repo.get_note(&nb.id).await.is_none());

            tokio::fs::remove_dir_all(path.parent().unwrap()).await.ok();
        });
    }

    #[test]
    fn update_is_debounced_coalesced() {
        test_rt::run_async(|| async move {
            let path = tmp_path("deb");
            tokio::fs::create_dir_all(path.parent().unwrap()).await.unwrap();
            let repo = NotesRepo::open(path.clone());
            for n in repo.list_notes().await {
                repo.delete_note(&n.id).await;
            }
            let note = repo.create_note(&NoteCreate { title: Some("a".into()), ..Default::default() }).await;

            // 多次 update 合并写盘，最终内容为最后一次 patch
            for i in 0..5 {
                repo.update_note(&note.id, &NotePatch { content: Some(format!("c{}", i)), ..Default::default() }).await;
            }
            repo.flush().await;
            let text = tokio::fs::read_to_string(&path).await.unwrap();
            assert!(text.contains("\"c4\""));

            tokio::fs::remove_dir_all(path.parent().unwrap()).await.ok();
        });
    }
}