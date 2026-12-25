# 抽离共用 ThemeSwitcher 组件并统一 AdminLayout 与 PortalLayout 主题切换与配色

## 背景

`PortalLayout` 已升级为方案 C 全功能主题切换器（外露 5 主色点 + 明暗快切 + 原地向上展开高级面板 + 80px 收起态 Popover，且浅色外观与左侧菜单栏强联动），而 `AdminLayout` 仍使用旧版 `BulbOutlined + Switch` 且配色沿用 Ant Design 默认 `#001529` 暗蓝侧栏与旧阴影样式。用户要求：
1. 将 `AdminLayout` 的主题切换改为与 `PortalLayout` 一致，两者共用主题切换组件；
2. `ThemeSwitcher` / `useLayoutTheme` 作为内部专用模块，不暴露到包根运行时导出；
3. 将 `AdminLayout` 的整体配色（背景色、侧栏、Logo、菜单/子菜单、收起态弹层、顶部栏及滚动条）按 `PortalLayout` 统一。

## 目标

1. 抽离内部共用模块 `src/ThemeSwitcher/`：
   - `ThemeSwitcher`（组件与 CSS-in-JS 样式）；
   - `useLayoutTheme`（公共 Hook，统一封装受控/非受控 `themeConfig` 与旧版 `theme`/`defaultTheme` 兼容、`mode='system'` 监听、外层 `SeedToken` 回显防二次暗化漂移、浅色联动浅色侧栏、增量非受控写入保持未改维度动态继承、显式 `undefined` 防护及 `{ inherit: true }` 树稳定保活 `<AntdConfigProvider>` 包裹）；
   - `getLayoutPalette`（`palette.ts`，以 `PortalLayout` 视觉配色为唯一事实源，统一亮/暗侧栏、菜单、弹层、顶部栏及滚动条颜色）。
2. 重构 `PortalLayout` 直接复用 `src/ThemeSwitcher/`，移除冗余 `src/PortalLayout/ThemeSwitcher/` 与重复逻辑。
3. 升级 `AdminLayout` 复用 `useLayoutTheme`、`ThemeSwitcher` 与 `getLayoutPalette`：
   - 展开态（256px）底部展示方案 C 快捷条与原地向上展开高级面板，收起态（80px）展示主色徽章按钮与右侧 Popover；
   - 浅色外观下左侧菜单栏同步为浅色，暗黑外观下同步为暗色；
   - iframe 嵌入场景（`window.parent !== window`）在最外层直接返回 `children`，不挂载多余 Hook 与内部 `ConfigProvider`；
   - 新增与 `PortalLayout` 一致的可选 Props（`theme` / `defaultTheme` / `onThemeChange` / `themeConfig` / `defaultThemeConfig` / `onThemeConfigChange` / `applyThemeToProvider` / `showThemeSwitch` / `themeColorPresets` / `themeRadiusOptions` / `allowCustomPrimaryColor` / `themeSwitchTitle`）。
4. 收口包根导出：`ThemeSwitcher`、`useLayoutTheme`、`PortalThemeSwitcher` 及内部常量保持内部专用，仅在 `src/index.ts` 保留受控 Props 所需的纯 TypeScript 类型导出。
5. 联调 `example/App/App.tsx` 与 `example/pages/AdminLayoutPage/AdminLayoutPage.tsx`，使 `AdminLayout` 外壳与全站 `AntdConfigProvider` 实时双向联动。

## 范围

- 新增内部共用模块：`src/ThemeSwitcher/{index.ts, types.ts, constants.ts, palette.ts, ThemeSwitcher.tsx, ThemeSwitcher.styles.ts, useLayoutTheme.ts, ThemeSwitcher.test.tsx}`。
- 删除重复实现：`src/PortalLayout/ThemeSwitcher/` 目录整体移除。
- 更新 `PortalLayout`：`src/PortalLayout/{PortalLayout.tsx, PortalLayout.styles.ts, SiderMenu/SiderMenu.styles.ts, constants.ts, types.ts, index.ts, PortalLayout.test.tsx}`。
- 更新 `AdminLayout`：`src/AdminLayout/{AdminLayout.tsx, AdminLayout.styles.ts, index.ts, SiderMenu/SiderMenu.tsx, SiderMenu/SiderMenu.styles.ts, AdminLayout.test.tsx, AdminLayout.theme.test.tsx}`。
- 收口包根导出：`src/index.ts`。
- 联调示例应用：`example/App/App.tsx`、`example/pages/AdminLayoutPage/AdminLayoutPage.tsx`。

## 非目标

- 不改变 `AdminLayout` 移动端底部 `MobileTabBar` 的导航结构与交互逻辑。
- 不将内部主题切换组件、内部 Hook 或内部调色板作为公开运行时 API 暴露至包根。

## 关键设计

1. **内部单一事实源**：`ThemeSwitcher`、`useLayoutTheme` 与 `getLayoutPalette` 统一沉淀于 `src/ThemeSwitcher/`，仅由 `AdminLayout` 与 `PortalLayout` 内部消费；包根仅导出受控 Props 所需的纯 TS 类型（`LayoutTheme` / `LayoutThemeMode` / `LayoutThemeColorPreset` / `LayoutThemeConfig` 及 `PortalTheme*`）。
2. **配色完全统一**：通过 `getLayoutPalette(token, isDark)` 统一两套布局的暗色侧栏底色（`mixColors(colorBgContainer, '#0b1120', 0.45)` / `#0f1629`）、侧栏内嵌面板（`#151f35` 融合色）、透明菜单与子菜单（消除 Antd `#001529` 与 `#000c17` 断层）、浅色侧栏（`colorBgContainer` + 1px `inset` 分割线）、Logo 渐变、收起态子菜单弹层、顶部栏边框/柔和阴影及滚动条色板。
3. **跨明暗对比度与动态继承**：
   - `ThemeSwitcher.styles.ts` 非暗黑分支始终与侧栏容器同源消费 `token`（含 `var(--ez-theme-switcher-panel-bg, ${elevatedSurfaceBg})`），暗黑分支携带 `.portal_theme_switcher--dark` 修饰符与 `#151f35` / `#233153` fallback，确保 `applyThemeToProvider={false}` 任意明暗组合均清晰可读。
   - `useLayoutTheme` 仅落库本次发生变更的非受控字段（未修改的维度继续跟随外层 `ConfigProvider` 动态变化），并对 `patch` 中显式 `undefined` 字段做空值合并防护。
4. **树稳定与 iframe 零副作用**：`AdminLayout` 顶层先执行 `window.parent !== window` 守卫（直接返回 `children`），非 iframe 场景才进入 `AdminLayoutWithTheme`（`useLayoutTheme` + 恒定 `{ inherit: true }` 的 `<AntdConfigProvider>`），既避免嵌入 iframe 时覆盖子页面主题，又确保切换主题绝不卸载业务子组件。

## 验收标准

- [x] `src/ThemeSwitcher/` 成为 `AdminLayout` 与 `PortalLayout` 内部共用的唯一主题切换组件、主题状态 Hook 与布局调色板实现；
- [x] `ThemeSwitcher` / `useLayoutTheme` / `PortalThemeSwitcher` 不出现在包根 `src/index.ts` 与 `dist/index.d.ts` 运行时导出中；
- [x] `AdminLayout` 展开态（256px）与收起态（80px）主题切换体验、视觉及配色（背景色、侧栏、菜单/子菜单、弹层、顶部栏、Logo）与 `PortalLayout` 完全统一，且浅色外观下左侧菜单栏同步为浅色；
- [x] 切换主题时 `AdminLayout` 与 `PortalLayout` 子内容状态不卸载重建，iframe 嵌入不挂载壳层或覆盖主题，外层 `ConfigProvider` 主题默认透明继承；
- [x] 独立只读代码审查发现的全部 6 项问题闭环修复并补全回归用例；
- [x] 全仓单测、`npm run lint`、`tsc`（含 `example`）与 `npm run build`（含 `vite-plugin-dts`）全部通过，所有修改文件均为 LF 换行符。

## 任务清单

### 分析

- [x] 核查 `AdminLayout` 源码、样式、现有测试及 `PortalLayout` 抽离边界
- [x] 逐项比对 `AdminLayout` 与 `PortalLayout` 全部背景与配色差异

### 实施

- [x] 创建内部共用 `src/ThemeSwitcher/`（组件、样式、常量、类型、`useLayoutTheme`、`getLayoutPalette` 与单测）
- [x] 重构 `PortalLayout` 复用 `src/ThemeSwitcher/` 并移除重复子目录
- [x] 改造 `AdminLayout` 及 `AdminLayout/SiderMenu` 复用 `ThemeSwitcher`、`useLayoutTheme` 与统一调色板
- [x] 收口 `src/index.ts`、`src/AdminLayout/index.ts` 与 `src/PortalLayout/index.ts` 导出边界，并完成 `example/` 双向联调

### 验证

- [x] 执行独立只读代码审查并修复全部 6 项发现（3 High / 2 Medium / 1 Low）
- [x] 补全 `ThemeSwitcher.test.tsx`、`AdminLayout.test.tsx`、`AdminLayout.theme.test.tsx` 与 `PortalLayout.test.tsx` 回归用例
- [x] 通过全仓单测（28/28 测试文件、318/318 用例）、`npm run lint`、双 `tsc --noEmit` 与 `npm run build`

### 收尾

- [x] 检查 `dist/index.d.ts` 导出边界与全文件 LF 换行符（0 处 CRLF）
- [x] 更新需求记录并归档为 `-done.md`

## 当前进度

- **已完成**：全部开发、配色统一、导出收口、独立审查修复、回归测试与全量构建验证均已通过：
  - `npm test -- --run`：`28 passed (28)` 测试文件 / `318 passed (318)` 测试用例全部通过；
  - `npm run lint`、`npx tsc --noEmit`、`npx tsc -p example/tsconfig.json --noEmit` 全部 0 错误；
  - `npm run build`（含 `vite-plugin-dts` 生成 `.d.ts`）构建通过，已核验 `dist/index.d.ts` 未泄漏内部组件与 Hook；
  - 所有变更文件均为 LF 换行符。

## 风险与阻塞

- 无遗留阻塞项。自动化测试运行于 Vitest + jsdom 环境，建议在 `dev:example` 中切换 `AdminLayout` 与 `PortalLayout` 外壳实机目视确认亮/暗色、主色切换与收起态悬浮弹层的视觉一致性。
