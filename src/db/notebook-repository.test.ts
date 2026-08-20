import { describe, it, expect, vi, beforeEach } from 'vitest'

const h = vi.hoisted(() => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { mkdtempSync } = require('node:fs')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { tmpdir } = require('node:os')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { join } = require('node:path')
  const dir = mkdtempSync(join(tmpdir(), 'nbk-nb-'))
  return { userData: dir }
})

vi.mock('electron', () => ({
  app: { getPath: () => h.userData }
}))

async function loadNotebookRepo() {
  const mod = await import('./notebook-repository')
  return mod
}

describe('notebook-repository（笔记本）数据层', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  it('首次启动自动创建一个默认笔记本', async () => {
    const { listNotebooks, INITIAL_NOTEBOOK_ID } = await loadNotebookRepo()
    const list = await listNotebooks()
    expect(list.length).toBe(1)
    expect(list[0].id).toBe(INITIAL_NOTEBOOK_ID)
    expect(list[0].name).toBe('默认笔记本')
  })

  it('createNotebook 新增并可由 getNotebook 读取', async () => {
    const { createNotebook, getNotebook } = await loadNotebookRepo()
    const nb = await createNotebook({ name: '工作' })
    const got = await getNotebook(nb.id)
    expect(got).not.toBeNull()
    expect(got!.name).toBe('工作')
  })

  it('updateNotebook 改名成功', async () => {
    const { createNotebook, updateNotebook, getNotebook } = await loadNotebookRepo()
    const nb = await createNotebook({ name: '旧名' })
    await updateNotebook(nb.id, { name: '新名' })
    const got = await getNotebook(nb.id)
    expect(got!.name).toBe('新名')
  })

  it('updateNotebook 对不存在 id 返回 null', async () => {
    const { updateNotebook } = await loadNotebookRepo()
    expect(await updateNotebook('no-such', { name: 'x' })).toBeNull()
  })

  it('deleteNotebook 成功删除，重复删除返回 false', async () => {
    const { createNotebook, deleteNotebook } = await loadNotebookRepo()
    const nb = await createNotebook({ name: '删我' })
    expect(await deleteNotebook(nb.id)).toBe(true)
    expect(await deleteNotebook(nb.id)).toBe(false)
  })

  it('listNotebooks 按创建时间升序', async () => {
    const repo = await loadNotebookRepo()
    const nb2 = await repo.createNotebook({ name: 'B' })
    expect((await repo.listNotebooks()).at(-1)!.id).toBe(nb2.id)
  })
})