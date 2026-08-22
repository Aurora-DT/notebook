<script setup lang="ts">
import { useUiStore } from '../stores/ui'

const ui = useUiStore()

function onConfirm(): void {
  ui.resolveConfirm(true)
}

function onCancel(): void {
  ui.resolveConfirm(false)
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
    v-if="ui.confirmState.visible"
    class="confirm-overlay"
    @click.self="onCancel"
  >
    <div class="confirm-dialog">
      <div class="confirm-title">
        {{ ui.confirmState.title }}
      </div>
      <div
        v-if="ui.confirmState.message"
        class="confirm-message"
      >
        {{ ui.confirmState.message }}
      </div>
      <div class="confirm-actions">
        <button
          class="confirm-btn"
          @click="onCancel"
        >
          取消
        </button>
        <button
          class="confirm-btn"
          :class="ui.confirmState.danger ? 'danger' : 'primary'"
          @click="onConfirm"
          @keydown="onKey"
        >
          确定
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.confirm-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: var(--z-dialog, 101);
}
.confirm-dialog {
  min-width: 320px;
  max-width: 420px;
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg, 8px);
  padding: var(--space-4, 16px);
  box-shadow: var(--shadow-dialog, 0 16px 48px rgba(0, 0, 0, 0.5));
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.confirm-title {
  font-size: var(--fs-base);
  font-weight: 600;
  color: var(--text);
}
.confirm-message {
  font-size: var(--fs-small);
  color: var(--text-muted);
  line-height: var(--lh-normal);
  white-space: pre-wrap;
}
.confirm-actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--space-2, 8px);
  margin-top: var(--space-1, 4px);
}
.confirm-btn {
  padding: 6px var(--space-4, 16px);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm, 4px);
  font-size: var(--fs-small);
}
.confirm-btn:hover { background: var(--bg-hover); }
/* 主按钮：accent 实心，与 PromptDialog 的 .primary 一致，明确「确定」为主要操作 */
.confirm-btn.primary {
  background: var(--accent);
  color: #fff;
  border-color: var(--accent);
}
.confirm-btn.primary:hover { background: var(--accent-hover); }
/* 危险操作（删除等）：随 --danger token 各配色自动适配 */
.confirm-btn.danger {
  background: var(--danger);
  color: #fff;
  border-color: var(--danger);
}
.confirm-btn.danger:hover { filter: brightness(0.92); }
</style>
