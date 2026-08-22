<script setup lang="ts">
/**
 * 通用菜单：统一右键菜单与工具栏下拉菜单
 * - fixed 定位（x, y），Teleport 到 body，避免被 overflow 截断
 * - 点击外部 / Esc 关闭（经 useClickOutside 统一处理，含 ignored 白名单）
 */
import { ref } from 'vue'
import { useClickOutside } from '../composables/useClickOutside'
import AppIcon from './AppIcon.vue'
import type { IconName } from '../assets/icons'

export interface MenuItem {
  label: string
  /** chrome 层动作图标：统一走 AppIcon（SVG），与工具栏/下拉图标语言一致 */
  icon?: IconName
  danger?: boolean
  divider?: boolean
  /** 选中态 */
  checked?: boolean
  /** 选中标记的箭头方向（表升降序）；为空则用 ✓ */
  arrowDir?: 'asc' | 'desc'
  onClick?: () => void
}

const props = defineProps<{
  visible: boolean
  x: number
  y: number
  items: MenuItem[]
  /** 白名单元素：点击其内部不触发关闭（如再次点击原始按钮不收起） */
  ignored?: () => HTMLElement | null
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'select', item: MenuItem): void
}>()

/** 菜单根节点：点击其内部（选中菜单项）不触发关闭 */
const root = ref<HTMLElement | null>(null)

useClickOutside({
  // active 传 getter，随 visible 实时更新，否则外部点击不会触发关闭
  active: () => props.visible,
  // 白名单：点击菜单项内部不关闭；同时保留调用方传入的 ignored（如排序按钮）
  ignored: [props.ignored, () => root.value].filter((f): f is () => HTMLElement | null => !!f),
  onOutside: () => emit('close')
})

function onPick(item: MenuItem): void {
  emit('select', item)
  emit('close')
  item.onClick?.()
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="visible"
      ref="root"
      class="menu"
      :style="{ left: x + 'px', top: y + 'px' }"
    >
      <template
        v-if="items.length"
      >
        <button
          v-for="(item, i) in items"
          :key="i"
          class="menu-item"
          :class="{
            danger: item.danger,
            checked: item.checked,
            'is-divider': item.divider
          }"
          @click="onPick(item)"
        >
          <span class="menu-icon">
            <AppIcon
              v-if="item.icon"
              :name="item.icon"
              :size="14"
            />
          </span>
          <span class="menu-label">{{ item.label }}</span>
          <span
            v-if="item.checked"
            class="menu-check"
          >
            <AppIcon
              :name="item.arrowDir === 'desc' ? 'arrow-down' : item.arrowDir === 'asc' ? 'arrow-up' : 'check'"
              :size="12"
            />
          </span>
        </button>
      </template>
      <div
        v-else
        class="menu-empty"
      >
        暂无
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.menu {
  position: fixed;
  min-width: 160px;
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  padding: var(--space-1);
  box-shadow: var(--shadow-menu);
  z-index: var(--z-menu);
  user-select: none;
  /* 长菜单（颜色/字号等）防超出窗口被裁切：限高后内部滚动 */
  max-height: min(480px, calc(100vh - 24px));
  overflow-y: auto;
}
.menu-item {
  display: flex;
  align-items: center;
  gap: var(--space-1);
  width: 100%;
  padding: var(--space-1) var(--space-2);
  border-radius: var(--radius-sm);
  text-align: left;
  white-space: nowrap;
}
.menu-item:hover {
  background: var(--bg-hover);
}
.menu-item.danger:hover {
  color: var(--danger);
}
.menu-item.is-divider {
  margin: 4px 0;
  padding: 0;
  height: 1px;
  background: var(--border);
  cursor: default;
  pointer-events: none;
}
.menu-icon {
  display: inline-flex;
  width: 16px;
  justify-content: center;
  flex-shrink: 0;
}
.menu-label {
  flex: 1;
}
.menu-check {
  flex-shrink: 0;
  margin-left: 12px;
  font-size: var(--fs-small);
}
.menu-item.checked {
  color: var(--accent);
}
.menu-empty {
  padding: 8px 10px;
  color: var(--text-muted);
  font-size: var(--fs-small);
  text-align: center;
}
</style>