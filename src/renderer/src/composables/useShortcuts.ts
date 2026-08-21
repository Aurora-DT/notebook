/**
 * 应用内快捷键：在 window 上监听，分发到对应 action
 * - Ctrl+N 新建 / Ctrl+S 保存 / Ctrl+F 查找 / Ctrl+D 删除 / Ctrl+K 或 Ctrl+E 快速切换
 * - F11 全屏切换 / Esc 关闭弹层
 * - 编辑器内部按键（B/I/U、撤销重做等）由 TipTap 自身快捷键处理
 */
import { onBeforeUnmount } from 'vue'
import { useNotesStore } from '../stores/notes'
import { useUiStore } from '../stores/ui'
import { useEditor } from './useEditor'

export function useShortcuts() {
  const notes = useNotesStore()
  const ui = useUiStore()
  const editor = useEditor()

  function onKey(e: KeyboardEvent): void {
    const ctrl = e.ctrlKey || e.metaKey

    // Ctrl+N：新建（非输入态优先；输入态让浏览器处理）
    if (ctrl && e.key.toLowerCase() === 'n') {
      e.preventDefault()
      notes.create()
      return
    }

    // Ctrl+S：强制保存（先取编辑器当前 HTML 立即落盘，再 flush 仓库）
    if (ctrl && e.key.toLowerCase() === 's') {
      e.preventDefault()
      const id = notes.currentId
      const ed = editor.getEditor()
      if (id && ed) {
        const content = ed.getHTML()
        notes.saveContent(id, content).then(() => notes.forceSave())
      } else {
        notes.forceSave()
      }
      return
    }

    // Ctrl+F：查找
    if (ctrl && e.key.toLowerCase() === 'f') {
      e.preventDefault()
      ui.focusSearch()
      editor.openSearch()
      return
    }

    // Ctrl+D：删除当前
    if (ctrl && e.key.toLowerCase() === 'd') {
      e.preventDefault()
      if (notes.currentId) {
        ui.confirm('删除笔记', '此操作将永久删除该笔记，且无法恢复。', true).then((ok) => {
          if (ok) notes.remove(notes.currentId!)
        })
      }
      return
    }

    // Delete：删除侧栏当前聚焦的行（笔记本或笔记），复用右键删除逻辑
    // 正在输入时（编辑器/输入框/文本框）不拦截，交给原生删除角色
    if (e.key === 'Delete') {
      const ae = document.activeElement as HTMLElement | null
      const typing = !!(
        ae &&
        (ae.isContentEditable ||
          ae.closest?.('[contenteditable="true"]') ||
          ae.tagName === 'INPUT' ||
          ae.tagName === 'TEXTAREA' ||
          ae.tagName === 'SELECT')
      )
      if (typing) return
      const t = notes.deleteTarget
      if (!t) return
      e.preventDefault()
      if (t.type === 'nb') {
        const nb = notes.notebooks.find((x) => x.id === t.id)
        const count = notes.allNotes.filter((x) => x.notebookId === t.id).length
        const msg =
          count > 0
            ? `此操作将永久删除笔记本「${nb?.name ?? ''}」及其下的 ${count} 条笔记，且无法恢复。`
            : `此操作将永久删除笔记本「${nb?.name ?? ''}」，且无法恢复。`
        ui.confirm('删除笔记本', msg, true).then((ok) => {
          if (ok) notes.removeNotebook(t.id)
        })
      } else {
        ui.confirm('删除笔记', '此操作将永久删除该笔记，且无法恢复。', true).then((ok) => {
          if (ok) notes.remove(t.id)
        })
      }
      return
    }

    // Ctrl+E / Ctrl+K：打开快速切换器（跨笔记本搜索全部笔记）
    if ((ctrl && e.key.toLowerCase() === 'e') || (ctrl && e.key.toLowerCase() === 'k')) {
      e.preventDefault()
      ui.openQuickSwitcher()
      return
    }

    // Ctrl+,：打开设置面板
    if (ctrl && e.key === ',') {
      e.preventDefault()
      ui.openSettings()
      return
    }

    // F11：全屏切换
    if (e.key === 'F11') {
      e.preventDefault()
      // BrowserWindow 自带 F11 全屏（应用菜单 togglefullscreen）
      // 此处不重复处理，避免冲突
      return
    }

    // Esc：关闭弹层（快速切换器 → 设置 → 查找）
    if (e.key === 'Escape') {
      if (ui.quickSwitcherOpen) {
        ui.closeQuickSwitcher()
        return
      }
      if (ui.settingsOpen) {
        ui.closeSettings()
        return
      }
      if (ui.searchOpen) {
        ui.searchOpen = false
        editor.closeSearch()
      }
    }
  }

  function install(): void {
    window.addEventListener('keydown', onKey, true)
  }
  function uninstall(): void {
    window.removeEventListener('keydown', onKey, true)
  }

  onBeforeUnmount(() => uninstall())

  return { install, uninstall }
}

