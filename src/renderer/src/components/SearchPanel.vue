<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useUiStore } from '../stores/ui'
import { useEditor } from '../composables/useEditor'
import AppIcon from './AppIcon.vue'

const ui = useUiStore()
const editor = useEditor()

const keyword = ref('')
const replaceText = ref('')
const useRegex = ref(false)
const caseSensitive = ref(false)

function close() {
  ui.searchOpen = false
  editor.closeSearch()
}

function doSearch() {
  editor.runSearch(keyword.value, { caseSensitive: caseSensitive.value })
}

function doReplace() {
  editor.runReplace(keyword.value, replaceText.value, {
    caseSensitive: caseSensitive.value,
    regexp: useRegex.value
  })
}

function doReplaceAll() {
  editor.replaceAllOccurrences(keyword.value, replaceText.value, {
    caseSensitive: caseSensitive.value,
    regexp: useRegex.value
  })
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') close()
}

onMounted(() => window.addEventListener('keydown', onKey))
onUnmounted(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div class="search-panel">
    <div class="row">
      <input
        v-model="keyword"
        placeholder="查找..."
        autofocus
        @input="doSearch"
      >
      <button
        class="close-btn"
        title="关闭 (Esc)"
        @click="close"
      >
        <AppIcon
          name="close"
          :size="14"
        />
      </button>
    </div>
    <div class="row">
      <input
        v-model="replaceText"
        placeholder="替换为..."
      >
      <button
        title="替换当前"
        @click="doReplace"
      >
        替换
      </button>
      <button
        title="替换全部"
        @click="doReplaceAll"
      >
        全部替换
      </button>
    </div>
    <div
      class="row"
      style="font-size: var(--fs-caption); gap: 8px"
    >
      <label><input
        v-model="caseSensitive"
        type="checkbox"
        @change="doSearch"
      > 区分大小写</label>
      <label><input
        v-model="useRegex"
        type="checkbox"
        @change="doSearch"
      > 正则</label>
    </div>
  </div>
</template>

<style scoped>
.search-panel {
  position: absolute;
  top: var(--space-2, 8px);
  right: var(--space-4, 16px);
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  border-radius: var(--radius-md, 6px);
  padding: var(--space-2, 8px);
  display: flex;
  flex-direction: column;
  gap: var(--space-1, 4px);
  width: 320px;
  box-shadow: var(--shadow-menu, 0 8px 24px rgba(0, 0, 0, 0.4));
  z-index: 10;
}
.row { display: flex; gap: 6px; align-items: center; }
.search-panel input { flex: 1; }
.close-btn { padding: 2px 6px; }
</style>
