/**
 * 自动保存 composable：
 * - 内容变更后按 editor.autoSaveDelay 防抖落盘（期间持续编辑则重置计时，只保存最新内容）
 * - 间隔来自配置（schema 驱动），设置面板修改后即时生效
 * - 暴露 saveStatus 给状态栏
 */
import { useNotesStore } from '../stores/notes'
import { useUiStore } from '../stores/ui'

export function useAutoSave() {
  const notes = useNotesStore()
  const ui = useUiStore()

  // 待保存的最新内容（id + html）
  let pending: { id: string; content: string } | null = null
  // 防抖定时器
  let timer: ReturnType<typeof setTimeout> | null = null

  /** 防抖触发：若有待保存内容则落盘 */
  function tick(): void {
    timer = null
    if (!pending) return
    const { id, content } = pending
    pending = null
    notes.saveContent(id, content)
  }

  function onContentChange(id: string, content: string): void {
    notes.saveStatus = 'unsaved'
    // 自动保存关闭：不调度定时保存（内容会在切换笔记/退出时落盘）
    if (!ui.autoSave) return
    pending = { id, content }
    // 每次变更重置计时：停止输入 autoSaveDelay 毫秒后自动保存
    if (timer) clearTimeout(timer)
    timer = setTimeout(tick, ui.autoSaveDelay)
  }

  /** 立即保存待落盘内容并清空定时器（用于手动保存 / 退出前保存） */
  async function forceSave(): Promise<void> {
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
    if (pending) {
      const { id, content } = pending
      pending = null
      await notes.saveContent(id, content)
    }
    await notes.forceSave()
  }

  return {
    onContentChange,
    forceSave
  }
}
