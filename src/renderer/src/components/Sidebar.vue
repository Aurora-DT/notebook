<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted } from 'vue'
import { useUiStore } from '../stores/ui'
import { useNotesStore } from '../stores/notes'
import { NoteSortField } from '@shared/types'
import NoteList from './NoteList.vue'
import NotebookList from './NotebookList.vue'
import Menu, { MenuItem } from './Menu.vue'

const ui = useUiStore()
const notes = useNotesStore()

const sidebarClass = computed(() => ({
  expanded: !ui.sidebarCollapsed,
  collapsed: ui.sidebarCollapsed
}))
const sidebarStyle = computed(() => ({
  '--sidebar-w': ui.sidebarWidth + 'px'
}))

// 拖拽调整宽度
const dragging = ref(false)
function onResizeStart(e: MouseEvent) {
  e.preventDefault()
  dragging.value = true
  const startX = e.clientX
  const startW = ui.sidebarWidth
  const move = (ev: MouseEvent) => {
    const dx = ev.clientX - startX
    ui.setSidebarWidth(startW + dx)
  }
  const up = () => {
    dragging.value = false
    document.removeEventListener('mousemove', move)
    document.removeEventListener('mouseup', up)
  }
  document.addEventListener('mousemove', move)
  document.addEventListener('mouseup', up)
}

onMounted(() => {
  // 预留：监听主题变化（system 模式下）
  const mq = window.matchMedia('(prefers-color-scheme: dark)')
  const onChange = () => ui.applyTheme()
  mq.addEventListener('change', onChange)
  onUnmounted(() => mq.removeEventListener('change', onChange))
})

// 切换到笔记本视图（主级）
async function onSwitchToNotebooks() {
  await ui.showNotebooksView()
}
// 在笔记视图新建笔记
async function onCreateNote() {
  await notes.create()
}
// 在笔记本视图新建笔记本
async function onCreateNotebook() {
  const name = await ui.prompt('请输入笔记本名称', '新笔记本', '笔记本名称')
  if (name && name.trim()) {
    const nb = await notes.createNotebook(name.trim())
    if (nb) {
      // 切换到新笔记本并自动创建一条欢迎笔记，避免新建后一片空白
      await notes.selectNotebook(nb.id)
      await notes.create()
      await ui.showNotesView()
    }
  }
}

// 排序下拉菜单
const sortMenu = ref<{ visible: boolean; x: number; y: number }>({
  visible: false,
  x: 0,
  y: 0
})

const sortOptions: { field: NoteSortField; label: string }[] = [
  { field: 'updatedAt', label: '更新时间' },
  { field: 'createdAt', label: '创建时间' },
  { field: 'title', label: '标题' }
]

// 排序菜单项（选中标记用箭头表示升降序）
const sortItems = computed<MenuItem[]>(() =>
  sortOptions.map((opt) => ({
    label: opt.label,
    checked: ui.noteSortField === opt.field,
    arrowDir: ui.noteSortField === opt.field ? ui.noteSortOrder : undefined,
    onClick: () => onSortSelect(opt.field)
  }))
)

const sortTitle = computed(() => {
  const opt = sortOptions.find((o) => o.field === ui.noteSortField)
  const dir = ui.noteSortOrder === 'desc' ? '降序' : '升序'
  return `排序：${opt?.label ?? '更新时间'} · ${dir}`
})

const sortIcon = computed(() => {
  if (ui.noteSortField === 'title') return '🔤'
  return '↕'
})

function onSortClick(e: MouseEvent) {
  e.stopPropagation()
  if (sortMenu.value.visible) {
    sortMenu.value.visible = false
    return
  }
  const el = e.currentTarget as HTMLElement
  const rect = el.getBoundingClientRect()
  sortMenu.value = { visible: true, x: rect.left, y: rect.bottom }
}

function closeSortMenu() {
  sortMenu.value.visible = false
}

// 排序按钮引用：点击按钮时忽略外部关闭（供 Menu 的 ignored 使用）
function sortBtnRef(): HTMLElement | null {
  return document.querySelector('.sort-btn')
}

async function onSortSelect(field: NoteSortField) {
  await ui.setNoteSort(field)
}
</script>

<template>
  <aside
    class="sidebar"
    :class="sidebarClass"
    :style="sidebarStyle"
  >
    <div class="sidebar-header">
      <!-- 左侧：切换到笔记本 / 新建笔记本 -->
      <button
        v-if="ui.sidebarView === 'notes'"
        class="tb-btn header-left"
        title="切换到笔记本"
        @click="onSwitchToNotebooks"
      >
        <span class="ico">📓</span>
        <span
          v-if="!ui.sidebarCollapsed"
          class="label"
        >切换到笔记本</span>
      </button>
      <button
        v-else
        class="tb-btn header-left"
        title="新建笔记本"
        @click="onCreateNotebook"
      >
        <span class="ico">＋</span>
        <span
          v-if="!ui.sidebarCollapsed"
          class="label"
        >新建笔记本</span>
      </button>
      <!-- 中间：排序按钮（仅笔记视图） -->
      <button
        v-if="ui.sidebarView === 'notes'"
        class="tb-btn sort-btn"
        :class="{ active: sortMenu.visible }"
        :title="sortTitle"
        @click="onSortClick"
      >
        <span class="ico">{{ sortIcon }}</span>
        <span
          v-if="ui.noteSortOrder === 'desc'"
          class="sort-dir"
        >↓</span>
        <span
          v-else
          class="sort-dir"
        >↑</span>
      </button>
      <!-- 右侧：收缩 -->
      <button
        class="tb-btn"
        :title="ui.sidebarCollapsed ? '展开' : '收缩'"
        @click="ui.toggleSidebar()"
      >
        {{ ui.sidebarCollapsed ? '»' : '«' }}
      </button>
    </div>
    <!-- 主级：笔记本列表；次级：笔记列表 -->
    <NotebookList v-if="ui.sidebarView === 'notebooks'" />
    <NoteList v-else />
    <div
      v-if="ui.sidebarView === 'notes'"
      class="sidebar-footer"
    >
      <button
        class="tb-btn"
        style="width: 100%; justify-content: center"
        title="新建笔记"
        @click="onCreateNote"
      >
        ＋ {{ ui.sidebarCollapsed ? '' : '新建笔记' }}
      </button>
    </div>
    <!-- 拖拽调整宽度 -->
    <div
      class="sidebar-resizer"
      :class="{ active: dragging }"
      @mousedown="onResizeStart"
    />

    <!-- 排序下拉菜单 -->
    <Menu
      :visible="sortMenu.visible"
      :x="sortMenu.x"
      :y="sortMenu.y"
      :items="sortItems"
      :ignored="sortBtnRef"
      @close="closeSortMenu"
    />
  </aside>
</template>

<style scoped>
/* 侧边栏容器 */
.sidebar {
  width: var(--sidebar-min);
  min-width: var(--sidebar-min);
  background: var(--bg-elevated);
  border-right: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  position: relative;
  transition: width 0.18s ease, min-width 0.18s ease;
}
.sidebar.expanded {
  width: var(--sidebar-w, 220px);
  min-width: var(--sidebar-w, 220px);
}
/* 拖拽调整宽度 */
.sidebar-resizer {
  position: absolute;
  top: 0;
  right: -2px;
  width: 4px;
  height: 100%;
  cursor: col-resize;
  background: transparent;
  z-index: 5;
}
.sidebar-resizer:hover,
.sidebar-resizer.active { background: var(--accent); }

/* 头部 */
.sidebar-header {
  padding: var(--space-2, 8px);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-1, 4px);
  border-bottom: 1px solid var(--border);
}
.header-left {
  flex: 1;
  min-width: 0;
  justify-content: flex-start;
  gap: 6px;
}
.header-left .ico { font-size: 14px; }
.header-left .label {
  font-size: var(--fs-small);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
/* 右侧收缩按钮 */
.tb-btn:not(.header-left) {
  padding: 0 2px 0 6px;
  line-height: 1;
  font-size: 16px;
  flex-shrink: 0;
}
/* 排序按钮 */
.sort-btn {
  flex-shrink: 0;
  padding: 0 3px;
  line-height: 1;
  font-size: var(--fs-caption);
  display: inline-flex;
  align-items: center;
  gap: 1px;
  color: var(--text-muted);
}
.sort-btn:hover { color: var(--text); }
.sort-btn.active {
  color: var(--accent);
  background: var(--bg-hover);
}
.sort-btn .sort-dir {
  font-size: 10px;
  line-height: 1;
}
/* 底部 */
.sidebar-footer {
  border-top: 1px solid var(--border);
  padding: 6px var(--space-2, 8px);
}

/* 收缩态：只显示图标，居中 */
.sidebar.collapsed .sidebar-header {
  justify-content: center;
}
.sidebar.collapsed .sidebar-header .header-left {
  flex: 0;
}
.sidebar.collapsed .sidebar-header .header-left .label { display: none; }
.sidebar.collapsed .sort-btn { display: none; }
</style>
