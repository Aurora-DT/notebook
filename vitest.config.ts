import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.{test,spec}.ts'],
    // 数据层直接依赖 electron，通过 vi.mock 在用例内替换；不 mock 时统一指向真实模块
    restoreMocks: true,
    clearMocks: true,
    coverage: {
      provider: 'v8',
      include: ['src/db/**/*.ts', 'src/renderer/src/utils/**/*.ts'],
      reporter: ['text', 'html']
    }
  },
  resolve: {
    alias: {
      '@shared': fileURLToPath(new URL('./src/shared', import.meta.url)),
      '@db': fileURLToPath(new URL('./src/db', import.meta.url))
    }
  }
})