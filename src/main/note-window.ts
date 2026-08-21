/**
 * 独立笔记窗口：每条笔记可单独弹出为可置顶浮动窗口
 */
import { BrowserWindow, shell } from 'electron'
import { join } from 'path'
import { windowManager } from './window-manager'
import { resolveWindowBackground } from './window'
import { getNote } from '@db/repository'
import { getConfig } from '@db/config'
import { IPC } from '@shared/types'

const DEV_URL = process.env['ELECTRON_RENDERER_URL'] as string | undefined

export async function createNoteWindow(noteId: string): Promise<BrowserWindow> {
  // 已存在则聚焦
  if (windowManager.focusNoteWindow(noteId)) {
    return windowManager.getNoteWindow(noteId)!
  }

  const config = await getConfig()

  const win = new BrowserWindow({
    width: 520,
    height: 600,
    minWidth: 320,
    minHeight: 280,
    show: false,
    autoHideMenuBar: true,
    frame: false,
    maximizable: true,
    backgroundColor: resolveWindowBackground(config),
    title: '笔记窗口',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      additionalArguments: [`--note-id=${noteId}`]
    }
  })

  // 置顶状态跟随笔记自身（每个窗口相互独立），而非全局配置
  const note = await getNote(noteId)
  win.setAlwaysOnTop(!!note?.pinned)

  // 允许渲染进程枚举系统字体（设置面板「更多字体」使用 queryLocalFonts）
  // 注：Electron 32 类型未收录 'font-access'，比较时转 string 规避
  const ses = win.webContents.session
  ses.setPermissionCheckHandler((wc, permission) => String(permission) === 'font-access')
  ses.setPermissionRequestHandler((wc, permission, callback) =>
    callback(String(permission) === 'font-access')
  )

  win.on('ready-to-show', () => {
    win.show()
  })

  // 最大化状态变化 → 通知渲染进程 TitleBar 切换图标
  const notifyMaximize = () => {
    if (win.isDestroyed()) return
    win.webContents.send(IPC.WIN_MAXIMIZE_STATE, win.isMaximized())
  }
  win.on('maximize', notifyMaximize)
  win.on('unmaximize', notifyMaximize)

  win.on('close', (e) => {
    // 已确认关闭：允许关闭
    if ((win as any).__closeConfirmed) return
    // 首次关闭：阻止，询问渲染进程是否有未保存内容
    e.preventDefault()
    win.webContents.send(IPC.WIN_CONFIRM_CLOSE)
  })

  win.on('closed', () => {
    // 由 windowManager 处理
  })

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  if (DEV_URL) {
    win.loadURL(`${DEV_URL}#/note/${noteId}`)
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'), {
      hash: `/note/${noteId}`
    })
  }

  windowManager.registerNoteWindow(noteId, win)
  return win
}
