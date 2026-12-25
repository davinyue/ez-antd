# AppLayout 与 PortalLayout 支持内置主题本地持久化（persistTheme 默认 true）

## 背景

`AppLayout` 与 `PortalLayout` 已支持同域 `iframe` 主题同步，但两者在非受控自治模式下（不外接 `useSyncedLayoutTheme`）刷新页面后均不会从 `localStorage` 自动恢复用户上次选择的主题。用户确认在两个布局组件中统一内置本地持久化能力，且 `persistTheme` 默认为 `true`。

## 目标

1. 在共用 `useLayoutTheme` Hook 中新增 `persistTheme?: boolean`（默认 `true`）与 `themeStorageKey?: string`（默认 `EZ_THEME_SYNC_STORAGE_KEY`）：
   - `persistTheme={true}` 时，初始化阶段优先从 `localStorage` 恢复用户持久化的主题（优先级：`受控 themeConfig / theme` > `用户本次交互` > `本地持久化记录` > `defaultThemeConfig / defaultTheme` > `外层 AntdConfigProvider`）；
   - 用户执行非受控切换或重置时，自动落盘最新完整主题至 `localStorage`（受控拦截不写盘；半受控场景仅落盘非受控维度并保留既有持久化记录中的受控字段值）；
   - 运行期切换 `themeStorageKey` / `persistTheme` 时正确重载新通道缓存，避免旧通道状态跨通道覆盖；
   - `mode='system'` 持久化后随操作系统深浅色变化实时刷新 `resolvedDark` / `siderTheme`。
2. 在 `themeSync.ts` 与 `useLayoutThemeBroadcaster.ts` 中严格区分「用户持久化记录」与「瞬时 `iframe` 冷启动镜像（`persisted: false`）」：
   - `writeSyncedLayoutTheme` 始终按标准 6 字段清洗载荷，防止调用方多余字段污染存储；当 `options.persisted === false` 且 `storageKey` 已存在合法用户持久化记录时，绝不覆盖或降级已有用户偏好；
   - `readSyncedLayoutTheme` 继续返回精确 6 字段 `LayoutThemeSyncPayload`（100% 向后兼容）；`readPersistedLayoutTheme` 仅恢复非瞬时用户偏好，并在 `mode='system'` 时按实时 `detectSystemDarkMode()` 对齐 `resolvedDark` / `siderTheme`；
   - `useLayoutThemeBroadcaster` 改用 `lastObservedBroadcastRef` 比对通道与载荷，彻底兼容 React `<StrictMode>` 双重 effect 幂等重入。
3. 为 `AppLayoutProps` 与 `PortalLayoutProps` 对称开放 `persistTheme?: boolean`（默认 `true`），并在受控模式下将 `persistRecord` 置为 `false`；在 `example/pages/PortalPreviewPage/PortalPreviewPage.tsx` 显式传 `persistTheme={false}`。
4. 更新 `README.md`，补全持久化及边界回归测试，完成独立只读代码审查与全量构建验证。

## 范围

- `src/ThemeSwitcher/{types.ts, themeSync.ts, useLayoutTheme.ts, useLayoutThemeBroadcaster.ts, index.ts}`
- `src/AppLayout/AppLayout.tsx`
- `src/PortalLayout/{types.ts, PortalLayout.tsx}`
- `example/pages/PortalPreviewPage/PortalPreviewPage.tsx`
- `README.md`
- `src/AppLayout/AppLayout.theme.test.tsx`、`src/PortalLayout/PortalLayout.test.tsx`、`src/ThemeSwitcher/themeSync.test.tsx`

## 非目标

- 不改变受控 `themeConfig` / `useSyncedLayoutTheme`（方案 B）的既有行为与优先级。
- 不暴露内部 `useLayoutTheme` / `ThemeSwitcher` / `useLayoutThemeBroadcaster` / `readPersistedLayoutTheme` 到包根导出。

## 关键设计

1. **单一共享原子状态**：持久化读写与运行期通道切换水合集中在 `useLayoutTheme` 与 `themeSync.ts`，`AppLayout` 与 `PortalLayout` 行为 100% 对称。
2. **保护用户持久化优先不变量**：`writeSyncedLayoutTheme(..., { persisted: false })` 仅用于空缓存/损坏缓存/瞬时镜像的冷启动同步，绝不覆盖已存在的合法用户持久化偏好；同时同源子 `iframe` 仍通过 `postMessage` 握手与广播获得当前宿主实时主题。
3. **React `<StrictMode>` 与多通道隔离**：`useLayoutThemeBroadcaster` 以 `{ storageKey, payload }` 基线判断真实主题变更而非一次性布尔标志；`useLayoutTheme` 跟踪 `themeStorageKey` / `persistTheme` 变化同步重载状态。
4. **外层定制 Token 保留**：持久化恢复主色若与外层 `outerDerivedConfig.colorPrimary` 一致，不激活 `hasCustomPrimaryOverride`，继续保留外层独立定制的 `colorInfo` / `colorLink`。

## 验收标准

- [x] 非受控 `AppLayout` 与 `PortalLayout` 默认开启 `persistTheme={true}`：切换暗黑/主色/紧凑/圆角后重新挂载自动恢复上次主题；点击重置后重新挂载保持默认浅色；
- [x] `persistTheme={false}` 时既不从 `localStorage` 恢复也不覆盖已有用户持久化记录；
- [x] 受控 `themeConfig` / `theme` 优先级高于 `localStorage` 缓存，且在默认 `syncThemeToIframe={true}` 下不会将受控值覆盖写入既有用户持久化偏好；半受控交互不泄漏受控字段；
- [x] `PortalLayout` 未交互挂载写入的瞬时同步镜像不影响同域 `iframe` 冷启动读取，且不锁定未交互布局的外层 `AntdConfigProvider` 主题；
- [x] `<React.StrictMode>` 幂等、运行期切换 `themeStorageKey` 不跨通道污染、`mode='system'` 持久化后随系统明暗实时对齐；
- [x] `syncThemeToIframe={false}` 且 `persistTheme={true}` 时仍保留本地刷新持久化且不向 `iframe` 广播 `postMessage`；
- [x] 独立只读审查、全仓单测（29/29 文件，360/360 用例）、`npm run lint`、双 `tsc`、`npm run build`、`dist/index.d.ts` 边界核验与 LF 换行检查全部通过。

## 任务清单

### 分析

- [x] 梳理持久化优先级链、四象限组合与瞬时镜像防污染策略

### 实施

- [x] 更新 `src/ThemeSwitcher/{types.ts, themeSync.ts, useLayoutTheme.ts, useLayoutThemeBroadcaster.ts, index.ts}`
- [x] 在 `AppLayout`、`PortalLayout` 接入 `persistTheme`（默认 `true`），并在 `example` 沙箱传 `persistTheme={false}`
- [x] 更新 `README.md` 补充 `persistTheme` 说明

### 验证

- [x] 补全 `AppLayout`、`PortalLayout` 与 `themeSync` 持久化回归测试
- [x] 执行独立只读代码审查并闭环修复全部 11 项问题及对应回归测试
- [x] 运行全仓单测、`npm run lint`、双 `tsc --noEmit` 与 `npm run build`

### 收尾

- [x] 核查 `dist/index.d.ts` 与全文件 LF 换行符
- [x] 更新需求记录并归档为 `-done.md`

## 当前进度

- 已全部开发、独立审查闭环、回归测试与全量构建验证通过，并归档为 `-done.md`。

## 风险与阻塞

- 无阻断项。自动化测试基于 Vitest + jsdom 模拟，建议在 `dev:example` 中结合 F5 刷新实机体验非受控持久化恢复效果；工作区另含用户既有的 `package.json` 版本号改动（`0.4.1` -> `0.4.2`），已保持原样未还原。
