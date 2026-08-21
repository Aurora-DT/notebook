import { describe, it, expect, vi, beforeEach } from 'vitest'

// 用 hoisted 拿到初始化目录，供 vi.mock factory 使用（hoisted 内不能访问外部 import，使用内联 require）
const h = vi.hoisted(() => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { mkdtempSync } = require('node:fs')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { tmpdir } = require('node:os')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { join } = require('node:path')
  const dir = mkdtempSync(join(tmpdir(), 'nbk-config-'))
  return { userData: dir }
})

vi.mock('electron', () => ({
  app: { getPath: () => h.userData }
}))

async function loadConfig() {
  const mod = await import('./config')
  return mod
}

describe('config 数据层', () => {
  beforeEach(() => {
    // 清掉模块级 cache，保证每个用例从磁盘重新读
    vi.resetModules()
  })

  it('未写入时返回默认配置', async () => {
    const { getConfig } = await loadConfig()
    const cfg = await getConfig()
    expect(cfg).toMatchObject({
      alwaysOnTop: false,
      theme: 'system',
      noteWindowSkin: 'paper',
      noteSortField: 'updatedAt'
    })
  })

  it('setConfig 立即持久化并合并字段', async () => {
    const { getConfig, setConfig } = await loadConfig()
    await setConfig({ alwaysOnTop: true, theme: 'dark' })
    const cfg = await getConfig()
    expect(cfg.alwaysOnTop).toBe(true)
    expect(cfg.theme).toBe('dark')
    // 未覆盖字段保持默认
    expect(cfg.noteWindowSkin).toBe('paper')
  })

  it('setConfigDebounced 合并多次高频写入为一次落盘', async () => {
    const { setConfigDebounced } = await loadConfig()
    // 首次调用后立刻被第二次调用清除定时器，因此只需等待最后一次的返回
    void setConfigDebounced({ sidebarWidth: 240 }, 30)
    const cfg = await setConfigDebounced({ sidebarWidth: 260, sidebarCollapsed: true }, 30)
    expect(cfg.sidebarWidth).toBe(260)
    expect(cfg.sidebarCollapsed).toBe(true)
    // 高频合并后再读，仍是合并后的值
    const again = await setConfigDebounced({}, 30)
    expect(again.sidebarWidth).toBe(260)
  })
})

describe('config schema v2 迁移', () => {
  it('v1 配置对象迁移到 v2：sidebarView 被丢弃、noteWindowSkin 补默认', async () => {
    const { migrateConfig } = await import('@shared/config/schema')
    // v1 旧结构：含 sidebarView，无 noteWindowSkin
    const v1 = {
      version: 1,
      theme: 'dark',
      sidebarView: 'notes',
      noteSortField: 'title'
    }
    const migrated = migrateConfig(v1)
    expect(migrated.version).toBe(2)
    expect(migrated).not.toHaveProperty('sidebarView')
    expect(migrated.noteWindowSkin).toBe('paper')
    // 其余字段原样保留
    expect(migrated.theme).toBe('dark')
    expect(migrated.noteSortField).toBe('title')
  })

  it('v1 迁移后经 resolveConfig 校验：丢弃未知字段并补全默认', async () => {
    const { resolveConfig } = await import('@shared/config/schema')
    const cfg = resolveConfig({ version: 1, sidebarView: 'notes', theme: 'light' })
    expect(cfg.theme).toBe('light')
    expect(cfg.noteWindowSkin).toBe('paper')
    // sidebarView 不存在于 schema，被 resolve 丢弃
    expect('sidebarView' in cfg).toBe(false)
  })
})