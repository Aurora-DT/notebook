<script setup lang="ts">
/**
 * 双视图·笔记层：显示当前笔记本下的笔记列表，单击选中
 * - 排序由 ui.noteSortField / noteSortOrder 决定（与树形共用）
 * - 单击笔记 → 设为删除目标 + 选中
 * - 右键：重命名 / 删除笔记
 */
import { ref, computed } from 'vue'
import { useNotesStore } from '../stores/notes'
import { useUiStore } from '../stores/ui'
import { formatTime } from '../utils'
import Menu, { type MenuItem } from './Menu.vue'
import type { Note } from '@shared/types'

const notes = useNotesStore()
const ui = useUiStore()

const sortedList = computed<Note[]>(() => {
  const arr = [...notes.list]
  const field = ui.noteSortField
  const dir = ui.noteSortOrder === 'desc' ? -1 : 1
  arr.sort((a, b) => {
    let cmp = 0
    if (field === 'title') {
      cmp = (a.title || '无标题').localeCompare(b.title || '无标题', 'zh-CN')
    } else if (field === 'createdAt') {
      cmp = a.createdAt - b.createdAt
    } else {
      cmp = a.updatedAt - b.updatedAt
    }
    return cmp * dir
  })
  return arr
})

const ctxMenu = ref<{ visible: boolean; x: number; y: number; noteId: string | null }>({
  visible: false,
  x: 0,
  y: 0,
  noteId: null
})

const ctxItems = computed<MenuItem[]>(() => [
  { label: '重命名', icon: 'pencil', onClick: () => onRename() },
  { label: '删除笔记', icon: 'trash', danger: true, onClick: () => onDelete() }
])

function openCtx(e: MouseEvent, noteId: string): void {
  e.preventDefault()
  ctxMenu.value = { visible: true, x: e.clientX, y: e.clientY, noteId }
}
function closeCtx(): void {
  ctxMenu.value.visible = false
}

async function onRename(): Promise<void> {
  const id = ctxMenu.value.noteId
  if (!id) return
  const n = notes.list.find((x) => x.id === id)
  const title = await ui.prompt('请输入新的笔记标题', n?.title ?? '', '笔记标题')
  if (title && title.trim()) await notes.renameNote(id, title.trim())
}

async function onDelete(): Promise<void> {
  const id = ctxMenu.value.noteId
  if (!id) return
  const ok = await ui.confirm('删除笔记', '此操作将永久删除该笔记，且无法恢复。', true)
  if (ok) await notes.remove(id)
}

function onOpen(id: string): void {
  notes.setDeleteTarget({ type: 'note', id })
  notes.select(id)
}
</script>

<template>
  <div class="note-list">
    <div
      v-for="n in sortedList"
      :key="n.id"
      class="note-item"
      :class="{ active: n.id === notes.currentId }"
      :title="n.title"
      @click="onOpen(n.id)"
      @contextmenu="openCtx($event, n.id)"
    >
      <div class="ni-title">{{ n.title || '无标题' }}</div>
      <div class="ni-meta">{{ formatTime(n.updatedAt) }}</div>
    </div>
    <div
      v-if="sortedList.length === 0"
      class="note-item"
      style="cursor: default"
    >
      <div
        class="ni-title"
        style="color: var(--text-muted)"
      >暂无笔记</div>
    </div>

    <Menu
      :visible="ctxMenu.visible"
      :x="ctxMenu.x"
      :y="ctxMenu.y"
      :items="ctxItems"
      @close="closeCtx"
    />
  </div>
</template>

<style scoped>
.note-list {
  flex: 1;
  overflow-y: auto;
  padding: var(--space-1, 4px) 0;
}
.note-item {
  padding: var(--space-2, 8px) var(--space-3, 12px);
  padding-left: calc(var(--space-3, 12px) - 2px);
  cursor: pointer;
  border-left: 4px solid transparent;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.note-item:hover {
  background: var(--bg-hover);
}
.note-item.active {
  background: var(--bg-active);
  border-left-color: var(--accent);
}
.ni-title {
  font-size: var(--fs-base);
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ni-meta {
  font-size: var(--fs-caption);
  color: var(--text-muted);
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
/* 收缩态：仅显示标题居中 */
:global(.sidebar.collapsed) .ni-title {
  text-align: center;
}
:global(.sidebar.collapsed) .ni-meta {
  display: none;
}
:global(.sidebar.collapsed) .note-item {
  padding: var(--space-2, 8px) 0;
}
</style>