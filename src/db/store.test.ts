import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mkdtempSync, existsSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const h = vi.hoisted(() => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { mkdtempSync } = require('node:fs')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { tmpdir } = require('node:os')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { join } = require('node:path')
  const dir = mkdtempSync(join(tmpdir(), 'nbk-store-'))
  return { userData: dir }
})

vi.mock('electron', () => ({
  app: { getPath: () => h.userData }
}))

async function loadStore() {
  const mod = await import('./store')
  return mod
}

describe('store（文件存储基元）', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  it('文件不存在时返回 fallback', async () => {
    const { readJson } = await loadStore()
    const fallback = { v: 1 }
    expect(await readJson('missing.json', fallback)).toEqual(fallback)
  })

  it('writeJson 写入后 readJson 能读回合并结果', async () => {
    const { readJson, writeJson } = await loadStore()
    await writeJson('a.json', { a: 1, b: 2 })
    const got = await readJson('a.json', { b: 9, c: 3 })
    // 磁盘数据覆盖 fallback，但读回的是"磁盘内容（被 fallback 补全）"
    expect(got).toMatchObject({ a: 1, b: 2 })
  })

  it('损坏的 JSON 返回 fallback 而不是抛错', async () => {
    const { readJson, writeJson } = await loadStore()
    const file = join(h.userData, 'bad.json')
    // 直接写入非法 JSON（绕过 writeJson 的 stringify）
    const { writeFileSync } = await import('node:fs')
    writeFileSync(file, '{ not valid json', 'utf8')
    expect(await readJson('bad.json', { safe: true })).toEqual({ safe: true })
  })

  it('writeJson 原子写入：最终文件内容正确且为格式化 JSON', async () => {
    const { writeJson } = await loadStore()
    await writeJson('fmt.json', { x: 1 })
    const text = readFileSync(join(h.userData, 'fmt.json'), 'utf8')
    expect(JSON.parse(text)).toEqual({ x: 1 })
    expect(text).toContain('\n  ') // pretty-print
  })

  it('dataPath 返回 userData 下的绝对路径', async () => {
    const { dataPath } = await loadStore()
    expect(dataPath('n.json')).toBe(join(h.userData, 'n.json'))
  })

  it('反复读写后文件确实存在于磁盘', async () => {
    const { readJson, writeJson } = await loadStore()
    await writeJson('persist.json', { kept: true })
    expect(existsSync(join(h.userData, 'persist.json'))).toBe(true)
    expect(await readJson('persist.json', {})).toMatchObject({ kept: true })
  })
})