<script setup lang="ts">
/**
 * 单行头部（44px）：合并原标题栏与工具栏
 * - 左侧面包屑：主窗口「笔记本 › 笔记标题」，独立笔记窗口仅标题；整行为拖拽区，双击最大化
 * - 动作区：新建（＋）/ 查找（🔍）/ 插入图片（🖼）/ 在新窗口打开 / 外观（🎨）/ 设置（⚙）
 * - 窗口控制：置顶图钉（每窗口独立持久化）/ 最小化 / 最大化还原 / 关闭
 * - 保存入口：Ctrl+S + 自动保存 + 状态栏保存指示器点击（头部不放保存按钮）
 */
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { currentRoute } from '../router'
import { useNotesStore } from '../stores/notes'
import { useUiStore } from '../stores/ui'
import { useEditor } from '../composables/useEditor'
import { ipc } from '../services/ipc'
import AppIcon from './AppIcon.vue'
import Dropdown from './Dropdown.vue'
import SwatchCard from './SwatchCard.vue'

const notes = useNotesStore()
const ui = useUiStore()
const editor = useEditor()
const route = currentRoute

const isNoteWindow = computed(() => route.value.path === '/note/:id')
const noteWindowId = computed(() => route.value.params.id ?? null)
/** 尖角/Office 外观下 chrome 图标更大更锐；Material 套保持原尺寸 */
const sharp = computed(() => ui.cornerStyle === 'sharp')

/** 当前窗口是否最大化（靠主进程事件驱动） */
const maximized = ref(false)
/** 笔记窗口独立持有的置顶/标题状态 */
const notePinned = ref(false)
const noteTitle = ref('笔记')

/** 面包屑：主窗口显示「笔记本名 › 笔记标题」 */
const crumbNotebook = computed(() => notes.currentNotebook?.name ?? '')
const crumbNote = computed(() =>
  isNoteWindow.value ? noteTitle.value : notes.current?.title || '无标题'
)

/** 当前窗口置顶：笔记窗口读 note.pinned，主窗口读 config */
const pinned = computed(() => (isNoteWindow.value ? notePinned.value : ui.alwaysOnTop))

/* 窗口控制 */
function minimize(): void {
  ipc.win.minimize()
}
async function toggleMaximize(): Promise<void> {
  maximized.value = await ipc.win.toggleMaximize()
}
function close(): void {
  ipc.win.close()
}

/** 切换置顶：只作用于当前窗口并持久化 */
async function togglePin(): Promise<void> {
  if (isNoteWindow.value) {
    const id = noteWindowId.value
    if (!id) return
    const next = !notePinned.value
    notePinned.value = next // 即时反馈
    await ipc.win.setTop(next)
    await notes.setPinned(id, next)
  } else {
    await ui.toggleAlwaysOnTop()
  }
}

/* 动作区 */
function onNewNote(): void {
  notes.create()
}
async function onNewNotebook(): Promise<void> {
  const name = await ui.prompt('请输入笔记本名称', '新笔记本', '笔记本名称')
  if (!name || !name.trim()) return
  const nb = await notes.createNotebook(name.trim())
  if (nb) {
    await notes.selectNotebook(nb.id)
    await notes.create()
  }
}
function onSearch(): void {
  ui.toggleSearch()
}
async function onInsertImage(): Promise<void> {
  const picked = await ipc.image.pick()
  if (!picked) return
  editor.insertImage(picked.dataUrl)
}
function onPopOut(): void {
  if (notes.currentId) notes.openInNewWindow(notes.currentId)
}
function onSettings(): void {
  ui.openSettings()
}

/* 外观快速切换选项 */
const themeOptions = ['light', 'dark', 'system']
const themeLabels: Record<string, string> = { light: '浅色', dark: '深色', system: '跟随系统' }
const paletteOptions = ['warm', 'classic', 'onenote']
const paletteLabels: Record<string, string> = { warm: '暖琥珀', classic: '经典蓝', onenote: 'OneNote 紫' }
const cornerOptions = ['rounded', 'sharp']
const cornerLabels: Record<string, string> = { rounded: 'Material', sharp: 'Office' }

let unsubMaximize: (() => void) | null = null

onMounted(async () => {
  unsubMaximize = ipc.win.onMaximizeState((m) => {
    maximized.value = m
  })
  if (isNoteWindow.value && noteWindowId.value) {
    const n = await ipc.note.get(noteWindowId.value)
    if (n) {
      notePinned.value = !!n.pinned
      noteTitle.value = n.title
    }
  }
})

onBeforeUnmount(() => {
  unsubMaximize?.()
})

// 列表中的笔记更新时同步到本窗口状态
watch(
  () => notes.current,
  (n) => {
    if (n && n.id === noteWindowId.value) {
      noteTitle.value = n.title
      notePinned.value = !!n.pinned
    }
  }
)
</script>

<template>
  <header class="app-header">
    <!-- 左侧：面包屑（拖拽区，双击最大化由 Tauri 拖拽区原生处理） -->
    <div
      class="crumb"
      data-tauri-drag-region="deep"
    >
      <template v-if="!isNoteWindow && crumbNotebook">
        <AppIcon
          name="notebook"
          :size="sharp ? 18 : 14"
        />
        <span class="crumb-nb">{{ crumbNotebook }}</span>
        <span class="sep">
          <AppIcon
            name="chevron-right"
            :size="10"
          />
        </span>
      </template>
      <span class="cur">{{ crumbNote }}</span>
    </div>

    <!-- 中间：动作区 -->
    <div class="h-actions">
      <Dropdown>
        <template #trigger="{ toggle, open }">
          <button
            class="ib"
            :class="{ active: open }"
            title="新建 (Ctrl+N)"
            @click="toggle"
          >
            <AppIcon
              name="plus"
              :size="sharp ? 18 : 15"
            />
          </button>
        </template>
        <template #default="{ close }">
          <div
            class="ctx-item"
            @click="onNewNote(); close()"
          >
            <AppIcon
              name="plus"
              :size="14"
            />
            <span>新建笔记</span>
          </div>
          <div
            class="ctx-item"
            @click="onNewNotebook(); close()"
          >
            <AppIcon
              name="notebook"
              :size="14"
            />
            <span>新建笔记本</span>
          </div>
        </template>
      </Dropdown>
      <button
        class="ib"
        title="查找 (Ctrl+F)"
        @click="onSearch"
      >
        <AppIcon
          name="search"
          :size="sharp ? 18 : 15"
        />
      </button>
      <button
        class="ib"
        title="插入图片"
        @click="onInsertImage"
      >
        <AppIcon
          name="image"
          :size="sharp ? 18 : 15"
        />
      </button>
      <button
        v-if="!isNoteWindow"
        class="ib"
        title="在新窗口打开"
        @click="onPopOut"
      >
        <AppIcon name="popout" :size="sharp ? 18 : 15" />
      </button>
      <Dropdown right>
        <template #trigger="{ toggle, open }">
          <button
            class="ib"
            :class="{ active: open }"
            title="外观"
            @click="toggle"
          >
            <AppIcon name="palette" :size="sharp ? 18 : 15" />
          </button>
        </template>
        <template #default>
          <div
            class="appearance-panel"
          >
            <!-- 主题：预览卡片 -->
            <div class="appear-sec">
              <span class="appear-label">主题</span>
              <div class="appear-cards">
                <SwatchCard
                  v-for="opt in themeOptions"
                  :key="opt"
                  :active="ui.theme === opt"
                  :label="themeLabels[opt]"
                  @pick="ui.setConfig({ theme: opt } as any)"
                >
                  <span class="theme-swatch" :class="`theme-${opt}`">
                    <!-- 跟随系统：左右分栏展示浅色/深色 -->
                    <template v-if="opt === 'system'">
                      <span class="sw-half sw-light">
                        <span class="sw-bar" />
                        <span class="sw-row">
                          <span class="sw-side" />
                          <span class="sw-content">
                            <span class="sw-line" />
                            <span class="sw-line half" />
                          </span>
                        </span>
                      </span>
                      <span class="sw-half sw-dark">
                        <span class="sw-bar" />
                        <span class="sw-row">
                          <span class="sw-side" />
                          <span class="sw-content">
                            <span class="sw-line" />
                            <span class="sw-line half" />
                          </span>
                        </span>
                      </span>
                    </template>
                    <template v-else>
                      <span class="sw-bar" />
                      <span class="sw-row">
                        <span class="sw-side" />
                        <span class="sw-content">
                          <span class="sw-line" />
                          <span class="sw-line half" />
                        </span>
                      </span>
                    </template>
                  </span>
                </SwatchCard>
              </div>
            </div>
            <!-- 配色方案：预着色板卡片 -->
            <div class="appear-sec">
              <span class="appear-label">配色</span>
              <div class="appear-cards">
                <SwatchCard
                  v-for="opt in paletteOptions"
                  :key="opt"
                  :active="ui.palette === opt"
                  :label="paletteLabels[opt]"
                  @pick="ui.setConfig({ palette: opt } as any)"
                >
                  <span class="palette-swatch" :class="`palette-${opt}`">
                    <span class="ps-bar" />
                    <span class="ps-row">
                      <span class="ps-side" />
                      <span class="ps-content">
                        <span class="ps-line" />
                        <span class="ps-line half" />
                        <span class="ps-line ps-accent-line" />
                      </span>
                    </span>
                  </span>
                </SwatchCard>
              </div>
            </div>
            <!-- 图标风格：形状预览卡片 -->
            <div class="appear-sec">
              <span class="appear-label">风格</span>
              <div class="appear-cards">
                <SwatchCard
                  v-for="opt in cornerOptions"
                  :key="opt"
                  :active="ui.cornerStyle === opt"
                  :label="cornerLabels[opt]"
                  @pick="ui.setConfig({ cornerStyle: opt } as any)"
                >
                  <span class="corner-swatch" :class="`corner-${opt}`">
                    <span class="cmock" :class="`cmock-${opt}`">
                      <span class="cmock-bar" />
                      <span class="cmock-row">
                        <span class="cmock-ico" />
                        <span class="cmock-ico" />
                      </span>
                      <span class="cmock-line" />
                      <span class="cmock-line short" />
                    </span>
                  </span>
                </SwatchCard>
              </div>
            </div>
          </div>
        </template>
      </Dropdown>
      <button
        class="ib"
        title="设置 (Ctrl+,)"
        @click="onSettings"
      >
        <AppIcon name="settings" :size="sharp ? 18 : 15" />
      </button>
    </div>

    <!-- 右侧：窗口控制 -->
    <div class="win-ctl">
      <button
        class="wb pin"
        :class="{ active: pinned }"
        :title="pinned ? '取消置顶' : '窗口置顶'"
        :aria-pressed="pinned"
        aria-label="窗口置顶"
        @click="togglePin"
      >
        <AppIcon
          name="pin"
          :size="sharp ? 16 : 13"
        />
      </button>
      <button
        class="wb"
        title="最小化"
        @click="minimize"
      >
        <AppIcon
          name="minimize"
          :size="sharp ? 16 : 13"
        />
      </button>
      <button
        class="wb"
        :title="maximized ? '还原' : '最大化'"
        @click="toggleMaximize"
      >
        <AppIcon
          :name="maximized ? 'restore' : 'maximize'"
          :size="sharp ? 16 : 13"
        />
      </button>
      <button
        class="wb close"
        title="关闭"
        @click="close"
      >
        <AppIcon
          name="close"
          :size="sharp ? 16 : 13"
        />
      </button>
    </div>
  </header>
</template>

<style scoped>
.app-header {
  flex-shrink: 0;
  height: var(--header-h, 44px);
  display: flex;
  align-items: center;
  background: var(--bg-elevated);
  border-bottom: 1px solid var(--border);
  user-select: none;
  -webkit-app-region: drag;
}
/* 面包屑：可拖拽，标题超长省略 */
.crumb {
  display: flex;
  align-items: center;
  gap: var(--space-2, 8px);
  padding: 0 var(--space-3, 12px);
  min-width: 0;
  height: 100%;
  font-size: var(--fs-small);
  color: var(--text-muted);
}
.crumb .crumb-nb {
  white-space: nowrap;
  color: var(--text-muted);
}
.crumb .sep {
  opacity: 0.6;
}
.crumb .cur {
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 320px;
}
/* 动作区与窗口控制不可拖拽 */
.h-actions,
.win-ctl,
button {
  -webkit-app-region: no-drag;
}
.h-actions {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: var(--space-1, 4px);
  padding-right: var(--space-2, 8px);
}
/* 图标按钮 */
.ib {
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border-radius: var(--radius-sm, 4px);
  color: var(--text-muted);
}
.ib:hover {
  background: var(--bg-hover);
  color: var(--text);
}
.ib.active {
  background: var(--bg-active);
  color: var(--accent);
}
/* 插入下拉菜单项 */
.ctx-item {
  display: flex;
  align-items: center;
  gap: var(--space-2, 8px);
  width: 100%;
  padding: var(--space-1, 6px) 10px;
  border-radius: var(--radius-sm, 4px);
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
  font-size: var(--fs-base);
  color: var(--text);
}
.ctx-item:hover {
  background: var(--bg-hover);
}
/* 外观快速切换面板（主题/配色/圆角 预览卡片） */
.appearance-panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-2, 8px);
  padding: var(--space-2, 8px);
  width: 252px;
  /* 小窗口（独立笔记窗口）内超出可视高度时内部滚动，避免被窗口下缘裁切 */
  max-height: calc(100vh - 88px);
  overflow-y: auto;
}
.appear-sec {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.appear-label {
  font-size: var(--fs-small, 12px);
  color: var(--text-muted);
}
.appear-cards {
  display: flex;
  gap: 8px;
  width: 100%;
}
/* 预览小窗口（色板来自各主题 CSS 变量，与真实 UI 一致） */
.theme-swatch {
  display: flex;
  flex-direction: column;
  height: 54px;
  border: 1px solid var(--border);
  border-radius: var(--radius-deco);
  overflow: hidden;
  background: var(--sw-bg);
}
.theme-swatch.theme-light {
  --sw-bg: #fbfaf7;
  --sw-elev: #f3f1ec;
  --sw-line: #e3e0d8;
  --sw-muted: #c8c0b4;
  --sw-accent: #b45309;
}
.theme-swatch.theme-dark {
  --sw-bg: #1b1917;
  --sw-elev: #211e1b;
  --sw-line: #332f29;
  --sw-muted: #5a544c;
  --sw-accent: #f0a43c;
}
.theme-swatch.theme-system {
  flex-direction: row;
  background: none;
}
.sw-half {
  display: flex;
  flex-direction: column;
  width: 50%;
  min-width: 0;
  overflow: hidden;
}
.sw-half.sw-light {
  --sw-bg: #fbfaf7;
  --sw-elev: #f3f1ec;
  --sw-line: #e3e0d8;
  --sw-muted: #c8c0b4;
  --sw-accent: #b45309;
  background: var(--sw-bg);
}
.sw-half.sw-dark {
  --sw-bg: #1b1917;
  --sw-elev: #211e1b;
  --sw-line: #332f29;
  --sw-muted: #5a544c;
  --sw-accent: #f0a43c;
  background: var(--sw-bg);
  border-left: 1px solid rgba(128, 128, 128, 0.45);
}
.sw-bar {
  display: block;
  flex-shrink: 0;
  height: 9px;
  background: var(--sw-elev);
  border-bottom: 1px solid var(--sw-line);
  position: relative;
}
.sw-bar::after {
  content: '';
  position: absolute;
  left: 5px;
  top: 2px;
  width: 16px;
  height: 3px;
  border-radius: var(--radius-xs);
  background: var(--sw-accent);
}
.sw-row {
  display: flex;
  flex: 1;
  min-height: 0;
}
.sw-side {
  flex-shrink: 0;
  width: 15px;
  background: var(--sw-elev);
  border-right: 1px solid var(--sw-line);
}
.sw-content {
  flex: 1;
  min-width: 0;
  padding: 5px 6px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.sw-line {
  display: block;
  height: 3px;
  border-radius: var(--radius-xs);
  background: var(--sw-muted);
  width: 75%;
}
.sw-line.half {
  width: 45%;
  background: var(--sw-accent);
}
/* 配色方案预览（固定色板，不随当前配色变化） */
.palette-swatch {
  display: flex;
  flex-direction: column;
  height: 54px;
  border: 1px solid var(--border);
  border-radius: var(--radius-deco);
  overflow: hidden;
  background: var(--sw-bg);
}
.palette-swatch.palette-warm {
  --sw-bg: #fbfaf7;
  --sw-elev: #f3f1ec;
  --sw-line: #e3e0d8;
  --sw-muted: #c8c0b4;
  --sw-accent: #b45309;
}
.palette-swatch.palette-classic {
  --sw-bg: #ffffff;
  --sw-elev: #f3f3f3;
  --sw-line: #e0e0e0;
  --sw-muted: #b8b8b8;
  --sw-accent: #0288d1;
}
.palette-swatch.palette-onenote {
  --sw-bg: #ffffff;
  --sw-elev: #f8f8f8;
  --sw-line: #e6e6e6;
  --sw-muted: #c3c3ce;
  --sw-accent: #7719aa;
}
.ps-bar {
  display: block;
  flex-shrink: 0;
  height: 9px;
  background: var(--sw-elev);
  border-bottom: 1px solid var(--sw-line);
  position: relative;
}
.ps-bar::after {
  content: '';
  position: absolute;
  left: 5px;
  top: 2px;
  width: 16px;
  height: 3px;
  border-radius: var(--radius-xs);
  background: var(--sw-accent);
}
.ps-row {
  display: flex;
  flex: 1;
  min-height: 0;
}
.ps-side {
  flex-shrink: 0;
  width: 15px;
  background: var(--sw-elev);
  border-right: 1px solid var(--sw-line);
}
.ps-content {
  flex: 1;
  min-width: 0;
  padding: 5px 6px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.ps-line {
  display: block;
  height: 3px;
  border-radius: var(--radius-xs);
  background: var(--sw-muted);
  width: 75%;
}
.ps-line.half {
  width: 45%;
}
.ps-line.ps-accent-line {
  width: 60%;
  background: var(--sw-accent);
}
/* 圆角风格预览：迷你窗口模拟，从「边角/投影/控件」三处区分
   圆角(Material)与尖角(Office)
   注意：两块预览用固定值，不引用 --radius-*，避免随当前角风格被拉变形 */
.corner-swatch {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 54px;
  border: 1px solid var(--border);
  border-radius: var(--radius-deco);
  overflow: hidden;
  background: var(--bg-elevated);
}
.cmock {
  display: flex;
  flex-direction: column;
  width: 42px;
  height: 32px;
  border: 1px solid var(--border);
  background: var(--bg);
  overflow: hidden;
}
.cmock-rounded {
  border-radius: 5px;
  box-shadow:
    0 1px 3px color-mix(in srgb, var(--text) 16%, transparent),
    0 3px 6px color-mix(in srgb, var(--text) 8%, transparent);
}
.cmock-sharp {
  border-radius: 0;
  box-shadow: none;
  border-color: color-mix(in srgb, var(--text) 26%, transparent);
}
.cmock-bar {
  flex-shrink: 0;
  height: 7px;
  background: var(--bg-elevated);
  border-bottom: 1px solid var(--border);
}
.cmock-row {
  display: flex;
  gap: 3px;
  padding: 4px 4px 0;
}
.cmock-ico {
  width: 6px;
  height: 6px;
}
.cmock-rounded .cmock-ico {
  border-radius: 2px;
  background: var(--accent);
}
.cmock-sharp .cmock-ico {
  border-radius: 0;
  background: transparent;
  border: 1px solid var(--accent);
}
.cmock-line {
  height: 3px;
  margin: 4px 4px 0;
  background: var(--bg-hover);
}
.cmock-rounded .cmock-line {
  border-radius: 1px;
}
.cmock-sharp .cmock-line {
  border-radius: 0;
}
.cmock-line.short {
  width: 58%;
}
/* 窗口控制 */
.win-ctl {
  display: flex;
  align-items: center;
  height: 100%;
  border-left: 1px solid var(--border);
}
.wb {
  width: 40px;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: transparent;
  color: var(--text-muted);
  cursor: pointer;
  padding: 0;
}
.wb:hover {
  background: var(--bg-hover);
  color: var(--text);
}
.wb.close:hover {
  background: var(--danger);
  color: #fff;
}
/* 置顶激活：accent 底色高亮，一眼可辨 */
.wb.pin.active {
  background: var(--accent);
  color: var(--bg-elevated);
}
.wb.pin.active:hover {
  background: var(--accent);
  opacity: 0.9;
}
</style>
