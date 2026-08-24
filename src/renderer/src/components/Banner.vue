<script setup lang="ts">
import { ref } from 'vue'
import { ipc } from '../services/ipc'

const hovering = ref(false)
const dragging = ref(false)

/** 拖动阈值：超过此像素才判定为拖动，避免点击产生抖动 */
const DRAG_THRESHOLD = 3
let pending = false
let wasDrag = false
let startScreenX = 0
let startScreenY = 0
/** 上一次 mousemove 的屏幕 Y，用于计算增量位移 */
let lastScreenY = 0

/** 点击：速记 —— 新建一条笔记并打开独立窗口（置顶与否由配置决定） */
function handleClick(): void {
  if (wasDrag) return
  ipc.banner.click()
}

/** 鼠标进入窗口：展开 */
function handleMouseEnter(): void {
  if (dragging.value) return
  hovering.value = true
  ipc.banner.expand()
}

/** 鼠标离开窗口：收起（拖动期间交由 dragEnd 处理，避免与拖动打架） */
function handleMouseLeave(): void {
  if (dragging.value) return
  hovering.value = false
  ipc.banner.collapse()
}

function handleMouseDown(e: MouseEvent): void {
  if (e.button !== 0) return
  pending = true
  wasDrag = false
  startScreenX = e.screenX
  startScreenY = e.screenY
  lastScreenY = e.screenY
  window.addEventListener('mousemove', handleMouseMove)
  window.addEventListener('mouseup', handleMouseUp)
}

function handleMouseMove(e: MouseEvent): void {
  if (pending && !dragging.value) {
    const dx = e.screenX - startScreenX
    const dy = e.screenY - startScreenY
    if (Math.abs(dx) <= DRAG_THRESHOLD && Math.abs(dy) <= DRAG_THRESHOLD) return
    pending = false
    wasDrag = true
    dragging.value = true
    lastScreenY = e.screenY
    ipc.banner.dragStart()
    return
  }
  // 拖动中：按增量位移让窗口 Y 跟随鼠标（X 由 Rust 锁定在展开位）
  if (dragging.value) {
    const dy = e.screenY - lastScreenY
    if (dy !== 0) {
      lastScreenY = e.screenY
      ipc.banner.move(dy)
    }
  }
}

function handleMouseUp(): void {
  if (dragging.value) {
    ipc.banner.dragEnd()
  }
  pending = false
  dragging.value = false
  window.removeEventListener('mousemove', handleMouseMove)
  window.removeEventListener('mouseup', handleMouseUp)
  // click 事件在 mouseup 之后触发，这里稍后复位 wasDrag
  setTimeout(() => {
    wasDrag = false
  }, 0)
}
</script>

<template>
  <div
    class="banner-root"
    :class="{ 'is-dragging': dragging }"
    @click="handleClick"
    @mousedown="handleMouseDown"
    @mouseenter="handleMouseEnter"
    @mouseleave="handleMouseLeave"
  >
    <!-- 便签纸：略微倾斜，带折角与横线纹理 -->
    <svg
      class="banner-flag"
      viewBox="0 0 80 120"
      xmlns="http://www.w3.org/2000/svg"
      :class="{ 'is-hover': hovering }"
    >
      <defs>
        <!-- 便签正面渐变：暖黄到淡橙 -->
        <linearGradient
          id="noteGrad"
          x1="0%"
          y1="0%"
          x2="100%"
          y2="100%"
        >
          <stop
            offset="0%"
            stop-color="#ffe27a"
            stop-opacity="0.92"
          />
          <stop
            offset="55%"
            stop-color="#ffd24c"
            stop-opacity="0.88"
          />
          <stop
            offset="100%"
            stop-color="#ffb347"
            stop-opacity="0.82"
          />
        </linearGradient>
        <!-- 折角背面渐变：更深一点 -->
        <linearGradient
          id="foldGrad"
          x1="0%"
          y1="0%"
          x2="100%"
          y2="100%"
        >
          <stop
            offset="0%"
            stop-color="#e6a93a"
            stop-opacity="0.9"
          />
          <stop
            offset="100%"
            stop-color="#c8862b"
            stop-opacity="0.9"
          />
        </linearGradient>
        <!-- 顶部高光 -->
        <linearGradient
          id="topGloss"
          x1="0%"
          y1="0%"
          x2="0%"
          y2="100%"
        >
          <stop
            offset="0%"
            stop-color="#fff"
            stop-opacity="0.55"
          />
          <stop
            offset="100%"
            stop-color="#fff"
            stop-opacity="0"
          />
        </linearGradient>
      </defs>

      <!-- 整体略微倾斜，并加柔和投影 -->
      <g transform="rotate(-11 40 60)">
        <!-- 便签主体：圆角矩形，右上有折角缺口 -->
        <path
          class="banner-cloth"
          d="M 10 12
             L 60 12
             L 70 22
             L 70 108
             Q 70 112 66 112
             L 14 112
             Q 10 112 10 108
             Z"
          fill="url(#noteGrad)"
          stroke="rgba(180,120,30,0.35)"
          stroke-width="0.6"
        />

        <!-- 折角（右上角小三角，露背面） -->
        <path
          d="M 60 12
             L 60 22
             L 70 22
             Z"
          fill="url(#foldGrad)"
          stroke="rgba(180,120,30,0.35)"
          stroke-width="0.5"
        />
        <!-- 折角内侧高光 -->
        <path
          d="M 60 12 L 60 22 L 70 22"
          fill="none"
          stroke="rgba(255,255,255,0.45)"
          stroke-width="0.6"
        />

        <!-- 顶部高光带 -->
        <rect
          x="11"
          y="13"
          width="58"
          height="6"
          rx="2"
          fill="url(#topGloss)"
        />

        <!-- 横线纹理（书写线） -->
        <g
          stroke="rgba(150,90,20,0.32)"
          stroke-width="0.7"
          stroke-linecap="round"
        >
          <line
            x1="18"
            y1="34"
            x2="62"
            y2="34"
          />
          <line
            x1="18"
            y1="44"
            x2="62"
            y2="44"
          />
          <line
            x1="18"
            y1="54"
            x2="62"
            y2="54"
          />
          <line
            x1="18"
            y1="64"
            x2="62"
            y2="64"
          />
          <line
            x1="18"
            y1="74"
            x2="62"
            y2="74"
          />
          <line
            x1="18"
            y1="84"
            x2="62"
            y2="84"
          />
          <line
            x1="18"
            y1="94"
            x2="50"
            y2="94"
          />
        </g>

        <!-- 顶部回形针装饰 -->
        <g
          stroke="rgba(120,120,140,0.85)"
          stroke-width="1.4"
          fill="none"
          stroke-linecap="round"
        >
          <path d="M 30 8 L 30 20 Q 30 24 34 24 L 38 24 Q 42 24 42 20 L 42 8" />
        </g>
      </g>
    </svg>
  </div>
</template>

<style scoped>
.banner-root {
  /* 窗口扩大到 34x50，给 SVG 旋转留 padding，避免旋转后角被窗口裁掉 */
  width: 34px;
  height: 50px;
  background: transparent;
  cursor: grab;
  user-select: none;
  outline: none;
  border: none;
  /* flex 居中 SVG，让四周有 padding 给旋转 */
  display: flex;
  align-items: center;
  justify-content: center;
  -webkit-app-region: no-drag;
}

.banner-root:focus {
  outline: none;
}

.banner-root.is-dragging {
  cursor: grabbing;
}

.banner-flag {
  /* SVG 保持原视觉大小 27x40，不填满容器，留 padding 给旋转 */
  width: 27px;
  height: 40px;
  display: block;
  transition: transform 0.18s ease, filter 0.18s ease;
  transform-origin: 40px 60px;
  filter: drop-shadow(0 4px 6px rgba(0, 0, 0, 0.28));
}

.banner-flag.is-hover {
  transform: scale(1.05) rotate(-2deg);
  filter: drop-shadow(0 6px 10px rgba(255, 178, 71, 0.5));
}

.banner-cloth {
  transition: d 0.2s ease;
}
</style>
