<script setup lang="ts">
import { computed } from 'vue'
import { useNotesStore } from '../stores/notes'
import { useUiStore } from '../stores/ui'
import { wordCount, formatTime } from '../utils'

const notes = useNotesStore()
const ui = useUiStore()

const stats = computed(() => {
  const content = notes.current?.content ?? ''
  return wordCount(content)
})
const updatedAt = computed(() => {
  const ts = notes.current?.updatedAt
  return ts ? formatTime(ts) : '--'
})
const statusText = computed(() => {
  switch (notes.saveStatus) {
    case 'saved':
      return '已保存'
    case 'saving':
      return '保存中...'
    case 'unsaved':
      return '未保存'
    default:
      return ''
  }
})
</script>

<template>
  <div class="statusbar">
    <span
      class="status-dot"
      :class="notes.saveStatus"
    />
    <span>{{ statusText }}</span>
    <template v-if="ui.showWordCount">
      <span>·</span>
      <span>字数 {{ stats.chars }}</span>
      <span>·</span>
      <span>行 {{ stats.lines }}</span>
    </template>
    <span class="sb-right">已更新 {{ updatedAt }}</span>
  </div>
</template>

<style scoped>
.statusbar {
  height: var(--statusbar-h);
  display: flex;
  align-items: center;
  padding: 0 var(--space-3, 12px);
  border-top: 1px solid var(--border);
  font-size: var(--fs-caption);
  color: var(--text-muted);
  gap: var(--space-3, 12px);
  background: var(--bg-elevated);
}
.sb-right { margin-left: auto; }
.status-dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; }
.status-dot.saved { background: var(--success); }
.status-dot.saving { background: var(--warning); }
.status-dot.unsaved { background: var(--danger); }
</style>
