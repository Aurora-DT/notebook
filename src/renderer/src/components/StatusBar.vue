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

/** 点击保存指示器 = 强制保存（替代原工具栏「保存」按钮） */
function onSaveClick(): void {
  if (notes.saveStatus === 'unsaved' || notes.saveStatus === 'saving') {
    notes.forceSave()
  }
}
</script>

<template>
  <div class="statusbar">
    <button
      class="status-save"
      :title="notes.saveStatus === 'saved' ? '已保存' : '保存 (Ctrl+S)'"
      @click="onSaveClick"
    >
      <span
        class="status-dot"
        :class="notes.saveStatus"
      />
      <span>{{ statusText }}</span>
    </button>
    <span
      v-if="ui.showWordCount"
      class="sb-extra"
    >
      <span>·</span>
      <span>字数 {{ stats.chars }}</span>
      <span>·</span>
      <span>行 {{ stats.lines }}</span>
    </span>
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
  user-select: none;
}
.sb-right { margin-left: auto; }
/* 保存指示器整块可点击：点击即强制保存 */
.status-save {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2, 8px);
  padding: 2px 8px;
  margin-left: -8px;
  border-radius: var(--radius-sm, 4px);
  cursor: pointer;
  color: inherit;
  font-size: inherit;
}
.status-save:hover {
  background: var(--bg-hover);
}
.status-save:disabled {
  cursor: default;
}
.status-dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; }
.status-dot.saved { background: var(--success); }
.status-dot.saving {
  background: var(--warning);
  animation: sb-pulse 1s ease-in-out infinite;
}
.status-dot.unsaved { background: var(--danger); }
@keyframes sb-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.35; }
}
</style>
