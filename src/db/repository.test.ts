import { describe, it, expect, vi, beforeEach } from 'vitest'

const h = vi.hoisted(() => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { mkdtempSync } = require('node:fs')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { tmpdir } = require('node:os')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { join } = require('node:path')
  const dir = mkdtempSync(join(tmpdir(), 'nbk-repo-'))
  return { userData: dir }
})

vi.mock('electron', () => ({
  app: { getPath: () => h.userData }
}))

async function loadNoteRepo() {
  const mod = await import('./repository')
  return mod
}

describe('repository（笔记）数据层', () => {
  beforeEach(() => {
    vi.resetModules()
  })

  it('首次启动自动创建欢迎笔记', async () => {
    const { listNotes } = await loadNoteRepo()
    const notes = await listNotes()
    expect(notes.length).toBe(1)
    expect(notes[0].title).toContain('欢迎')
  })

  it('createNote 生成 id 并归入初始笔记本', async () => {
    const { createNote, getNote } = await loadNoteRepo()
    const n = await createNote({ title: '测试笔记', content: 'hello' })
    expect(n.title).toBe('测试笔记')
    expect(n.notebookId).toBe('default-notebook')
    const got = await getNote(n.id)
    expect(got).not.toBeNull()
    expect(got!.content).toBe('hello')
  })

  it('updateNote 合并字段并更新 updatedAt', async () => {
    const { createNote, updateNote, getNote } = await loadNoteRepo()
    const n = await createNote({ title: '旧标题' })
    await updateNote(n.id, { title: '新标题', pinned: true })
    const got = await getNote(n.id)!
    expect(got!.title).toBe('新标题')
    expect(got!.pinned).toBe(true)
  })

  it('updateNote 对不存在 id 返回 null 且不报错', async () => {
    const { updateNote } = await loadNoteRepo()
    const res = await updateNote('no-such-id', { title: 'x' })
    expect(res).toBeNull()
  })

  it('deleteNote 删除成功返回 true，再次删除返回 false', async () => {
    const { createNote, deleteNote, getNote } = await loadNoteRepo()
    const n = await createNote({ title: '待删' })
    expect(await deleteNote(n.id)).toBe(true)
    expect(await deleteNote(n.id)).toBe(false)
    expect(await getNote(n.id)).toBeNull()
  })

  it('listNotes 按 updatedAt 倒序', async () => {
    const repo = await loadNoteRepo()
    const a = await repo.createNote({ title: 'A' })
    await new Promise((r) => setTimeout(r, 5))
    const b = await repo.createNote({ title: 'B' })
    expect(a.updatedAt <= b.updatedAt).toBe(true)
    const list = await repo.listNotes()
    expect(list[0].id).toBe(b.id)
  })

  it('listNotesByNotebook 按笔记本过滤', async () => {
    const repo = await loadNoteRepo()
    const n1 = await repo.createNote({ title: 'in-a' })
    // 迁移逻辑：手动构造一个属于另一笔记本的笔记
    await repo.updateNote(n1.id, { notebookId: 'nb-b' })
    const listA = await repo.listNotesByNotebook('default-notebook')
    const listB = await repo.listNotesByNotebook('nb-b')
    // 欢迎笔记(首个)属于 default-notebook
    expect(listA.some((x) => x.title === '欢迎使用桌面记事本')).toBe(true)
    expect(listB.length).toBe(1)
    expect(listB[0].title).toBe('in-a')
  })

  it('deleteNotesByNotebook 连带删除并将 id 返回', async () => {
    const repo = await loadNoteRepo()
    const a = await repo.createNote({ title: 'x' })
    const removed = await repo.deleteNotesByNotebook(a.notebookId!)
    expect(removed).toContain(a.id)
  })

  it('genId 多次调用不重复', async () => {
    const { genId } = await loadNoteRepo()
    const ids = new Set(Array.from({ length: 1000 }, () => genId()))
    expect(ids.size).toBe(1000)
  })
})