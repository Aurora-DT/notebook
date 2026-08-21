/**
 * 悬浮旗子窗口：
 * - 横幅旗子形状，半透明
 * - 默认半插在屏幕右边缘外（只露出一半）
 * - 鼠标靠近时全部露出，离开时收回
 * - 可沿屏幕右边缘上下拖动，拖动结束后恢复收起态，触碰仍可展开
 */
import { BrowserWindow, screen, ipcMain } from 'electron'
import { join } from 'path'
import { IPC } from '@shared/types'
import { getConfig } from '@db/config'

const DEV_URL = process.env['ELECTRON_RENDERER_URL'] as string | undefined

/** 旗子窗口尺寸（给 SVG 旋转留出 padding，避免旋转后左角被窗口裁掉） */
const BANNER_WIDTH = 34
const BANNER_HEIGHT = 50
/** 半插时露出的宽度（窗口宽度的一半） */
const PEEK_WIDTH = BANNER_WIDTH / 2
/** 收起/展开动画步进（px） */
const ANIM_STEP = 2
const ANIM_INTERVAL_MS = 8
/** 鼠标位置轮询间隔（ms） */
const POLL_INTERVAL_MS = 60
/** 拖动时主进程轮询鼠标的间隔（ms），保证窗口能跟上快速移动 */
const DRAG_INTERVAL_MS = 16
/** 拖动结束后抑制展开的时长（ms），给用户时间把鼠标移开 */
const DRAG_END_SUPPRESS_MS = 300
/** 拖动时鼠标水平偏离窗口中心超过此值则认为鼠标已离开，自动结束拖动 */
const DRAG_ESCAPE_PX = 200

let bannerWindow: BrowserWindow | null = null
/** 当前是否处于展开状态 */
let expanded = false
/** 是否正在动画中 */
let animating = false
/** 鼠标轮询定时器 */
let pollTimer: NodeJS.Timeout | null = null
/** 展开/收起动画定时器（用于拖动开始时取消正在进行的动画） */
let animTimer: NodeJS.Timeout | null = null

/** 是否正在拖动（拖动期间暂停 hover 轮询） */
let dragging = false
/** 拖动起点鼠标 Y 与窗口 Y 的差值，保持鼠标相对位置不变 */
let dragOffsetY = 0
/** 主进程拖动轮询定时器 */
let dragTimer: NodeJS.Timeout | null = null
/** 拖动结束后的抑制计时器（延迟恢复 hover 轮询） */
let dragEndTimer: NodeJS.Timeout | null = null

/** 计算旗子默认垂直居中位置 */
function getDefaultY(): number {
  const display = screen.getPrimaryDisplay()
  const cy = display.workArea.y + display.workArea.height / 2
  return Math.round(cy - BANNER_HEIGHT / 2)
}

/** 计算收起位置（半插屏幕右边缘外） */
function getCollapsedX(): number {
  const display = screen.getPrimaryDisplay()
  // 取整：setPosition 的 native binding 要求整数坐标
  return Math.round(display.workArea.x + display.workArea.width - PEEK_WIDTH)
}

/** 计算展开位置（全部露出在屏幕内） */
function getExpandedX(): number {
  const display = screen.getPrimaryDisplay()
  return Math.round(display.workArea.x + display.workArea.width - BANNER_WIDTH)
}

/** 取消正在进行的展开/收起动画 */
function stopAnimation(): void {
  if (animTimer) {
    clearInterval(animTimer)
    animTimer = null
  }
  animating = false
}

/** 平滑移动窗口 X 坐标 */
function animateToX(targetX: number): void {
  if (!bannerWindow || bannerWindow.isDestroyed()) return
  if (animating) return
  animating = true
  // 注意：getPosition() 返回 [x, y] 数组，不是 {x, y} 对象
  const [startX, posY] = bannerWindow.getPosition()
  const diff = targetX - startX
  if (diff === 0) {
    animating = false
    return
  }
  const step = Math.sign(diff) * Math.min(ANIM_STEP, Math.abs(diff))
  let current = startX
  animTimer = setInterval(() => {
    if (!bannerWindow || bannerWindow.isDestroyed()) {
      stopAnimation()
      return
    }
    current += step
    const done = (step > 0 && current >= targetX) || (step < 0 && current <= targetX)
    if (done) current = targetX
    try {
      bannerWindow.setPosition(current, posY, false)
    } catch (err) {
      stopAnimation()
      console.error('[banner] setPosition failed:', err)
      return
    }
    if (done) {
      stopAnimation()
    }
  }, ANIM_INTERVAL_MS)
}

/** 推送 hover 状态给渲染进程（用于视觉反馈） */
function pushHoverState(hovering: boolean): void {
  if (!bannerWindow || bannerWindow.isDestroyed()) return
  bannerWindow.webContents.send(IPC.BANNER_HOVER_STATE, hovering)
}

/** 展开（全部露出） */
function expand(): void {
  if (expanded) return
  expanded = true
  pushHoverState(true)
  animateToX(getExpandedX())
}

/** 收起（半插） */
function collapse(): void {
  if (!expanded) return
  expanded = false
  pushHoverState(false)
  animateToX(getCollapsedX())
}

/** 检测鼠标是否在窗口 bounds 内 */
function isCursorInside(): boolean {
  if (!bannerWindow || bannerWindow.isDestroyed()) return false
  const cursor = screen.getCursorScreenPoint()
  const b = bannerWindow.getBounds()
  return (
    cursor.x >= b.x &&
    cursor.x < b.x + b.width &&
    cursor.y >= b.y &&
    cursor.y < b.y + b.height
  )
}

/** 启动鼠标位置轮询：根据鼠标真实位置控制展开/收起 */
function startPolling(): void {
  if (pollTimer) return
  pollTimer = setInterval(() => {
    if (!bannerWindow || bannerWindow.isDestroyed()) {
      stopPolling()
      return
    }
    // 拖动期间不响应 hover 展开/收起
    if (dragging) return
    const inside = isCursorInside()
    if (inside && !expanded) {
      expand()
    } else if (!inside && expanded) {
      collapse()
    }
  }, POLL_INTERVAL_MS)
}

function stopPolling(): void {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = null
  }
}

/** 拖动轮询：窗口 X 锁定在展开位置（完全可见），Y 跟随鼠标上下移动 */
function dragTick(): void {
  if (!bannerWindow || bannerWindow.isDestroyed()) {
    stopDragTimer()
    return
  }
  const cursor = screen.getCursorScreenPoint()
  const expandedX = getExpandedX()
  // 鼠标水平偏离过远 → 视为已离开窗口，自动结束拖动（兜底，正常靠 mouseup）
  if (Math.abs(cursor.x - (expandedX + BANNER_WIDTH / 2)) > DRAG_ESCAPE_PX) {
    endDrag()
    return
  }
  const display = screen.getPrimaryDisplay()
  const minY = display.workArea.y
  const maxY = display.workArea.y + display.workArea.height - BANNER_HEIGHT
  let newY = cursor.y - dragOffsetY
  if (newY < minY) newY = minY
  if (newY > maxY) newY = maxY
  try {
    bannerWindow.setPosition(expandedX, Math.round(newY), false)
  } catch (err) {
    console.error('[banner] dragTick setPosition failed:', err)
    endDrag()
  }
}

function startDragTimer(): void {
  if (dragTimer) return
  dragTimer = setInterval(dragTick, DRAG_INTERVAL_MS)
}

function stopDragTimer(): void {
  if (dragTimer) {
    clearInterval(dragTimer)
    dragTimer = null
  }
}

/** 结束拖动：停止轮询，收起窗口，延迟恢复 hover 轮询（给用户时间移开鼠标，避免立刻展开） */
function endDrag(): void {
  if (!dragging) return
  stopDragTimer()
  // 收起窗口（动画滑回边缘半插状态）
  expanded = false
  pushHoverState(false)
  animateToX(getCollapsedX())
  if (dragEndTimer) {
    clearTimeout(dragEndTimer)
  }
  dragEndTimer = setTimeout(() => {
    dragging = false
    dragEndTimer = null
  }, DRAG_END_SUPPRESS_MS)
}

// ===== 拖动 IPC 处理器（模块级注册，仅一次） =====
ipcMain.on(IPC.BANNER_DRAG_START, () => {
  if (!bannerWindow || bannerWindow.isDestroyed()) return
  // 取消可能正在进行的"结束抑制"或展开/收起动画，避免与拖动打架
  if (dragEndTimer) {
    clearTimeout(dragEndTimer)
    dragEndTimer = null
  }
  stopAnimation()
  dragging = true
  const cursor = screen.getCursorScreenPoint()
  const [, winY] = bannerWindow.getPosition()
  dragOffsetY = cursor.y - winY
  // 拖动期间保持完全可见：X 锁定在展开位置，Y 不变
  expanded = true
  pushHoverState(true)
  try {
    bannerWindow.setPosition(getExpandedX(), winY, false)
  } catch (err) {
    console.error('[banner] dragStart setPosition failed:', err)
  }
  startDragTimer()
})

ipcMain.on(IPC.BANNER_DRAG_END, () => {
  endDrag()
})

export function createBannerWindow(): BrowserWindow {
  if (bannerWindow && !bannerWindow.isDestroyed()) return bannerWindow

  const display = screen.getPrimaryDisplay()
  // 注意：setPosition 的 native binding 要求整数，必须 Math.round()
  // PEEK_WIDTH = 27/2 = 13.5 是小数，不取整会导致 "conversion failure"
  const x = Math.round(display.workArea.x + display.workArea.width - PEEK_WIDTH)
  const y = getDefaultY()

  bannerWindow = new BrowserWindow({
    width: BANNER_WIDTH,
    height: BANNER_HEIGHT,
    x,
    y,
    minWidth: BANNER_WIDTH,
    minHeight: BANNER_HEIGHT,
    maxWidth: BANNER_WIDTH,
    maxHeight: BANNER_HEIGHT,
    frame: false,
    transparent: true,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    show: false,
    alwaysOnTop: true,
    focusable: true,
    hasShadow: false,
    title: '悬浮旗子',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  // 置顶层级：屏幕保护之上
  bannerWindow.setAlwaysOnTop(true, 'screen-saver')
  bannerWindow.setIgnoreMouseEvents(false)

  bannerWindow.on('ready-to-show', () => {
    if (!bannerWindow || bannerWindow.isDestroyed()) return
    expanded = false
    // 先 show：Windows 透明窗口在 show 之前 setPosition 可能不生效
    bannerWindow.show()
    // show 之后再 setPosition，强制纠正到收起位置（避免出现在屏幕中央）
    if (Number.isFinite(x) && Number.isFinite(y)) {
      try {
        bannerWindow.setPosition(x, y, false)
      } catch (err) {
        console.error('[banner] ready-to-show setPosition failed:', err)
      }
    }
    // 确保 banner 窗口在主窗口之上（z-order）
    bannerWindow.moveTop()
    // 显示后再启动鼠标轮询
    startPolling()
  })

  bannerWindow.on('closed', () => {
    stopPolling()
    stopDragTimer()
    if (dragEndTimer) {
      clearTimeout(dragEndTimer)
      dragEndTimer = null
    }
    dragging = false
  })

  if (DEV_URL) {
    bannerWindow.loadURL(`${DEV_URL}/banner.html`)
  } else {
    bannerWindow.loadFile(join(__dirname, '../renderer/banner.html'))
  }

  return bannerWindow
}

export function destroyBannerWindow(): void {
  stopPolling()
  stopDragTimer()
  if (dragEndTimer) {
    clearTimeout(dragEndTimer)
    dragEndTimer = null
  }
  dragging = false
  if (bannerWindow && !bannerWindow.isDestroyed()) {
    bannerWindow.destroy()
  }
  bannerWindow = null
}

/**
 * 按配置同步速记入口：showQuickNote 是否显示悬浮旗子。
 * 启动时调用一次；配置变更时调用以即时显示/隐藏。
 */
export async function syncBanner(): Promise<void> {
  const cfg = await getConfig()
  if (cfg.showQuickNote) {
    createBannerWindow()
  } else {
    destroyBannerWindow()
  }
}
