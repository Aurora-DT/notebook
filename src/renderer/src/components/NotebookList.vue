<script setup lang="ts">
import { ref, computed } from 'vue'
import { useNotesStore } from '../stores/notes'
import { useUiStore } from '../stores/ui'
import { formatTime } from '../utils'
import Menu, { MenuItem } from './Menu.vue'

const notes = useNotesStore()
const ui = useUiStore()

// 右键上下文菜单
const ctxMenu = ref<{ visible: boolean; x: number; y: number; id: string | null }>({
  visible: false,
  x: 0,
  y: 0,
  id: null
})

const ctxItems = computed<MenuItem[]>(() => {
  const id = ctxMenu.value.id
  return [
    { label: '重命名', icon: '✏', onClick: () => onCtxRename(id) },
    { label: '删除笔记本', icon: '🗑', danger: true, onClick: () => onCtxDelete(id) }
  ]
})

function onContextMenu(e: MouseEvent, id: string): void {
  e.preventDefault()
  ctxMenu.value = { visible: true, x: e.clientX, y: e.clientY, id }
}
function closeCtxMenu(): void {
  ctxMenu.value.visible = false
}

async function onCtxRename(id: string | null): Promise<void> {
  if (!id) return
  const nb = notes.notebooks.find((n) => n.id === id)
  const name = await ui.prompt('请输入新的笔记本名称', nb?.name ?? '', '笔记本名称')
  if (name && name.trim()) {
    await notes.renameNotebook(id, name.trim())
  }
}

async function onCtxDelete(id: string | null): Promise<void> {
  if (!id) return
  const nb = notes.notebooks.find((n) => n.id === id)
  // 统计该笔记本下的笔记数量
  const count = notes.list.filter((n) => n.notebookId === id).length
  const msg =
    count > 0
      ? `此操作将永久删除笔记本「${nb?.name ?? ''}」及其下的 ${count} 条笔记，且无法恢复。`
      : `此操作将永久删除笔记本「${nb?.name ?? ''}」，且无法恢复。`
  const ok = await ui.confirm('删除笔记本', msg, true)
  if (!ok) return
  await notes.removeNotebook(id)
}

// 点击笔记本：进入该笔记本的笔记列表（次级视图）
async function openNotebook(id: string): Promise<void> {
  await notes.selectNotebook(id)
  await ui.showNotesView()
}
</script>

<template>
  <div class="notebook-list">
    <div
      v-for="nb in notes.notebooks"
      :key="nb.id"
      class="notebook-item"
      :class="{ active: nb.id === notes.currentNotebookId }"
      :title="nb.name"
      @dblclick="openNotebook(nb.id)"
      @contextmenu="onContextMenu($event, nb.id)"
    >
      <div class="nb-icon">
        📓
      </div>
      <div class="nb-meta">
        <div class="nb-name">
          {{ nb.name }}
        </div>
        <div class="nb-time">
          {{ formatTime(nb.updatedAt) }}
        </div>
      </div>
    </div>
    <div
      v-if="notes.notebooks.length === 0"
      class="notebook-item"
      style="cursor: default"
    >
      <div class="nb-icon">
        📓
      </div>
      <div class="nb-meta">
        <div
          class="nb-name"
          style="color: var(--text-muted)"
        >
          暂无笔记本
        </div>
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
.notebook-list {
  flex: 1;
  overflow-y: auto;
  padding: var(--space-1, 4px) 0;
}
.notebook-item {
  padding: 10px var(--space-3, 12px);
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 10px;
  border-left: 2px solid transparent;
}
.notebook-item:hover { background: var(--bg-hover); }
.notebook-item.active {
  background: var(--bg-active);
  border-left-color: var(--accent);
}
.nb-icon {
  font-size: 18px;
  flex-shrink: 0;
}
.nb-meta {
  flex: 1;
  min-width: 0;
}
.nb-name {
  font-size: var(--fs-base);
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.nb-time {
  font-size: var(--fs-caption);
  color: var(--text-muted);
  margin-top: 2px;
}
/* 收缩态联动 */
.sidebar.collapsed .nb-meta { display: none; }
.sidebar.collapsed .notebook-item { justify-content: center; padding: 10px 0; }
</style>