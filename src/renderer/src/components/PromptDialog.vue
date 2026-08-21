<script setup lang="ts">
import { ref, watch, nextTick } from 'vue'
import { useUiStore } from '../stores/ui'

const ui = useUiStore()
const inputRef = ref<HTMLInputElement | null>(null)

// 对话框打开时自动聚焦并选中文字
watch(
  () => ui.promptState.visible,
  async (visible) => {
    if (visible) {
      await nextTick()
      if (inputRef.value) {
        inputRef.value.focus()
        inputRef.value.select()
      }
    }
  }
)

function onConfirm(): void {
  const v = ui.promptState.value.trim()
  if (v) ui.resolvePrompt(v)
}

function onCancel(): void {
  ui.cancelPrompt()
}

function onKey(e: KeyboardEvent): void {
  if (e.key === 'Enter') {
    e.preventDefault()
    onConfirm()
  } else if (e.key === 'Escape') {
    e.preventDefault()
    onCancel()
  }
}
</script>

<template>
  <div
    v-if="ui.promptState.visible"
    class="prompt-overlay"
    @click.self="onCancel"
  >
    <div class="prompt-dialog">
      <div class="prompt-title">
        {{ ui.promptState.title }}
      </div>
      <input
        ref="inputRef"
        v-model="ui.promptState.value"
        :placeholder="ui.promptState.placeholder"
        class="prompt-input"
        @keydown="onKey"
      >
      <div class="prompt-actions">
        <button
          class="prompt-btn"
          @click="onCancel"
        >
          取消
        </button>
        <button
          class="prompt-btn primary"
          @click="onConfirm"
        >
          确定
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.prompt-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: var(--z-dialog, 100);
}
.prompt-dialog {
  min-width: 320px;
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg, 8px);
  padding: var(--space-4, 16px);
  box-shadow: var(--shadow-dialog, 0 16px 48px rgba(0, 0, 0, 0.5));
  display: flex;
  flex-direction: column;
  gap: var(--space-3, 12px);
}
.prompt-title {
  font-size: var(--fs-base);
  font-weight: 600;
  color: var(--text);
}
.prompt-input {
  width: 100%;
  padding: var(--space-2, 8px) 10px;
  font-size: var(--fs-base);
}
.prompt-actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2, 8px);
}
.prompt-btn {
  padding: 6px var(--space-4, 16px);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm, 4px);
  font-size: var(--fs-small);
}
.prompt-btn:hover { background: var(--bg-hover); }
.prompt-btn.primary {
  background: var(--accent);
  color: #fff;
  border-color: var(--accent);
}
.prompt-btn.primary:hover { background: var(--accent-hover); }
</style>
