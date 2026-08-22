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
  | 'chevron-right'
  | 'chevron-left'
  | 'image'
  | 'popout'
  | 'palette'
  | 'sort'
  | 'trash'
  | 'pencil'
  | 'more'
  | 'check-square'
  | 'quote'
  | 'brush'
  | 'chevron-down'
  | 'check'
  | 'arrow-up'
  | 'arrow-down'
  | 'file'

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
    strokeWidth: 1.7,
    paths: ['M12 5v14', 'M5 12h14']
  },
  search: {
    style: 'stroke',
    strokeWidth: 1.7,
    paths: ['M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z', 'm21 21-4.3-4.3']
  },
  settings: {
    style: 'stroke',
    strokeWidth: 1.7,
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
    strokeWidth: 1.7,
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
    strokeWidth: 1.7,
    paths: ['M6 6l12 12', 'M18 6 6 18']
  },
  'chevron-right': {
    style: 'stroke',
    strokeWidth: 1.7,
    paths: ['m9 6 6 6-6 6']
  },
  'chevron-left': {
    style: 'stroke',
    strokeWidth: 1.7,
    paths: ['m15 6-6 6 6 6']
  },
  image: {
    style: 'stroke',
    strokeWidth: 1.7,
    paths: [
      'M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5z',
      'M8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
      'm21 15-4.5-4.5L6 21'
    ]
  },
  popout: {
    style: 'stroke',
    strokeWidth: 1.7,
    paths: [
      'M14 4h6v6',
      'M20 4l-9 9',
      'M18 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5'
    ]
  },
  palette: {
    style: 'stroke',
    strokeWidth: 1.7,
    paths: [
      'M12 3a9 9 0 0 0 0 18c1.66 0 3-1.34 3-3 0-.55-.22-1.05-.58-1.41C14.06 15.21 13.5 15 13.5 15c-1.1 0-2 .9-2 2a2 2 0 0 0 2 2c.64 0 1.68-.28 2.4-.85.6-.47 1.27-1.15 1.96-1.9C19.93 15.4 21 13.42 21 11 21 6.58 17.42 3 12 3zM7 12a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm3-5a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm5.5 1.5a1 1 0 1 1 0-2 1 1 0 0 1 0 2zM19 12a1 1 0 1 1 0-2 1 1 0 0 1 0 2z'
    ]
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
    strokeWidth: 1.7,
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
    strokeWidth: 1.7,
    paths: [
      'M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z'
    ]
  },
  more: {
    style: 'stroke',
    strokeWidth: 1.7,
    paths: ['M12 6h.01', 'M12 12h.01', 'M12 18h.01']
  },
  'check-square': {
    style: 'stroke',
    strokeWidth: 1.7,
    paths: ['M4 4h16v16H4z', 'm9 12 2 2 4-4']
  },
  quote: {
    style: 'stroke',
    strokeWidth: 1.7,
    paths: ['M7 6h4v5c0 3-2 5-4 5', 'M15 6h4v5c0 3-2 5-4 5']
  },
  brush: {
    style: 'stroke',
    strokeWidth: 1.7,
    paths: ['M14 3l7 7-10 10H4v-7z']
  },
  'chevron-down': {
    style: 'stroke',
    strokeWidth: 1.7,
    paths: ['m6 9 6 6 6-6']
  },
  check: {
    style: 'stroke',
    strokeWidth: 1.7,
    paths: ['m4 12.5 5.5 5.5L20 6']
  },
  'arrow-up': {
    style: 'stroke',
    strokeWidth: 1.7,
    paths: ['M12 19V5', 'm5 12 7-7 7 7']
  },
  'arrow-down': {
    style: 'stroke',
    strokeWidth: 1.7,
    paths: ['M12 5v14', 'm19 12-7 7-7-7']
  },
  file: {
    style: 'stroke',
    strokeWidth: 1.7,
    paths: ['M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z', 'M14 2v6h6']
  }
}

/**
 * 经典 Office「Monoline」单线图标集（尖角风格 cornerStyle: sharp 时启用）
 * - 特征：细而统一的空心线，几何干净锐利，平涂单色、无渐变无阴影
 * - 全集统一 strokeWidth=1，配合整数倍尺寸在 1:1 下为 1px 硬边
 * - 仅覆盖全部描边图标；pin（实心fill）不在此集
 */
export const ICON_PATHS_SHARP: Partial<Record<IconName, IconDef>> = {
  notebook: {
    style: 'stroke',
    strokeWidth: 1,
    paths: ['M4 3h12l4 4v14H4z', 'M8 11h8', 'M8 15h6']
  },
  plus: {
    style: 'stroke',
    strokeWidth: 1,
    paths: ['M12 4v16', 'M4 12h16']
  },
  search: {
    style: 'stroke',
    strokeWidth: 1,
    paths: ['M10.5 3.5a7 7 0 1 0 0 14 7 7 0 0 0 0-14z', 'm20.5 20.5-4-4']
  },
  settings: {
    style: 'stroke',
    strokeWidth: 1,
    paths: [
      'M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z',
      'M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z'
    ]
  },
  minimize: {
    style: 'stroke',
    strokeWidth: 1,
    paths: ['M4 12h16']
  },
  maximize: {
    style: 'stroke',
    strokeWidth: 1,
    paths: ['M4 4h16v16H4z']
  },
  restore: {
    style: 'stroke',
    strokeWidth: 1,
    paths: ['M4 10h10v10H4z', 'M10 6h10v10H10z']
  },
  close: {
    style: 'stroke',
    strokeWidth: 1,
    paths: ['M4 4l16 16', 'M20 4 4 20']
  },
  'chevron-right': {
    style: 'stroke',
    strokeWidth: 1,
    paths: ['m9 5 7 7-7 7']
  },
  'chevron-left': {
    style: 'stroke',
    strokeWidth: 1,
    paths: ['m15 5-7 7 7 7']
  },
  image: {
    style: 'stroke',
    strokeWidth: 1,
    paths: [
      'M3 5h18v14H3z',
      'M8 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
      'm6 17 4.5-4.5 3 3 3-3 4.5 4.5'
    ]
  },
  popout: {
    style: 'stroke',
    strokeWidth: 1,
    paths: [
      'M13 4h7v7',
      'M19 4l-7 7',
      'M16 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h6'
    ]
  },
  palette: {
    style: 'stroke',
    strokeWidth: 1,
    paths: [
      'M12 3a9 9 0 0 0 0 18c1.66 0 3-1.34 3-3 0-.55-.22-1.05-.58-1.41C14.06 15.21 13.5 15 13.5 15c-1.1 0-2 .9-2 2a2 2 0 0 0 2 2c.64 0 1.68-.28 2.4-.85.6-.47 1.27-1.15 1.96-1.9C19.93 15.4 21 13.42 21 11 21 6.58 17.42 3 12 3zM7 12a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm3-5a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm5.5 1.5a1 1 0 1 1 0-2 1 1 0 0 1 0 2zM19 12a1 1 0 1 1 0-2 1 1 0 0 1 0 2z'
    ]
  },
  sort: {
    style: 'stroke',
    strokeWidth: 1,
    paths: ['M12 4v16', 'M7 9l5-5 5 5', 'M17 15l-5 5-5-5']
  },
  trash: {
    style: 'stroke',
    strokeWidth: 1,
    paths: [
      'M3 6h18',
      'M8 6V4h8v2',
      'm19 6-1 14H6l-1-14',
      'M10 11v6',
      'M14 11v6'
    ]
  },
  pencil: {
    style: 'stroke',
    strokeWidth: 1,
    paths: ['M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z']
  },
  more: {
    style: 'stroke',
    strokeWidth: 1,
    paths: ['M12 6h2', 'M12 12h2', 'M12 18h2']
  },
  'check-square': {
    style: 'stroke',
    strokeWidth: 1,
    paths: ['M4 4h16v16H4z', 'm9 12 2 2 4-4']
  },
  quote: {
    style: 'stroke',
    strokeWidth: 1,
    paths: ['M7 6h4v5c0 3-2 5-4 5', 'M15 6h4v5c0 3-2 5-4 5']
  },
  brush: {
    style: 'stroke',
    strokeWidth: 1,
    paths: ['M14 3l7 7-10 10H4v-7z']
  },
  'chevron-down': {
    style: 'stroke',
    strokeWidth: 1,
    paths: ['m5 9 7 7 7-7']
  },
  check: {
    style: 'stroke',
    strokeWidth: 1,
    paths: ['m3 12.5 6 6L21 6']
  },
  'arrow-up': {
    style: 'stroke',
    strokeWidth: 1,
    paths: ['M12 20V4', 'm5 11 7-7 7 7']
  },
  'arrow-down': {
    style: 'stroke',
    strokeWidth: 1,
    paths: ['M12 4v16', 'm19 13-7 7-7-7']
  },
  file: {
    style: 'stroke',
    strokeWidth: 1,
    paths: ['M6 2h8l6 6v14H6z', 'M14 2v6h6']
  }
}
