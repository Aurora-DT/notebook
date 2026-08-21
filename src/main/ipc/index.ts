/**
 * IPC 处理器注册入口
 */
import { ipcMain, BrowserWindow, app, dialog } from 'electron'
import { readFile } from 'fs/promises'
import { basename } from 'path'
import { IPC, Note, Notebook, NoteChangePayload, AppConfig, PickedImage } from '@shared/types'
import {
  listNotes,
  listNotesByNotebook,
  getNote,
  createNote,
  updateNote,
  deleteNote,
  deleteNotesByNotebook,
  flush
} from '@db/repository'
import {
  listNotebooks,
  getNotebook,
  createNotebook,
  updateNotebook,
  deleteNotebook
} from '@db/notebook-repository'
import { getConfig, setConfig, setConfigDebounced } from '@db/config'
import { windowManager } from '../window-manager'
import { createNoteWindow, MINIMAL_NOTE_WINDOW_SIZE } from '../note-window'
import { syncBanner } from '../banner-window'

export function registerIpc(): void {
  // ===== 笔记 =====
  // 传入 notebookId 时返回该笔记本下的笔记，否则返回全部
  ipcMain.handle(IPC.NOTE_LIST, async (_e, notebookId?: string) =>
    notebookId ? listNotesByNotebook(notebookId) : listNotes()
  )

  ipcMain.handle(IPC.NOTE_GET, async (_e, id: string) => getNote(id))

  ipcMain.handle(IPC.NOTE_CREATE, async (_e, partial?: Partial<Note>) => {
    const note = await createNote(partial)
    windowManager.broadcast({ type: 'create', note })
    return note
  })

  ipcMain.handle(IPC.NOTE_UPDATE, async (_e, id: string, patch: Partial<Note>) => {
    const note = await updateNote(id, patch)
    if (note) {
      const payload: NoteChangePayload = { type: 'update', note }
      windowManager.broadcast(payload)
    }
    return note
  })

  ipcMain.handle(IPC.NOTE_DELETE, async (_e, id: string) => {
    const ok = await deleteNote(id)
    if (ok) {
      windowManager.broadcast({ type: 'delete', id })
      // 关闭可能存在的独立窗口
      const win = windowManager.getNoteWindow(id)
      if (win && !win.isDestroyed()) win.close()
    }
    return ok
  })

  // ===== 笔记本 =====
  ipcMain.handle(IPC.NOTEBOOK_LIST, async () => listNotebooks())

  ipcMain.handle(IPC.NOTEBOOK_GET, async (_e, id: string) => getNotebook(id))

  ipcMain.handle(IPC.NOTEBOOK_CREATE, async (_e, partial?: Partial<Notebook>) => {
    const nb = await createNotebook(partial)
    windowManager.broadcastNotebook({ type: 'create', notebook: nb })
    return nb
  })

  ipcMain.handle(IPC.NOTEBOOK_UPDATE, async (_e, id: string, patch: Partial<Notebook>) => {
    const nb = await updateNotebook(id, patch)
    if (nb) {
      windowManager.broadcastNotebook({ type: 'update', notebook: nb })
    }
    return nb
  })

  ipcMain.handle(IPC.NOTEBOOK_DELETE, async (_e, id: string) => {
    // 删除笔记本前：连带删除其下所有笔记
    const removedNoteIds = await deleteNotesByNotebook(id)
    const ok = await deleteNotebook(id)
    if (ok) {
      // 广播笔记本删除
      windowManager.broadcastNotebook({ type: 'delete', id })
      // 广播每个笔记的删除（让前端清理列表与关闭对应独立窗口）
      for (const noteId of removedNoteIds) {
        windowManager.broadcast({ type: 'delete', id: noteId })
        const win = windowManager.getNoteWindow(noteId)
        if (win && !win.isDestroyed()) win.close()
      }
    }
    return ok
  })

  // ===== 配置 =====
  ipcMain.handle(IPC.CONFIG_GET, async () => getConfig())
  ipcMain.handle(IPC.CONFIG_SET, async (_e, patch: Partial<AppConfig>) => {
    const cfg = await setConfig(patch)
    // 置顶已改为各窗口独立（由 TitleBar 图钉控制，主窗口走 config、
    // 笔记窗口走 note.pinned），此处不再向所有窗口传播 alwaysOnTop
    windowManager.broadcastConfig(cfg)
    // 速记入口开关即时生效
    await syncBanner()
    return cfg
  })
  // 高频字段（如 sidebarWidth）防抖落盘
  ipcMain.handle(IPC.CONFIG_SET_DEBOUNCED, async (_e, patch: Partial<AppConfig>) => {
    const cfg = await setConfigDebounced(patch)
    windowManager.broadcastConfig(cfg)
    await syncBanner()
    return cfg
  })

  // ===== 悬浮旗子：点击速记 =====
  // 新建一条笔记（默认标题「速记」，是否置顶由配置 quickNotePinned 决定）并打开独立窗口
  // 悬浮便签打开的新窗口默认使用便签模式尺寸（320x260），直接呈现"屏幕小便签"形态
  ipcMain.handle(IPC.BANNER_CLICK, async () => {
    const cfg = await getConfig()
    const note = await createNote({ title: '速记', pinned: cfg.quickNotePinned })
    windowManager.broadcast({ type: 'create', note })
    await createNoteWindow(note.id, MINIMAL_NOTE_WINDOW_SIZE)
    return true
  })

  // ===== 窗口控制 =====
  // 置顶为窗口级独立操作：仅作用于发送方所在窗口，不落全局配置
  // （主窗口置顶由渲染进程写入 config 持久化；笔记窗口置顶由渲染进程写入 note.pinned）
  ipcMain.handle(IPC.WIN_TOGGLE_TOP, async (e) => {
    const win = BrowserWindow.fromWebContents(e.sender)
    if (!win) return false
    const next = !win.isAlwaysOnTop()
    win.setAlwaysOnTop(next)
    return next
  })

  ipcMain.handle(IPC.WIN_SET_TOP, async (e, value: boolean) => {
    const win = BrowserWindow.fromWebContents(e.sender)
    if (!win) return value
    win.setAlwaysOnTop(value)
    return value
  })

  ipcMain.handle(IPC.WIN_MINIMIZE, async (e) => {
    const win = BrowserWindow.fromWebContents(e.sender)
    if (win && !win.isDestroyed()) win.minimize()
    return true
  })

  // 最大化/还原切换，返回切换后的最大化状态
  ipcMain.handle(IPC.WIN_MAXIMIZE, async (e) => {
    const win = BrowserWindow.fromWebContents(e.sender)
    if (!win || win.isDestroyed()) return false
    if (win.isMaximized()) {
      win.unmaximize()
    } else {
      win.maximize()
    }
    return win.isMaximized()
  })

  // 触发关闭：走主进程 close 事件的“未保存确认”流程
  ipcMain.handle(IPC.WIN_CLOSE, async (e) => {
    const win = BrowserWindow.fromWebContents(e.sender)
    if (win && !win.isDestroyed()) win.close()
    return true
  })

  ipcMain.handle(IPC.WIN_TOGGLE_SIDEBAR, async () => {
    const cfg = await getConfig()
    const next = !cfg.sidebarCollapsed
    await setConfig({ sidebarCollapsed: next })
    return next
  })

  ipcMain.handle(IPC.WIN_OPEN_NOTE, async (_e, noteId: string) => {
    await createNoteWindow(noteId)
    return true
  })

  ipcMain.handle(IPC.WIN_CLOSE_NOTE, async (_e, noteId: string) => {
    const win = windowManager.getNoteWindow(noteId)
    if (win && !win.isDestroyed()) win.close()
    return true
  })

  // 渲染进程确认可以关闭：标记后真正关闭窗口
  ipcMain.on(IPC.WIN_PROCEED_CLOSE, (e) => {
    const win = BrowserWindow.fromWebContents(e.sender)
    if (!win || win.isDestroyed()) return
    ;(win as any).__closeConfirmed = true
    win.close()
  })

  // 应用强制保存（Ctrl+S）
  ipcMain.handle('app:flush', async () => {
    await flush()
    return true
  })

  // ===== 图片选择 =====
  // 弹出系统文件选择对话框，读取选中图片为 base64 dataURL
  ipcMain.handle(IPC.IMAGE_PICK, async (): Promise<PickedImage | null> => {
    const win = BrowserWindow.getFocusedWindow()
    const result = await dialog.showOpenDialog(win!, {
      title: '选择图片',
      properties: ['openFile'],
      filters: [
        { name: '图片', extensions: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'ico'] }
      ]
    })
    if (result.canceled || result.filePaths.length === 0) return null
    const filePath = result.filePaths[0]
    try {
      const buf = await readFile(filePath)
      const name = basename(filePath)
      // 根据扩展名推断 MIME
      const ext = name.toLowerCase().split('.').pop() || ''
      const mimeMap: Record<string, string> = {
        png: 'image/png',
        jpg: 'image/jpeg',
        jpeg: 'image/jpeg',
        gif: 'image/gif',
        webp: 'image/webp',
        bmp: 'image/bmp',
        ico: 'image/x-icon'
      }
      const mime = mimeMap[ext] || 'image/png'
      const dataUrl = `data:${mime};base64,${buf.toString('base64')}`
      return { dataUrl, name }
    } catch {
      return null
    }
  })

  // 退出前清理
  app.on('before-quit', async () => {
    await flush()
  })
}
