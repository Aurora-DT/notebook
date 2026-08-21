<script setup lang="ts">
import { ref, computed } from 'vue'
import { useNotesStore } from '../stores/notes'
import { useUiStore } from '../stores/ui'
import { formatTime } from '../utils'
import Menu, { MenuItem } from './Menu.vue'
import { Note } from '@shared/types'

const notes = useNotesStore()
const ui = useUiStore()

// 根据当前排序字段和方向生成有序列表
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

// 右键上下文菜单
const ctxMenu = ref<{ visible: boolean; x: number; y: number; noteId: string | null }>({
  visible: false,
  x: 0,
  y: 0,
  noteId: null
})

const ctxItems = computed<MenuItem[]>(() => {
  const id = ctxMenu.value.noteId
  return [
    { label: '重命名', icon: '✏', onClick: () => onCtxRename(id) },
    { label: '删除笔记', icon: '🗑', danger: true, onClick: () => onCtxDelete(id) }
  ]
})

function onContextMenu(e: MouseEvent, noteId: string): void {
  e.preventDefault()
  ctxMenu.value = { visible: true, x: e.clientX, y: e.clientY, noteId }
}
function closeCtxMenu(): void {
  ctxMenu.value.visible = false
}

async function onCtxDelete(id: string | null): Promise<void> {
  if (!id) return
  const ok = await ui.confirm('删除笔记', '此操作将永久删除该笔记，且无法恢复。', true)
  if (ok) {
    notes.remove(id)
  }
}

async function onCtxRename(id: string | null): Promise<void> {
  if (!id) return
  const n = notes.list.find((x) => x.id === id)
  const title = await ui.prompt('请输入新的笔记标题', n?.title ?? '', '笔记标题')
  if (title && title.trim()) {
    await notes.renameNote(id, title.trim())
  }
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
      @click="notes.select(n.id)"
      @contextmenu="onContextMenu($event, n.id)"
    >
      <div class="ni-icon">📄</div>
      <div class="ni-title">
        {{ n.title || '无标题' }}
      </div>
      <div class="ni-meta">
        {{ formatTime(n.updatedAt) }}
      </div>
    </div>
    <div
      v-if="sortedList.length === 0"
      class="note-item"
      style="cursor: default"
    >
      <div
        class="ni-title"
        style="color: var(--text-muted)"
      >
        暂无笔记
      </div>
    </div>

    <!-- 右键上下文菜单 -->
    <Menu
      :visible="ctxMenu.visible"
      :x="ctxMenu.x"
      :y="ctxMenu.y"
      :items="ctxItems"
      @close="closeCtxMenu"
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
  cursor: pointer;
  border-left: 2px solid transparent;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.note-item:hover { background: var(--bg-hover); }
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
}
/* 折叠态图标：默认隐藏，仅侧边栏收缩时显示 */
.ni-icon {
  display: none;
  color: var(--text-muted);
}
/* 收缩态联动（.sidebar 为父级，scoped 仅作用于末尾 .note-item） */
.sidebar.collapsed .note-item .ni-title,
.sidebar.collapsed .note-item .ni-meta { display: none; }
.sidebar.collapsed .note-item { text-align: center; padding: var(--space-2, 8px) 0; }
.sidebar.collapsed .note-item .ni-icon { display: flex; justify-content: center; }
</style>