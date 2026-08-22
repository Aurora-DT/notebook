<script setup lang="ts">
/**
 * 设置面板：右侧抽屉，根据 configSchema 自动生成表单
 * - 仅渲染非 mainOnly 字段
 * - 顶部搜索框可过滤分组/字段名
 * - 修改即时生效（通过 ui.setConfig 统一写入）
 */
import { ref, computed } from 'vue'
import { useUiStore } from '../stores/ui'
import FontPicker from './FontPicker.vue'
import Dropdown from './Dropdown.vue'
import { configSchema, GROUP_LABELS } from '@shared/config/schema'
import type { ConfigField } from '@shared/config/types'
import type { AppConfig } from '@shared/types'

const ui = useUiStore()

/** 字体预设键 → CSS font-family 栈（与 Editor.vue 保持一致，供下拉预览用） */
const FONT_STACKS: Record<string, string> = {
  mono: "'Cascadia Code','Consolas','JetBrains Mono','Microsoft YaHei',monospace",
  system: "'Microsoft YaHei','PingFang SC','Segoe UI',sans-serif",
  sans: "'Segoe UI','Microsoft YaHei','PingFang SC',Arial,sans-serif",
  serif: "Georgia,'Times New Roman','Songti SC','SimSun',serif"
}
function fontStackCss(key: unknown): string {
  return FONT_STACKS[String(key ?? 'mono')] ?? FONT_STACKS.mono
}

const searchQuery = ref('')
/** 分组的折叠状态（默认展开） */
const collapsedGroups = ref<Record<string, boolean>>({})

function toggleGroup(key: string): void {
  collapsedGroups.value[key] = !collapsedGroups.value[key]
}

/** store 中所有配置镜像值的扁平映射（key → 当前值） */
const valueMap = computed<Record<string, unknown>>(() => ({
  theme: ui.theme,
  palette: ui.palette,
  cornerStyle: ui.cornerStyle,
  alwaysOnTop: ui.alwaysOnTop,
  sidebarWidth: ui.sidebarWidth,
  sidebarCollapsed: ui.sidebarCollapsed,
  noteSortField: ui.noteSortField,
  noteSortOrder: ui.noteSortOrder,
  fontSize: ui.fontSize,
  fontFamily: ui.fontFamily,
  showWordCount: ui.showWordCount,
  contentMaxWidth: ui.contentMaxWidth,
  autoTitle: ui.autoTitle,
  autoSave: ui.autoSave,
  autoSaveDelay: ui.autoSaveDelay,
  showQuickNote: ui.showQuickNote,
  quickNotePinned: ui.quickNotePinned,
  sidebarLayout: ui.sidebarLayout
}))

function getValue(key: string): unknown {
  return valueMap.value[key]
}

/** 过滤后的分组列表 */
const filteredGroups = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  // 外观（主题/配色/圆角）已移至头部「外观」按钮，设置面板不再展示
  return Object.entries(configSchema)
    .filter(([groupKey]) => groupKey !== 'appearance')
    .map(([groupKey, fields]) => {
      const groupLabel = GROUP_LABELS[groupKey] ?? groupKey
      const entries = Object.entries(fields).filter(([key, field]) => {
        if (field.mainOnly) return false
        if (!q) return true
        const label = (field.label ?? key).toLowerCase()
        return label.includes(q) || groupLabel.toLowerCase().includes(q)
      })
      return { key: groupKey, label: groupLabel, entries }
    })
    .filter((g) => g.entries.length > 0)
})

/** 通用字段值更新 */
function setValue(key: string, value: unknown): void {
  ui.setConfig({ [key]: value } as Partial<AppConfig>)
}

/**
 * 滑块位置：
 * - 分步（field.steps）：返回最近档位的索引（range 的 value 用索引）
 * - 连续：直接返回数值
 */
function sliderPos(field: ConfigField, value: unknown): number {
  if (!field.steps?.length) return Number(value) || 0
  const v = Number(value)
  let idx = 0
  let best = Infinity
  field.steps.forEach((s, i) => {
    const d = Math.abs(s - v)
    if (d < best) {
      best = d
      idx = i
    }
  })
  return idx
}

/** 滑块输入：分步取档位值，连续取原始数值 */
function onSliderInput(field: ConfigField, key: string, raw: string): void {
  if (field.steps?.length) {
    const step = field.steps[Number(raw)]
    if (step !== undefined) setValue(key, step)
  } else {
    setValue(key, Number(raw))
  }
}

/** 滑块右侧显示文本：分步用 stepLabels 人性化，连续显示数值 */
function sliderDisplay(field: ConfigField, value: unknown): string {
  const v = Number(value)
  if (field.steps?.length) return field.stepLabels?.[v] ?? String(v)
  return String(v)
}

/** 侧边栏宽度 → 预览条侧边栏占比（18%~50%，随宽度线性变化） */
const sidebarPreviewPct = computed(() => {
  const min = configSchema.sidebar.sidebarWidth.min ?? 108
  const max = configSchema.sidebar.sidebarWidth.max ?? 360
  const v = Math.max(min, Math.min(max, ui.sidebarWidth))
  return Math.round(((v - min) / (max - min)) * 32 + 18)
})
</script>

<template>
  <Teleport to="body">
    <Transition name="settings-fade">
      <div
        v-if="ui.settingsOpen"
        class="settings-overlay"
        @click.self="ui.closeSettings"
      >
        <Transition
          name="settings-slide"
          appear
        >
          <div
            v-if="ui.settingsOpen"
            class="settings-drawer"
          >
            <div class="settings-header">
              <h2>设置</h2>
              <button
                class="settings-close"
                title="关闭 (Esc)"
                @click="ui.closeSettings"
              >
                ✕
              </button>
            </div>

            <div class="settings-search">
              <input
                v-model="searchQuery"
                placeholder="搜索设置..."
              >
            </div>

            <div class="settings-body">
              <div
                v-for="group in filteredGroups"
                :key="group.key"
                class="settings-group"
              >
                <button
                  class="settings-group-title"
                  :aria-expanded="!collapsedGroups[group.key]"
                  @click="toggleGroup(group.key)"
                >
                  <span
                    class="settings-group-chevron"
                    :class="{ collapsed: collapsedGroups[group.key] }"
                  >
                    ▾
                  </span>
                  {{ group.label }}
                </button>
                <div
                  v-show="!collapsedGroups[group.key]"
                  class="settings-group-body"
                >
                  <div
                    v-for="[key, field] in group.entries"
                    :key="key"
                    class="settings-field"
                    :class="{ 'settings-field-block': key === 'theme' || key === 'palette' || key === 'cornerStyle' || field.slider === true }"
                  >
                    <div class="settings-field-label">
                      <span class="settings-field-name">{{ field.label ?? key }}</span>
                      <span
                        v-if="field.description"
                        class="settings-field-desc"
                      >
                        {{ field.description }}
                      </span>
                    </div>

                    <!-- theme：主题预览卡片（替代下拉选择） -->
                    <div
                      v-if="key === 'theme'"
                      class="theme-cards"
                    >
                      <button
                        v-for="opt in field.options ?? []"
                        :key="opt"
                        class="theme-card"
                        :class="{ active: getValue(key) === opt }"
                        :aria-pressed="getValue(key) === opt"
                        @click="setValue(key, opt)"
                      >
                        <span
                          class="theme-swatch"
                          :class="`theme-${opt}`"
                        >
                          <!-- 跟随系统：左右分栏展示浅色/深色 -->
                          <template v-if="opt === 'system'">
                            <span class="sw-half sw-light">
                              <span class="sw-bar" />
                              <span class="sw-row">
                                <span class="sw-side" />
                                <span class="sw-content">
                                  <span class="sw-line" />
                                  <span class="sw-line half" />
                                </span>
                              </span>
                            </span>
                            <span class="sw-half sw-dark">
                              <span class="sw-bar" />
                              <span class="sw-row">
                                <span class="sw-side" />
                                <span class="sw-content">
                                  <span class="sw-line" />
                                  <span class="sw-line half" />
                                </span>
                              </span>
                            </span>
                          </template>
                          <template v-else>
                            <span class="sw-bar" />
                            <span class="sw-row">
                              <span class="sw-side" />
                              <span class="sw-content">
                                <span class="sw-line" />
                                <span class="sw-line half" />
                              </span>
                            </span>
                          </template>
                        </span>
                        <span class="theme-card-label">{{ field.optionLabels?.[opt] ?? opt }}</span>
                      </button>
                    </div>

                    <!-- palette：配色方案卡片（暖琥珀/经典蓝，固定色板不随当前配色变化） -->
                    <div
                      v-else-if="key === 'palette'"
                      class="theme-cards"
                    >
                      <button
                        v-for="opt in field.options ?? []"
                        :key="opt"
                        class="theme-card"
                        :class="{ active: getValue(key) === opt }"
                        :aria-pressed="getValue(key) === opt"
                        @click="setValue(key, opt)"
                      >
                        <span
                          class="palette-swatch"
                          :class="`palette-${opt}`"
                        >
                          <span class="ps-bar" />
                          <span class="ps-row">
                            <span class="ps-side" />
                            <span class="ps-content">
                              <span class="ps-line" />
                              <span class="ps-line half" />
                              <span class="ps-line ps-accent-line" />
                            </span>
                          </span>
                        </span>
                        <span class="theme-card-label">{{ field.optionLabels?.[opt] ?? opt }}</span>
                      </button>
                    </div>

                    <!-- cornerStyle：圆角风格卡片（圆角/尖角，实时预览形状） -->
                    <div
                      v-else-if="key === 'cornerStyle'"
                      class="theme-cards"
                    >
                      <button
                        v-for="opt in field.options ?? []"
                        :key="opt"
                        class="theme-card"
                        :class="{ active: getValue(key) === opt }"
                        :aria-pressed="getValue(key) === opt"
                        @click="setValue(key, opt)"
                      >
                        <span
                          class="corner-swatch"
                          :class="`corner-${opt}`"
                        >
                          <span class="corner-box" />
                        </span>
                        <span class="theme-card-label">{{ field.optionLabels?.[opt] ?? opt }}</span>
                      </button>
                    </div>

                    <!-- boolean：开关 -->
                    <button
                      v-else-if="field.type === 'boolean'"
                      class="settings-toggle"
                      :class="{ active: getValue(key) === true }"
                      :aria-pressed="getValue(key) === true"
                      @click="setValue(key, !getValue(key))"
                    >
                      <span class="toggle-track">
                        <span class="toggle-thumb" />
                      </span>
                    </button>

                    <!-- number + slider：滑块（支持分步档位） -->
                    <div
                      v-else-if="field.type === 'number' && field.slider"
                      class="settings-slider"
                    >
                      <input
                        class="settings-range"
                        type="range"
                        :min="field.steps?.length ? 0 : field.min"
                        :max="field.steps?.length ? field.steps.length - 1 : field.max"
                        step="1"
                        :value="sliderPos(field, getValue(key))"
                        @input="onSliderInput(field, key, ($event.target as HTMLInputElement).value)"
                      >
                      <span class="settings-slider-value">{{ sliderDisplay(field, getValue(key)) }}</span>
                      <!-- sidebarWidth：实时联动预览条（随滑块宽度实时变化） -->
                      <div
                        v-if="key === 'sidebarWidth'"
                        class="sidebar-layout-preview"
                      >
                        <span
                          class="slp-side"
                          :style="{ width: sidebarPreviewPct + '%' }"
                        >
                          侧边栏
                        </span>
                        <span class="slp-main">编辑区</span>
                      </div>
                    </div>

                    <!-- number：数值输入 -->
                    <input
                      v-else-if="field.type === 'number'"
                      class="settings-number-input"
                      type="number"
                      :value="getValue(key)"
                      :min="field.min"
                      :max="field.max"
                      @change="setValue(key, Number(($event.target as HTMLInputElement).value))"
                    >

                    <!-- enum：下拉选择（fontFamily 额外提供「更多…」打开系统字体选择器） -->
                    <div
                      v-else-if="field.type === 'enum'"
                      class="settings-select-wrap"
                    >
                      <!-- fontFamily：带字体预览的自定义下拉 -->
                      <Dropdown
                        v-if="key === 'fontFamily'"
                        class="font-family-dropdown"
                      >
                        <template #trigger="{ toggle, open }">
                          <button
                            type="button"
                            class="font-preview-trigger"
                            :class="{ open }"
                            @click="toggle"
                          >
                            <span
                              class="font-preview-name"
                              :style="{ fontFamily: fontStackCss(getValue(key)) }"
                            >
                              {{ field.optionLabels?.[String(getValue(key))] ?? String(getValue(key)) }}
                            </span>
                            <span
                              class="font-preview-sample"
                              :style="{ fontFamily: fontStackCss(getValue(key)) }"
                            >
                              中文 Abc123
                            </span>
                            <span class="font-preview-caret">▾</span>
                          </button>
                        </template>
                        <template #default>
                          <div class="font-preview-menu">
                            <button
                              v-for="opt in field.options ?? []"
                              :key="opt"
                              type="button"
                              class="font-preview-item"
                              :class="{ active: getValue(key) === opt }"
                              :style="{ fontFamily: fontStackCss(opt) }"
                              @click="setValue(key, opt)"
                            >
                              <span class="fpi-name">{{ field.optionLabels?.[opt] ?? opt }}</span>
                              <span class="fpi-sample">中文 Abc123</span>
                            </button>
                          </div>
                        </template>
                      </Dropdown>
                      <select
                        v-else
                        class="settings-select"
                        :value="getValue(key)"
                        @change="setValue(key, ($event.target as HTMLSelectElement).value)"
                      >
                        <option
                          v-for="opt in field.options"
                          :key="opt"
                          :value="opt"
                        >
                          {{ field.optionLabels?.[opt] ?? opt }}
                        </option>
                      </select>
                      <FontPicker v-if="key === 'fontFamily'" />
                    </div>
                  </div>
                </div>
              </div>

              <div
                v-if="filteredGroups.length === 0"
                class="settings-empty"
              >
                无匹配的设置项
              </div>
            </div>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.settings-overlay {
  position: fixed;
  inset: 0;
  z-index: 1000;
  background: rgba(0, 0, 0, 0.3);
  display: flex;
  justify-content: flex-end;
}

.settings-drawer {
  width: 340px;
  max-width: 90vw;
  height: 100%;
  background: var(--bg-elevated);
  border-left: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.settings-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid var(--border);
  flex-shrink: 0;
}
.settings-header h2 {
  font-size: var(--fs-title);
  font-weight: 600;
  margin: 0;
}
.settings-close {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  font-size: var(--fs-medium);
  cursor: pointer;
  background: transparent;
  border: none;
  color: var(--text-muted);
}
.settings-close:hover {
  background: var(--bg-hover);
  color: var(--text);
}

.settings-search {
  padding: 8px 16px;
  flex-shrink: 0;
}
.settings-search input {
  width: 100%;
  padding: 6px 10px;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: var(--bg);
  color: var(--text);
  font-size: var(--fs-base);
  outline: none;
}
.settings-search input:focus {
  border-color: var(--accent);
}

.settings-body {
  flex: 1;
  overflow-y: auto;
  padding: 8px 0;
}

.settings-group {
  padding: 0 16px;
  margin-bottom: 4px;
}
.settings-group-title {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 6px;
  background: none;
  border: none;
  padding: 8px 0;
  font-size: var(--fs-caption);
  font-weight: 600;
  text-transform: uppercase;
  color: var(--text-muted);
  letter-spacing: 0.5px;
  cursor: pointer;
  text-align: left;
}
.settings-group-title:hover {
  color: var(--text);
}
.settings-group-chevron {
  display: inline-block;
  font-size: 9px;
  line-height: 1;
  transition: transform 0.15s ease;
}
.settings-group-chevron.collapsed {
  transform: rotate(-90deg);
}

.settings-field {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 0;
  gap: 12px;
}
.settings-field + .settings-field {
  border-top: 1px solid var(--border);
}

.settings-field-label {
  flex: 1;
  min-width: 0;
}
.settings-field-name {
  display: block;
  font-size: var(--fs-base);
  line-height: 1.4;
}
.settings-field-desc {
  display: block;
  font-size: var(--fs-caption);
  color: var(--text-muted);
  margin-top: 2px;
}

/* Toggle switch */
.settings-toggle {
  flex-shrink: 0;
  background: none;
  border: none;
  padding: 0;
  cursor: pointer;
}
.toggle-track {
  display: block;
  width: 36px;
  height: 20px;
  border-radius: 10px;
  background: var(--bg-active);
  position: relative;
  transition: background 0.2s;
}
.active .toggle-track {
  background: var(--accent);
}
.toggle-thumb {
  display: block;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #fff;
  position: absolute;
  top: 2px;
  left: 2px;
  transition: transform 0.2s;
}
.active .toggle-thumb {
  transform: translateX(16px);
}

/* Slider */
.settings-slider {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  width: 100%;
  min-width: 0;
}
.settings-range {
  flex: 1;
  min-width: 0;
  margin: 0;
  padding: 0;
  accent-color: var(--accent);
  cursor: pointer;
}
.settings-slider-value {
  flex-shrink: 0;
  min-width: 52px;
  text-align: right;
  font-size: var(--fs-small);
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}

/* 侧边栏宽度实时联动预览条 */
.sidebar-layout-preview {
  display: flex;
  flex-basis: 100%;
  width: 100%;
  height: 30px;
  border: 1px solid var(--border);
  border-radius: 5px;
  overflow: hidden;
  font-size: 10px;
  color: var(--text-muted);
}
.slp-side {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background: var(--bg-active);
  border-right: 1px solid var(--border);
  white-space: nowrap;
  transition: width 0.15s ease;
}
.slp-main {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--bg);
  white-space: nowrap;
}

/* Number input */
.settings-number-input {
  width: 90px;
  text-align: center;
  flex-shrink: 0;
  padding: 4px 6px;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: var(--bg);
  color: var(--text);
  font-size: var(--fs-base);
  outline: none;
}
.settings-number-input:focus {
  border-color: var(--accent);
}

/* Select */
.settings-select-wrap {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.settings-select {
  flex-shrink: 0;
  padding: 4px 8px;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: var(--bg);
  color: var(--text);
  font-size: var(--fs-base);
  outline: none;
  cursor: pointer;
  max-width: 140px;
}
.settings-select:focus {
  border-color: var(--accent);
}

/* fontFamily：带预览的自定义下拉 */
.font-family-dropdown {
  flex-shrink: 0;
}
.font-preview-trigger {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
  padding: 4px 8px;
  border: 1px solid var(--border);
  border-radius: 4px;
  background: var(--bg-elevated);
  color: var(--text);
  cursor: pointer;
}
.font-preview-trigger:hover,
.font-preview-trigger.open {
  border-color: var(--accent);
}
.font-preview-name {
  font-size: var(--fs-base);
}
.font-preview-sample {
  font-size: var(--fs-small);
  color: var(--text-muted);
}
.font-preview-caret {
  font-size: 10px;
  color: var(--text-muted);
}
.font-preview-menu {
  min-width: 200px;
}
.font-preview-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  padding: 6px 8px;
  background: transparent;
  border: none;
  border-radius: 5px;
  color: var(--text);
  text-align: left;
  cursor: pointer;
}
.font-preview-item:hover { background: var(--accent-muted); }
.font-preview-item.active { background: var(--accent-muted); }
.fpi-name {
  font-size: var(--fs-base);
}
.fpi-sample {
  font-size: var(--fs-small);
  color: var(--text-muted);
}

.settings-empty {
  text-align: center;
  padding: 32px 16px;
  color: var(--text-muted);
  font-size: var(--fs-base);
}

/* Theme 预览卡片 */
.settings-field-block {
  flex-direction: column;
  align-items: stretch;
  justify-content: flex-start;
  gap: 8px;
}
.theme-cards {
  display: flex;
  gap: 8px;
  width: 100%;
}
.theme-card {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 6px;
  flex: 1;
  min-width: 0;
  padding: 6px;
  border: 1px solid var(--border);
  border-radius: 8px;
  cursor: pointer;
}
.theme-card:hover {
  border-color: var(--text-muted);
}
.theme-card.active {
  border-color: var(--accent);
  box-shadow: 0 0 0 1px var(--accent);
}
.theme-card.active .theme-swatch {
  border-color: transparent;
}
.theme-card-label {
  font-size: var(--fs-caption);
  color: var(--text-muted);
  text-align: center;
  white-space: nowrap;
}
.theme-card.active .theme-card-label {
  color: var(--accent);
}

/* 预览小窗口（色板来自各主题的 CSS 变量，与真实 UI 一致） */
.theme-swatch {
  display: flex;
  flex-direction: column;
  height: 54px;
  border: 1px solid var(--border);
  border-radius: 5px;
  overflow: hidden;
  background: var(--sw-bg);
}
.theme-swatch.theme-light {
  --sw-bg: #fbfaf7;
  --sw-elev: #f3f1ec;
  --sw-line: #e3e0d8;
  --sw-muted: #c8c0b4;
  --sw-accent: #b45309;
}
.theme-swatch.theme-dark {
  --sw-bg: #1b1917;
  --sw-elev: #211e1b;
  --sw-line: #332f29;
  --sw-muted: #5a544c;
  --sw-accent: #f0a43c;
}
/* 跟随系统：左右分栏各展示一种主题 */
.theme-swatch.theme-system {
  flex-direction: row;
  background: none;
}
.sw-half {
  display: flex;
  flex-direction: column;
  width: 50%;
  min-width: 0;
  overflow: hidden;
}
.sw-half.sw-light {
  --sw-bg: #fbfaf7;
  --sw-elev: #f3f1ec;
  --sw-line: #e3e0d8;
  --sw-muted: #c8c0b4;
  --sw-accent: #b45309;
  background: var(--sw-bg);
}
.sw-half.sw-dark {
  --sw-bg: #1b1917;
  --sw-elev: #211e1b;
  --sw-line: #332f29;
  --sw-muted: #5a544c;
  --sw-accent: #f0a43c;
  background: var(--sw-bg);
  border-left: 1px solid rgba(128, 128, 128, 0.45);
}
.sw-bar {
  display: block;
  flex-shrink: 0;
  height: 9px;
  background: var(--sw-elev);
  border-bottom: 1px solid var(--sw-line);
  position: relative;
}
.sw-bar::after {
  content: '';
  position: absolute;
  left: 5px;
  top: 2px;
  width: 16px;
  height: 3px;
  border-radius: 1.5px;
  background: var(--sw-accent);
}
.sw-row {
  display: flex;
  flex: 1;
  min-height: 0;
}
.sw-side {
  flex-shrink: 0;
  width: 15px;
  background: var(--sw-elev);
  border-right: 1px solid var(--sw-line);
}
.sw-content {
  flex: 1;
  min-width: 0;
  padding: 5px 6px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.sw-line {
  display: block;
  height: 3px;
  border-radius: 1.5px;
  background: var(--sw-muted);
  width: 75%;
}
.sw-line.half {
  width: 45%;
  background: var(--sw-accent);
}

/* 配色方案预览（固定色板，不随当前配色变化） */
.palette-swatch {
  display: flex;
  flex-direction: column;
  height: 54px;
  border: 1px solid var(--border);
  border-radius: 5px;
  overflow: hidden;
  background: var(--sw-bg);
}
.palette-swatch.palette-warm {
  --sw-bg: #fbfaf7;
  --sw-elev: #f3f1ec;
  --sw-line: #e3e0d8;
  --sw-muted: #c8c0b4;
  --sw-accent: #b45309;
}
.palette-swatch.palette-classic {
  --sw-bg: #ffffff;
  --sw-elev: #f3f3f3;
  --sw-line: #e0e0e0;
  --sw-muted: #b8b8b8;
  --sw-accent: #0288d1;
}
.palette-swatch.palette-onenote {
  --sw-bg: #ffffff;
  --sw-elev: #f8f8f8;
  --sw-line: #e6e6e6;
  --sw-muted: #c3c3ce;
  --sw-accent: #7719aa;
}
.ps-bar {
  display: block;
  flex-shrink: 0;
  height: 9px;
  background: var(--sw-elev);
  border-bottom: 1px solid var(--sw-line);
  position: relative;
}
.ps-bar::after {
  content: '';
  position: absolute;
  left: 5px;
  top: 2px;
  width: 16px;
  height: 3px;
  border-radius: 1.5px;
  background: var(--sw-accent);
}
.ps-row {
  display: flex;
  flex: 1;
  min-height: 0;
}
.ps-side {
  flex-shrink: 0;
  width: 15px;
  background: var(--sw-elev);
  border-right: 1px solid var(--sw-line);
}
.ps-content {
  flex: 1;
  min-width: 0;
  padding: 5px 6px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.ps-line {
  display: block;
  height: 3px;
  border-radius: 1.5px;
  background: var(--sw-muted);
  width: 75%;
}
.ps-line.half {
  width: 45%;
}
.ps-line.ps-accent-line {
  width: 60%;
  background: var(--sw-accent);
}

/* 圆角风格预览：圆角 vs 尖角小方块 */
.corner-swatch {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 54px;
  border: 1px solid var(--border);
  border-radius: 5px;
  overflow: hidden;
  background: var(--bg-elevated);
}
.corner-box {
  width: 34px;
  height: 34px;
  border: 2px solid var(--accent);
  background: var(--bg);
}
.corner-swatch.corner-rounded .corner-box {
  border-radius: 8px;
}
.corner-swatch.corner-sharp .corner-box {
  border-radius: 0;
}

/* Transition */
.settings-fade-enter-active,
.settings-fade-leave-active {
  transition: opacity 0.15s ease;
}
.settings-fade-enter-from,
.settings-fade-leave-to {
  opacity: 0;
}

.settings-slide-enter-active,
.settings-slide-leave-active {
  transition: transform 0.2s ease;
}
.settings-slide-enter-from,
.settings-slide-leave-to {
  transform: translateX(100%);
}
</style>