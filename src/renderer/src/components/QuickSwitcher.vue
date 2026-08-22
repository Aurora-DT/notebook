<script setup lang="ts">
/**
 * 快速切换器（Ctrl+K / Ctrl+E 呼出）：跨笔记本模糊搜索全部笔记并快速打开
 * - 大输入框 + 方向键导航 + 回车打开 + Esc 关闭
 * - 与侧栏搜索框共用同一数据源（notes.allNotes），此处为浮层形态
 */
import { ref, computed, watch, nextTick, onBeforeUnmount } from 'vue'
import { useNotesStore } from '../stores/notes'
import { useUiStore } from '../stores/ui'
import { formatTime } from '../utils'
import type { Note } from '@shared/types'
import AppIcon from './AppIcon.vue'

const notes = useNotesStore()
const ui = useUiStore()

const query = ref('')
const activeIndex = ref(0)
const inputRef = ref<HTMLInputElement | null>(null)

/** 匹配的笔记列表（标题 + 内容模糊匹配，结果按更新时间降序） */
const results = computed<{ note: Note; notebookName: string }[]>(() => {
  const q = query.value.trim().toLowerCase()
  const nbMap = new Map(notes.notebooks.map((nb) => [nb.id, nb.name]))
  const pool = notes.allNotes
    .filter((n) => {
      if (!q) return true
      return (n.title || '').toLowerCase().includes(q) || (n.content || '').toLowerCase().includes(q)
    })
    .sort((a, b) => b.updatedAt - a.updatedAt)
  return pool.map((note) => ({ note, notebookName: (note.notebookId && nbMap.get(note.notebookId)) ?? '' }))
})

watch(
  () => ui.quickSwitcherOpen,
  async (open) => {
    if (open) {
      query.value = ''
      activeIndex.value = 0
      await nextTick()
      inputRef.value?.focus()
    }
  }
)

/** 打开选中项：跨笔记本时先切换笔记本，再选中笔记 */
async function openAt(index: number): Promise<void> {
  const item = results.value[index]
  if (!item) return
  const n = item.note
  if (n.notebookId && n.notebookId !== notes.currentNotebookId) {
    await notes.selectNotebook(n.notebookId)
  }
  await notes.select(n.id)
  ui.closeQuickSwitcher()
}

function onKeydown(e: KeyboardEvent): void {
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    activeIndex.value = Math.min(activeIndex.value + 1, results.value.length - 1)
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    activeIndex.value = Math.max(activeIndex.value - 1, 0)
  } else if (e.key === 'Enter') {
    e.preventDefault()
    openAt(activeIndex.value)
  } else if (e.key === 'Escape') {
    ui.closeQuickSwitcher()
  }
}

// 防止输入时焦点丢失
function onMouseDown(e: MouseEvent): void {
  e.preventDefault()
}
function onClickItem(index: number): void {
  openAt(index)
}

function onBeforeLeave(): void {
  if (ui.quickSwitcherOpen) {
    ui.closeQuickSwitcher()
  }
}
onBeforeUnmount(onBeforeLeave)
</script>

<template>
  <Teleport to="body">
    <div
      v-if="ui.quickSwitcherOpen"
      class="qs-overlay"
      @mousedown.self="ui.closeQuickSwitcher"
    >
      <div
        class="qs-panel"
        @mousedown="onMouseDown"
      >
        <div class="qs-input-wrap">
          <AppIcon
            name="search"
            :size="16"
          />
          <input
            ref="inputRef"
            v-model="query"
            class="qs-input"
            type="text"
            placeholder="搜索全部笔记…（回车打开）"
            spellcheck="false"
            @keydown="onKeydown"
          />
          <kbd class="qs-hint">Esc</kbd>
        </div>
        <div class="qs-list">
          <div
            v-for="(item, i) in results"
            :key="item.note.id"
            class="qs-item"
            :class="{ active: i === activeIndex }"
            @mousedown="onMouseDown"
            @click="onClickItem(i)"
            @mouseenter="activeIndex = i"
          >
            <span class="qs-ico">
              <AppIcon
                name="file"
                :size="16"
              />
            </span>
            <div class="qs-main">
              <div class="qs-title">{{ item.note.title || '无标题' }}</div>
              <div class="qs-sub">
                <span v-if="item.notebookName">{{ item.notebookName }} · </span>
                {{ formatTime(item.note.updatedAt) }}
              </div>
            </div>
            <span
              v-if="item.note.pinned"
              class="qs-pin"
            >
              <AppIcon
                name="pin"
                :size="12"
              />
            </span>
          </div>
          <div
            v-if="results.length === 0"
            class="qs-empty"
          >
            {{ query ? '没有匹配的笔记' : '暂无笔记' }}
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.qs-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 12vh;
  z-index: var(--z-settings, 1000);
}
.qs-panel {
  width: min(560px, 92vw);
  max-height: 60vh;
  display: flex;
  flex-direction: column;
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg, 8px);
  box-shadow: var(--shadow-dialog, 0 16px 48px rgba(0, 0, 0, 0.5));
  overflow: hidden;
}
.qs-input-wrap {
  display: flex;
  align-items: center;
  gap: var(--space-2, 8px);
  padding: var(--space-3, 12px) var(--space-4, 16px);
  border-bottom: 1px solid var(--border);
  color: var(--text-muted);
}
.qs-input {
  flex: 1;
  min-width: 0;
  border: none;
  background: transparent;
  outline: none;
  font-size: var(--fs-lg, 16px);
  color: var(--text);
}
.qs-hint {
  font-size: var(--fs-caption);
  color: var(--text-muted);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm, 4px);
  padding: 1px 6px;
}
.qs-list {
  overflow-y: auto;
  padding: var(--space-1, 4px);
}
.qs-item {
  display: flex;
  align-items: center;
  gap: var(--space-2, 8px);
  padding: var(--space-2, 8px) var(--space-3, 12px);
  border-radius: var(--radius-sm, 4px);
  cursor: pointer;
}
.qs-item.active {
  background: var(--bg-active);
}
.qs-item.active .qs-title {
  color: var(--accent);
}
.qs-ico {
  font-size: var(--fs-icon, 18px);
  flex-shrink: 0;
}
.qs-main {
  flex: 1;
  min-width: 0;
}
.qs-title {
  font-size: var(--fs-base);
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.qs-sub {
  font-size: var(--fs-caption);
  color: var(--text-muted);
}
.qs-pin {
  flex-shrink: 0;
}
.qs-empty {
  padding: var(--space-4, 16px);
  text-align: center;
  color: var(--text-muted);
  font-size: var(--fs-small);
}
</style>
