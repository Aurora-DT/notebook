/**
 * 主进程 / 渲染进程 / preload 共享的类型定义
 */
import { configSchema, getDefaultConfig } from './config/schema'
import type { InferConfig } from './config/types'

export type { WindowBounds } from './config/types'

export interface Note {
  id: string
  title: string
  content: string
  createdAt: number
  updatedAt: number
  pinned?: boolean
  tags?: string[]
  /** 所属笔记本 ID（旧数据缺省时归入默认笔记本） */
  notebookId?: string
  /** 标题是否由用户自定义（true 时保存内容不再自动重生成标题） */
  titleCustom?: boolean
}

export interface Notebook {
  id: string
  name: string
  createdAt: number
  updatedAt: number
}

/** 侧边栏视图模式：notebooks=笔记本列表（主级），notes=笔记列表（次级） */
export type SidebarView = 'notebooks' | 'notes'

/** 笔记列表排序字段 */
export type NoteSortField = 'updatedAt' | 'createdAt' | 'title'
/** 笔记列表排序方向 */
export type NoteSortOrder = 'asc' | 'desc'

/**
 * 应用配置类型：从 configSchema 推导（单一事实来源）
 * @see src/shared/config/schema.ts
 */
export type AppConfig = InferConfig<typeof configSchema>

/** 全默认配置（从 schema 推导） */
export const DEFAULT_CONFIG: AppConfig = getDefaultConfig()

/** IPC 通道名常量 */
export const IPC = {
  // 笔记
  NOTE_LIST: 'note:list',
  NOTE_GET: 'note:get',
  NOTE_CREATE: 'note:create',
  NOTE_UPDATE: 'note:update',
  NOTE_DELETE: 'note:delete',
  NOTE_BROADCAST: 'note:broadcast',
  // 笔记本
  NOTEBOOK_LIST: 'notebook:list',
  NOTEBOOK_GET: 'notebook:get',
  NOTEBOOK_CREATE: 'notebook:create',
  NOTEBOOK_UPDATE: 'notebook:update',
  NOTEBOOK_DELETE: 'notebook:delete',
  NOTEBOOK_BROADCAST: 'notebook:broadcast',
  // 配置
  CONFIG_GET: 'config:get',
  CONFIG_SET: 'config:set',
  CONFIG_SET_DEBOUNCED: 'config:set-debounced',
  CONFIG_BROADCAST: 'config:broadcast',
  // 窗口
  WIN_TOGGLE_TOP: 'win:toggle-top',
  WIN_SET_TOP: 'win:set-top',
  WIN_MINIMIZE: 'win:minimize',
  WIN_MAXIMIZE: 'win:maximize',
  WIN_CLOSE: 'win:close',
  // 最大化状态变更（主进程 → 渲染进程，boolean 表示是否最大化）
  WIN_MAXIMIZE_STATE: 'win:maximize-state',
  WIN_TOGGLE_SIDEBAR: 'win:toggle-sidebar',
  WIN_OPEN_NOTE: 'win:open-note',
  WIN_CLOSE_NOTE: 'win:close-note',
  WIN_FOCUS_SEARCH: 'win:focus-search',
  WIN_NOTIFY_TITLE: 'win:notify-title',
  // 关闭前确认（主进程 → 渲染进程询问是否有未保存内容）
  WIN_CONFIRM_CLOSE: 'win:confirm-close',
  // 渲染进程确认可以关闭（渲染进程 → 主进程）
  WIN_PROCEED_CLOSE: 'win:proceed-close',
  // 悬浮旗子：鼠标进入/离开通知（渲染进程 → 主进程）
  BANNER_HOVER: 'banner:hover',
  // 悬浮旗子：hover 状态推送（主进程 → 渲染进程）
  BANNER_HOVER_STATE: 'banner:hover-state',
  // 悬浮旗子：点击通知（渲染进程 → 主进程，未来扩展用）
  BANNER_CLICK: 'banner:click',
  // 悬浮旗子：拖动开始（渲染进程 → 主进程）
  BANNER_DRAG_START: 'banner:drag-start',
  // 悬浮旗子：拖动结束（渲染进程 → 主进程）
  BANNER_DRAG_END: 'banner:drag-end',
  // 图片
  IMAGE_PICK: 'image:pick'
} as const

/** 图片选择结果：dataURL（base64）与原始文件名 */
export interface PickedImage {
  dataUrl: string
  name: string
}

/** 笔记变更广播 payload */
export interface NoteChangePayload {
  type: 'create' | 'update' | 'delete'
  note?: Note
  id?: string
}

/** 笔记本变更广播 payload */
export interface NotebookChangePayload {
  type: 'create' | 'update' | 'delete'
  notebook?: Notebook
  id?: string
}
