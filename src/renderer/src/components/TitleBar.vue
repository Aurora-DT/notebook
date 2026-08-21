<script setup lang="ts">
/**
 * 自定义标题栏（无边框窗口专用）
 * - 左侧：可拖拽区域 + 窗口标题
 * - 右侧：置顶图钉（独立于各窗口）+ 最小化 / 最大化-还原 / 关闭
 * - 主窗口置顶持久化到 config；笔记窗口置顶持久化到 note.pinned
 */
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { currentRoute } from '../router'
import { useNotesStore } from '../stores/notes'
import { useUiStore } from '../stores/ui'
import { ipc } from '../services/ipc'

const notes = useNotesStore()
const ui = useUiStore()
const route = currentRoute

const isNoteWindow = computed(() => route.value.path === '/note/:id')
const noteWindowId = computed(() => route.value.params.id ?? null)

/** 当前窗口是否最大化（靠主进程 maximize/unmaximize 事件驱动） */
const maximized = ref(false)
/** 笔记窗口独立持有的置顶/标题状态（笔记不在列表时也能正确显示） */
const notePinned = ref(false)
const noteTitle = ref('笔记')

/** 标题 */
const title = computed(() =>
  isNoteWindow.value ? noteTitle.value : '桌面记事本'
)

/** 当前窗口置顶状态：笔记窗口读 note.pinned，主窗口读 config */
const pinned = computed(() =>
  isNoteWindow.value ? notePinned.value : ui.alwaysOnTop
)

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

/** 切换置顶：只作用于当前窗口，并落持久化 */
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

// 列表中的笔记更新（如主窗口改标题/置顶）时同步到本窗口状态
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
  <div class="titlebar">
    <div
      class="titlebar-drag"
      @dblclick="toggleMaximize"
    >
      {{ title }}
    </div>
    <div class="win-controls">
      <button
        class="wc wc-pin"
        :class="{ active: pinned }"
        :title="pinned ? '取消置顶' : '窗口置顶'"
        :aria-pressed="pinned"
        aria-label="窗口置顶"
        @click="togglePin"
      >
        📌
      </button>
      <button
        class="wc"
        title="最小化"
        @click="minimize"
      >
        ─
      </button>
      <button
        class="wc"
        :title="maximized ? '还原' : '最大化'"
        @click="toggleMaximize"
      >
        {{ maximized ? '❐' : '□' }}
      </button>
      <button
        class="wc wc-close"
        title="关闭"
        @click="close"
      >
        ✕
      </button>
    </div>
  </div>
</template>

<style scoped>
.titlebar {
  flex-shrink: 0;
  height: var(--titlebar-h, 34px);
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: var(--bg-elevated);
  border-bottom: 1px solid var(--border);
  user-select: none;
}
.titlebar-drag {
  flex: 1;
  min-width: 0;
  height: 100%;
  display: flex;
  align-items: center;
  padding: 0 var(--space-3, 12px);
  font-size: var(--fs-base);
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  -webkit-app-region: drag;
}
.win-controls {
  display: flex;
  align-items: center;
  height: 100%;
  -webkit-app-region: no-drag;
}
.wc {
  width: 40px;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: transparent;
  color: var(--text-muted);
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
  padding: 0;
}
.wc:hover {
  background: var(--bg-hover);
  color: var(--text);
}
.wc-close:hover {
  background: var(--danger);
  color: #fff;
}
.wc-pin {
  font-size: 13px;
}
/* 置顶激活：底色高亮，让 emoji 无法着色时也能一眼看出状态 */
.wc-pin.active {
  background: var(--accent);
  color: #fff;
}
.wc-pin.active:hover {
  background: var(--accent);
  opacity: 0.9;
}
</style>