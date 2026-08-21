<script setup lang="ts">
/**
 * 通用线描图标：从 icons.ts 取路径渲染
 * - 默认 16px、currentColor 着色（由父级 color 控制）
 * - stroke 风格使用 fill="none" + stroke；fill 风格（图钉）使用实心
 */
import { computed } from 'vue'
import { ICON_PATHS, type IconName } from '../assets/icons'

const props = withDefaults(
  defineProps<{
    name: IconName
    size?: number
  }>(),
  { size: 16 }
)

const def = computed(() => ICON_PATHS[props.name])
</script>

<template>
  <svg
    class="app-icon"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    :stroke="def.style === 'stroke' ? 'currentColor' : 'none'"
    :stroke-width="def.style === 'stroke' ? def.strokeWidth : 0"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path
      v-for="(d, i) in def.paths"
      :key="i"
      :d="d"
      :fill="def.style === 'fill' ? 'currentColor' : 'none'"
      :stroke="def.style === 'stroke' ? 'currentColor' : 'none'"
      :stroke-width="def.style === 'stroke' ? def.strokeWidth : 0"
    />
  </svg>
</template>

<style scoped>
.app-icon {
  display: inline-block;
  flex-shrink: 0;
  vertical-align: middle;
}
</style>
