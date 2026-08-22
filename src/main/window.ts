/**
 * 主窗口创建与配置
 */
import { BrowserWindow, shell, app, nativeTheme } from 'electron'
import { join } from 'path'
import { windowManager } from './window-manager'
import { getConfig, setConfigDebounced } from '@db/config'
import { IPC } from '@shared/types'
import type { AppConfig } from '@shared/types'

const DEV_URL = process.env['ELECTRON_RENDERER_URL'] as string | undefined

/** 根据配色方案+主题解析窗口初始背景色（避免首帧白闪/黑闪，渲染层 CSS 加载后接管） */
export function resolveWindowBackground(config: Pick<AppConfig, 'theme' | 'palette'>): string {
  const dark =
    config.theme === 'dark' ||
    (config.theme === 'system' && nativeTheme.shouldUseDarkColors)
  // 各配色方案在最顶层展示用的深/浅主背景色（应与 styles.css 中该配色的 --bg 一致）
  const base: Record<string, { dark: string; light: string }> = {
    warm: { dark: '#1b1917', light: '#fbfaf7' },
    classic: { dark: '#1e1e1e', light: '#ffffff' },
    onenote: { dark: '#000000', light: '#ffffff' }
  }
  const palette = base[config.palette] ?? base.warm
  return dark ? palette.dark : palette.light
}

export async function createMainWindow(): Promise<BrowserWindow> {
  const config = await getConfig()

  const win = new BrowserWindow({
    width: config.windowBounds?.width ?? 960,
    height: config.windowBounds?.height ?? 640,
    x: config.windowBounds?.x,
    y: config.windowBounds?.y,
    minWidth: 640,
    minHeight: 420,
    show: false,
    autoHideMenuBar: true,
    frame: false,
    maximizable: true,
    backgroundColor: resolveWindowBackground(config),
    title: '桌面记事本',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  // 按配置决定置顶（仅作用于主窗口自身）
  win.setAlwaysOnTop(config.alwaysOnTop)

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

  // 最大化状态变化 → 通知渲染进程 TitleBar 切换 最大化/还原 图标
  const notifyMaximize = () => {
    if (win.isDestroyed()) return
    win.webContents.send(IPC.WIN_MAXIMIZE_STATE, win.isMaximized())
  }
  win.on('maximize', notifyMaximize)
  win.on('unmaximize', notifyMaximize)

  // 持久化窗口尺寸（防抖）
  const saveBounds = () => {
    if (win.isDestroyed() || !win.isVisible()) return
    setConfigDebounced({ windowBounds: win.getBounds() })
  }
  win.on('resize', saveBounds)
  win.on('move', saveBounds)

  win.on('close', (e) => {
    saveBounds()
    // 已确认关闭或正在退出：允许关闭
    if ((win as any).__closeConfirmed || (app as any).__quitting) return
    // 首次关闭：阻止，询问渲染进程是否有未保存内容
    e.preventDefault()
    win.webContents.send(IPC.WIN_CONFIRM_CLOSE)
  })

  // 外链在系统浏览器打开
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  if (DEV_URL) {
    win.loadURL(DEV_URL)
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }

  windowManager.setMainWindow(win)
  return win
}
