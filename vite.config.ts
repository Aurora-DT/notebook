import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'

// 纯 renderer 构建配置（Tauri 迁移后替代 electron.vite）
// 产物输出到项目根 dist/，供 src-tauri/tauri.conf.json 的 frontendDist 引用
export default defineConfig({
  root: 'src/renderer',
  plugins: [vue()],
  resolve: {
    alias: {
      '@': resolve('src/renderer/src'),
      '@shared': resolve('src/shared')
    }
  },
  build: {
    outDir: '../../dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: resolve('src/renderer/index.html'),
        banner: resolve('src/renderer/banner.html')
      }
    }
  },
  server: {
    port: 5173,
    strictPort: true
  }
})
