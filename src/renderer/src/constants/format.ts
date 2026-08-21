/**
 * 编辑格式共享常量与命令：供气泡菜单 / 快捷键等复用
 * 原 Toolbar.vue 内的色板、字号、行距、列表符号定义集中于此
 */
import type { BulletStyle } from '../composables/extensions'

/** 行间距预设：紧凑/正常/宽松/很宽/超宽 */
export type LineSpacing = 'compact' | 'normal' | 'loose' | 'wide' | 'extra'
export const SPACING_OPTIONS: { label: string; value: LineSpacing; lineHeight: number | null }[] = [
  { label: '紧凑', value: 'compact', lineHeight: 1.1 },
  { label: '正常', value: 'normal', lineHeight: null },
  { label: '宽松', value: 'loose', lineHeight: 1.8 },
  { label: '很宽', value: 'wide', lineHeight: 2.0 },
  { label: '超宽', value: 'extra', lineHeight: 2.4 }
]

/** 预设颜色调色板：null 表示默认（清除颜色），'rainbow' 表示彩虹渐变 */
export const COLOR_PALETTE: { label: string; value: string | null }[] = [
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

/** 字号档位（对应扩展里的 marks） */
export type FontSize = 'tiny' | 'small' | 'normal' | 'big' | 'huge'
export const SIZE_OPTIONS: { label: string; value: FontSize }[] = [
  { label: '超大', value: 'huge' },
  { label: '大', value: 'big' },
  { label: '正常', value: 'normal' },
  { label: '小', value: 'small' },
  { label: '超小', value: 'tiny' }
]

/** 列表符号：disc/circle/square/dash/check + 数字编号 */
export const BULLET_OPTIONS: { label: string; value: BulletStyle | 'ordered' }[] = [
  { label: '圆点', value: 'disc' },
  { label: '圆圈', value: 'circle' },
  { label: '方块', value: 'square' },
  { label: '短横', value: 'dash' },
  { label: '对勾', value: 'check' },
  { label: '数字', value: 'ordered' }
]

/** 彩虹渐变色板（A 字/色块背景共用） */
export const RAINBOW_GRADIENT =
  'linear-gradient(90deg, #e74c3c, #f1c40f, #2ecc71, #3498db, #9b59b6)'
