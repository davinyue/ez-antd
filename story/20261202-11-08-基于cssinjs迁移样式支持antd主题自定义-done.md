# 基于 @ant-design/cssinjs 迁移样式以全面支持 Ant Design v6 主题自定义

## 背景

`ez-react-antd` 以 Ant Design v6 作为基础组件库，但原有 26 个 `.less` 样式文件与部分 TSX 内联样式中存在 475 处硬编码色值、112 处硬编码 `.ant-*` 覆写与 140 处 `!important`，且存在直接调用 `message.*` / `Modal.confirm` 静态方法以及 `IconSelect`（`react-select`）未接入 Design Token 的情况。宿主应用通过 Ant Design `<ConfigProvider theme={...}>` 修改品牌色、圆角、暗黑算法（`darkAlgorithm`）、紧凑算法（`compactAlgorithm`）、局部嵌套主题或自定义 `prefixCls` 时，组件无法正确响应。

## 目标

采用 **方案 B（全量迁移至 `@ant-design/cssinjs`）**，将 `ez-react-antd` 的样式层全面重构为与 Ant Design v6 同源的 CSS-in-JS 体系，使整个组件库开箱支持：
1. Seed / Map / Alias Token 自定义（`colorPrimary`、`borderRadius`、`fontSize`、`controlHeight`、语义色与预设色阶等）；
2. `darkAlgorithm`（暗黑模式）、`compactAlgorithm`（紧凑模式）及组合算法；
3. 局部嵌套 `<ConfigProvider theme={...}>` 的主题样式作用域隔离（不同主题互不覆盖）；
4. 动态 `prefixCls` 与 `iconPrefixCls`；
5. `<App>` 上下文感知的 `message` / `Modal.confirm` 动态主题（未包 `<App>` 时平滑降级兼容存量项目）；
6. 保留既有组件语义类名、API 与 `./style.css` 导出路径的向后兼容。

## 范围

- 新增 `src/theme/` CSS-in-JS 主题底座：`createEzStyle`、`useEzToken`、`colorUtils`、`hashUtils`、`useEzAppFeedback`。
- 将全部 26 个 `.less` 文件迁移为基于 `createEzStyle` 与 `GlobalToken` 的 25 个 `.styles.ts`，并移除原有全部 `.less` 文件。
- 改造内联硬编码色值（`ErrorNotification`、`AdminLayout`、`PortalLayout`、`RemoteTableSelect`、`RemoteModalSelect`）。
- 改造静态反馈 API 调用（`TableActions`、`PortalLayout`、`DrawerRemoteTableSelect`、`RemoteTableSelect`、`RemoteModalSelect`）。
- 将 `IconSelect`（`react-select`）接入 Ant Design Design Token。
- 更新 `package.json`（声明 `@ant-design/cssinjs` peer/dev 依赖）、`vite.config.ts`（外部化 `@ant-design/cssinjs` 并保持 `dist/index.css` 兼容占位生成）与 `src/index.ts`（导出主题工具）。
- 更新 `example/App/App.tsx` 与 `.storybook/preview.tsx` 支持主题实时切换演示。
- 补充主题自定义专项单元测试，完成独立代码审查、审查问题修复与全量构建验证。

## 非目标

- 不更改组件对外业务 Props 语义（保留 `PortalLayout` 的 `PORTAL_THEME` / `theme` / `onThemeChange` 与 `AdminLayout` 侧栏切换 API）。
- 不强制耦合 `ez-react-antd` 的 `ConfigProvider` 与 `antd` 的 `ConfigProvider`，两者保持职责正交。
- 不做与主题无关的业务逻辑重构。

## 关键设计

1. **同源引擎零重依赖**：复用 Ant Design v6 同源的 `@ant-design/cssinjs`（`useStyleRegister`、`Keyframes`、`StyleContext`）与 `antd.theme.useToken()`、`antd.ConfigProvider.ConfigContext`，将 `@ant-design/cssinjs` 设为 Vite `external` 以与宿主共享单例缓存与 `StyleProvider`。
2. **SSR 确定性作用域隔离**：由于 Ant Design v6 同一版本下不同 `theme.token` 共享相同 `hashId`，`createEzStyle` 基于 `token._tokenKey`（回退为衍生 Token 签名）+ `antPrefixCls` + `iconPrefixCls`（刻意不纳入进程自增 `theme.id`）生成确定性短作用域类名 `ez-css-<hash>` 并传入 `useStyleRegister`，确保同主题全局复用一份 `<style>`、嵌套多主题彻底隔离、SSR 与客户端水合类名完全一致。
3. **动态前缀支持**：所有样式规则及 `SearchBar` / `RemoteTable` / `PortalLayout/SiderMenu` / `IconShow` 的运行时前缀均由 `getPrefixCls` / `iconPrefixCls` 动态生成。
4. **弹层作用域透传**：对挂载至 `document.body` 的弹层（`Select` popup、`Menu` popup、`Dropdown`、`Drawer`、`Modal`、`FilterPopoverPanel`、`MobileFilterDrawer`、`MobileActionSheet`）透传 `hashId`，并统一使用显式后代选择器避免 BEM 子元素失配。
5. **Class 组件兼容**：沿用仓库既有“外层薄函数组件消费 Context + 内层 Class 组件实现”模式接入 `useStyle` 与 `useEzAppFeedback`，并为 `Loading`、`Drawer`、`RemoteTree` 补齐 `React.forwardRef` 透传与 `LoadingProp.loading` 可选兼容。
6. **静态反馈平滑降级**：`useEzAppFeedback` 优先使用 `App.useApp()`，宿主未包裹 `<App>` 时自动回退静态 `message` / `Modal` / `notification`。
7. **`./style.css` 兼容**：通过 Vite 插件 `emitCompatStyleCss` 输出轻量注释占位 `dist/index.css`，确保已有项目 `import 'ez-react-antd/style.css'` 不报错。

## 验收标准

- [x] 全部 26 个 `.less` 文件完成向 CSS-in-JS 迁移且无硬编码主色/浅色假设残留；
- [x] 修改 `colorPrimary`、`borderRadius`、`darkAlgorithm`、`compactAlgorithm`、嵌套多主题、自定义 `prefixCls` 均在测试与示例中正确生效；
- [x] 全部单元测试（27 个测试文件 / 286 个用例，含 `ThemeCustomization.test.tsx` 与 `AdminLayout.theme.test.tsx`）100% 通过；
- [x] `npm run lint`、`npm run type-check`、`npm run build` 全部 0 错误通过，且 `dist/index.css` 正常生成、`@ant-design/cssinjs` 保持 external；
- [x] 独立代码审查发现的 8 项问题（含 4 处 Critical BEM 选择器、SSR `theme.id`、固定列 hover 透字、`forwardRef`/`loading?` 兼容、`Drawer` 顺序竞争、测试断言精度等）全部修复并回归通过。

## 任务清单

### 分析

- [x] 摸排全部 26 个 `.less` 文件、组件形态（Class/函数）、弹层挂载、静态调用与测试断言
- [x] 核实 `antd@6.7.2` 与 `@ant-design/cssinjs@2.1.2` 的 Token 与作用域隔离机制

### 实施

- [x] 搭建 `src/theme/` CSS-in-JS 主题底座，更新 `package.json`、`vite.config.ts` 与 `src/index.ts`
- [x] 迁移 `PortalLayout` 与 `AdminLayout` 全部样式至 CSS-in-JS 并协调全局暗黑与侧栏风格
- [x] 迁移 `SearchBar` 与 `TableActions` 全部样式及静态反馈调用至 CSS-in-JS
- [x] 迁移 `RemoteTable`、`RemoteTree`、`RemoteModalSelect`、`RemoteTableSelect`、`DrawerRemoteTableSelect`、`Drawer`、`IconSelect`、`Loading`、`ErrorNotification`
- [x] 更新 `example/App/App.tsx` 与 `.storybook/preview.tsx` 增加主题切换支持

### 验证

- [x] 补充主题自定义专项单元测试（Token、暗黑、紧凑、嵌套多主题、自定义 `prefixCls`、SSR 确定性、弹层真实 DOM 命中、`<App>` 降级）
- [x] 运行全量单元测试、`npm run lint`、`npm run type-check`、`npm run build`
- [x] 执行独立只读代码审查并修复全部实质性问题后回归验证

### 收尾

- [x] 检查全量 `git status`、换行符（0 CRLF）并确认无残留 `.less`
- [x] 更新本需求文档进度并重命名为 `-done.md`

## 当前进度

- 已全部完成并通过验收：`npm test -- --run`（27 files / 286 tests passed）、`npm run build`（eslint + tsc + vite build + dts 均 0 错误）。

## 风险与阻塞

- `PortalLayout` 的 `iframe` 跨文档子应用无法自动继承父窗口 React Context；如后续业务门户需一键同步跨域子应用换肤，需在门户层另行约定跨窗口主题同步协议（`example` 已演示同源 `localStorage` 同步方式）。
- 单元测试运行于 `jsdom` 环境，虽已通过 `getComputedStyle` 验证各组件及 Portal 弹层真实样式命中，仍建议在真实浏览器中通过 `npm run dev:example` 人工走查一次暗黑/紧凑/主色切换的最终视觉观感。
