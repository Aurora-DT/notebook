<script setup lang="ts">
/**
 * 单行头部（44px）：合并原标题栏与工具栏
 * - 左侧面包屑：主窗口「笔记本 › 笔记标题」，独立笔记窗口仅标题；整行为拖拽区，双击最大化
 * - 动作区：新建（＋）/ 查找（🔍）/ 插入下拉（图片、在新窗口打开）/ 设置（⚙）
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

const notes = useNotesStore()
const ui = useUiStore()
const editor = useEditor()
const route = currentRoute

const isNoteWindow = computed(() => route.value.path === '/note/:id')
const noteWindowId = computed(() => route.value.params.id ?? null)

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
    <!-- 左侧：面包屑（拖拽区） -->
    <div
      class="crumb"
      @dblclick="toggleMaximize"
    >
      <template v-if="!isNoteWindow && crumbNotebook">
        <AppIcon
          name="notebook"
          :size="14"
        />
        <span class="crumb-nb">{{ crumbNotebook }}</span>
        <span class="sep">›</span>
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
              :size="15"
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
          :size="15"
        />
      </button>
      <Dropdown>
        <template #trigger="{ toggle, open }">
          <button
            class="ib"
            :class="{ active: open }"
            title="插入"
            @click="toggle"
          >
            <AppIcon
              name="image"
              :size="15"
            />
          </button>
        </template>
        <template #default="{ close }">
          <div
            class="ctx-item"
            @click="onInsertImage(); close()"
          >
            <AppIcon
              name="image"
              :size="14"
            />
            <span>插入图片</span>
          </div>
          <div
            v-if="!isNoteWindow"
            class="ctx-item"
            @click="onPopOut(); close()"
          >
            <AppIcon
              name="popout"
              :size="14"
            />
            <span>在新窗口打开</span>
          </div>
        </template>
      </Dropdown>
      <button
        class="ib"
        title="设置 (Ctrl+,)"
        @click="onSettings"
      >
        <AppIcon
          name="settings"
          :size="15"
        />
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
          :size="13"
        />
      </button>
      <button
        class="wb"
        title="最小化"
        @click="minimize"
      >
        <AppIcon
          name="minimize"
          :size="13"
        />
      </button>
      <button
        class="wb"
        :title="maximized ? '还原' : '最大化'"
        @click="toggleMaximize"
      >
        <AppIcon
          :name="maximized ? 'restore' : 'maximize'"
          :size="13"
        />
      </button>
      <button
        class="wb close"
        title="关闭"
        @click="close"
      >
        <AppIcon
          name="close"
          :size="13"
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
