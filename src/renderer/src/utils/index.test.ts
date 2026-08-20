// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from 'vitest'
import {
  debounce,
  formatTime,
  isHTMLContent,
  markdownToHtml,
  titleFromContent,
  wordCount
} from './index'

describe('utils', () => {
  describe('debounce', () => {
    afterEach(() => vi.useRealTimers())

    it('延迟后执行一次', () => {
      vi.useFakeTimers()
      const fn = vi.fn()
      const d = debounce(fn, 100)
      d()
      expect(fn).not.toHaveBeenCalled()
      vi.advanceTimersByTime(100)
      expect(fn).toHaveBeenCalledTimes(1)
    })

    it('连续调用只执行最后一次', () => {
      vi.useFakeTimers()
      const fn = vi.fn()
      const d = debounce(fn, 100)
      d('a')
      d('b')
      d('c')
      vi.advanceTimersByTime(100)
      expect(fn).toHaveBeenCalledTimes(1)
      expect(fn).toHaveBeenCalledWith('c')
    })
  })

  describe('formatTime', () => {
    it('当天显示 HH:MM', () => {
      const now = new Date()
      const ts = now.setHours(9, 5, 0, 0)
      expect(formatTime(ts)).toBe('09:05')
    })
    it('非当天显示 M/D HH:MM', () => {
      const d = new Date(2024, 4, 15, 9, 5, 0, 0)
      expect(formatTime(d.getTime())).toContain('5/15 09:05')
    })
  })

  describe('isHTMLContent', () => {
    it('空内容返回 false', () => {
      expect(isHTMLContent('')).toBe(false)
    })
    it('识别块级标签开头', () => {
      expect(isHTMLContent('<p>hi</p>')).toBe(true)
      expect(isHTMLContent('<div>hi</div>')).toBe(true)
    })
    it('识别闭合的 TipTap 标签', () => {
      expect(isHTMLContent('<b>hi</b><p>x</p>')).toBe(true)
    })
    it('普通文本返回 false', () => {
      expect(isHTMLContent('hello world')).toBe(false)
    })
  })

  describe('markdownToHtml', () => {
    it('空串返回空串', () => {
      expect(markdownToHtml('')).toBe('')
    })
    it('转换标题', () => {
      expect(markdownToHtml('# Hi')).toContain('<h1')
    })
    it('转换粗体', () => {
      expect(markdownToHtml('**bold**')).toContain('<strong>')
    })
  })

  describe('titleFromContent', () => {
    it('空内容返回无标题', () => {
      expect(titleFromContent('')).toBe('无标题')
    })
    it('纯文本取首行并去 Markdown 记号', () => {
      expect(titleFromContent('# 我的标题')).toBe('我的标题')
    })
    it('HTML 提取首个非空块文本', () => {
      const html = '<p style="color:red">  首段文字  </p><p>第二段</p>'
      expect(titleFromContent(html)).toBe('首段文字')
    })
    it('超长内容截断到 60 字符', () => {
      const long = 'a'.repeat(100)
      expect(titleFromContent(long).length).toBe(60)
    })
    it('无有效文本返回无标题', () => {
      expect(titleFromContent('   \n  ')).toBe('无标题')
    })
  })

  describe('wordCount', () => {
    it('纯文本统计字符数与行数', () => {
      const r = wordCount('你好\n世界')
      expect(r.chars).toBe(5)
      expect(r.lines).toBe(2)
    })
    it('HTML 提取纯文本统计', () => {
      const r = wordCount('<p>abc</p><p>def</p>')
      expect(r.chars).toBe(6)
      // textContent 拼为一行，无换行
      expect(r.lines).toBe(1)
    })
  })
})