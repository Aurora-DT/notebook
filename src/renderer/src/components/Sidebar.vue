<script setup lang="ts">
/**
 * 侧边栏外壳（树形）：搜索过滤 + 树形列表 + 底部排序（新建已统一到右上角「＋」）
 * - 宽度拖拽调整（108–360px）与收缩态保留
 */
import { computed, ref, onMounted, onUnmounted } from 'vue'
import { useUiStore } from '../stores/ui'
import { NoteSortField } from '@shared/types'
import NoteTree from './NoteTree.vue'
import Dropdown from './Dropdown.vue'
import AppIcon from './AppIcon.vue'

const ui = useUiStore()

const searchQuery = ref('')

const sidebarClass = computed(() => ({
  expanded: !ui.sidebarCollapsed,
  collapsed: ui.sidebarCollapsed,
  /** 侧边栏较窄时隐藏排序文字，只保留图标（避免底部一行放不下） */
  compact: !ui.sidebarCollapsed && ui.sidebarWidth < 180,
  /** 拖拽调整宽度期间禁用过渡，保证实时跟手 */
  resizing: dragging.value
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
async function onDirSelect(order: 'asc' | 'desc'): Promise<void> {
  await ui.setNoteSort(ui.noteSortField, order)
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
    <NoteTree :search-query="searchQuery" />

    <!-- 底部工具行：排序（新建已统一到右上角「＋」下拉） -->
    <div class="sidebar-footer">
      <Dropdown up>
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
          <div class="sort-cat">排序字段</div>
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
          <div class="sort-divider" />
          <div class="sort-cat">方向</div>
          <div
            class="ctx-item"
            :class="{ checked: ui.noteSortOrder === 'asc' }"
            @click="onDirSelect('asc'); close()"
          >
            升序
            <span class="sort-dir">↑</span>
          </div>
          <div
            class="ctx-item"
            :class="{ checked: ui.noteSortOrder === 'desc' }"
            @click="onDirSelect('desc'); close()"
          >
            降序
            <span class="sort-dir">↓</span>
          </div>
        </template>
      </Dropdown>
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
/* 拖拽调整宽度期间关闭过渡，宽度实时跟随鼠标 */
.sidebar.resizing {
  transition: none;
}
/* 拖拽调整宽度：更宽的透明命中热区，hover 高亮提示 */
.sidebar-resizer {
  position: absolute;
  top: 0;
  bottom: 0;
  right: -5px;
  width: 9px;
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
  min-width: 0;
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
.sort-label {
  font-size: var(--fs-small);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sort-dir {
  margin-left: auto;
  font-size: var(--fs-caption);
}
/* 排序菜单：字段 / 方向 两段的分组标签与分隔线 */
.sort-cat {
  padding: var(--space-1, 6px) 10px var(--space-1, 2px);
  font-size: var(--fs-caption);
  color: var(--text-muted);
  opacity: 0.8;
}
.sort-divider {
  height: 1px;
  background: var(--border);
  margin: var(--space-1, 4px) var(--space-1, 4px);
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
.sidebar.collapsed .sort-label {
  display: none;
}
/* 侧边栏较窄：隐藏排序文字，只保留图标并居中 */
.sidebar.compact .sidebar-footer {
  justify-content: center;
}
.sidebar.compact .sort {
  flex: 0 0 auto;
}
.sidebar.compact .sort-label {
  display: none;
}
</style>
