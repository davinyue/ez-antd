# 同域 PortalLayout / AppLayout 与 iframe 子应用主题同步（方案 A + 方案 B）

## 背景

在同域下通过 `PortalLayout`（或顶层 `AppLayout`）以 `iframe` 形式集成多个子系统时，由于浏览器 `iframe` 隔离机制，父窗口的 Ant Design `ConfigProvider` 与 `@ant-design/cssinjs` 样式不会自动穿透进 `iframe`。用户确认按 **「方案 A（组件库内置默认零配置同步）+ 方案 B（公开同步协议、工具与根级 Hook 供业务接管或异构子系统接入）」** 实现，并同步更新 `README.md`。

## 目标

1. 在 `src/ThemeSwitcher/` 实现统一、框架无关的同域主题同步协议（`themeSync.ts`）、共用宿主广播 Hook（`useLayoutThemeBroadcaster.ts`）与根级同步 Hook（`useSyncedLayoutTheme.ts`）：
   - `localStorage`（首屏冷启动直读不闪白 + 跨窗口 `storage` 事件，严格过滤非 `localStorage` 的 `storageArea`）+ 同源 `postMessage`（严格校验 `origin === window.location.origin` 与屏蔽 `'null'` 不透明源，支持子 `iframe` 挂载主动握手拉取）双通道；
   - 严格白名单校验 `colorPrimary` CSS 颜色语法，防范 CSS 注入及非法色值退化为 `#000000`。
2. **方案 A（默认零配置）**：
   - `PortalLayout` 与顶层 `AppLayout` 共同复用 `useLayoutThemeBroadcaster`，提供 `syncThemeToIframe?: boolean`（默认 `true`）与 `themeStorageKey?: string`；其中顶层 `AppLayout` 在未显式配置或未交互前首次挂载不主动覆写既有 `localStorage`，避免独立新开页签误覆盖同域门户缓存；
   - `AppLayout` 在 `iframe` 脱壳模式（`window.parent !== window`）提供 `syncThemeFromParent?: boolean`（默认 `true`）、`themeStorageKey?: string`、`syncBodyBackground?: boolean`（默认 `true`），采用恒定 `<AntdConfigProvider>` + `<AntdApp component={false}>` 零卸载接管主题并同步/卸载还原 `document.body` 底色与文字色；外层已应用等价同步主题时自动退让。
3. **方案 B（业务接管与异构扩展）**：
   - 在包根 `src/index.ts` 公开协议常量（`EZ_THEME_SYNC_STORAGE_KEY`、`EZ_THEME_SYNC_MESSAGE_TYPE`、`EZ_THEME_SYNC_REQUEST_TYPE`）、工具函数（`readSyncedLayoutTheme`、`writeSyncedLayoutTheme`、`buildAntdThemeFromLayoutConfig`、`broadcastThemeToIframe`）、根级 Hook（`useSyncedLayoutTheme`）及配套类型；
   - 保持内部 `ThemeSwitcher` / `useLayoutTheme` / `useLayoutThemeBroadcaster` 不对外暴露。
4. 重构 `example/App/App.tsx` 与 `example/pages/PortalPreviewPage/PortalPreviewPage.tsx` 直接使用这套 A+B 机制，并在 `/portal-preview` 沙箱模式下彻底隔离宿主主题。
5. 更新 `README.md` 补充完整文档（方案 A 零配置、方案 B 根级接管及异构非 React 子系统接入示例），完成独立代码审查与全量构建验证。

## 范围

- `src/ThemeSwitcher/{themeSync.ts, useSyncedLayoutTheme.ts, useLayoutThemeBroadcaster.ts, index.ts, themeSync.test.tsx}`
- `src/theme/colorUtils.ts`
- `src/PortalLayout/{PortalLayout.tsx, types.ts, PortalLayout.test.tsx}`
- `src/AppLayout/{AppLayout.tsx, AppLayout.theme.test.tsx}`
- `src/index.ts`
- `example/App/App.tsx`、`example/pages/PortalPreviewPage/PortalPreviewPage.tsx`
- `README.md`

## 非目标

- 不支持跨域（Cross-Origin）任意来源的未授权主题注入（严格限制 `origin === window.location.origin`）。
- 不强制修改历史非 `ez-react-antd` 子系统代码（仅通过 README 提供标准原生 JS 接入片段）。

## 关键设计

1. **双通道 + 严格同源与颜色安全边界**：`localStorage` 负责冷启动直读不闪白，`postMessage` 仅以安全同源为 `targetOrigin`（屏蔽 `'null'` 源）且接收端强校验 `event.origin` 与 `storageKey`；`isSafeCssColor` 与 `parseColorToRgba` 共同执行严格颜色白名单校验，防止 CSS 注入与非法色值退化。
2. **宿主对称广播 + 防误覆盖**：`PortalLayout` 与顶层 `AppLayout` 共享 `useLayoutThemeBroadcaster`（按原始值依赖防内联对象重复广播，关闭页签或切换通道自动清理子窗口引用）；顶层未交互 `AppLayout` 设 `writeStorageOnMount: shouldApplyInternalTheme`，兼顾内嵌 `iframe` 同步与同域多页签不互踩。
3. **A 与 B 无冲突自动避让与零卸载**：`AppLayoutIframeThemeBridge` 在外层已匹配等价同步主题时自动退让（保持 `{ inherit: true }`），且始终保持 `<AntdConfigProvider><AntdApp component={false}>` 树层级恒定，切主题绝不卸载子页面组件或表单状态。
4. **示例沙箱隔离**：`example/App/App.tsx` 将 `<BrowserRouter>` 提升至主题根外层，识别 `/portal-preview?embed=1` / `?theme=...` 沙箱时自动停用 `useSyncedLayoutTheme` 与 `syncThemeToIframe`，杜绝宿主与沙箱互相污染。

## 验收标准

- [x] `PortalLayout` / 顶层 `AppLayout` 切换主题时，同域 `iframe` 内零配置挂载的 `AppLayout` 子页面实时同步暗黑/主色/紧凑/圆角及 `body` 底色，且不卸载子页面状态；
- [x] `localStorage` 不可用时，通过同源 `postMessage` 握手与广播仍可完成同步，且跨源与 `'null'` 不透明源消息被严格拒绝；
- [x] 子系统根部采用方案 B（`useSyncedLayoutTheme`）时，`AppLayout` 自动避让或通过 `syncThemeFromParent={false}` 移交控制权，无双层冲突；
- [x] 沙箱传 `syncThemeToIframe={false}` 时不写入存储也不广播污染宿主，顶层未交互 `AppLayout` 不覆写既有门户缓存；
- [x] 独立只读代码审查发现的全部 9 项问题（2 High / 4 Medium / 3 Low）均已闭环修复并补全回归用例；
- [x] `README.md` 补充完整同域 `iframe` 主题同步文档，全仓单测、`npm run lint`、双 `tsc` 与 `npm run build` 全部通过。

## 任务清单

### 分析

- [x] 明确 A+B 组合架构边界、防冲突策略与安全校验规则

### 实施

- [x] 实现 `themeSync.ts`、`useSyncedLayoutTheme.ts`、`useLayoutThemeBroadcaster.ts` 与 `colorUtils.ts` 严格校验
- [x] 在 `PortalLayout` 与顶层 `AppLayout` 接入共享同域主题广播与子 `iframe` 握手响应
- [x] 在 `AppLayout` `iframe` 脱壳模式接入自动主题桥接、自动避让与 `body` 背景同步
- [x] 在 `src/index.ts` 导出方案 B 公共 API 并联调重构 `example/`（含沙箱隔离）
- [x] 更新 `README.md` 补充同域宿主布局与 `iframe` 子系统主题同步章节

### 验证

- [x] 执行独立只读代码审查并修复全部 9 项问题
- [x] 补全 `themeSync.test.tsx`、`PortalLayout.test.tsx` 与 `AppLayout.theme.test.tsx` 回归测试
- [x] 运行全仓单测（29/29 测试文件、343/343 用例）、`npm run lint`、双 `tsc --noEmit` 与 `npm run build`

### 收尾

- [x] 核查 `dist/index.d.ts` 导出边界与全文件 LF 换行符（0 处 CRLF）
- [x] 更新需求记录并归档为 `-done.md`

## 当前进度

- **已完成**：全部实现、审查修复、回归测试、生产构建与文档更新均已通过：
  - `npm test -- --run`：`29 passed (29)` 测试文件 / `343 passed (343)` 用例通过（`themeSync.test.tsx` 14/14、`PortalLayout.test.tsx` 38/38、`AppLayout.theme.test.tsx` 17/17）；
  - `npm run lint`、`npx tsc --noEmit`、`npx tsc -p example/tsconfig.json --noEmit` 全部 0 错误；
  - `npm run build`（含 `vite-plugin-dts`）构建通过，已核验 `dist/index.d.ts` 仅公开方案 B API 且未泄漏内部组件/Hook；
  - 所有修改文件均为 LF 换行符。

## 风险与阻塞

- 无遗留阻塞项。自动化测试在 Vitest + jsdom 模拟环境下完成，建议在 `dev:example` 中切换 `PortalLayout` 外壳实机体验多 `iframe` 页签实时换肤与 `/portal-preview?embed=1` 沙箱隔离效果。
