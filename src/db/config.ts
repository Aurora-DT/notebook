/**
 * 应用配置管理器（ConfigManager）
 * - 主进程唯一持有配置 truth：读盘 → resolveConfig（校验+补默认+迁移） → cache
 * - 所有写操作（set/setDebounced）经 resolveConfig 后落盘
 * - 渲染层仅通过 IPC 读写，不做重复校验
 */
import { AppConfig } from '@shared/types'
import { resolveConfig } from '@shared/config/schema'
import { readJson, writeJson } from './store'

const FILE = 'config.json'

let cache: AppConfig | null = null
let writeTimer: NodeJS.Timeout | null = null
let pendingPatch: Partial<AppConfig> | null = null

export async function getConfig(): Promise<AppConfig> {
  if (cache) return cache
  const raw = await readJson<Record<string, unknown>>(FILE, {} as Record<string, unknown>)
  cache = resolveConfig(raw)
  return cache
}

/** 立即写入 */
export async function setConfig(patch: Partial<AppConfig>): Promise<AppConfig> {
  if (!cache) cache = await getConfig()
  const merged = { ...cache, ...patch }
  cache = resolveConfig(merged)
  await writeJson(FILE, cache)
  return cache
}

/** 防抖写入（用于高频更新：拖拽调整宽度、window bounds） */
export async function setConfigDebounced(
  patch: Partial<AppConfig>,
  delay = 300
): Promise<AppConfig> {
  if (!cache) cache = await getConfig()
  pendingPatch = { ...pendingPatch, ...patch }
  // 合并 pending 到 cache 以便立即返回，落盘由定时器最终完成
  cache = { ...cache, ...pendingPatch }
  if (writeTimer) clearTimeout(writeTimer)
  return new Promise((resolve) => {
    writeTimer = setTimeout(async () => {
      if (cache && pendingPatch) {
        const merged = { ...cache, ...pendingPatch }
        cache = resolveConfig(merged)
        await writeJson(FILE, cache)
        pendingPatch = null
      }
      writeTimer = null
      resolve(cache!)
    }, delay)
  })
}