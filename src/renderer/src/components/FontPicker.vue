<script setup lang="ts">
/**
 * 字体选择弹窗：列出系统字体（queryLocalFonts + 兜底常用列表）供搜索选择
 * - 通过 ui.customFont 持久化选中的字体全名
 * - Teleport 到 body，覆盖在设置面板之上
 */
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useUiStore } from '../stores/ui'
import AppIcon from './AppIcon.vue'

const ui = useUiStore()

const open = ref(false)
const searchQuery = ref('')
const fonts = ref<string[]>([])
const loading = ref(false)

/** queryLocalFonts 不可用或未授权时的兜底常用字体列表 */
const FALLBACK_FONTS = [
  'Microsoft YaHei',
  'SimSun',
  'SimHei',
  'KaiTi',
  'FangSong',
  'PingFang SC',
  'Hiragino Sans GB',
  'Source Han Sans CN',
  'Source Han Serif CN',
  'Microsoft JhengHei',
  'Noto Sans CJK SC',
  'Noto Serif CJK SC',
  'Segoe UI',
  'Segoe UI Light',
  'Arial',
  'Arial Black',
  'Microsoft Sans Serif',
  'Tahoma',
  'Verdana',
  'Trebuchet MS',
  'Georgia',
  'Times New Roman',
  'Courier New',
  'Consolas',
  'Cascadia Code',
  'JetBrains Mono',
  'Fira Code',
  'Lucida Console',
  'Monaco',
  'Menlo',
  'SF Mono',
  'Helvetica Neue'
]

declare global {
  interface Window {
    queryLocalFonts?: () => Promise<Array<{ family: string }>>
  }
}

async function loadFonts(): Promise<void> {
  loading.value = true
  const set = new Set<string>(FALLBACK_FONTS)
  try {
    if (window.queryLocalFonts) {
      const items = await window.queryLocalFonts()
      items.forEach((f) => set.add(f.family))
    }
  } catch {
    /* 权限被拒等：仅用兜底列表 */
  }
  fonts.value = [...set].sort((a, b) => a.localeCompare(b, 'zh-CN'))
  loading.value = false
}

function openPicker(): void {
  open.value = true
  // 每次打开重试拉取最新系统字体
  void loadFonts()
}

function close(): void {
  open.value = false
  searchQuery.value = ''
}

const filtered = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return fonts.value
  return fonts.value.filter((f) => f.toLowerCase().includes(q))
})

function select(family: string): void {
  ui.setConfig({ customFont: family })
  close()
}

function resetDefault(): void {
  ui.setConfig({ customFont: '' })
  close()
}

function onKeydown(e: KeyboardEvent): void {
  if (e.key === 'Escape' && open.value) close()
}

onMounted(() => document.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown))
</script>

<template>
  <div class="font-picker-btn">
    <button
      class="more-fonts-btn"
      title="从系统字体中选择"
      @click="openPicker"
    >
      更多…
    </button>
  </div>

  <Teleport to="body">
    <Transition name="fp-fade">
      <div
        v-if="open"
        class="fp-overlay"
        @click.self="close"
      >
        <div class="fp-dialog">
          <div class="fp-header">
            <div class="fp-title">
              <span class="fp-current">{{ ui.customFont || '未选择（使用预设字体）' }}</span>
              <button
                class="fp-reset"
                title="恢复预设字体"
                @click="resetDefault"
              >
                恢复预设
              </button>
            </div>
            <button
              class="fp-close"
              title="关闭 (Esc)"
              @click="close"
            >
              <AppIcon
                name="close"
                :size="13"
              />
            </button>
          </div>
          <input
            v-model="searchQuery"
            class="fp-search"
            type="text"
            placeholder="搜索系统字体..."
          >
          <div class="fp-body">
            <div
              v-if="loading"
              class="fp-loading"
            >
              正在读取系统字体…
            </div>
            <button
              v-for="f in filtered"
              v-else
              :key="f"
              class="fp-item"
              :class="{ active: ui.customFont === f }"
              :style="{ fontFamily: `'${f}', sans-serif` }"
              @click="select(f)"
            >
              <span class="fp-item-name">{{ f }}</span>
              <span class="fp-item-sample">中文样例 Abc123</span>
            </button>
            <div
              v-if="!loading && filtered.length === 0"
              class="fp-empty"
            >
              未找到匹配的字体
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.font-picker-btn {
  display: inline-flex;
}
.more-fonts-btn {
  padding: 4px 10px;
  font-size: var(--fs-caption, 12px);
  color: var(--accent, #4f8cf7);
  background: var(--bg-elevated, #2a2a2a);
  border: 1px solid var(--border, #3a3a3a);
  border-radius: var(--radius-sm);
  cursor: pointer;
  white-space: nowrap;
}
.more-fonts-btn:hover {
  background: var(--accent-muted);
}

.fp-overlay {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.45);
}
.fp-dialog {
  width: min(420px, 90vw);
  height: min(520px, 80vh);
  display: flex;
  flex-direction: column;
  background: var(--bg-elevated, #2a2a2a);
  border: 1px solid var(--border, #3d3d3d);
  border-radius: var(--radius-lg);
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.4);
  overflow: hidden;
}
.fp-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
  border-bottom: 1px solid var(--border, #3d3d3d);
}
.fp-title {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: var(--fs-medium, 14px);
  color: var(--text, #eee);
}
.fp-current {
  max-width: 210px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text-muted, #999);
  font-size: var(--fs-caption, 12px);
}
.fp-reset {
  padding: 3px 8px;
  font-size: var(--fs-caption, 12px);
  color: var(--accent, #4f8cf7);
  background: transparent;
  border: 1px solid var(--border, #3d3d3d);
  border-radius: var(--radius-deco);
  cursor: pointer;
}
.fp-close {
  background: transparent;
  border: none;
  color: var(--text-muted, #999);
  font-size: 14px;
  cursor: pointer;
}
.fp-close:hover { color: var(--text, #eee); }
.fp-search {
  margin: 10px 14px;
  padding: 7px 10px;
  font-size: var(--fs-medium, 14px);
  color: var(--text, #eee);
  background: var(--bg, #202020);
  border: 1px solid var(--border, #3d3d3d);
  border-radius: var(--radius-sm);
}
.fp-search:focus { outline: none; border-color: var(--accent, #4f8cf7); }
.fp-body {
  flex: 1;
  overflow-y: auto;
  padding: 4px 8px 12px;
}
.fp-loading, .fp-empty {
  padding: 24px;
  text-align: center;
  color: var(--text-muted, #888);
  font-size: var(--fs-caption, 12px);
}
.fp-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 8px 10px;
  background: transparent;
  border: none;
  border-radius: var(--radius-sm);
  color: var(--text, #eee);
  text-align: left;
  cursor: pointer;
  gap: 12px;
}
.fp-item:hover { background: var(--accent-muted); }
.fp-item.active { background: var(--accent-muted); }
.fp-item-name {
  flex: 1;
  font-size: var(--fs-medium, 14px);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.fp-item-sample {
  flex-shrink: 0;
  font-size: var(--fs-caption, 12px);
  color: var(--text-muted, #999);
}

.fp-fade-enter-active, .fp-fade-leave-active { transition: opacity 0.2s; }
.fp-fade-enter-from, .fp-fade-leave-to { opacity: 0; }
</style>