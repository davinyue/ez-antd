# 修复 SearchBar 桌面端窄容器误切移动端底部抽屉

## 背景

在桌面端（如 `3200×1779`）访问 `easy-auth-fe` 的应用路由管理页 `/admin/appSystem/route/:appSystemId` 时，左侧路由列表面板（`.route-list-panel`，宽度 `400px~460px`）内的 `SearchBar`（实测容器宽 `434px`）呈现出移动端快捷搜索条样式，隐藏了桌面端搜索/重置按钮，且点击「筛选」后会从屏幕底部弹出全屏宽度的 `MobileFilterDrawer` 底部抽屉。

根因在于 `ez-react-antd` 的 `SearchBar` 将**移动端交互形态切换**（快捷搜索 + 底部全宽抽屉）与**桌面端内联项折叠预算**混用同一个条件 `containerWidth < 600`（`NARROW_BREAKPOINT`），未区分“移动端窄视口”与“桌面端窄容器（主从分栏、侧边栏、窄抽屉）”。

## 目标

- 在桌面端视口（`viewportWidth >= 600`）下，即使 `SearchBar` 处于 `< 600px` 的窄容器中，也保持桌面端样式与 `FilterPopoverPanel` 锚点浮层，不再误切移动端样式或从底部弹出 `MobileFilterDrawer`。
- 保留 `ResizeObserver` 对自身容器宽度的监听，继续驱动桌面端内联筛选项折叠与扩展操作行自动折行。
- 提供与 `TableActions` 对齐的 `mobileMode?: 'auto' | 'desktop' | 'mobile'` 属性（默认 `'auto'`），支持显式控制展示形态。
- 补充针对桌面窄容器、视口切换与 `mobileMode` 的单元测试，并同步文档和示例页。

## 范围

- `src/SearchBar/SearchBar.tsx`
- `src/SearchBar/SearchBarContext.ts`
- `src/SearchBar/SearchBar.test.tsx`
- `README.md`
- `example/pages/TableShowcasePage/TableShowcasePage.tsx`

## 非目标

- 不修改 `easy-auth-fe` 的主从布局宽度及 `package.json` 依赖声明。
- 不改变 `SearchBar` 既有移动端（视口 `< 600px`）的交互与样式。
- 不破坏现有 `SearchBar.test.tsx` 既有断点与行为契约。

## 关键设计

1. **职责解耦**：
   - 在 `SearchBarState` 中新增 `viewportWidth`，在构造与 `measureWidths()` 中同步读取当前视口宽度（`window.innerWidth` 回退 `document.documentElement.clientWidth` 与 `1200`）。
   - 新增 `resolveIsNarrow(viewportWidth, mobileMode)`：`mobileMode === 'mobile'` 返回 `true`，`'desktop'` 返回 `false`，`'auto'`（默认）返回 `viewportWidth < NARROW_BREAKPOINT`（`600`）。
   - `computeLayout()`、`shouldStackExtraRow()` 继续基于 `containerWidth` 计算桌面端内联项预算与扩展操作折行；桌面窄容器（如 `434px`）下，放不下的筛选项统一收入锚定在「筛选」按钮下方的 `FilterPopoverPanel` 浮层。
   - 在 `measureWidths()` 与 `componentDidUpdate()` 中检测桌面/移动端模式切换时，主动失焦并关闭已打开的浮层或底部抽屉。
2. **示例与文档同步**：
   - `TableShowcasePage.tsx` 中将原 `460px` 选项拆分为「桌面窄面板 (460px)」与「移动端抽屉 (460px)」（后者通过 `mobileMode="mobile"` 演示），直观展示两种模式差异。
   - 更新 `README.md` 与 JSDoc 注释说明。

## 验收标准

- 桌面视口（`>= 600px`）+ 窄容器（如 `434px`、`374px`）下，`SearchBar` 保持桌面端样式，显示搜索/重置按钮及完整新增文案，筛选项全部进入 `FilterPopoverPanel`，点击「筛选」打开浮层而非底部抽屉。
- 真实移动端视口（`< 600px`）下仍正常切换移动端快捷搜索与 `MobileFilterDrawer`。
- `mobileMode="desktop"` 与 `mobileMode="mobile"` 显式覆盖生效，切换模式时自动收起已打开的浮层/抽屉。
- `npx vitest run src/SearchBar/SearchBar.test.tsx`、`npm run lint`、`npm run type-check`、`npm run build` 全部通过。

## 任务清单

### 分析

- [x] 通过 Chrome DevTools 实测确认页面视口、容器尺寸与 `MobileFilterDrawer` 触发链路
- [x] 确认影响文件及与 `TableActions` 一致的响应式契约

### 实施

- [x] 修改 `src/SearchBar/SearchBar.tsx` 与 `src/SearchBar/SearchBarContext.ts` 解耦视口判定与容器预算并补充 `mobileMode`
- [x] 更新 `README.md` 与 `example/pages/TableShowcasePage/TableShowcasePage.tsx`

### 验证

- [x] 在 `src/SearchBar/SearchBar.test.tsx` 补充桌面窄容器、视口切换与 `mobileMode` 用例
- [x] 运行 `vitest`、`lint`、`type-check` 与 `build`

### 收尾

- [x] 更新当前进度与风险说明
- [x] 验收全部通过后重命名为 `-done.md`

## 当前进度

已全部完成并通过验证：
- `npx vitest run src/SearchBar/SearchBar.test.tsx`：38/38 条用例全部通过（含新增 4 条桌面窄容器、视口跨断点切换与 `mobileMode` 覆盖用例）。
- `npm run type-check`（`tsc --noEmit`）：通过（0 errors）。
- `npm run build`（`npm run lint && tsc && vite build`）：全部通过（0 errors，构建耗时 3.32s）。

## 风险与阻塞

- `easy-auth-fe` 当前通过 `node_modules` 消费已发布的 `ez-react-antd@0.4.2`（本地调试 alias 处于注释状态），组件库修复完成后需发布新版本并升级依赖，或在 `easy-auth-fe/vite.config.ts` 开启本地调试 alias 后方可在 `http://192.168.30.2:81` 生效。
