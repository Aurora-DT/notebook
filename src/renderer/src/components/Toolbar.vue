<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useNotesStore } from '../stores/notes'
import { useUiStore } from '../stores/ui'
import { useEditor } from '../composables/useEditor'
import { ipc } from '../services/ipc'

const notes = useNotesStore()
const ui = useUiStore()
const editor = useEditor()
// 格式刷状态与切换（解构为顶层绑定以保证模板响应式）
const { painterState, togglePainter } = editor

// “编辑”次级菜单：展开后显示在主菜单栏下方一行
const editMenuOpen = ref(false)
const wrapRef = ref<HTMLElement | null>(null)

// 字号下拉菜单：点击 Aa 按钮触发，position: fixed 跟随按钮
const sizeMenuOpen = ref(false)
const sizeBtnRef = ref<HTMLElement | null>(null)
const sizeMenuPos = ref({ x: 0, y: 0 })

// 行间距下拉菜单：点击 ↕ 按钮触发
const spacingMenuOpen = ref(false)
const spacingBtnRef = ref<HTMLElement | null>(null)
const spacingMenuPos = ref({ x: 0, y: 0 })
// 行间距预设：紧凑/正常/宽松/很宽/超宽
const SPACING_OPTIONS: { label: string; value: 'compact' | 'normal' | 'loose' | 'wide' | 'extra' }[] = [
  { label: '紧凑', value: 'compact' },
  { label: '正常', value: 'normal' },
  { label: '宽松', value: 'loose' },
  { label: '很宽', value: 'wide' },
  { label: '超宽', value: 'extra' }
]

// 项目符号下拉菜单：点击 ☰ 按钮触发
const bulletMenuOpen = ref(false)
const bulletBtnRef = ref<HTMLElement | null>(null)
const bulletMenuPos = ref({ x: 0, y: 0 })

// 字体颜色下拉菜单：点击彩色 A 按钮触发
const colorMenuOpen = ref(false)
const colorBtnRef = ref<HTMLElement | null>(null)
const colorMenuPos = ref({ x: 0, y: 0 })
// 预设颜色调色板：第一项 null 表示默认（清除颜色），'rainbow' 表示彩虹渐变
const COLOR_PALETTE: { label: string; value: string | null }[] = [
  { label: '默认', value: null },
  { label: '红色', value: '#e74c3c' },
  { label: '橙色', value: '#e67e22' },
  { label: '黄色', value: '#f1c40f' },
  { label: '绿色', value: '#2ecc71' },
  { label: '青色', value: '#1abc9c' },
  { label: '蓝色', value: '#3498db' },
  { label: '紫色', value: '#9b59b6' },
  { label: '粉色', value: '#e84393' },
  { label: '灰色', value: '#95a5a6' },
  { label: '彩虹', value: 'rainbow' }
]

function toggleEditMenu(): void {
  editMenuOpen.value = !editMenuOpen.value
}
function closeEditMenu(): void {
  editMenuOpen.value = false
}

function onDocClick(e: MouseEvent): void {
  const target = e.target as Node | null
  // 编辑次级菜单：点击外部不关闭，仅通过再次点击「编辑」按钮收起
  // 字号下拉菜单：点击菜单项内部不关闭（由 runSize 关闭），点击其他位置关闭
  if (sizeMenuOpen.value) {
    const sizeMenuEl = document.querySelector('.size-menu')
    if (sizeMenuEl && target && !sizeMenuEl.contains(target) &&
        !(sizeBtnRef.value && sizeBtnRef.value.contains(target))) {
      closeSizeMenu()
    }
  }
  // 文字间距下拉菜单：同上
  if (spacingMenuOpen.value) {
    const spacingMenuEl = document.querySelector('.spacing-menu')
    if (spacingMenuEl && target && !spacingMenuEl.contains(target) &&
        !(spacingBtnRef.value && spacingBtnRef.value.contains(target))) {
      closeSpacingMenu()
    }
  }
  // 项目符号下拉菜单：同上
  if (bulletMenuOpen.value) {
    const bulletMenuEl = document.querySelector('.bullet-menu')
    if (bulletMenuEl && target && !bulletMenuEl.contains(target) &&
        !(bulletBtnRef.value && bulletBtnRef.value.contains(target))) {
      closeBulletMenu()
    }
  }
  // 字体颜色下拉菜单：同上
  if (colorMenuOpen.value) {
    const colorMenuEl = document.querySelector('.color-menu')
    if (colorMenuEl && target && !colorMenuEl.contains(target) &&
        !(colorBtnRef.value && colorBtnRef.value.contains(target))) {
      closeColorMenu()
    }
  }
}
function onKey(e: KeyboardEvent): void {
  if (e.key === 'Escape') {
    closeSizeMenu()
    closeSpacingMenu()
    closeBulletMenu()
    closeColorMenu()
    closeEditMenu()
  }
}

onMounted(() => {
  document.addEventListener('mousedown', onDocClick, true)
  document.addEventListener('keydown', onKey, true)
})
onBeforeUnmount(() => {
  document.removeEventListener('mousedown', onDocClick, true)
  document.removeEventListener('keydown', onKey, true)
})

// 次级菜单项：点击后执行，菜单保持展开（仅「编辑」按钮可收起）
function runEdit(fn: () => void): void {
  fn()
}

// 字号菜单：点击 Aa 按钮时定位并展开
async function toggleSizeMenu(): Promise<void> {
  if (sizeMenuOpen.value) {
    closeSizeMenu()
    return
  }
  const btn = sizeBtnRef.value
  if (!btn) return
  const rect = btn.getBoundingClientRect()
  sizeMenuPos.value = { x: rect.left, y: rect.bottom }
  sizeMenuOpen.value = true
  await nextTick()
}
function closeSizeMenu(): void {
  sizeMenuOpen.value = false
}
function runSize(size: 'tiny' | 'small' | 'normal' | 'big' | 'huge'): void {
  editor.setFontSize(size)
  closeSizeMenu()
}

// 文字间距菜单
async function toggleSpacingMenu(): Promise<void> {
  if (spacingMenuOpen.value) {
    closeSpacingMenu()
    return
  }
  const btn = spacingBtnRef.value
  if (!btn) return
  const rect = btn.getBoundingClientRect()
  spacingMenuPos.value = { x: rect.left, y: rect.bottom }
  spacingMenuOpen.value = true
  await nextTick()
}
function closeSpacingMenu(): void {
  spacingMenuOpen.value = false
}
function runSpacing(value: 'compact' | 'normal' | 'loose' | 'wide' | 'extra'): void {
  editor.setLineSpacing(value)
  closeSpacingMenu()
}

// 项目符号菜单
async function toggleBulletMenu(): Promise<void> {
  if (bulletMenuOpen.value) {
    closeBulletMenu()
    return
  }
  const btn = bulletBtnRef.value
  if (!btn) return
  const rect = btn.getBoundingClientRect()
  bulletMenuPos.value = { x: rect.left, y: rect.bottom }
  bulletMenuOpen.value = true
  await nextTick()
}
function closeBulletMenu(): void {
  bulletMenuOpen.value = false
}
/** 选择项目符号样式：若当前无列表，先创建列表再设样式 */
function runBullet(style: 'disc' | 'circle' | 'square' | 'dash' | 'check'): void {
  // 若当前不在列表中，先创建一个默认 disc 列表，再切换样式
  const ed = editor.getEditor()
  if (ed && !ed.isActive('bulletList')) {
    editor.toggleBulletList()
  }
  editor.setBulletStyle(style)
  closeBulletMenu()
}
/** 切换为数字编号列表 */
function runOrdered(): void {
  editor.toggleOrderedList()
  closeBulletMenu()
}

// 字体颜色菜单
async function toggleColorMenu(): Promise<void> {
  if (colorMenuOpen.value) {
    closeColorMenu()
    return
  }
  const btn = colorBtnRef.value
  if (!btn) return
  const rect = btn.getBoundingClientRect()
  colorMenuPos.value = { x: rect.left, y: rect.bottom }
  colorMenuOpen.value = true
  await nextTick()
}
function closeColorMenu(): void {
  colorMenuOpen.value = false
}
/** 选择颜色：value 为 null 表示清除颜色 */
function runColor(value: string | null): void {
  if (value === null) {
    editor.unsetColor()
  } else {
    editor.setColor(value)
  }
  closeColorMenu()
}

function onSave() {
  if (notes.currentId) notes.forceSave()
}
function onSearch() {
  ui.toggleSearch()
}
function onPopOut() {
  if (notes.currentId) notes.openInNewWindow(notes.currentId)
}

/** 主菜单「图片」按钮：弹出系统文件选择，将选中图片插入到当前光标处 */
async function onInsertImage(): Promise<void> {
  const picked = await ipc.image.pick()
  if (!picked) return
  editor.insertImage(picked.dataUrl)
}
</script>

<template>
  <div
    ref="wrapRef"
    class="toolbar-wrap"
  >
    <!-- 一级主菜单栏 -->
    <div class="toolbar">
      <button
        title="保存 (Ctrl+S)"
        @click="onSave"
      >
        💾 保存
      </button>
      <button
        title="查找 (Ctrl+F)"
        @click="onSearch"
      >
        🔍 查找
      </button>
      <button
        title="编辑格式 (Ctrl+B/I/U 等)"
        :class="{ active: editMenuOpen }"
        @click="toggleEditMenu"
      >
        ✎ 编辑
      </button>
      <button
        title="插入图片（从本地选择）"
        @click="onInsertImage"
      >
        🖼️ 图片
      </button>
      <button
        title="在新窗口打开"
        @click="onPopOut"
      >
        ⤴ 弹出
      </button>
      <span class="toolbar-divider" />
      <button
        title="设置 (Ctrl+,)"
        @click="ui.openSettings"
      >
        ⚙ 设置
      </button>
    </div>

    <!-- 二级次级菜单栏：展开时出现在主菜单栏下方，样式与主菜单一致 -->
    <div
      v-if="editMenuOpen"
      class="subtoolbar"
    >
      <button
        title="格式刷：复制当前格式并应用到下一选区"
        class="painter"
        :class="{ active: painterState.active }"
        @click="togglePainter"
      >
        <svg
          class="painter-icon"
          viewBox="0 0 24 24"
          width="14"
          height="14"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M18 4V3c0-.55-.45-1-1-1H5c-.55 0-1 .45-1 1v4c0 .55.45 1 1 1h12c.55 0 1-.45 1-1V6h1v4H9v11c0 .55.45 1 1 1h2c.55 0 1-.45 1-1v-9h8V4h-3z" />
        </svg>
      </button>
      <button
        ref="colorBtnRef"
        title="字体颜色"
        class="color"
        :class="{ active: colorMenuOpen }"
        @click="toggleColorMenu"
      >
        <span class="color-A">A</span>
      </button>
      <button
        title="粗体 (Ctrl+B)"
        class="bold"
        @click="runEdit(() => editor.toggleBold())"
      >
        B
      </button>
      <button
        title="斜体 (Ctrl+I)"
        class="italic"
        @click="runEdit(() => editor.toggleItalic())"
      >
        I
      </button>
      <button
        title="下划线 (Ctrl+U)"
        class="underline"
        @click="runEdit(() => editor.toggleUnderline())"
      >
        U
      </button>
      <button
        title="删除线 (Ctrl+Shift+X)"
        class="strikethrough"
        @click="runEdit(() => editor.toggleStrike())"
      >
        S
      </button>
      <button
        ref="sizeBtnRef"
        title="切换文字大小"
        class="size"
        :class="{ active: sizeMenuOpen }"
        @click="toggleSizeMenu"
      >
        Aa
      </button>
      <button
        ref="spacingBtnRef"
        title="行间距"
        class="spacing"
        :class="{ active: spacingMenuOpen }"
        @click="toggleSpacingMenu"
      >
        ↕
      </button>

      <span class="toolbar-divider" />

      <button
        ref="bulletBtnRef"
        title="项目符号"
        class="bullet"
        :class="{ active: bulletMenuOpen }"
        @click="toggleBulletMenu"
      >
        ☰
      </button>
      <button
        title="勾选框"
        @click="runEdit(() => editor.toggleTaskList())"
      >
        ☑
      </button>
      <button
        title="引用 (Ctrl+Q)"
        @click="runEdit(() => editor.toggleBlockquote())"
      >
        ❝
      </button>
    </div>

    <!-- 项目符号下拉菜单：与字号菜单风格一致 -->
    <div
      v-if="bulletMenuOpen"
      class="ctx-menu bullet-menu"
      :style="{ left: bulletMenuPos.x + 'px', top: bulletMenuPos.y + 'px' }"
    >
      <div
        class="ctx-item bullet-item"
        @click="runBullet('disc')"
      >
        <span class="bullet-preview bullet-disc">•</span>圆点
      </div>
      <div
        class="ctx-item bullet-item"
        @click="runBullet('circle')"
      >
        <span class="bullet-preview bullet-circle">○</span>圆圈
      </div>
      <div
        class="ctx-item bullet-item"
        @click="runBullet('square')"
      >
        <span class="bullet-preview bullet-square">▪</span>方块
      </div>
      <div
        class="ctx-item bullet-item"
        @click="runBullet('dash')"
      >
        <span class="bullet-preview bullet-dash">—</span>短横
      </div>
      <div
        class="ctx-item bullet-item"
        @click="runBullet('check')"
      >
        <span class="bullet-preview bullet-check">✓</span>对勾
      </div>
      <div
        class="ctx-item bullet-item"
        @click="runOrdered"
      >
        <span class="bullet-preview bullet-ordered">1.</span>数字
      </div>
    </div>

    <!-- 字号下拉菜单：position fixed 跟随按钮，与右键菜单风格一致 -->
    <div
      v-if="sizeMenuOpen"
      class="ctx-menu size-menu"
      :style="{ left: sizeMenuPos.x + 'px', top: sizeMenuPos.y + 'px' }"
    >
      <div
        class="ctx-item"
        @click="runSize('huge')"
      >
        超大
      </div>
      <div
        class="ctx-item"
        @click="runSize('big')"
      >
        大
      </div>
      <div
        class="ctx-item"
        @click="runSize('normal')"
      >
        正常
      </div>
      <div
        class="ctx-item"
        @click="runSize('small')"
      >
        小
      </div>
      <div
        class="ctx-item"
        @click="runSize('tiny')"
      >
        超小
      </div>
    </div>

    <!-- 行间距下拉菜单：与字号菜单风格一致 -->
    <div
      v-if="spacingMenuOpen"
      class="ctx-menu spacing-menu"
      :style="{ left: spacingMenuPos.x + 'px', top: spacingMenuPos.y + 'px' }"
    >
      <div
        v-for="s in SPACING_OPTIONS"
        :key="s.value"
        class="ctx-item spacing-item"
        :style="{ lineHeight: s.value === 'compact' ? 1.1 : s.value === 'loose' ? 1.8 : s.value === 'wide' ? 2.0 : s.value === 'extra' ? 2.4 : 'normal' }"
        @click="runSpacing(s.value)"
      >
        {{ s.label }}
      </div>
    </div>

    <!-- 字体颜色下拉菜单：色板网格，与右键菜单风格一致 -->
    <div
      v-if="colorMenuOpen"
      class="ctx-menu color-menu"
      :style="{ left: colorMenuPos.x + 'px', top: colorMenuPos.y + 'px' }"
    >
      <div
        v-for="c in COLOR_PALETTE"
        :key="c.label"
        class="ctx-item color-item"
        @click="runColor(c.value)"
      >
        <span
          class="color-swatch"
          :class="{ 'color-swatch-default': c.value === null, 'color-swatch-rainbow': c.value === 'rainbow' }"
          :style="c.value && c.value !== 'rainbow' ? { background: c.value } : {}"
        />
        <span class="color-label">{{ c.label }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.toolbar-wrap {
  flex-shrink: 0;
}
.toolbar {
  height: var(--toolbar-h);
  display: flex;
  align-items: center;
  padding: 0 var(--space-2, 8px);
  border-bottom: 1px solid var(--border);
  gap: 2px;
  background: var(--bg);
}
.toolbar-divider {
  display: inline-block;
  width: 1px;
  height: 20px;
  background: var(--border);
  margin: 0 var(--space-1, 4px);
  flex-shrink: 0;
}

/* 二级次级菜单栏：与主菜单同款样式，出现在下方一行 */
.subtoolbar {
  height: var(--toolbar-h);
  display: flex;
  align-items: center;
  padding: 0 var(--space-2, 8px);
  border-bottom: 1px solid var(--border);
  gap: 2px;
  background: var(--bg-elevated);
}
.subtoolbar button.bold { font-weight: 700; }
.subtoolbar button.italic { font-style: italic; }
.subtoolbar button.underline { text-decoration: underline; }
.subtoolbar button.strikethrough { text-decoration: line-through; }
.subtoolbar button.size {
  font-size: 13px;
  font-weight: 600;
  letter-spacing: -1px;
}
.subtoolbar button.spacing {
  font-size: 13px;
  font-weight: 600;
  line-height: 1;
  padding: var(--space-1, 4px) var(--space-2, 8px);
}
/* 彩色 A 按钮：彩虹渐变文字 */
.subtoolbar button.color {
  padding: var(--space-1, 4px) var(--space-2, 8px);
}
.color-A {
  font-size: 13px;
  font-weight: 700;
  line-height: 1;
  background: linear-gradient(90deg, #e74c3c, #f1c40f, #2ecc71, #3498db, #9b59b6);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  color: transparent;
}
.subtoolbar button.color.active .color-A {
  filter: brightness(1.15);
}

/* 下拉菜单基础（字号/行距/项目符号/颜色共用） */
.ctx-menu {
  position: fixed;
  min-width: 160px;
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  border-radius: var(--radius-md, 6px);
  padding: var(--space-1, 4px);
  box-shadow: var(--shadow-menu, 0 8px 24px rgba(0, 0, 0, 0.4));
  z-index: var(--z-menu, 30);
  user-select: none;
}
.ctx-item {
  display: flex;
  align-items: center;
  gap: var(--space-1, 6px);
  width: 100%;
  padding: var(--space-1, 6px) 10px;
  border-radius: var(--radius-sm, 4px);
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
}
.ctx-item:hover { background: var(--bg-hover); }
.ctx-item.danger:hover { color: var(--danger); }
/* 项目符号菜单项的预览 */
.bullet-item { font-size: 13px; }
.bullet-preview {
  display: inline-block;
  width: 18px;
  text-align: center;
  color: var(--text-muted);
  font-family: 'Cascadia Code', 'Consolas', monospace;
}
.bullet-item:hover .bullet-preview { color: var(--accent); }

/* 字体颜色下拉菜单：色板列表项 */
.color-menu { min-width: 120px; }
.color-item {
  font-size: 12px;
}
.color-swatch {
  display: inline-block;
  width: 14px;
  height: 14px;
  border-radius: 3px;
  border: 1px solid var(--border);
  flex-shrink: 0;
}
/* “默认”项无颜色，用斜杠图标示意清除 */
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
/* 彩虹项：彩虹渐变背景 */
.color-swatch-rainbow {
  background: linear-gradient(90deg, #e74c3c, #f1c40f, #2ecc71, #3498db, #9b59b6);
}
.color-label {
  color: var(--text);
}
</style>
