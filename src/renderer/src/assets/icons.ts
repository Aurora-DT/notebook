/**
 * 线描图标集（Material 风格，24 viewBox）
 * - chrome 层图标统一走这里：可着色（currentColor）、可表达 hover/active 态
 * - 内容层（笔记正文 / 笔记本名中的 emoji）不经过此体系
 * - 每个图标声明渲染风格：stroke（描边）或 fill（实心，用于图钉等）
 */
export type IconName =
  | 'notebook'
  | 'plus'
  | 'search'
  | 'settings'
  | 'pin'
  | 'minimize'
  | 'maximize'
  | 'restore'
  | 'close'
  | 'chevron-down'
  | 'chevron-right'
  | 'chevron-left'
  | 'image'
  | 'popout'
  | 'save'
  | 'list'
  | 'sort'
  | 'trash'
  | 'pencil'
  | 'check'
  | 'more'

export interface IconDef {
  /** stroke 图标：paths 为描边路径；fill 图标：paths 为实心路径 */
  style: 'stroke' | 'fill'
  /** 描边宽度（仅 stroke 使用） */
  strokeWidth?: number
  paths: string[]
}

export const ICON_PATHS: Record<IconName, IconDef> = {
  notebook: {
    style: 'stroke',
    strokeWidth: 1.7,
    paths: [
      'M4 19.5A2.5 2.5 0 0 1 6.5 17H20',
      'M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z'
    ]
  },
  plus: {
    style: 'stroke',
    strokeWidth: 1.8,
    paths: ['M12 5v14', 'M5 12h14']
  },
  search: {
    style: 'stroke',
    strokeWidth: 1.7,
    paths: ['M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z', 'm21 21-4.3-4.3']
  },
  settings: {
    style: 'stroke',
    strokeWidth: 1.5,
    paths: [
      'M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z',
      'M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z'
    ]
  },
  pin: {
    style: 'fill',
    paths: [
      'M16 9V4h1c.55 0 1-.45 1-1s-.45-1-1-1H7c-.55 0-1 .45-1 1s.45 1 1 1h1v5c0 1.66-1.34 3-3 3v2h5.97v7l1 1 1-1v-7H19v-2c-1.66 0-3-1.34-3-3z'
    ]
  },
  minimize: {
    style: 'stroke',
    strokeWidth: 1.8,
    paths: ['M5 12h14']
  },
  maximize: {
    style: 'stroke',
    strokeWidth: 1.7,
    paths: ['M5 5h14v14H5z']
  },
  restore: {
    style: 'stroke',
    strokeWidth: 1.7,
    paths: ['M4 9h11a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9z', 'M9 4h9a2 2 0 0 1 2 2v9']
  },
  close: {
    style: 'stroke',
    strokeWidth: 1.8,
    paths: ['M6 6l12 12', 'M18 6 6 18']
  },
  'chevron-down': {
    style: 'stroke',
    strokeWidth: 1.8,
    paths: ['m6 9 6 6 6-6']
  },
  'chevron-right': {
    style: 'stroke',
    strokeWidth: 1.8,
    paths: ['m9 6 6 6-6 6']
  },
  'chevron-left': {
    style: 'stroke',
    strokeWidth: 1.8,
    paths: ['m15 6-6 6 6 6']
  },
  image: {
    style: 'stroke',
    strokeWidth: 1.6,
    paths: [
      'M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5z',
      'M8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
      'm21 15-4.5-4.5L6 21'
    ]
  },
  popout: {
    style: 'stroke',
    strokeWidth: 1.6,
    paths: [
      'M14 4h6v6',
      'M20 4l-9 9',
      'M18 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5'
    ]
  },
  save: {
    style: 'stroke',
    strokeWidth: 1.6,
    paths: [
      'M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z',
      'M17 21v-8H7v8',
      'M7 3v5h8'
    ]
  },
  list: {
    style: 'stroke',
    strokeWidth: 1.8,
    paths: ['M9 6h11', 'M9 12h11', 'M9 18h11', 'M4 6h.01', 'M4 12h.01', 'M4 18h.01']
  },
  sort: {
    style: 'stroke',
    strokeWidth: 1.7,
    paths: [
      'M12 3v18',
      'M7 8l5-5 5 5',
      'M17 16l-5 5-5-5'
    ]
  },
  trash: {
    style: 'stroke',
    strokeWidth: 1.6,
    paths: [
      'M3 6h18',
      'M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2',
      'M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6',
      'M10 11v6',
      'M14 11v6'
    ]
  },
  pencil: {
    style: 'stroke',
    strokeWidth: 1.6,
    paths: [
      'M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z'
    ]
  },
  check: {
    style: 'stroke',
    strokeWidth: 1.8,
    paths: ['M20 6 9 17l-5-5']
  },
  more: {
    style: 'stroke',
    strokeWidth: 2,
    paths: ['M12 6h.01', 'M12 12h.01', 'M12 18h.01']
  }
}
