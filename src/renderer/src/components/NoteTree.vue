<script setup lang="ts">
/**
 * 树形侧栏主体：笔记本分组内嵌笔记列表（取代 NotebookList + NoteList 双视图）
 * - 单击笔记本：未选中则选中并展开；已选中则折叠/展开
 * - 单击笔记：若属于其他笔记本先切换过去，再选中
 * - 右键：笔记本（新建/重命名/删除）、笔记（重命名/删除）
 * - 支持搜索过滤（由 Sidebar 传入）
 */
import { ref, computed, watch } from 'vue'
import { useNotesStore } from '../stores/notes'
import { useUiStore } from '../stores/ui'
import { formatTime } from '../utils'
import Menu, { type MenuItem } from './Menu.vue'
import AppIcon from './AppIcon.vue'
import type { Note } from '@shared/types'

const props = defineProps<{ searchQuery: string }>()
const notes = useNotesStore()
const ui = useUiStore()

/** Sidebar 底部「新建笔记本」按钮经由模板 ref 调用的能力 */
export interface NoteTreeExpose {
  createNotebookFlow: () => Promise<void>
}

/** 展开的笔记本 id 集合（会话内内存态） */
const expanded = ref<Set<string>>(new Set(notes.currentNotebookId ? [notes.currentNotebookId] : []))

function isExpanded(id: string): boolean {
  return expanded.value.has(id)
}
function toggleExpand(id: string): void {
  const s = new Set(expanded.value)
  if (s.has(id)) s.delete(id)
  else s.add(id)
  expanded.value = s
}

/** 当前笔记本始终展开（初始加载后 / 切换后自动展开） */
watch(
  () => notes.currentNotebookId,
  (id) => {
    if (!id) return
    const s = new Set(expanded.value)
    s.add(id)
    expanded.value = s
  }
)

/** 排序（复用原 NoteList 逻辑） */
function sortNotes(arr: Note[]): Note[] {
  const copy = [...arr]
  const field = ui.noteSortField
  const dir = ui.noteSortOrder === 'desc' ? -1 : 1
  copy.sort((a, b) => {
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
  return copy
}

const query = computed(() => props.searchQuery.trim().toLowerCase())

/** 搜索时自动展开所有含匹配的笔记本 */
watch(query, (q) => {
  if (!q) return
  const s = new Set(expanded.value)
  for (const nb of notes.notebooks) {
    const hit = notes.allNotes.some(
      (n) => n.notebookId === nb.id && (n.title || '').toLowerCase().includes(q)
    )
    if (hit) s.add(nb.id)
  }
  expanded.value = s
})

/** 分组（过滤 + 排序后），搜索时隐藏无匹配的组 */
const groups = computed(() =>
  notes.notebooks
    .map((nb) => ({
      nb,
      items: sortNotes(
        notes.allNotes.filter(
          (n) =>
            n.notebookId === nb.id &&
            (!query.value || (n.title || '').toLowerCase().includes(query.value))
        )
      )
    }))
    .filter((g) => (query.value ? g.items.length > 0 : true))
)

/** 右键菜单：nb=笔记本行，note=笔记行 */
const ctxMenu = ref<{
  visible: boolean
  x: number
  y: number
  type: 'nb' | 'note' | null
  id: string | null
}>({ visible: false, x: 0, y: 0, type: null, id: null })

const ctxItems = computed<MenuItem[]>(() => {
  const { type, id } = ctxMenu.value
  if (type === 'nb') {
    return [
      { label: '新建笔记本', icon: 'notebook', onClick: () => createNotebookFlow() },
      { label: '重命名', icon: 'pencil', onClick: () => onRenameNotebook(id) },
      { label: '删除笔记本', icon: 'trash', danger: true, onClick: () => onDeleteNotebook(id) }
    ]
  }
  if (type === 'note') {
    return [
      { label: '重命名', icon: 'pencil', onClick: () => onRenameNote(id) },
      { label: '删除笔记', icon: 'trash', danger: true, onClick: () => onDeleteNote(id) }
    ]
  }
  return []
})

function openCtx(e: MouseEvent, type: 'nb' | 'note', id: string): void {
  e.preventDefault()
  e.stopPropagation()
  ctxMenu.value = { visible: true, x: e.clientX, y: e.clientY, type, id }
}
function closeCtx(): void {
  ctxMenu.value.visible = false
}

async function onNbClick(nbId: string): Promise<void> {
  notes.setDeleteTarget({ type: 'nb', id: nbId })
  if (nbId === notes.currentNotebookId) {
    toggleExpand(nbId)
    return
  }
  await openNotebook(nbId)
}

/** 进入笔记本：切换当前笔记本并展开其笔记列表 */
async function openNotebook(nbId: string): Promise<void> {
  await notes.selectNotebook(nbId)
  const s = new Set(expanded.value)
  s.add(nbId)
  expanded.value = s
}

async function onNoteClick(n: Note): Promise<void> {
  notes.setDeleteTarget({ type: 'note', id: n.id })
  if (n.notebookId && n.notebookId !== notes.currentNotebookId) {
    await notes.selectNotebook(n.notebookId)
  }
  await notes.select(n.id)
}

/** 新建笔记本：命名后切换并自动建首条笔记（右键菜单与侧栏底部按钮共用） */
async function createNotebookFlow(): Promise<void> {
  const name = await ui.prompt('请输入笔记本名称', '新笔记本', '笔记本名称')
  if (!name || !name.trim()) return
  const nb = await notes.createNotebook(name.trim())
  if (nb) {
    await notes.selectNotebook(nb.id)
    await notes.create()
    const s = new Set(expanded.value)
    s.add(nb.id)
    expanded.value = s
  }
}

defineExpose({ createNotebookFlow })

async function onRenameNotebook(id: string | null): Promise<void> {
  if (!id) return
  const nb = notes.notebooks.find((n) => n.id === id)
  const name = await ui.prompt('请输入新的笔记本名称', nb?.name ?? '', '笔记本名称')
  if (name && name.trim()) await notes.renameNotebook(id, name.trim())
}

async function onDeleteNotebook(id: string | null): Promise<void> {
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

async function onRenameNote(id: string | null): Promise<void> {
  if (!id) return
  const n = notes.allNotes.find((x) => x.id === id)
  const title = await ui.prompt('请输入新的笔记标题', n?.title ?? '', '笔记标题')
  if (title && title.trim()) await notes.renameNote(id, title.trim())
}

async function onDeleteNote(id: string | null): Promise<void> {
  if (!id) return
  const ok = await ui.confirm('删除笔记', '此操作将永久删除该笔记，且无法恢复。', true)
  if (ok) await notes.remove(id)
}
</script>

<template>
  <div class="tree">
    <div
      v-for="g in groups"
      :key="g.nb.id"
      class="nb"
      :class="{ open: isExpanded(g.nb.id) }"
    >
      <div
        class="nb-head"
        :class="{ active: g.nb.id === notes.currentNotebookId }"
        :title="g.nb.name"
        @click="onNbClick(g.nb.id)"
        @contextmenu="openCtx($event, 'nb', g.nb.id)"
      >
        <span class="chev">
          <AppIcon
            name="chevron-down"
            :size="10"
          />
        </span>
        <span class="nb-ico">
          <AppIcon
            name="notebook"
            :size="13"
          />
        </span>
        <span class="nb-name">{{ g.nb.name }}</span>
        <span class="nb-cnt">{{ g.items.length }}</span>
      </div>
      <div
        v-if="isExpanded(g.nb.id)"
        class="nb-notes"
      >
        <div
          v-for="n in g.items"
          :key="n.id"
          class="note"
          :class="{ active: n.id === notes.currentId }"
          :title="n.title || '无标题'"
          @click="onNoteClick(n)"
          @contextmenu="openCtx($event, 'note', n.id)"
        >
          <div class="n-title">{{ n.title || '无标题' }}</div>
          <div class="n-meta">{{ formatTime(n.updatedAt) }}</div>
        </div>
        <div
          v-if="g.items.length === 0"
          class="note-empty"
        >
          暂无笔记
        </div>
      </div>
    </div>

    <div
      v-if="groups.length === 0"
      class="tree-empty"
    >
      {{ query ? '无匹配的笔记本' : '暂无笔记本' }}
    </div>

    <!-- 右键上下文菜单 -->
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
.tree {
  flex: 1;
  overflow-y: auto;
  padding: var(--space-1, 4px) 0;
}
/* 笔记本行 */
.nb-head {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px var(--space-3, 12px) 6px 8px;
  cursor: pointer;
  color: var(--text-muted);
  font-size: var(--fs-small);
  border-left: 4px solid transparent;
}
.nb-head:hover {
  background: var(--bg-hover);
}
.nb-head.active {
  color: var(--accent);
  font-weight: 600;
  background: color-mix(in srgb, var(--accent) 14%, transparent);
  border-left-color: var(--accent);
}
.chev {
  width: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  transition: transform 0.18s ease;
  flex-shrink: 0;
}
.nb:not(.open) .chev {
  transform: rotate(-90deg);
}
.nb-ico {
  font-size: 13px;
  flex-shrink: 0;
}
.nb-name {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.nb-cnt {
  font-size: var(--fs-caption);
  color: var(--text-muted);
  flex-shrink: 0;
}
/* 笔记行 */
.nb-notes {
  padding-bottom: var(--space-1, 4px);
}
.note {
  position: relative;
  padding: 6px var(--space-3, 12px);
  cursor: pointer;
  border-left: 4px solid transparent;
  padding-left: calc(var(--space-4, 16px) - 2px);
}
.note:hover {
  background: var(--bg-hover);
}
.note.active {
  background: var(--bg-active);
  border-left-color: var(--accent);
}
.n-title {
  font-size: var(--fs-base);
  color: var(--text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.note.active .n-title {
  color: var(--accent);
}
.n-meta {
  font-size: var(--fs-caption);
  color: var(--text-muted);
  margin-top: 1px;
}
.note-empty {
  padding: 4px var(--space-4, 16px);
  font-size: var(--fs-caption);
  color: var(--text-muted);
}
.tree-empty {
  padding: var(--space-4, 16px) var(--space-3, 12px);
  font-size: var(--fs-small);
  color: var(--text-muted);
  text-align: center;
}
/* 收缩态：只显示图标 */
.sidebar.collapsed .nb-head {
  justify-content: center;
  padding: 8px 0;
  border-left: none;
}
.sidebar.collapsed .chev,
.sidebar.collapsed .nb-name,
.sidebar.collapsed .nb-cnt,
.sidebar.collapsed .nb-notes {
  display: none;
}
.sidebar.collapsed .nb-ico {
  font-size: 16px;
}
</style>
