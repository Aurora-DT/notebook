# 桌面记事本软件 - 项目文档

> 基于 Electron + TypeScript 的 Windows 本地桌面记事本应用

## 一、项目概述

### 1.1 项目简介
一款轻量级、可常驻桌面、支持置顶与侧边栏停靠的本地记事本软件，面向需要快速记录、随手备忘、临时贴板等场景的用户。

### 1.2 目标平台
- Windows 10 / 11（首要）
- 后续可扩展 macOS、Linux

### 1.3 技术栈
| 层级 | 技术 | 说明 |
| --- | --- | --- |
| 运行时 | Node.js 24 | 已安装 |
| 桌面框架 | Electron | 跨平台桌面壳 |
| 语言 | TypeScript | 主从语言 |
| UI 渲染 | Vue 3 + Vite | 组合式 API，单文件组件 |
| 构建 | Vite + electron-builder | 打包成 Windows 安装包 |
| 状态/数据 | 本地 JSON 文件（自封装，原子写入） | 无需数据库依赖 |
| 前端状态 | Pinia | Vue 3 官方推荐状态管理 |
| 编辑器 | TipTap / ProseMirror | 富文本编辑，支持图片/任务列表/格式刷/查找替换 |
| 代码规范 | ESLint + Prettier | 统一代码风格 |

## 二、功能需求

### 2.1 核心需求（用户明确要求）

#### F1. 窗口置顶
- 支持一键将窗口固定在桌面最前方
- 通过工具栏按钮、快捷键、托盘菜单三种方式切换
- 置顶状态应有视觉指示（图标高亮 / 标题栏标识）
- 置顶状态在重启后保持

#### F2. 侧边栏停靠与收缩
- 侧边栏默认停靠在窗口左侧，显示笔记列表
- 支持以下交互：
  - 点击按钮收缩/展开（宽度过渡动画）
  - 拖拽边缘调整宽度（最小/最大宽度限制）
  - 收缩后仅显示图标条，鼠标悬停可预览
- 收缩状态记忆（重启后保持）

#### F3. 快捷键操作
- 全局快捷键（应用未激活也可触发）：
  - `Ctrl+Shift+N`：唤起/隐藏主窗口
  - `Ctrl+Shift+T`：新建临时笔记
- 应用内快捷键：
  - `Ctrl+N`：新建笔记
  - `Ctrl+S`：保存（自动保存开启时为强制保存）
  - `Ctrl+F`：查找
  - `Ctrl+H`：替换
  - `Ctrl+P`：打印
  - `Ctrl+B/I/U`：粗体/斜体/下划线
  - `Ctrl+D`：删除当前笔记
  - `Ctrl+E`：聚焦搜索框
  - `Ctrl+,`：打开设置
  - `F11`：全屏切换
  - `Esc`：关闭弹层/退出全屏
- 快捷键可在设置中自定义（MVP 可暂缓）

### 2.2 推荐补充功能

#### F4. 笔记管理
- 多笔记 Tab 切换
- 笔记分组/文件夹
- 标签系统（多标签归类）
- 收藏/置顶笔记
- 回收站（删除后可恢复）

#### F5. 自动保存
- 防抖自动保存（间隔由 `editor.autoSaveDelay` 配置驱动，默认 2s；异常退出/关闭时有确认与兜底保存）
- 标题栏显示「已保存 / 保存中 / 未保存」状态
- 异常退出后可恢复未保存内容

#### F6. 编辑器增强
- 纯文本 + Markdown 双模式
- 字数/字符统计
- 自动缩进、智能括号配对
- 撤销/重做（Ctrl+Z / Ctrl+Y）
- 查找替换（正则支持）

#### F7. 搜索
- 全局搜索：跨所有笔记全文检索
- 高亮匹配关键词
- 支持按标签、文件夹、日期范围筛选

#### F8. 主题与外观
- 浅色 / 深色 / 跟随系统
- 字体、字号、行距可调
- 编辑区背景色自定义
- 透明度调节（窗口整体半透明，方便对照参考）

#### F9. 系统托盘
- 最小化到托盘
- 托盘菜单：新建笔记、显示窗口、退出
- 开机自启（可选）

#### F10. 导入导出
- 导出：TXT / Markdown / HTML / PDF
- 导入：TXT / Markdown
- 批量导出为 ZIP

#### F11. 数据持久化与备份
- 本地 SQLite 存储笔记、标签、配置
- 自动定时备份（每日/每周）
- 手动导出备份文件
- 数据迁移路径可配置

#### F12. 历史版本
- 笔记每次保存生成一个版本快照
- 可查看与恢复历史版本
- 自动清理超过 N 天的旧版本

#### F13. 多窗口支持
- 主窗口承载侧边栏 + 笔记列表 + 主编辑区
- 任意笔记可「在新窗口打开」，独立成一个可拖拽、可置顶的浮动窗口
- 各窗口状态独立（置顶、大小、位置），但共享同一份数据源
- 关闭主窗口时可选择：退出应用 / 隐藏到托盘（独立笔记窗口不退出）
- 多窗口间数据变更通过 IPC 实时同步（一窗口修改 → 其他窗口刷新）
- 多窗口间配置变更通过 `config:broadcast` 实时同步（主题/字号/自动保存等即时生效）
- 窗口管理器统一维护窗口列表，支持「全部置顶」「全部收起」等批量操作

### 2.3 后期可扩展功能（非本期）
- 多设备同步（WebDAV / 坚果云 / Git）
- 端到端加密笔记
- 富文本图片插入
- OCR 截图识图插入
- 插件系统
- 代码片段高亮管理

## 三、架构设计

### 3.1 进程划分
```
┌──────────────────────────────────────────┐
│  Main Process (主进程)                    │
│  - 创建窗口、管理生命周期（主窗口+多笔记窗口）│
│  - 全局快捷键注册                          │
│  - 系统托盘                                │
│  - 文件 I/O、JSON 数据读写                 │
│  - 多窗口间数据变更广播                    │
│  - IPC 调度                                │
└──────────────┬───────────────────────────┘
               │ IPC (contextBridge)
┌──────────────┴───────────────────────────┐
│  Renderer Process (渲染进程)              │
│  - UI 渲染                                 │
│  - 编辑器                                  │
│  - 用户交互                                │
└──────────────────────────────────────────┘
```

### 3.2 项目目录结构（建议）
```
vibecoding/
├── package.json
├── tsconfig.json
├── vite.config.ts
├── electron-builder.yml
├── .eslintrc.cjs
├── .prettierrc
├── .gitignore
├── docs/
│   └── PROJECT_DOC.md
├── src/
│   ├── main/                    # 主进程
│   │   ├── index.ts             # 入口
│   │   ├── window.ts            # 主窗口管理
│   │   ├── note-window.ts       # 独立笔记窗口管理（多窗口）
│   │   ├── window-manager.ts    # 窗口注册表 + 广播
│   │   ├── tray.ts              # 托盘
│   │   ├── shortcut.ts          # 全局快捷键
│   │   └── ipc/                 # IPC 处理器
│   ├── preload/                 # 预加载脚本
│   │   └── index.ts
│   ├── renderer/                # 渲染进程（Vue 3）
│   │   ├── index.html
│   │   ├── src/
│   │   │   ├── main.ts          # Vue 应用入口
│   │   │   ├── App.vue          # 根组件
│   │   │   ├── components/      # 通用组件（.vue）
│   │   │   ├── views/           # 页面（主窗口/笔记窗口/设置）
│   │   │   ├── stores/          # Pinia 状态管理
│   │   │   ├── services/        # 调用 IPC 的封装
│   │   │   ├── composables/     # 组合式函数
│   │   │   ├── utils/
│   │   │   └── assets/
│   │   └── tsconfig.json
│   ├── shared/                  # 主/渲染共享类型
│   │   ├── types.ts             # 共享类型 + IPC 通道常量（AppConfig 从 schema 推导）
│   │   └── config/              # 配置 schema（单一事实来源）
│   │       ├── types.ts         # ConfigField / InferConfig 类型工具
│   │       ├── schema.ts        # configSchema + 默认值/校验/迁移/isTrackedKey
│   │       └── config.test.ts   # schema 单元测试
│   └── db/                      # 数据层（JSON）
│       ├── store.ts             # 文件读写
│       ├── config.ts            # 配置读写（resolveConfig 校验/迁移/版本化 + 防抖）
│       └── repository.ts        # 笔记 CRUD
└── resources/                   # 图标、静态资源
```

> 说明：上图为早期规划目录，与实际实现存在差异。实际结构见 `CODE_WIKI.md` 第三章——`views/` 尚未拆出（视图组件直接放在 `components/`，含 `Settings.vue`），极简 hash 路由在 `renderer/src/router.ts`，数据层为自封装 `db/` 而非 lowdb，另含 `preload`、`shared/config`、悬浮旗子 `banner` 等模块。

### 3.3 关键技术点
- **窗口置顶**：`BrowserWindow.setAlwaysOnTop(true, 'screen-saver')`
- **侧边栏收缩**：CSS `transition` + 状态持久化到本地配置
- **全局快捷键**：`globalShortcut.register()` 在主进程注册
- **自动保存**：渲染进程按 `editor.autoSaveDelay` 防抖（内容变更后重置计时）→ IPC → 主进程仓库防抖写入 JSON
- **数据存储**：`app.getPath('userData')` 下建立 `notes.json` / `notebooks.json` / `config.json`（自封装，原子写入 tmp+rename）
- **配置系统**：schema 驱动——`shared/config/schema.ts` 的 `configSchema` 是唯一事实来源，集中定义类型推导（`InferConfig`）、默认值、校验（`resolveConfig`）、版本迁移（`migrateConfig`）与 UI 元数据；高频字段（`sidebarWidth` 等 `track: true`）经 `config:set-debounced` IPC 防抖落盘；渲染层 `ui.ts` 以 `setConfigValue` 统一写入，设置面板 `Settings.vue` 按 schema 自动生成表单
- **多窗口**：主进程维护 `Map<noteId, BrowserWindow>`，笔记变更后通过 `webContents.send()` 向所有打开该笔记的窗口广播更新；配置写入（`config:set` / `config:set-debounced`）后经 `config:broadcast` 广播到全部窗口，渲染层 `ui.ts` 以 `syncConfig` 同步镜像（主题/字号/自动保存即时生效）
- **编辑器集成**：TipTap（ProseMirror）在 `Editor.vue` 中按 `noteId` 创建/复用实例，自定义扩展（字号/行距/多列表样式/三态任务项/图片块/查找替换）
- **状态管理**：Pinia 管理 UI 状态（侧边栏、置顶、当前笔记、设置面板等），配置镜像状态（主题/字号/自动保存间隔）由 `ui.ts` 从主进程加载并即时生效，IPC 数据通过 service 层注入 store
- **菜单抽取**：`composables/useClickOutside.ts` 统一「点击外部关闭 + Esc 关闭 + 文档监听」逻辑；`components/Menu.vue`（Teleport 到 body 的 fixed 通用菜单，支持图标/危险项/选中态/升降序箭头）供右键菜单与排序下拉复用，避免各组件手写 document 监听与定位

### 3.4 样式组织
- **基础全局样式 `assets/styles.css`**：仅保留跨组件共享的内容——设计 token（颜色/间距 `--space-*`/圆角 `--radius-*`/阴影 `--shadow-*`/层级 `--z-*`）、元素级 reset、通用原子类（`.selectable`）
- **组件专属样式**：写在各自 `<style scoped>`，通过 token 变量引用，禁止组件相关魔法值落在全局
- **编辑器/图片/裁剪样式 `assets/editor.css`**：ProseMirror 节点与 `document.createElement` 动态 DOM 不在任何组件的模板作用域内，无法 scoped，故独立为全局文件，由 `Editor.vue` 引入
- **跨组件联动**：侧边栏收缩态对列表项的影响（如 `.sidebar.collapsed .note-item`）写在列表组件 scoped 内，scoped 仅作用于末尾元素、祖先选择器保留全局匹配

## 四、UI / UX 设计要点

### 4.1 主界面布局
```
┌────────────────────────────────────────────┐
│ 标题栏  [置顶▣] [—] [□] [×]                │
├──────┬─────────────────────────────────────┤
│ 侧边 │ 工具栏 [新建][保存][查找][...]      │
│ 栏   ├─────────────────────────────────────┤
│      │                                     │
│ 笔记 │       编辑区                        │
│ 列表 │                                     │
│      │                                     │
│ [+]  │ 字数：123 · 已保存 14:30            │
└──────┴─────────────────────────────────────┘
```

### 4.2 交互原则
- 启动到首屏 < 1 秒
- 所有操作均可键盘完成
- 关键操作（删除、覆盖）需二次确认
- 状态可见：保存状态、置顶状态、网络状态（如启用同步）

### 4.3 视觉风格与控件规范

应用提供两套可切换的外观风格，由配置项 `cornerStyle` 控制（`rounded` / `sharp`），并作用于 chrome 层（图标、控件、卡片）。**注意：「Office」指的是扁平化旧 Office（Office 2013–2019 的 Monoline 风格），而非 Fluent（Windows 11 那套大圆角 + 柔光 + Mica）。** 二者最直观的分界线即 `cornerStyle` 本身：Office = 尖角，Material = 圆角。

| 维度 | Material（rounded） | Office 扁平化（sharp） |
| --- | --- | --- |
| 整体质感 | 圆角、平、可带柔和细节 | 锐利直角、纯平、无阴影无磨砂 |
| 图标 | 常规线描、圆线端 | Monoline 细线尖角（1px 描边、square 线端/miter 连接），渲染尺寸强制 24px（工具栏）/ 12px（其余）整数倍档，由 AppIcon.vue 按 DPR 自适应保证整像素锐利 |
| 开关 Toggle | 圆形胶囊轨道 + 圆形 thumb | 方形轨道（`border-radius:2px`）+ 方形小滑块；OFF 中性灰描边、ON 强调色实心（滑块变白） |
| 滑条 Slider | 浏览器默认 `accent-color` 渲染 | 自绘 4px 细轨道（选中段强调色、未选段灰）+ 方形 thumb；`--pct` CSS 变量驱动填充进度 |
| 可视化选项卡片（外观面板、设置抽屉的预览卡） | 8px / 5px 圆角边框 | 直角（`border-radius:0`） |

约定：
- **分层**：chrome 层（工具栏图标、窗口控制、面包屑、控件）走图标体系（`AppIcon.vue` + `icons.ts`，含 Material 与 Office Monoline 两套路径），统一 `currentColor` 可着色；内容层（正文、笔记本名中的 emoji）不进入该体系。
- **风格切换**：控件与可视化卡片通过各自的根容器条件挂 `sharp` 类（如 `.settings-drawer.sharp`、`.appearance-panel.sharp`），样式全部留在组件 scoped CSS，通过后代选择器覆盖实现尖角化，互不影响 Material。
- **渲染质量**：Office 图标按 devicePixelRatio 折算渲染尺寸并对 1px 描边做半发像素偏移补偿，确保直线落在物理整像素、边缘锐利不虚空。
- **编辑区**：仅显示正文内容，标题展示与重命名收敛到左侧侧边栏。

## 五、开发计划（分阶段）

### 阶段 1：MVP（最小可用）
- 项目脚手架搭建（Vue 3 + Vite + Electron + TS）
- 多窗口管理基础（主窗口 + 独立笔记窗口）
- 集成 CodeMirror 6 编辑器（Vue 组件封装）
- 本地 JSON 文件保存
- 窗口置顶（F1）
- 侧边栏收缩（F2）
- 基础快捷键（F3 应用内）
- 自动保存（F5）

### 阶段 2：笔记管理
- 多笔记 + Tab（F4）
- 全局搜索（F7）
- 系统托盘（F9）
- 导入导出 TXT/MD（F10）

### 阶段 3：体验完善
- 主题系统（F8）
- 历史版本（F12）
- 全局快捷键唤起（F3 全局）
- 数据备份（F11）

### 阶段 4：扩展能力
- 同步、加密、插件等（2.3）

## 六、配置与环境

### 6.1 开发依赖
- electron / electron-builder
- electron-vite / vite / typescript
- vue / pinia
- @tiptap/*（编辑器）
- marked（旧 Markdown 数据迁移）
- eslint / prettier

### 6.2 运行命令（已对应 package.json）
```bash
npm install          # 安装依赖（国内环境见 CODE_WIKI.md 6.3 镜像/证书处理）
npm run dev          # 启动开发（electron-vite dev，渲染端口 5173）
npm run build        # 构建三段产物到 out/
npm run preview      # 预览构建产物
npm run package      # 构建 + electron-builder 打包
npm run package:win  # 打包 Windows 安装包
npm run lint         # 代码检查
npm run format       # 代码格式化
```

## 七、已确认决策
| # | 决策项 | 选择 | 备注 |
| --- | --- | --- | --- |
| 1 | UI 框架 | Vue 3 + Vite | 组合式 API，单文件组件，搭配 Pinia 状态管理 |
| 2 | 数据存储 | 自封装 JSON 文件（原子写入） | notes.json / notebooks.json / config.json，无数据库依赖 |
| 3 | 账号体系 | 无 | 纯本地工具，不涉及登录 |
| 4 | 编辑器 | 集成 TipTap / ProseMirror | 富文本编辑，支持图片/任务列表/格式刷/查找替换 |
| 5 | 多窗口 | 支持 | 主窗口 + 独立笔记浮动窗口（见 F13） |
| 6 | 外观风格 | rounded(Material 圆角) / sharp(Office 扁平化) 双风格 | `cornerStyle` 配置；「Office」= 扁平化旧 Office（Monoline 尖角），非 Fluent；chrome 层（图标/控件/卡片）自适应尖角，内容层仍用 emoji |

---

> 文档版本：v0.8（按源码校准：Editor 仅显示正文、标题收敛到侧栏；新增 4.3 视觉风格与控件规范——明确「Office」为扁平化旧 Office 而非 Fluent，界定 Material/Office 在图标、开关、滑条、可视化卡片上的差异，chrome 层经 `sharp` 类切换尖角）
> 更新日期：2026-08-22
