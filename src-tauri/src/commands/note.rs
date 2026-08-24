//! 笔记命令组（对应 IPC.NOTE_*）。写库成功后向所有窗口广播 `note:broadcast`。

use super::state::{AppState, EVT_NOTE};
use crate::db::models::{Note, NoteChangePayload, NoteCreate, NotePatch};
use tauri::{AppHandle, Emitter, State};

/// 传入 notebookId 时返回该笔记本下的笔记，否则返回全部。
#[tauri::command]
pub async fn note_list(state: State<'_, AppState>, notebook_id: Option<String>) -> Result<Vec<Note>, String> {
    let notes = match notebook_id {
        Some(id) => state.notes.list_notes_by_notebook(&id).await,
        None => state.notes.list_notes().await,
    };
    Ok(notes)
}

#[tauri::command]
pub async fn note_get(state: State<'_, AppState>, id: String) -> Result<Option<Note>, String> {
    Ok(state.notes.get_note(&id).await)
}

#[tauri::command]
pub async fn note_create(
    app: AppHandle,
    state: State<'_, AppState>,
    partial: Option<NoteCreate>,
) -> Result<Note, String> {
    let note = state.notes.create_note(&partial.unwrap_or_default()).await;
    let _ = app.emit(EVT_NOTE, NoteChangePayload::create(note.clone()));
    Ok(note)
}

#[tauri::command]
pub async fn note_update(
    app: AppHandle,
    state: State<'_, AppState>,
    id: String,
    patch: NotePatch,
) -> Result<Option<Note>, String> {
    let note = state.notes.update_note(&id, &patch).await;
    if let Some(n) = &note {
        let _ = app.emit(EVT_NOTE, NoteChangePayload::update(n.clone()));
    }
    Ok(note)
}

#[tauri::command]
pub async fn note_delete(
    app: AppHandle,
    state: State<'_, AppState>,
    id: String,
) -> Result<bool, String> {
    let ok = state.notes.delete_note(&id).await;
    if ok {
        // 若该笔记有独立窗口，一并关闭（窗口系统 P3）
        let _ = state.windows.close_note_window(&app, &id);
        let _ = app.emit(EVT_NOTE, NoteChangePayload::delete(id));
    }
    Ok(ok)
}