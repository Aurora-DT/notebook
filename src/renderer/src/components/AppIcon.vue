<script setup lang="ts">
/**
 * 通用线描图标：从 icons.ts 取路径渲染
 * - 默认 16px、currentColor 着色（由父级 color 控制）
 * - stroke 风格使用 fill="none" + stroke；fill 风格（图钉）使用实心
 */
import { computed } from 'vue'
import { ICON_PATHS, ICON_PATHS_SHARP, type IconName } from '../assets/icons'
import { useUiStore } from '../stores/ui'

const props = withDefaults(
  defineProps<{
    name: IconName
    size?: number
  }>(),
  { size: 16 }
)

const ui = useUiStore()
/** 尖角风格启用第二套尖锐图标 + square 线端/miter 连接 */
const sharp = computed(() => ui.cornerStyle === 'sharp')
const def = computed(() =>
  sharp.value ? ICON_PATHS_SHARP[props.name] ?? ICON_PATHS[props.name] : ICON_PATHS[props.name]
)
/** 渲染尺寸：sharp 下按 DPR 矫正，使 24 viewBox 映射为整物理像素（直线锐利），arc 交给抗锯齿平滑 */
const renderSize = computed(() => {
  if (!sharp.value) return props.size
  const dpr = Math.max(1, window.devicePixelRatio || 1)
  return (props.size > 16 ? 24 : 12) / dpr
})
/** 半设备像素偏移（viewBox 单位）：让 1px 描边中心落在物理整像素上，直线不虚空 */
const sharpOffset = computed(() => {
  if (!sharp.value || def.value.style !== 'stroke') return undefined
  const tier = props.size > 16 ? 24 : 12
  return 12 / tier
})
</script>

<template>
  <svg
    class="app-icon"
    :width="renderSize"
    :height="renderSize"
    viewBox="0 0 24 24"
    fill="none"
    :stroke="def.style === 'stroke' ? 'currentColor' : 'none'"
    :stroke-width="def.style === 'stroke' ? def.strokeWidth : 0"
    :stroke-linecap="sharp ? 'square' : 'round'"
    :stroke-linejoin="sharp ? 'miter' : 'round'"
    aria-hidden="true"
  >
    <g :transform="sharpOffset != null ? `translate(${sharpOffset} ${sharpOffset})` : undefined">
      <path
        v-for="(d, i) in def.paths"
        :key="i"
        :d="d"
        :fill="def.style === 'fill' ? 'currentColor' : 'none'"
        :stroke="def.style === 'stroke' ? 'currentColor' : 'none'"
        :stroke-width="def.style === 'stroke' ? def.strokeWidth : 0"
      />
    </g>
  </svg>
</template>

<style scoped>
.app-icon {
  display: inline-block;
  flex-shrink: 0;
  vertical-align: middle;
}
</style>
