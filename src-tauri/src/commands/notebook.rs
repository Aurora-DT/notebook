//! 笔记本命令组（对应 IPC.NOTEBOOK_*）。写库成功后广播 `notebook:broadcast`。
//! 删除笔记本时连带删除其下所有笔记，并对每个笔记广播删除。

use super::state::{AppState, EVT_NOTE, EVT_NOTEBOOK};
use crate::db::models::{
    Notebook, NotebookChangePayload, NotebookCreate, NotebookPatch, NoteChangePayload,
};
use tauri::{AppHandle, Emitter, State};

#[tauri::command]
pub async fn notebook_list(state: State<'_, AppState>) -> Result<Vec<Notebook>, String> {
    Ok(state.notebooks.list_notebooks().await)
}

#[tauri::command]
pub async fn notebook_get(state: State<'_, AppState>, id: String) -> Result<Option<Notebook>, String> {
    Ok(state.notebooks.get_notebook(&id).await)
}

#[tauri::command]
pub async fn notebook_create(
    app: AppHandle,
    state: State<'_, AppState>,
    partial: Option<NotebookCreate>,
) -> Result<Notebook, String> {
    let nb = state.notebooks.create_notebook(&partial.unwrap_or_default()).await;
    let _ = app.emit(EVT_NOTEBOOK, NotebookChangePayload::create(nb.clone()));
    Ok(nb)
}

#[tauri::command]
pub async fn notebook_update(
    app: AppHandle,
    state: State<'_, AppState>,
    id: String,
    patch: NotebookPatch,
) -> Result<Option<Notebook>, String> {
    let nb = state.notebooks.update_notebook(&id, &patch).await;
    if let Some(n) = &nb {
        let _ = app.emit(EVT_NOTEBOOK, NotebookChangePayload::update(n.clone()));
    }
    Ok(nb)
}

#[tauri::command]
pub async fn notebook_delete(
    app: AppHandle,
    state: State<'_, AppState>,
    id: String,
) -> Result<bool, String> {
    // 删除笔记本前：连带删除其下所有笔记
    let removed_note_ids = state.notes.delete_notes_by_notebook(&id).await;
    let ok = state.notebooks.delete_notebook(&id).await;
    if ok {
        let _ = app.emit(EVT_NOTEBOOK, NotebookChangePayload::delete(id));
        // 广播每个笔记的删除
        for note_id in removed_note_ids {
            let _ = app.emit(EVT_NOTE, NoteChangePayload::delete(note_id));
        }
    }
    Ok(ok)
}