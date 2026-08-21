<script setup lang="ts">
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { Editor } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import Placeholder from '@tiptap/extension-placeholder'
import TaskList from '@tiptap/extension-task-list'
import { useNotesStore } from '../stores/notes'
import { useUiStore } from '../stores/ui'
import { useEditor } from '../composables/useEditor'
import { useAutoSave } from '../composables/useAutoSave'
import { ipc } from '../services/ipc'
import { isHTMLContent, markdownToHtml } from '../utils'
import { BigMark, SmallMark, HugeMark, TinyMark, ColorMark, ParagraphWithLineHeight, StyledBulletList, TristateTaskItem, SearchReplace, ImageBlock, LineNumber } from '../composables/extensions'
import FormatBubble from './FormatBubble.vue'
import '../assets/editor.css'

const props = defineProps<{ noteId: string | null }>()

const host = ref<HTMLDivElement | null>(null)
const editorCtl = useEditor()
const notes = useNotesStore()
const ui = useUiStore()
const autosave = useAutoSave()

/** 内联标题：显示态 / 编辑态（单击进入重命名） */
const titleEditing = ref(false)
const titleDraft = ref('')
const titleInput = ref<HTMLInputElement | null>(null)

let editor: Editor | null = null

/** 字体枚举 → CSS font-family 栈 */
const FONT_STACKS = {
  mono: "'Cascadia Code','Consolas','JetBrains Mono','Microsoft YaHei',monospace",
  system: "'Microsoft YaHei','PingFang SC','Segoe UI',sans-serif",
  sans: "'Segoe UI','Microsoft YaHei','PingFang SC',Arial,sans-serif",
  serif: "Georgia,'Times New Roman','Songti SC','SimSun',serif"
} as const
const fontFamilyCss = computed(() => {
  // 自定义系统字体优先；否则用预设栈（自定义字体为单个全名，加引号防空格截断）
  if (ui.customFont) return `'${ui.customFont.replace(/"/g, '')}', ${FONT_STACKS.mono}`
  return FONT_STACKS[ui.fontFamily] ?? FONT_STACKS.mono
})
/** 内容最大宽度：0 = 全宽不受限 */
const contentMaxWidthCss = computed(() => (ui.contentMaxWidth > 0 ? `${ui.contentMaxWidth}px` : 'none'))

function buildExtensions() {
  return [
    StarterKit.configure({
      // 移除 Heading 扩展（不再使用标题功能）
      heading: false,
      // 禁用默认 bulletList，用 StyledBulletList 替代以支持多种符号
      bulletList: false,
      // 禁用默认 paragraph，用 ParagraphWithLineHeight 替代以支持行间距属性
      paragraph: false
    }),
    Underline,
    Placeholder.configure({ placeholder: '开始记录...' }),
    BigMark,
    SmallMark,
    HugeMark,
    TinyMark,
    ColorMark,
    ParagraphWithLineHeight,
    StyledBulletList,
    // 任务列表（勾选框）：三状态 taskItem
    TaskList,
    TristateTaskItem,
    // 图片块：可调整大小、拖拽移动、裁剪
    ImageBlock,
    SearchReplace,
    // 行号：为每个文本块打类，由宿主 .show-line-numbers 控制显隐
    LineNumber
  ]
}

function createEditor(doc: string): Editor {
  return new Editor({
    element: host.value!,
    extensions: buildExtensions(),
    content: doc,
    autofocus: 'end',
    onUpdate: ({ editor }) => {
      if (!props.noteId) return
      const html = editor.getHTML()
      autosave.onContentChange(props.noteId, html)
    }
  })
}

async function loadNoteContent(id: string): Promise<string> {
  const note = await ipc.note.get(id)
  let content = note?.content ?? ''
  // 旧 Markdown 笔记迁移：转为 HTML
  if (content && !isHTMLContent(content)) {
    content = markdownToHtml(content)
    // 迁移后立即保存，避免下次重复转换
    await ipc.note.update(id, { content })
  }
  return content
}

function ensureEditor(doc: string): void {
  if (!host.value) return
  // 若 editor 已脱离文档（v-if 重建了 host），销毁旧实例重建
  if (editor && !document.contains(editor.view.dom)) {
    editor.destroy()
    editor = null
    editorCtl.setEditor(null)
  }
  if (!editor) {
    editor = createEditor(doc)
    editorCtl.setEditor(editor)
  } else {
    const cur = editor.getHTML()
    if (cur !== doc) {
      // suppressUpdate 避免 setContent 触发 onUpdate 写回（防抖内已处理）
      editor.commands.setContent(doc, false)
    }
  }
}

watch(
  () => props.noteId,
  async (id, oldId) => {
    // 切换前对旧笔记强制保存最新 HTML
    if (oldId && editor) {
      await notes.saveContent(oldId, editor.getHTML())
    }
    if (!id) {
      return
    }
    const content = await loadNoteContent(id)
    ensureEditor(content)
  },
  { flush: 'post' }
)

onMounted(async () => {
  await nextTick()
  const content = props.noteId ? await loadNoteContent(props.noteId) : ''
  ensureEditor(content)
})

onBeforeUnmount(async () => {
  if (props.noteId && editor) {
    await notes.saveContent(props.noteId, editor.getHTML())
  }
  editor?.destroy()
  editor = null
  editorCtl.setEditor(null)
})

/** 编辑器鼠标释放：格式刷在选区确定后应用格式（避免拖动中途被截断） */
function onEditorMouseUp(): void {
  editorCtl.applyPainterOnMouseUp()
}

/** 进入标题重命名（单击内联标题） */
function startTitleEdit(): void {
  if (!props.noteId) return
  titleDraft.value = notes.current?.title ?? ''
  titleEditing.value = true
  nextTick(() => titleInput.value?.focus())
}

/** 提交重命名：Enter / 失焦。空值或未修改则不写入 */
function commitTitle(): void {
  if (!props.noteId || !titleEditing.value) return
  titleEditing.value = false
  const t = titleDraft.value.trim()
  const cur = notes.current?.title ?? ''
  if (t && t !== cur) {
    void notes.renameNote(props.noteId, t)
  }
}

/** 取消重命名：Esc */
function cancelTitle(): void {
  titleEditing.value = false
}
</script>

<template>
  <div
    class="editor-host-wrapper"
    style="flex: 1; min-height: 0; display: flex; flex-direction: column"
  >
    <!-- 内联标题：衬线大字，单击进入重命名（与侧栏右键重命名并存） -->
    <div
      v-if="props.noteId"
      class="editor-title-row"
    >
      <input
        v-if="titleEditing"
        ref="titleInput"
        v-model="titleDraft"
        class="editor-title-input"
        type="text"
        spellcheck="false"
        placeholder="无标题"
        @click.stop
        @keydown.enter="commitTitle"
        @keydown.esc="cancelTitle"
        @blur="commitTitle"
      >
      <div
        v-else
        class="editor-title"
        :title="'点击重命名'"
        @click="startTitleEdit"
      >{{ notes.current?.title || '无标题' }}</div>
    </div>
    <div
      v-if="props.noteId"
      ref="host"
      class="editor-host tiptap-host"
      :class="{ 'show-line-numbers': ui.showLineNumbers }"
      :style="{ flex: '1', fontSize: ui.fontSize + 'px', fontFamily: fontFamilyCss, '--content-max-width': contentMaxWidthCss }"
      @mouseup="onEditorMouseUp"
    />
    <div
      v-else
      class="empty-state"
    >
      选择或新建一条笔记开始记录
    </div>
    <!-- 选区气泡菜单（tippy 挂载到 body，位置无关） -->
    <FormatBubble />
  </div>
</template>

<style scoped>
/* 内联标题：衬线大字，展示态悬停暗示可编辑 */
.editor-title-row {
  padding: var(--space-3, 12px) var(--space-4, 16px) 0;
  flex-shrink: 0;
}
.editor-title {
  font-family: var(--font-editor-heading);
  font-size: 22px;
  line-height: 1.35;
  font-weight: 600;
  color: var(--text);
  cursor: text;
  border-radius: var(--radius-sm, 4px);
  padding: 2px 6px;
  margin: -2px -6px;
}
.editor-title:hover {
  background: var(--bg-hover);
}
.editor-title-input {
  width: 100%;
  font-family: var(--font-editor-heading);
  font-size: 22px;
  line-height: 1.35;
  font-weight: 600;
  color: var(--text);
  padding: 2px 6px;
  border: 1px solid var(--accent);
  border-radius: var(--radius-sm, 4px);
  background: transparent;
}
</style>
