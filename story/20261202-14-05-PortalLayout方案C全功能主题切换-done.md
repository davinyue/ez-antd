# PortalLayout 升级全功能主题切换器（方案 C：外露主色点 + 原地向上展开）

## 背景

`PortalLayout` 原侧边栏底部的主题切换仅支持简单的亮/暗开关。在组件库全面基于 `@ant-design/cssinjs` 支持 Ant Design v6 主题自定义后，需要将其升级为高颜值且功能全面的主题切换器。经 4 套可视化交互方案对比后，用户确认采用 **方案 C（外露主色点 + 明暗快切 + 原地向上展开高级面板）**，并明确要求：**浅色外观时左侧菜单栏必须同步切换为浅色，不能继续保持暗色**。

## 目标

1. 拆分实现独立子组件 `PortalThemeSwitcher`（`src/PortalLayout/ThemeSwitcher/`）：
   - **展开态**：底部单行紧凑快捷条（一键明暗快切 + 5 个外露主色点零弹窗直切 + 向上展开箭头），点击展开箭头在侧栏内原地平滑向上浮出不透明高级面板（外观模式浅色/暗黑/系统、自定义颜色拾取与 >5 色全量色板、界面密度标准/紧凑、组件圆角 2/6/10px、一键重置），支持外部点击、点击主区 `iframe` 与 `Escape`（归还焦点）自动收起。
   - **收起态（80px）**：底部居中展示主色呼吸光环徽章按钮，点击通过 Ant Design `Popover` 在右侧弹出完整主题面板（含主色预设、取色器与全部高级项）。
2. 在 `PortalLayout` 中提供受控/非受控 `PortalThemeConfig` 与命令式 `ref.setThemeConfig` / `ref.getThemeConfig`，并与 Ant Design `<ConfigProvider>` 实现零冲突自治联动：
   - **明暗与侧栏强一致**：浅色外观下左侧菜单栏同步为浅色（`.portal_layout_theme_light`），暗黑外观下同步为暗色（`.portal_layout_theme_dark`），`mode: 'system'` 实时响应操作系统配色变化；
   - **零卸载保活切换**：通过 `INHERIT_ONLY_THEME = { inherit: true }` 保持内部 `AntdConfigProvider` 树层级恒定，切换任意主题维度绝不卸载重挂已打开页签与 `iframe`；
   - **不覆盖外层主题与防二次暗化**：未显式配置且用户未操作前完全透明继承外层 `ConfigProvider`，优先读取外层原始 `SeedToken` 避免 `darkAlgorithm` 二次暗化色漂移，并完整兼容旧版 `theme` / `defaultTheme` / `onThemeChange` / `ref.setTheme`。
3. 联调 `example` 门户外壳与独立沙箱预览，实现外层主题与同源 `iframe` 同步且沙箱预览互不污染。

## 范围

- 新增子组件：`src/PortalLayout/ThemeSwitcher/{index.ts, ThemeSwitcher.tsx, ThemeSwitcher.styles.ts, ThemeSwitcher.test.tsx}`。
- 更新 `src/PortalLayout/{types.ts, constants.ts, PortalLayout.tsx, PortalLayout.styles.ts, index.ts, PortalLayout.test.tsx}` 与 `src/index.ts`。
- 更新 `example/App/App.tsx` 与 `example/pages/PortalPreviewPage/PortalPreviewPage.tsx`。

## 非目标

- 不改动 `AdminLayout` 的原有主题开关交互。
- 不内置跨域 `iframe` 通信协议（可通过 `onThemeConfigChange` 由业务门户自由实现）。

## 关键设计

1. **组件独立与样式隔离**：`PortalThemeSwitcher` 基于 `createEzStyle` 接入 `@ant-design/cssinjs`，所有 `--pts-*` 变量均附带 Ant Design Token fallback（可脱离 `PortalLayout` 独立渲染）；展开态浮层在浅色模式下采用不透明 `token.colorBgElevated` 表面，彻底避免浮于菜单上方时底字穿透；收起态 `Popover` 透传 `hashId`。
2. **交互细节打磨**：原生 `<input type="color">` 统一通过 7 位 HEX 归一化（支持 `#rgb`/`rgb()` 等价高亮）并加 80ms 尾沿节流；支持 `window.blur` 检测焦点切入 `iframe` 时自动收起面板；全量覆盖 `prefers-reduced-motion`。
3. **状态一致性**：同一 tick 连续调用 `setThemeConfig` 同步刷新 `resolvedThemeConfigRef` 避免 stale ref 丢状态；无实质变更的重复点击直接 no-op 不重复触发回调；受控被拦截点击不会副作用激活内部 Provider。

## 验收标准

- [x] `PortalThemeSwitcher` 完整实现方案 C 展开态与 80px 收起态 Popover 交互；
- [x] 浅色外观（含默认、`mode='light'`、`mode='system'` 浅色、`theme='light'`、`defaultTheme='light'`、外层暗黑+内层 `theme='light'`）下左侧菜单栏与页面均同步切换为浅色；
- [x] 切换主色、明暗、紧凑、圆角时，自定义页签 React state 与 `iframe` DOM 实例均不卸载重建；
- [x] 独立代码审查定位的 10 项问题（1 Critical / 3 High / 5 Medium / 1 Low）全部修复并补齐回归测试；
- [x] 全仓测试（28 个文件 / 302 个用例）、`npm run lint`、`tsc`（含 `example`）与 `npm run build` 全部通过。

## 任务清单

### 分析

- [x] 核查 `PortalLayout` 现有主题管理、样式层级与既有测试断言

### 实施

- [x] 扩展 `PortalLayout` 主题类型、常量与出口
- [x] 实现 `PortalLayout/ThemeSwitcher` 子组件（`ThemeSwitcher.tsx`、`ThemeSwitcher.styles.ts`、`index.ts`）
- [x] 集成 `ThemeSwitcher` 与自治/受控主题联动至 `PortalLayout.tsx`（含浅色联动浅色侧栏与树稳定保活）
- [x] 联调 `example/App/App.tsx` 与 `example/pages/PortalPreviewPage/PortalPreviewPage.tsx`

### 验证

- [x] 编写 `ThemeSwitcher.test.tsx`（8 个用例）并更新/扩充 `PortalLayout.test.tsx`（31 个用例）
- [x] 执行独立只读代码审查并修复全部 10 项审查问题及回归测试
- [x] 执行全仓单元测试（28 files / 302 tests）、`npm run lint`、`tsc`（含 `example`）与 `npm run build`

### 收尾

- [x] 检查 `git status` 与换行符（0 CRLF）
- [x] 更新需求记录并重命名为 `-done.md`

## 当前进度

- 已全部完成并通过验收：`npm test -- --run`（28 files / 302 tests passed）、`tsc -p example/tsconfig.json --noEmit`（0 error）、`npm run build`（eslint + tsc + vite build + dts 均 0 错误）。

## 风险与阻塞

- 单元测试运行于 `jsdom` 环境，建议在真实浏览器中通过 `cd ez-react-antd && npm run dev:example` 切换到 `PortalLayout` 外壳，实机目检浅色/暗黑/紧凑/主色切换与滚动菜单上方浮层的视觉层级与观感。
