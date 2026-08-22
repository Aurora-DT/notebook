<script setup lang="ts">
/**
 * 通用可视化选项卡片：按钮 + 内容 slot（预览 swatch）+ 底部标签
 * - 选中态高亮 accent 描边 + 标签着色
 * - 圆角走 --radius-sm / --radius-deco token，Office 尖角（[data-corner='sharp']）自动直角
 */
withDefaults(
  defineProps<{ active: boolean; label: string }>(),
  { active: false }
)
const emit = defineEmits<{ (e: 'pick'): void }>()
</script>

<template>
  <button
    type="button"
    class="swatch-card"
    :class="{ active }"
    :aria-pressed="active"
    @click="emit('pick')"
  >
    <span class="swatch-body">
      <slot />
    </span>
    <span class="swatch-card-label">{{ label }}</span>
  </button>
</template>

<style scoped>
.swatch-card {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 6px;
  flex: 1;
  min-width: 0;
  padding: 6px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  cursor: pointer;
  background: transparent;
}
.swatch-card:hover {
  border-color: var(--text-muted);
}
.swatch-card.active {
  border-color: var(--accent);
  box-shadow: 0 0 0 1px var(--accent);
}
/* 选中时，预览小窗描边让位于 accent 高亮环 */
.swatch-card.active :deep(.theme-swatch),
.swatch-card.active :deep(.palette-swatch) {
  border-color: transparent;
}
.swatch-card-label {
  font-size: var(--fs-caption);
  color: var(--text-muted);
  text-align: center;
  white-space: nowrap;
}
.swatch-card.active .swatch-card-label {
  color: var(--accent);
}
.swatch-body {
  display: flex;
  flex-direction: column;
}
</style>