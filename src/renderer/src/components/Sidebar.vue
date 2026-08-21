<script setup lang="ts">
/**
 * 侧边栏外壳（树形）：搜索过滤 + 树形列表 + 底部工具行（排序/新建）
 * - 宽度拖拽调整（108–360px）与收缩态保留
 * - 新建笔记（＋）/ 新建笔记本（📓）
 */
import { computed, ref, onMounted, onUnmounted } from 'vue'
import { useUiStore } from '../stores/ui'
import { useNotesStore } from '../stores/notes'
import { NoteSortField } from '@shared/types'
import NoteTree, { type NoteTreeExpose } from './NoteTree.vue'
import Dropdown from './Dropdown.vue'
import AppIcon from './AppIcon.vue'

const ui = useUiStore()
const notes = useNotesStore()

const noteTreeRef = ref<NoteTreeExpose | null>(null)
const searchQuery = ref('')

const sidebarClass = computed(() => ({
  expanded: !ui.sidebarCollapsed,
  collapsed: ui.sidebarCollapsed
}))
const sidebarStyle = computed(() => ({
  '--sidebar-w': ui.sidebarWidth + 'px'
}))

// 拖拽调整宽度
const dragging = ref(false)
function onResizeStart(e: MouseEvent): void {
  e.preventDefault()
  dragging.value = true
  const startX = e.clientX
  const startW = ui.sidebarWidth
  const move = (ev: MouseEvent) => {
    ui.setSidebarWidth(startW + (ev.clientX - startX))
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
  const mq = window.matchMedia('(prefers-color-scheme: dark)')
  const onChange = () => ui.applyTheme()
  mq.addEventListener('change', onChange)
  onUnmounted(() => mq.removeEventListener('change', onChange))
})

// 新建笔记
function onCreateNote(): void {
  notes.create()
}
// 新建笔记本（命名 → 切换 → 自动建首条笔记，逻辑在 NoteTree 内）
async function onCreateNotebook(): Promise<void> {
  await noteTreeRef.value?.createNotebookFlow()
}

// 排序下拉
const sortOptions: { field: NoteSortField; label: string }[] = [
  { field: 'updatedAt', label: '更新时间' },
  { field: 'createdAt', label: '创建时间' },
  { field: 'title', label: '标题' }
]
const sortTitle = computed(() => {
  const opt = sortOptions.find((o) => o.field === ui.noteSortField)
  const dir = ui.noteSortOrder === 'desc' ? '降序' : '升序'
  return `${opt?.label ?? '更新时间'} · ${dir}`
})
async function onSortSelect(field: NoteSortField): Promise<void> {
  await ui.setNoteSort(field)
}
</script>

<template>
  <aside
    class="sidebar"
    :class="sidebarClass"
    :style="sidebarStyle"
  >
    <!-- 顶部：搜索框（收缩态隐藏） -->
    <div class="sidebar-header">
      <div
        v-if="!ui.sidebarCollapsed"
        class="search"
      >
        <AppIcon
          name="search"
          :size="13"
        />
        <input
          v-model="searchQuery"
          type="text"
          placeholder="搜索全部笔记…"
          spellcheck="false"
        />
      </div>
      <button
        class="tb-btn collapse"
        :title="ui.sidebarCollapsed ? '展开侧边栏' : '收缩侧边栏'"
        @click="ui.toggleSidebar()"
      >
        <AppIcon
          :name="ui.sidebarCollapsed ? 'chevron-right' : 'chevron-left'"
          :size="14"
        />
      </button>
    </div>

    <!-- 树形列表 -->
    <NoteTree
      ref="noteTreeRef"
      :search-query="searchQuery"
    />

    <!-- 底部工具行：排序 / 新建笔记 / 新建笔记本 -->
    <div class="sidebar-footer">
      <Dropdown>
        <template #trigger="{ toggle, open }">
          <button
            class="tb-btn sort"
            :class="{ active: open }"
            :title="`排序：${sortTitle}`"
            @click="toggle"
          >
            <AppIcon
              name="sort"
              :size="14"
            />
            <span
              v-if="!ui.sidebarCollapsed"
              class="sort-label"
            >{{ sortTitle }}</span>
          </button>
        </template>
        <template #default="{ close }">
          <div
            v-for="opt in sortOptions"
            :key="opt.field"
            class="ctx-item"
            :class="{ checked: ui.noteSortField === opt.field }"
            @click="onSortSelect(opt.field); close()"
          >
            {{ opt.label }}
            <span
              v-if="ui.noteSortField === opt.field"
              class="sort-dir"
            >{{ ui.noteSortOrder === 'desc' ? '↓' : '↑' }}</span>
          </div>
        </template>
      </Dropdown>

      <button
        class="tb-btn"
        title="新建笔记 (Ctrl+N)"
        @click="onCreateNote"
      >
        <AppIcon
          name="plus"
          :size="14"
        />
        <span
          v-if="!ui.sidebarCollapsed"
          class="footer-label"
        >新建笔记</span>
      </button>

      <button
        class="tb-btn"
        title="新建笔记本"
        @click="onCreateNotebook"
      >
        <AppIcon
          name="notebook"
          :size="14"
        />
        <span
          v-if="!ui.sidebarCollapsed"
          class="footer-label"
        >新建笔记本</span>
      </button>
    </div>

    <!-- 拖拽调整宽度 -->
    <div
      class="sidebar-resizer"
      :class="{ active: dragging }"
      @mousedown="onResizeStart"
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
.sidebar-resizer.active {
  background: var(--accent);
}

/* 顶部 */
.sidebar-header {
  padding: var(--space-2, 8px);
  display: flex;
  align-items: center;
  gap: var(--space-1, 4px);
  border-bottom: 1px solid var(--border);
}
.search {
  flex: 1;
  display: flex;
  align-items: center;
  gap: var(--space-2, 8px);
  height: 28px;
  padding: 0 var(--space-2, 8px);
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: var(--radius-md, 6px);
  color: var(--text-muted);
}
.search:focus-within {
  border-color: var(--accent);
}
.search input {
  flex: 1;
  min-width: 0;
  border: none;
  background: transparent;
  outline: none;
  color: var(--text);
  font-size: var(--fs-small);
}
.collapse {
  flex-shrink: 0;
}
.sidebar.collapsed .sidebar-header {
  justify-content: center;
}

/* 底部工具行 */
.sidebar-footer {
  border-top: 1px solid var(--border);
  padding: var(--space-1, 4px) var(--space-2, 8px);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-1, 4px);
}
.tb-btn {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1, 4px);
  padding: 5px var(--space-2, 8px);
  border-radius: var(--radius-sm, 4px);
  color: var(--text-muted);
  white-space: nowrap;
}
.tb-btn:hover {
  background: var(--bg-hover);
  color: var(--text);
}
.tb-btn.active {
  color: var(--accent);
  background: var(--bg-active);
}
.sort {
  flex: 1;
  min-width: 0;
}
.sort-label,
.footer-label {
  font-size: var(--fs-small);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sort-dir {
  margin-left: auto;
  font-size: var(--fs-caption);
}
.ctx-item {
  display: flex;
  align-items: center;
  gap: var(--space-2, 8px);
  width: 100%;
  padding: var(--space-1, 6px) 10px;
  border-radius: var(--radius-sm, 4px);
  cursor: pointer;
  font-size: var(--fs-base);
  color: var(--text);
}
.ctx-item:hover {
  background: var(--bg-hover);
}
.ctx-item.checked {
  color: var(--accent);
}
.sidebar.collapsed .sidebar-footer {
  flex-direction: column;
}
.sidebar.collapsed .footer-label {
  display: none;
}
.sidebar.collapsed .sort-label {
  display: none;
}
</style>
