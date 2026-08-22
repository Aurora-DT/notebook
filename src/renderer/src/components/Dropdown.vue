<script setup lang="ts">
/**
 * 通用下拉菜单（工具栏按钮下的弹出选择器）：
 * - 以包装盒为锚点，菜单绝对定位于 trigger 下方，天然规避「点击外部关闭」的多个白名单问题
 * - 点击菜单外部 / Escape 关闭；点击菜单内部不关闭（由各菜单项自行触发 pick 后再 close）
 * - trigger / 菜单内容分别通过具名插槽注入，trigger 槽接收 { toggle, open }
 */
import { ref, onMounted, onBeforeUnmount } from 'vue'

const props = withDefaults(defineProps<{ up?: boolean; right?: boolean }>(), { up: false, right: false })

const open = ref(false)
const wrapRef = ref<HTMLElement | null>(null)

function toggle(): void {
  open.value = !open.value
}
function close(): void {
  open.value = false
}

function onDocMouseDown(e: MouseEvent): void {
  if (!open.value) return
  const target = e.target as Node | null
  if (wrapRef.value && target && wrapRef.value.contains(target)) return
  open.value = false
}
function onKey(e: KeyboardEvent): void {
  if (e.key === 'Escape') open.value = false
}

onMounted(() => {
  document.addEventListener('mousedown', onDocMouseDown, true)
  document.addEventListener('keydown', onKey, true)
})
onBeforeUnmount(() => {
  document.removeEventListener('mousedown', onDocMouseDown, true)
  document.removeEventListener('keydown', onKey, true)
})
</script>

<template>
  <div
    ref="wrapRef"
    class="dropdown"
  >
    <slot
      name="trigger"
      :toggle="toggle"
      :open="open"
    />
    <div
      v-if="open"
      class="dropdown-menu"
      :class="{ up: props.up, right: props.right }"
      @mousedown.stop
    >
      <slot :close="close" />
    </div>
  </div>
</template>

<style scoped>
.dropdown {
  position: relative;
  display: inline-flex;
}
.dropdown-menu {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  min-width: 160px;
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  border-radius: var(--radius-md, 6px);
  padding: var(--space-1, 4px);
  box-shadow: var(--shadow-menu, 0 8px 24px rgba(0, 0, 0, 0.4));
  z-index: var(--z-menu, 30);
  user-select: none;
  /* 菜单项多（颜色/字号等）时防超出窗口被裁切：限高后内部滚动 */
  max-height: min(480px, calc(100vh - 24px));
  overflow-y: auto;
}
/* 底部触发（如侧边栏排序）：菜单向上弹出，避免超出窗口下缘被裁剪 */
.dropdown-menu.up {
  top: auto;
  bottom: calc(100% + 6px);
}
/* 靠右触发（如头部动作区右侧按钮）：菜单右缘对齐触发器，向左展开，避免窄窗口右缘裁剪 */
.dropdown-menu.right {
  left: auto;
  right: 0;
}
</style>