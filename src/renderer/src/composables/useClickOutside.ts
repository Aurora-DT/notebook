/**
 * 弹层点击外部关闭 composable：
 * - 抽离各组件重复的「点击外部关闭 + Esc 关闭 + 文档级监听」逻辑
 * - 通过 active 控制是否启用监听；回调触发后主动关闭
 * - 无第三方依赖，按需在组件 onMounted 中注册
 */
import { onBeforeUnmount, onMounted } from 'vue'

interface UseClickOutsideOptions {
  /** 是否启用监听：传 getter，避免在 setup 阶段被值捕获而永远失效 */
  active: () => boolean
  /** 白名单元素 getter 列表：点击任一元素内部（或其自身）都不触发关闭 */
  ignored?: (() => HTMLElement | null)[]
  onOutside: () => void
}

export function useClickOutside({ active, ignored, onOutside }: UseClickOutsideOptions): void {
  function onDocMouseDown(e: MouseEvent): void {
    if (!active()) return
    const target = e.target as Node | null
    const ignoredEls = (ignored?.map((f) => f()) ?? []).filter(Boolean) as HTMLElement[]
    if (target && ignoredEls.some((el) => el.contains(target))) return
    onOutside()
  }
  function onDocKey(e: KeyboardEvent): void {
    if (e.key === 'Escape') onOutside()
  }
  onMounted(() => {
    document.addEventListener('mousedown', onDocMouseDown, true)
    document.addEventListener('keydown', onDocKey, true)
  })
  onBeforeUnmount(() => {
    document.removeEventListener('mousedown', onDocMouseDown, true)
    document.removeEventListener('keydown', onDocKey, true)
  })
}