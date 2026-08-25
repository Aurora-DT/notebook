/**
 * UI 状态：置顶、侧边栏宽度/收缩、主题、查找面板、侧边栏视图模式、自定义 prompt 对话框、设置面板
 * - 配置相关的响应式状态是主进程配置在渲染层的本地镜像，启动时 loadConfig 灌入
 * - 所有写操作统一走 setConfigValue：track 字段自动走 config:set-debounced，其余立即写
 */
import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import { ipc } from '../services/ipc'
import { AppConfig, NoteSortField, NoteSortOrder } from '@shared/types'
import { configSchema, isTrackedKey } from '@shared/config/schema'

// 从 schema 推导侧边栏宽度边界（取代 SIDEBAR_MIN/MAX 魔法值）
const SIDEBAR_MIN = configSchema.sidebar.sidebarWidth.min ?? 108
const SIDEBAR_MAX = configSchema.sidebar.sidebarWidth.max ?? 360

export const useUiStore = defineStore('ui', () => {
  const alwaysOnTop = ref(false)
  /** 关闭主窗口时的行为：quit 完全退出 / tray 最小化到托盘 */
  const closeAction = ref<NonNullable<AppConfig['closeAction']>>('quit')
  const sidebarWidth = ref(220)
  const sidebarCollapsed = ref(false)
  const theme = ref<NonNullable<AppConfig['theme']>>('system')
  /** 配色方案：warm 暖琥珀（默认）/ classic 经典蓝 / onenote OneNote 紫 */
  const palette = ref<NonNullable<AppConfig['palette']>>('warm')
  /** 圆角风格：rounded 圆角（默认）/ sharp 尖角 */
  const cornerStyle = ref<NonNullable<AppConfig['cornerStyle']>>('rounded')
  const searchOpen = ref(false)
  /** 笔记列表排序字段 */
  const noteSortField = ref<NoteSortField>('updatedAt')
  /** 笔记列表排序方向 */
  const noteSortOrder = ref<NoteSortOrder>('desc')
  /** 编辑区字号（schema 默认 15px） */
  const fontSize = ref(15)
  /** 编辑区字体（枚举键：mono/system/sans/serif） */
  const fontFamily = ref<'mono' | 'system' | 'sans' | 'serif'>('mono')
  /** 自定义系统字体全名（非空时优先于 fontFamily 预设） */
  const customFont = ref('')
  /** 状态栏是否显示字数/行数 */
  const showWordCount = ref(true)
  /** 编辑区内容最大宽度（px，0 = 全宽） */
  const contentMaxWidth = ref(0)
  /** 是否根据内容自动生成标题 */
  const autoTitle = ref(true)
  /** 是否自动保存 */
  const autoSave = ref(true)
  /** 自动保存间隔（毫秒） */
  const autoSaveDelay = ref(2000)
  /** 是否显示速记入口（屏幕边缘悬浮旗子） */
  const showQuickNote = ref(true)
  /** 通过速记入口新建的笔记是否默认置顶 */
  const quickNotePinned = ref(true)
  /** 侧栏布局：tree 单击·树形展开 / views 双击·双视图打开 */
  const sidebarLayout = ref<'tree' | 'views'>('views')
  /** 双视图模式下的当前层级：notebooks 笔记本列表 / notes 笔记列表（会话态，不持久化） */
  const sidebarSection = ref<'notebooks' | 'notes'>('notebooks')
  /** 设置面板抽屉 */
  const settingsOpen = ref(false)
  /** 快速切换器（Ctrl+K / Ctrl+E） */
  const quickSwitcherOpen = ref(false)

  /** 自定义 prompt 对话框状态（Electron 中原生 prompt 被禁用） */
  const promptState = ref<{
    visible: boolean
    title: string
    placeholder: string
    value: string
    resolve: ((v: string | null) => void) | null
  }>({
    visible: false,
    title: '',
    placeholder: '',
    value: '',
    resolve: null
  })

  /** 自定义 confirm 对话框状态（Electron 中原生 confirm 被禁用） */
  const confirmState = ref<{
    visible: boolean
    title: string
    message: string
    danger: boolean
    resolve: ((v: boolean) => void) | null
  }>({
    visible: false,
    title: '',
    message: '',
    danger: false,
    resolve: null
  })

  /**
   * 弹出自定义输入对话框，返回用户输入的字符串；取消则返回 null。
   * 用法：const name = await ui.prompt('标题', '默认值', '占位符')
   */
  function prompt(title: string, defaultValue = '', placeholder = ''): Promise<string | null> {
    return new Promise((resolve) => {
      promptState.value = {
        visible: true,
        title,
        placeholder,
        value: defaultValue,
        resolve
      }
    })
  }

  /** 确认输入 */
  function resolvePrompt(value: string): void {
    const resolve = promptState.value.resolve
    promptState.value = { visible: false, title: '', placeholder: '', value: '', resolve: null }
    if (resolve) resolve(value)
  }

  /** 取消输入 */
  function cancelPrompt(): void {
    const resolve = promptState.value.resolve
    promptState.value = { visible: false, title: '', placeholder: '', value: '', resolve: null }
    if (resolve) resolve(null)
  }

  /**
   * 弹出自定义确认对话框，返回用户是否确认。
   * 用法：if (await ui.confirm('标题', '提示信息', true))
   */
  function confirm(title: string, message = '', danger = false): Promise<boolean> {
    return new Promise((resolve) => {
      confirmState.value = {
        visible: true,
        title,
        message,
        danger,
        resolve
      }
    })
  }

  /** 确认 */
  function resolveConfirm(value: boolean): void {
    const resolve = confirmState.value.resolve
    confirmState.value = { visible: false, title: '', message: '', danger: false, resolve: null }
    if (resolve) resolve(value)
  }

  /** 主题/配色：切换时立即应用到根元素（data-theme 明暗 + data-palette 配色方案） */
  function applyTheme(): void {
    const root = document.documentElement
    if (theme.value === 'system') {
      const dark = window.matchMedia('(prefers-color-scheme: dark)').matches
      root.setAttribute('data-theme', dark ? 'dark' : 'light')
    } else {
      root.setAttribute('data-theme', theme.value)
    }
    root.setAttribute('data-palette', palette.value)
    root.setAttribute('data-corner', cornerStyle.value)
  }
  // 设置面板修改主题/配色/圆角风格后即时生效（无需刷新）
  watch([theme, palette, cornerStyle], () => applyTheme())

  /**
   * 用一份完整配置同步本地镜像（启动加载与跨窗口广播共用）。
   * 仅同步本 store 持有的渲染层字段，主题即时应用。
   */
  function syncConfig(cfg: AppConfig): void {
    alwaysOnTop.value = cfg.alwaysOnTop
    closeAction.value = cfg.closeAction ?? 'quit'
    sidebarWidth.value = cfg.sidebarWidth
    sidebarCollapsed.value = cfg.sidebarCollapsed
    theme.value = cfg.theme
    palette.value = cfg.palette ?? 'warm'
    cornerStyle.value = cfg.cornerStyle ?? 'rounded'
    noteSortField.value = cfg.noteSortField ?? 'updatedAt'
    noteSortOrder.value = cfg.noteSortOrder ?? 'desc'
    fontSize.value = cfg.fontSize
    fontFamily.value = cfg.fontFamily
    customFont.value = cfg.customFont
    showWordCount.value = cfg.showWordCount
    contentMaxWidth.value = cfg.contentMaxWidth
    autoTitle.value = cfg.autoTitle
    autoSave.value = cfg.autoSave
    autoSaveDelay.value = cfg.autoSaveDelay
    showQuickNote.value = cfg.showQuickNote
    quickNotePinned.value = cfg.quickNotePinned
    sidebarLayout.value = cfg.sidebarLayout ?? 'views'
    // 切换布局时回到双视图的笔记本层
    if (cfg.sidebarLayout === 'views') sidebarSection.value = 'notebooks'
    applyTheme()
  }

  async function loadConfig(): Promise<void> {
    syncConfig(await ipc.config.get())
  }

  /**
   * 配置写入入口：track 字段（如 sidebarWidth）走防抖，其余立即写。
   * 所有配置变更必须经过此函数，保证主进程持有唯一 truth。
   */
  async function setConfigValue(patch: Partial<AppConfig>): Promise<void> {
    const tracked = (Object.keys(patch) as string[]).some((k) => isTrackedKey(k))
    if (tracked) {
      await ipc.config.setDebounced(patch)
    } else {
      await ipc.config.set(patch)
    }
  }

  /**
   * 设置面板统一写入：先同步本地镜像（即时生效），再持久化。
   * 仅处理本 store 持有的配置字段。
   */
  async function setConfig(patch: Partial<AppConfig>): Promise<void> {
    if ('theme' in patch) theme.value = patch.theme!
    if ('palette' in patch) palette.value = patch.palette!
    if ('cornerStyle' in patch) cornerStyle.value = patch.cornerStyle!
    if ('alwaysOnTop' in patch) alwaysOnTop.value = patch.alwaysOnTop!
    if ('closeAction' in patch) closeAction.value = patch.closeAction ?? 'quit'
    if ('sidebarWidth' in patch) sidebarWidth.value = patch.sidebarWidth!
    if ('sidebarCollapsed' in patch) sidebarCollapsed.value = patch.sidebarCollapsed!
    if ('noteSortField' in patch) noteSortField.value = patch.noteSortField!
    if ('noteSortOrder' in patch) noteSortOrder.value = patch.noteSortOrder!
    if ('fontSize' in patch) fontSize.value = patch.fontSize!
    if ('fontFamily' in patch) fontFamily.value = patch.fontFamily ?? 'mono'
    if ('customFont' in patch) customFont.value = patch.customFont ?? ''
    if ('showWordCount' in patch) showWordCount.value = patch.showWordCount!
    if ('autoTitle' in patch) autoTitle.value = patch.autoTitle!
    if ('autoSave' in patch) autoSave.value = patch.autoSave!
    if ('autoSaveDelay' in patch) autoSaveDelay.value = patch.autoSaveDelay!
    if ('showQuickNote' in patch) showQuickNote.value = patch.showQuickNote!
    if ('quickNotePinned' in patch) quickNotePinned.value = patch.quickNotePinned!
    if ('sidebarLayout' in patch) {
      sidebarLayout.value = patch.sidebarLayout ?? 'views'
      // 切到双视图时回到笔记本层，切到树形时无层级概念
      if (sidebarLayout.value === 'views') sidebarSection.value = 'notebooks'
    }
    await setConfigValue(patch)
  }

  /** 双视图：进入笔记层（显示当前笔记本的笔记列表） */
  function showNotesView(): void {
    sidebarSection.value = 'notes'
  }
  /** 双视图：返回笔记本层（显示所有笔记本） */
  function showNotebooksView(): void {
    sidebarSection.value = 'notebooks'
  }

  /**
   * 设置笔记列表排序：点击同字段切换升降序，点击新字段则使用该字段（默认降序）
   */
  async function setNoteSort(field: NoteSortField, order?: NoteSortOrder): Promise<void> {
    if (order) {
      noteSortOrder.value = order
    } else if (field === noteSortField.value) {
      noteSortOrder.value = noteSortOrder.value === 'desc' ? 'asc' : 'desc'
    } else {
      noteSortOrder.value = 'desc'
    }
    noteSortField.value = field
    await setConfigValue({
      noteSortField: noteSortField.value,
      noteSortOrder: noteSortOrder.value
    })
  }

  /** 主窗口置顶切换：窗口级置顶 + 同步持久化到 config（仅主窗口可调） */
  async function toggleAlwaysOnTop(): Promise<void> {
    const next = await ipc.win.toggleTop()
    alwaysOnTop.value = next
    await setConfigValue({ alwaysOnTop: next })
  }

  async function toggleSidebar(): Promise<void> {
    const collapsed = await ipc.win.toggleSidebar()
    sidebarCollapsed.value = collapsed
  }

  async function setSidebarWidth(px: number): Promise<void> {
    const clamped = Math.max(SIDEBAR_MIN, Math.min(SIDEBAR_MAX, Math.round(px)))
    sidebarWidth.value = clamped
    // 高频拖拽：本地立即更新 + IPC 防抖落盘（track 字段）
    await setConfigValue({ sidebarWidth: clamped })
  }

  function toggleSearch(): void {
    searchOpen.value = !searchOpen.value
  }

  function focusSearch(): void {
    searchOpen.value = true
  }

  function openSettings(): void {
    settingsOpen.value = true
  }

  function closeSettings(): void {
    settingsOpen.value = false
  }

  function openQuickSwitcher(): void {
    quickSwitcherOpen.value = true
  }
  function closeQuickSwitcher(): void {
    quickSwitcherOpen.value = false
  }
  function toggleQuickSwitcher(): void {
    quickSwitcherOpen.value = !quickSwitcherOpen.value
  }

  return {
    alwaysOnTop,
    closeAction,
    sidebarWidth,
    sidebarCollapsed,
    theme,
    palette,
    cornerStyle,
    searchOpen,
    noteSortField,
    noteSortOrder,
    fontSize,
    fontFamily,
    customFont,
    showWordCount,
    contentMaxWidth,
    autoTitle,
    autoSave,
    autoSaveDelay,
    showQuickNote,
    quickNotePinned,
    sidebarLayout,
    sidebarSection,
    showNotesView,
    showNotebooksView,
    settingsOpen,
    quickSwitcherOpen,
    promptState,
    confirmState,
    loadConfig,
    syncConfig,
    applyTheme,
    setConfig,
    toggleAlwaysOnTop,
    toggleSidebar,
    setSidebarWidth,
    setNoteSort,
    toggleSearch,
    focusSearch,
    openSettings,
    closeSettings,
    openQuickSwitcher,
    closeQuickSwitcher,
    toggleQuickSwitcher,
    prompt,
    resolvePrompt,
    cancelPrompt,
    confirm,
    resolveConfirm
  }
})
