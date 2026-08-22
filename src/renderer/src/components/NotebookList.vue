<script setup lang="ts">
/**
 * 双视图·笔记本层：显示所有笔记本
 * - 单击笔记本 → 设为删除目标 + 高亮
 * - 双击笔记本 → 切换当前笔记本并进入笔记层（ui.showNotesView）
 * - 右键：新建笔记本 / 重命名 / 删除笔记本
 */
import { ref, computed } from 'vue'
import { useNotesStore } from '../stores/notes'
import { useUiStore } from '../stores/ui'
import { formatTime } from '../utils'
import Menu, { type MenuItem } from './Menu.vue'
import AppIcon from './AppIcon.vue'

const notes = useNotesStore()
const ui = useUiStore()

/** 右键上下文菜单 */
const ctxMenu = ref<{ visible: boolean; x: number; y: number; id: string | null }>({
  visible: false,
  x: 0,
  y: 0,
  id: null
})

const ctxItems = computed<MenuItem[]>(() => [
  { label: '新建笔记本', icon: 'notebook', onClick: () => onCreateNotebook() },
  { label: '重命名', icon: 'pencil', onClick: () => onRename() },
  { label: '删除笔记本', icon: 'trash', danger: true, onClick: () => onDelete() }
])

function openCtx(e: MouseEvent, id: string): void {
  e.preventDefault()
  ctxMenu.value = { visible: true, x: e.clientX, y: e.clientY, id }
}
function closeCtx(): void {
  ctxMenu.value.visible = false
}

/** 新建笔记本：创建后切换并自动建一条笔记，进入笔记层 */
async function onCreateNotebook(): Promise<void> {
  const name = await ui.prompt('请输入笔记本名称', '新笔记本', '笔记本名称')
  if (!name || !name.trim()) return
  const nb = await notes.createNotebook(name.trim())
  if (!nb) return
  await notes.selectNotebook(nb.id)
  await notes.create()
  ui.showNotesView()
}

async function onRename(): Promise<void> {
  const id = ctxMenu.value.id
  if (!id) return
  const nb = notes.notebooks.find((n) => n.id === id)
  const name = await ui.prompt('请输入新的笔记本名称', nb?.name ?? '', '笔记本名称')
  if (name && name.trim()) await notes.renameNotebook(id, name.trim())
}

async function onDelete(): Promise<void> {
  const id = ctxMenu.value.id
  if (!id) return
  const nb = notes.notebooks.find((n) => n.id === id)
  const count = notes.allNotes.filter((n) => n.notebookId === id).length
  const msg =
    count > 0
      ? `此操作将永久删除笔记本「${nb?.name ?? ''}」及其下的 ${count} 条笔记，且无法恢复。`
      : `此操作将永久删除笔记本「${nb?.name ?? ''}」，且无法恢复。`
  const ok = await ui.confirm('删除笔记本', msg, true)
  if (!ok) return
  await notes.removeNotebook(id)
}

/** 单击笔记本：设为删除目标 + 高亮（不进入，避免误触发） */
function onSelect(id: string): void {
  notes.setDeleteTarget({ type: 'nb', id })
  if (notes.currentNotebookId !== id) notes.currentNotebookId = id
}

/** 双击笔记本：切换当前笔记本并进入笔记层 */
async function onOpen(id: string): Promise<void> {
  notes.setDeleteTarget({ type: 'nb', id })
  await notes.selectNotebook(id)
  ui.showNotesView()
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
      @click="onSelect(nb.id)"
      @dblclick="onOpen(nb.id)"
      @contextmenu="openCtx($event, nb.id)"
    >
      <div class="nb-icon">
        <AppIcon
          name="notebook"
          :size="16"
        />
      </div>
      <div class="nb-meta">
        <div class="nb-name">{{ nb.name }}</div>
        <div class="nb-time">{{ formatTime(nb.updatedAt) }}</div>
      </div>
    </div>
    <div
      v-if="notes.notebooks.length === 0"
      class="notebook-item"
      style="cursor: default"
    >
      <div class="nb-icon">
        <AppIcon
          name="notebook"
          :size="16"
        />
      </div>
      <div class="nb-meta">
        <div
          class="nb-name"
          style="color: var(--text-muted)"
        >暂无笔记本</div>
      </div>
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
.notebook-list {
  flex: 1;
  overflow-y: auto;
  padding: var(--space-1, 4px) 0;
}
.notebook-item {
  padding: 10px var(--space-3, 12px);
  padding-left: calc(var(--space-3, 12px) - 2px);
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 10px;
  border-left: 4px solid transparent;
}
.notebook-item:hover {
  background: var(--bg-hover);
}
.notebook-item.active {
  background: var(--bg-active);
  border-left-color: var(--accent);
}
.nb-icon {
  font-size: 18px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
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
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
/* 收缩态：仅显示图标居中 */
:global(.sidebar.collapsed) .nb-meta {
  display: none;
}
:global(.sidebar.collapsed) .notebook-item {
  justify-content: center;
  padding: 10px 0;
}
</style>