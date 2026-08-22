<script setup lang="ts">
/**
 * 选区气泡菜单：选中文本即浮出，失焦消失，布局零位移
 * - 字符格式：B / I / U / S
 * - 颜色（10 色 + 彩虹 + 默认清除）
 * - 字号 5 档
 * - 「更多」：行距 5 档 / 列表符号 6 种 / 任务列表 / 引用 / 格式刷
 * - 空选区时块级操作不可达，由头部「插入」下拉兜底（见 AppHeader）
 */
import { BubbleMenu } from '@tiptap/vue-3'
import { useEditor } from '../composables/useEditor'
import { useUiStore } from '../stores/ui'
import { COLOR_PALETTE, SIZE_OPTIONS, SPACING_OPTIONS, BULLET_OPTIONS, RAINBOW_GRADIENT } from '../constants/format'
import type { BulletStyle } from '../composables/extensions'
import Dropdown from './Dropdown.vue'
import AppIcon from './AppIcon.vue'

const editorCtl = useEditor()
const { editor, painterState, togglePainter } = editorCtl
const ui = useUiStore()

/** 选择颜色：null 清除 */
function runColor(value: string | null): void {
  if (value === null) editorCtl.unsetColor()
  else editorCtl.setColor(value)
}
/** 字号档位 */
function runSize(size: (typeof SIZE_OPTIONS)[number]['value']): void {
  editorCtl.setFontSize(size)
}
/** 行距档位 */
function runSpacing(value: (typeof SPACING_OPTIONS)[number]['value']): void {
  editorCtl.setLineSpacing(value)
}
/** 列表符号：当前非列表先建列表再设样式；数字编号走 ordered */
function runBullet(style: BulletStyle | 'ordered'): void {
  if (style === 'ordered') {
    editorCtl.toggleOrderedList()
    return
  }
  const ed = editorCtl.getEditor()
  if (ed && !ed.isActive('bulletList')) editorCtl.toggleBulletList()
  editorCtl.setBulletStyle(style)
}

/** 行距预览样式 */
function spacingLineHeight(v: string | null): string {
  if (v === null) return 'normal'
  return `${v}`
}
</script>

<template>
  <BubbleMenu
    v-if="editor"
    :editor="editor"
    :tippy-options="{
      placement: 'top',
      duration: 80,
      arrow: false,
      offset: [0, 8],
      zIndex: 40
    }"
  >
    <div
      class="format-bubble"
      @mousedown.prevent
    >
      <!-- 字符格式 -->
      <button
        class="bb bold"
        :class="{ active: editor.isActive('bold') }"
        title="粗体 (Ctrl+B)"
        @click="editor.chain().focus().toggleBold().run()"
      >
        B
      </button>
      <button
        class="bb italic"
        :class="{ active: editor.isActive('italic') }"
        title="斜体 (Ctrl+I)"
        @click="editor.chain().focus().toggleItalic().run()"
      >
        I
      </button>
      <button
        class="bb underline"
        :class="{ active: editor.isActive('underline') }"
        title="下划线 (Ctrl+U)"
        @click="editor.chain().focus().toggleUnderline().run()"
      >
        U
      </button>
      <button
        class="bb strike"
        :class="{ active: editor.isActive('strike') }"
        title="删除线 (Ctrl+Shift+X)"
        @click="editor.chain().focus().toggleStrike().run()"
      >
        S
      </button>

      <span class="bb-div" />

      <!-- 颜色 -->
      <Dropdown>
        <template #trigger="{ toggle, open }">
          <button
            class="bb"
            :class="{ active: open }"
            title="字体颜色"
            @click="toggle"
          >
            <span class="color-A">A</span>
          </button>
        </template>
        <template #default="{ close }">
          <div
            v-for="c in COLOR_PALETTE"
            :key="c.label"
            class="ctx-item color-item"
            @click="runColor(c.value); close()"
          >
            <span
              class="color-swatch"
              :class="{ 'color-swatch-default': c.value === null, 'color-swatch-rainbow': c.value === 'rainbow' }"
              :style="c.value && c.value !== 'rainbow' ? { background: c.value } : {}"
            />
            <span class="color-label">{{ c.label }}</span>
          </div>
        </template>
      </Dropdown>

      <!-- 字号 -->
      <Dropdown>
        <template #trigger="{ toggle, open }">
          <button
            class="bb size"
            :class="{ active: open }"
            title="字号"
            @click="toggle"
          >
            Aa
          </button>
        </template>
        <template #default="{ close }">
          <div
            v-for="s in SIZE_OPTIONS"
            :key="s.value"
            class="ctx-item"
            @click="runSize(s.value); close()"
          >
            {{ s.label }}
          </div>
        </template>
      </Dropdown>

      <!-- 更多：行距 / 列表 / 任务 / 引用 / 格式刷 -->
      <Dropdown>
        <template #trigger="{ toggle, open }">
          <button
            class="bb more"
            :class="{ active: open }"
            title="更多"
            @click="toggle"
          >
            <AppIcon
              name="more"
              :size="15"
            />
          </button>
        </template>
        <template #default="{ close }">
          <div class="ctx-label">行距</div>
          <div
            v-for="s in SPACING_OPTIONS"
            :key="s.value"
            class="ctx-item spacing-item"
            :style="{ lineHeight: spacingLineHeight(s.lineHeight as string | null) }"
            @click="runSpacing(s.value); close()"
          >
            {{ s.label }}
          </div>
          <div class="ctx-div" />
          <div class="ctx-label">列表</div>
          <div
            v-for="b in BULLET_OPTIONS"
            :key="b.value"
            class="ctx-item bullet-item"
            @click="runBullet(b.value); close()"
          >
            <span
              class="bullet-preview"
              :class="'bullet-' + b.value"
            >{{ b.value === 'ordered' ? '1.' : b.value === 'circle' ? '○' : b.value === 'square' ? '▪' : b.value === 'dash' ? '—' : b.value === 'check' ? '✓' : '•' }}</span>
            {{ b.label }}
          </div>
          <div
            class="ctx-item"
            @click="editor.chain().focus().toggleTaskList().run(); close()"
          >
            <AppIcon
              name="check-square"
              :size="14"
            />
            任务列表
          </div>
          <div
            class="ctx-item"
            @click="editor.chain().focus().toggleBlockquote().run(); close()"
          >
            <AppIcon
              name="quote"
              :size="14"
            />
            引用
          </div>
          <div class="ctx-div" />
          <div
            class="ctx-item"
            :class="{ 'painter-active': painterState.active }"
            @click="togglePainter()"
          >
            <AppIcon
              name="brush"
              :size="14"
            />
            格式刷{{ painterState.active ? '（点击应用）' : '' }}
          </div>
        </template>
      </Dropdown>
    </div>
  </BubbleMenu>
</template>

<style scoped>
.format-bubble {
  display: inline-flex;
  align-items: center;
  gap: 1px;
  padding: 4px;
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg, 8px);
  box-shadow: var(--shadow-menu, 0 8px 24px rgba(0, 0, 0, 0.4));
  user-select: none;
  animation: bubble-in 80ms var(--ease-out);
  transform-origin: center bottom;
}
@keyframes bubble-in {
  from { opacity: 0; transform: scale(0.96) translateY(3px); }
  to { opacity: 1; transform: scale(1) translateY(0); }
}
.bb {
  min-width: 26px;
  height: 26px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0 4px;
  border-radius: var(--radius-sm, 4px);
  color: var(--text);
  font-size: var(--fs-base);
  cursor: pointer;
}
.bb:hover {
  background: var(--bg-hover);
}
.bb.active {
  background: var(--bg-active);
  color: var(--accent);
}
.bb.bold { font-weight: 700; font-family: Georgia, 'Times New Roman', serif; }
.bb.italic { font-style: italic; font-family: Georgia, 'Times New Roman', serif; }
.bb.underline { text-decoration: underline; }
.bb.strike { text-decoration: line-through; }
.bb.size { font-weight: 600; letter-spacing: -1px; }
.bb-div {
  width: 1px;
  height: 16px;
  background: var(--border);
  margin: 0 4px;
  flex-shrink: 0;
}
/* 彩色 A */
.color-A {
  font-size: var(--fs-base);
  font-weight: 700;
  line-height: 1;
  background: v-bind(RAINBOW_GRADIENT);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  color: transparent;
}
/* 下拉菜单项（容器样式由 Dropdown.vue 提供） */
.ctx-item {
  display: flex;
  align-items: center;
  gap: var(--space-2, 8px);
  width: 100%;
  padding: var(--space-1, 6px) 10px;
  border-radius: var(--radius-sm, 4px);
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
  font-size: var(--fs-base);
  color: var(--text);
}
.ctx-item:hover {
  background: var(--bg-hover);
}
.ctx-item.painter-active {
  color: var(--accent);
  background: var(--bg-active);
}
.ctx-label {
  padding: var(--space-1, 4px) 10px 2px;
  font-size: var(--fs-caption);
  color: var(--text-muted);
}
.ctx-div {
  height: 1px;
  background: var(--border);
  margin: var(--space-1, 4px) 0;
}
/* 颜色色板 */
.color-swatch {
  display: inline-block;
  width: 14px;
  height: 14px;
  border-radius: var(--radius-xs);
  border: 1px solid var(--border);
  flex-shrink: 0;
}
.color-swatch-default {
  background: var(--bg-elevated);
  position: relative;
}
.color-swatch-default::after {
  content: '';
  position: absolute;
  left: 1px;
  right: 1px;
  top: 50%;
  height: 1px;
  background: var(--text-muted);
  transform: rotate(-45deg);
}
.color-swatch-rainbow {
  background: v-bind(RAINBOW_GRADIENT);
}
.color-label { color: var(--text); }
/* 行距预览 */
.spacing-item { color: var(--text); }
/* 列表符号预览 */
.bullet-preview {
  display: inline-block;
  width: 18px;
  text-align: center;
  color: var(--text-muted);
  font-family: 'Cascadia Code', 'Consolas', monospace;
}
.bullet-item:hover .bullet-preview { color: var(--accent); }
</style>
