/**
 * 渲染进程侧 IPC 调用封装
 * - 统一通过 @tauri-apps/api 的 invoke + 事件监听（Tauri 后端 #[tauri::command]）
 * - 函数签名/返回类型与 Electron 版逐字保留，store/组件零改动
 */
import { invoke } from '@tauri-apps/api/core'
import { listen, type UnlistenFn } from '@tauri-apps/api/event'
import type { Note, Notebook, AppConfig, NoteChangePayload, NotebookChangePayload, PickedImage } from '@shared/types'

/**
 * 把 tauri 的异步 listen 封装为「同步拿到解绑函数」。
 * tauri 的 listen() 返回 Promise<UnlistenFn>，但原 Electron 版 onBroadcast/onX
 * 立即返回 () => void（调用方同步记录解绑），此处用闭包延后取值保持签名逐字不变。
 */
function onEvent<T>(event: string, cb: (payload: T) => void): () => void {
  let unlisten: UnlistenFn | null = null
  listen<T>(event, (e) => cb(e.payload)).then((fn) => {
    unlisten = fn
  })
  return () => unlisten?.()
}

export const ipc = {
  note: {
    list: (notebookId?: string) => invoke<Note[]>('note_list', { notebookId }),
    get: (id: string) => invoke<Note | null>('note_get', { id }),
    create: (p?: Partial<Note>) => invoke<Note>('note_create', { partial: p }),
    update: (id: string, patch: Partial<Note>) => invoke<Note | null>('note_update', { id, patch }),
    delete: (id: string) => invoke<boolean>('note_delete', { id }),
    onBroadcast: (cb: (p: NoteChangePayload) => void) => onEvent<NoteChangePayload>('note:broadcast', cb)
  },
  notebook: {
    list: () => invoke<Notebook[]>('notebook_list'),
    get: (id: string) => invoke<Notebook | null>('notebook_get', { id }),
    create: (p?: Partial<Notebook>) => invoke<Notebook>('notebook_create', { partial: p }),
    update: (id: string, patch: Partial<Notebook>) => invoke<Notebook | null>('notebook_update', { id, patch }),
    delete: (id: string) => invoke<boolean>('notebook_delete', { id }),
    onBroadcast: (cb: (p: NotebookChangePayload) => void) => onEvent<NotebookChangePayload>('notebook:broadcast', cb)
  },
  config: {
    get: () => invoke<AppConfig>('config_get'),
    set: (patch: Partial<AppConfig>) => invoke<AppConfig>('config_set', { patch }),
    setDebounced: (patch: Partial<AppConfig>) => invoke<AppConfig>('config_set_debounced', { patch }),
    onBroadcast: (cb: (config: AppConfig) => void) => onEvent<AppConfig>('config:broadcast', cb)
  },
  win: {
    toggleTop: () => invoke<boolean>('win_toggle_top'),
    setTop: (value: boolean) => invoke<boolean>('win_set_top', { value }),
    minimize: () => invoke<boolean>('win_minimize'),
    toggleMaximize: () => invoke<boolean>('win_toggle_maximize'),
    close: () => invoke<boolean>('win_close'),
    onMaximizeState: (cb: (maximized: boolean) => void) => onEvent<boolean>('win:maximize-state', cb),
    toggleSidebar: () => invoke<boolean>('win_toggle_sidebar'),
    openNoteWindow: (noteId: string) => invoke<boolean>('win_open_note', { noteId }),
    closeNoteWindow: (noteId: string) => invoke<boolean>('win_close_note', { noteId }),
    onFocusSearch: (cb: () => void) => onEvent('win:focus-search', () => cb()),
    onConfirmClose: (cb: () => void) => onEvent('win:confirm-close', () => cb()),
    proceedClose: () => invoke<boolean>('win_proceed_close')
  },
  app: {
    flush: () => invoke<boolean>('app_flush')
  },
  image: {
    pick: () => invoke<PickedImage | null>('image_pick')
  },
  banner: {
    onHoverState: (cb: (hovering: boolean) => void) => onEvent<boolean>('banner:hover-state', cb),
    dragStart: () => invoke<boolean>('banner_drag_start'),
    dragEnd: () => invoke<boolean>('banner_drag_end'),
    click: () => invoke<boolean>('banner_click')
  }
}