import { describe, it, expect } from 'vitest'
import {
  configSchema,
  getDefaultConfig,
  resolveConfig,
  migrateConfig,
  isTrackedKey,
  CONFIG_VERSION
} from './schema'

describe('config schema', () => {
  it('schema 产出与类型一致的默认配置', () => {
    const def = getDefaultConfig()
    expect(def).toMatchObject({
      theme: 'system',
      autoSaveDelay: 2000,
      fontSize: 15,
      alwaysOnTop: false,
      sidebarWidth: 220,
      sidebarCollapsed: false,
      sidebarView: 'notebooks',
      noteSortField: 'updatedAt',
      noteSortOrder: 'desc'
    })
    // bounds 无默认 → undefined
    expect(def.windowBounds).toBeUndefined()
  })

  it('resolveConfig 对缺失字段补默认', () => {
    const cfg = resolveConfig(undefined)
    expect(cfg.theme).toBe('system')
    expect(cfg.sidebarWidth).toBe(220)
    expect(cfg.autoSaveDelay).toBe(2000)
  })

  it('resolveConfig 丢弃未知字段', () => {
    const cfg = resolveConfig({ whatever: 123, theme: 'dark' })
    expect(cfg).not.toHaveProperty('whatever')
    expect(cfg.theme).toBe('dark')
  })

  it('resolveConfig 按 min/max 裁剪 number', () => {
    expect(resolveConfig({ sidebarWidth: 10 }).sidebarWidth).toBe(108)
    expect(resolveConfig({ sidebarWidth: 9999 }).sidebarWidth).toBe(360)
    expect(resolveConfig({ autoSaveDelay: 100 }).autoSaveDelay).toBe(500)
    expect(resolveConfig({ autoSaveDelay: 1000000 }).autoSaveDelay).toBe(600000)
    // 非法值回退默认
    expect(resolveConfig({ sidebarWidth: 'abc' }).sidebarWidth).toBe(220)
    expect(resolveConfig({ fontSize: NaN }).fontSize).toBe(15)
  })

  it('resolveConfig 校验 enum：非法值回退默认', () => {
    expect(resolveConfig({ theme: 'blue' }).theme).toBe('system')
    expect(resolveConfig({ theme: 'light' }).theme).toBe('light')
    expect(resolveConfig({ noteSortField: 'bogus' }).noteSortField).toBe('updatedAt')
  })

  it('resolveConfig 校验 bounds 形状', () => {
    const ok = resolveConfig({ windowBounds: { width: 960, height: 640, x: 1, y: 2 } })
    expect(ok.windowBounds).toEqual({ width: 960, height: 640, x: 1, y: 2 })
    // 缺 width/height → 回退 undefined
    expect(resolveConfig({ windowBounds: { x: 1 } }).windowBounds).toBeUndefined()
    expect(resolveConfig({ windowBounds: 'nope' }).windowBounds).toBeUndefined()
  })

  it('resolveConfig 保留布尔值并校验', () => {
    expect(resolveConfig({ alwaysOnTop: true }).alwaysOnTop).toBe(true)
    expect(resolveConfig({ alwaysOnTop: 'yes' }).alwaysOnTop).toBe(false)
  })

  it('migrateConfig 补上当前版本号', () => {
    expect(migrateConfig({ theme: 'dark' }).version).toBe(CONFIG_VERSION)
    expect(migrateConfig(undefined)).toMatchObject({})
  })

  it('isTrackedKey 识别防抖字段', () => {
    expect(isTrackedKey('sidebarWidth')).toBe(true)
    expect(isTrackedKey('windowBounds')).toBe(true)
    expect(isTrackedKey('theme')).toBe(false)
    expect(isTrackedKey('notExist')).toBe(false)
  })

  it('schema 中每个字段都有默认值或显式 undefined（bounds）', () => {
    for (const group of Object.values(configSchema)) {
      for (const field of Object.values(group)) {
        expect(field.default !== undefined || field.type === 'bounds').toBe(true)
      }
    }
  })
})
