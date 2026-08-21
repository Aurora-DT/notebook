<script setup lang="ts">
import { onMounted, onBeforeUnmount, computed, ref } from 'vue'
import { useUiStore } from './stores/ui'
import { useNotesStore } from './stores/notes'
import { useEditor } from './composables/useEditor'
import { currentRoute } from './router'
import AppHeader from './components/AppHeader.vue'
import Sidebar from './components/Sidebar.vue'
import Editor from './components/Editor.vue'
import StatusBar from './components/StatusBar.vue'
import SearchPanel from './components/SearchPanel.vue'
import QuickSwitcher from './components/QuickSwitcher.vue'
import PromptDialog from './components/PromptDialog.vue'
import ConfirmDialog from './components/ConfirmDialog.vue'
import Settings from './components/Settings.vue'
import { useShortcuts } from './composables/useShortcuts'
import { ipc } from './services/ipc'

/** 便签模式触发阈值：独立笔记窗口宽度或高度低于该值时进入最小模式 */
const MINIMAL_WIDTH = 400
const MINIMAL_HEIGHT = 340

const ui = useUiStore()
const notes = useNotesStore()
const editorCtl = useEditor()
const { install } = useShortcuts()

const route = currentRoute
const isNoteWindow = computed(() => route.value.path === '/note/:id')
const noteWindowId = computed(() => route.value.params.id ?? null)
/** 最小模式（便签模式）：仅独立笔记窗口，缩放到很小后自动进入 */
const isMinimal = ref(false)

/** 依据窗口当前尺寸判断是否进入最小模式 */
function updateMinimalMode(): void {
  isMinimal.value =
    isNoteWindow.value &&
    (window.innerWidth < MINIMAL_WIDTH || window.innerHeight < MINIMAL_HEIGHT)
}

let unsubConfirmClose: (() => void) | null = null
let unsubFocusSearch: (() => void) | null = null
let unsubConfig: (() => void) | null = null

/** 关闭前确认：若有未保存内容，弹窗询问是否保存后退出 */
async function handleConfirmClose(): Promise<void> {
  if (notes.saveStatus === 'unsaved') {
    const ok = await ui.confirm(
      '未保存提示',
      '当前笔记有未保存的修改，是否保存后退出？',
      false
    )
    if (!ok) return // 用户取消，不关闭窗口
    // 立即保存当前编辑器内容
    const id = notes.currentId
    const ed = editorCtl.getEditor()
    if (id && ed) {
      await notes.saveContent(id, ed.getHTML())
    }
    await notes.forceSave()
  }
  ipc.win.proceedClose()
}

onMounted(async () => {
  await ui.loadConfig()
  await notes.load()
  // 若是独立笔记窗口，则切换到对应笔记
  if (isNoteWindow.value && noteWindowId.value) {
    await notes.select(noteWindowId.value)
  }
  // 初始化便签模式状态，并监听窗口尺寸变化（拖拽缩放实时切换）
  updateMinimalMode()
  window.addEventListener('resize', updateMinimalMode)
  // 监听主进程触发的「聚焦搜索框」
  unsubFocusSearch = ipc.win.onFocusSearch(() => ui.focusSearch())
  // 监听主进程触发的「关闭前确认」
  unsubConfirmClose = ipc.win.onConfirmClose(handleConfirmClose)
  // 监听主进程推送的配置变更（多窗口同步：主题/字号/自动保存等即时生效）
  unsubConfig = ipc.config.onBroadcast((cfg) => ui.syncConfig(cfg))
  install()
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', updateMinimalMode)
  unsubFocusSearch?.()
  unsubConfirmClose?.()
  unsubConfig?.()
})
</script>

<template>
  <div
    class="app-layout"
    :class="{ minimal: isMinimal }"
    :data-theme="ui.theme === 'system' ? '' : ui.theme"
    :data-palette="ui.palette"
    :data-corner="ui.cornerStyle"
  >
    <AppHeader />
    <div class="app-body">
      <!-- 独立笔记窗口不显示侧边栏 -->
      <Sidebar v-if="!isNoteWindow" />
      <div class="editor-area">
        <div
          class="editor-host"
          style="position: relative"
        >
          <Editor :note-id="notes.currentId" />
          <SearchPanel v-if="ui.searchOpen" />
        </div>
        <StatusBar />
      </div>
    </div>
    <!-- 全局自定义 prompt 对话框 -->
    <PromptDialog />
    <!-- 全局自定义 confirm 对话框 -->
    <ConfirmDialog />
    <!-- 快速切换器（仅主窗口） -->
    <QuickSwitcher v-if="!isNoteWindow" />
    <!-- 设置面板抽屉 -->
    <Settings />
  </div>
</template>

<style scoped>
/* 主布局：纵向堆叠工具栏/内容/状态栏 */
.app-layout {
  display: flex;
  flex-direction: column;
  height: 100%;
}
.app-body {
  flex: 1;
  display: flex;
  min-height: 0;
}
.editor-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
</style>
