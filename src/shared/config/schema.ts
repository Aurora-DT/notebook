/**
 * 配置 Schema（单一事实来源）
 * - 一份 schema 同时产出：类型、默认值、校验规则、分组、防抖标识、UI 表单元数据
 * - 主进程 ConfigManager 读盘 → resolveConfig（校验 + 补默认 + 丢弃未知字段 + 版本迁移）
 */
import type { ConfigField, ConfigSchema, InferConfig, WindowBounds } from './types'

/** 当前配置结构版本（存于 config.json 的 version 字段） */
export const CONFIG_VERSION = 2

/**
 * 版本迁移表：key 为目标版本号，value 为迁移函数。
 * 未来变更配置结构时，追加一条即可，resolveConfig 会按版本逐级迁移。
 */
const migrations: {
  toVersion: number
  migrate: (raw: Record<string, unknown>) => Record<string, unknown>
}[] = [
  {
    // v2：树形侧栏取代「笔记本/笔记」双视图，删除 sidebarView
    toVersion: 2,
    migrate: (raw) => {
      const next = { ...raw }
      delete next.sidebarView
      return next
    }
  }
]

export const configSchema = {
  appearance: {
    theme: {
      type: 'enum',
      options: ['light', 'dark', 'system'] as const,
      default: 'system',
      label: '主题',
      optionLabels: { light: '浅色', dark: '深色', system: '跟随系统' }
    },
    palette: {
      type: 'enum',
      options: ['warm', 'classic', 'onenote'] as const,
      default: 'warm',
      label: '配色方案',
      optionLabels: { warm: '暖琥珀', classic: '经典蓝', onenote: 'OneNote 紫' },
      description: '整体配色风格：暖中性+琥珀，经典灰阶+蓝，或 OneNote 风格紫罗兰'
    },
    cornerStyle: {
      type: 'enum',
      options: ['rounded', 'sharp'] as const,
      default: 'rounded',
      label: '圆角风格',
      optionLabels: { rounded: '圆角', sharp: '尖角' }
    }
  },
  editor: {
    autoSaveDelay: {
      type: 'number',
      default: 2000,
      min: 500,
      max: 600000,
      slider: true,
      steps: [1000, 2000, 5000, 10000, 30000, 60000, 120000, 300000, 600000],
      stepLabels: {
        1000: '1 秒',
        2000: '2 秒',
        5000: '5 秒',
        10000: '10 秒',
        30000: '30 秒',
        60000: '1 分钟',
        120000: '2 分钟',
        300000: '5 分钟',
        600000: '10 分钟'
      },
      label: '自动保存间隔',
      description: '停止输入多久后自动保存'
    },
    fontSize: {
      type: 'number',
      default: 15,
      min: 12,
      max: 28,
      slider: true,
      track: true,
      label: '编辑区字号',
      description: '编辑区基础字号（像素）'
    },
    fontFamily: {
      type: 'enum',
      options: ['mono', 'system', 'sans', 'serif'] as const,
      default: 'mono',
      label: '编辑区字体',
      optionLabels: { mono: '等宽', system: '系统默认', sans: '无衬线', serif: '衬线' }
    },
    customFont: {
      type: 'string',
      default: '',
      mainOnly: true,
      label: '自定义字体',
      description: '系统字体全名（由设置面板「更多字体」选择后填充；非空时优先于上方字体预设）'
    },
    showWordCount: {
      type: 'boolean',
      default: true,
      label: '状态栏显示字数',
      description: '在底部状态栏显示字数与行数'
    },
    contentMaxWidth: {
      type: 'number',
      default: 0,
      min: 0,
      max: 1400,
      slider: true,
      steps: [0, 640, 800, 960, 1200, 1400],
      stepLabels: { 0: '全宽', 640: '640', 800: '800', 960: '960', 1200: '1200', 1400: '1400' },
      label: '编辑区最大宽度',
      description: '内容居中限宽（0 = 全宽，不受限）'
    },
    autoTitle: {
      type: 'boolean',
      default: true,
      label: '自动生成标题',
      description: '根据内容首行自动生成标题'
    },
    autoSave: {
      type: 'boolean',
      default: true,
      label: '自动保存',
      description: '停止输入后自动保存'
    }
  },
  window: {
    alwaysOnTop: {
      type: 'boolean',
      default: false,
      // 主窗口置顶已改由标题栏图钉控制，不再出现在设置面板
      mainOnly: true,
      label: '窗口置顶'
    },
    closeAction: {
      type: 'enum',
      options: ['quit', 'tray'] as const,
      default: 'quit',
      label: '关闭主窗口时',
      optionLabels: { quit: '完全退出', tray: '最小化到托盘' },
      description: '点击主窗口关闭按钮时的行为：完全退出应用，或最小化到系统托盘'
    },
    windowBounds: {
      type: 'bounds',
      default: undefined,
      mainOnly: true,
      track: true,
      label: '窗口尺寸'
    }
  },
  quickNote: {
    showQuickNote: {
      type: 'boolean',
      default: true,
      label: '显示速记入口',
      description: '在屏幕边缘显示悬浮旗子，点击可新建一条笔记'
    },
    quickNotePinned: {
      type: 'boolean',
      default: true,
      label: '新笔记默认置顶',
      description: '通过速记入口新建的笔记默认置顶'
    }
  },
  sidebar: {
    sidebarWidth: {
      type: 'number',
      default: 220,
      min: 108,
      max: 360,
      track: true,
      slider: true,
      label: '侧边栏宽度',
      description: '侧边栏宽度（像素）'
    },
    sidebarCollapsed: {
      type: 'boolean',
      default: false,
      // 由侧边栏自身的收缩/展开按钮控制，不再出现在设置面板
      mainOnly: true,
      label: '收缩侧边栏'
    },
    noteSortField: {
      type: 'enum',
      options: ['updatedAt', 'createdAt', 'title'] as const,
      default: 'updatedAt',
      // 由侧边栏底部排序菜单控制，不再出现在设置面板
      mainOnly: true,
      label: '排序字段',
      optionLabels: { updatedAt: '更新时间', createdAt: '创建时间', title: '标题' }
    },
    noteSortOrder: {
      type: 'enum',
      options: ['asc', 'desc'] as const,
      default: 'desc',
      // 由侧边栏底部排序菜单控制，不再出现在设置面板
      mainOnly: true,
      label: '排序方向',
      optionLabels: { asc: '升序', desc: '降序' }
    },
    sidebarLayout: {
      type: 'enum',
      options: ['tree', 'views'] as const,
      default: 'views',
      label: '侧栏布局',
      optionLabels: { tree: '单击 · 树形展开', views: '双击 · 双视图打开' },
      description: '单击·树形展开：单击笔记本即展开其笔记；双击·双视图：双击笔记本进入其笔记列表、可返回'
    }
  }
} satisfies ConfigSchema

/** 由 schema 推导的扁平配置类型 */
export type AppConfig = InferConfig<typeof configSchema>

/** 分组显示名（设置面板小节标题） */
export const GROUP_LABELS: Record<string, string> = {
  appearance: '外观',
  editor: '编辑器',
  window: '窗口',
  quickNote: '速记',
  sidebar: '侧边栏'
}

/** 依据 schema 生成全默认配置 */
export function getDefaultConfig(): AppConfig {
  const out: Record<string, unknown> = {}
  for (const group of Object.values(configSchema)) {
    for (const [key, field] of Object.entries(group)) {
      out[key] = field.default
    }
  }
  return out as AppConfig
}

/** 版本迁移：从磁盘原始对象逐级迁移到当前版本 */
export function migrateConfig(raw: unknown): Record<string, unknown> {
  const source = raw && typeof raw === 'object' ? { ...(raw as Record<string, unknown>) } : {}
  const version = typeof source.version === 'number' ? source.version : 0
  let data = source
  let v = version
  while (v < CONFIG_VERSION) {
    const step = migrations.find((m) => m.toVersion === v + 1)
    if (!step) break
    data = step.migrate(data)
    v = step.toVersion
  }
  return { ...data, version: CONFIG_VERSION }
}

/**
 * 唯一入口：读盘/写入前的规范化
 * - 版本迁移
 * - 丢弃未知字段（只保留 schema 中的 key）
 * - 缺省补默认值
 * - 按 schema 校验（number 取 min/max 裁剪；enum 必须命中选项；bounds 校验形状）
 */
export function resolveConfig(raw: unknown): AppConfig {
  const data = migrateConfig(raw)
  const out: Record<string, unknown> = {}
  for (const group of Object.values(configSchema)) {
    for (const [key, field] of Object.entries(group)) {
      out[key] = validateField(field, data[key])
    }
  }
  return out as AppConfig
}

function validateField(field: ConfigField, value: unknown): unknown {
  switch (field.type) {
    case 'number': {
      if (typeof value === 'number' && Number.isFinite(value)) {
        const min = field.min ?? -Infinity
        const max = field.max ?? Infinity
        return Math.min(max, Math.max(min, value))
      }
      return field.default
    }
    case 'boolean':
      return typeof value === 'boolean' ? value : field.default
    case 'string':
      return typeof value === 'string' ? value : field.default
    case 'enum': {
      const options = field.options ?? []
      return typeof value === 'string' && options.includes(value) ? value : field.default
    }
    case 'bounds':
      return isBounds(value) ? value : field.default
    default:
      return field.default
  }
}

function isBounds(value: unknown): value is WindowBounds {
  if (!value || typeof value !== 'object') return false
  const b = value as Record<string, unknown>
  return typeof b.width === 'number' && typeof b.height === 'number'
}

/** 字段是否标记为高频（track）——渲染层写入时决定是否走防抖 */
export function isTrackedKey(key: string): boolean {
  for (const group of Object.values(configSchema)) {
    const field = (group as Record<string, ConfigField>)[key]
    if (field) return field.track === true
  }
  return false
}
