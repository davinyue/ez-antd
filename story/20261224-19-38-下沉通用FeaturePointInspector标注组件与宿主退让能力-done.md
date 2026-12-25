# 下沉通用 FeaturePointInspector 标注组件与宿主协同退让能力

## 背景

`easy-auth-fe` 已完成功能点可视化标注工具条、角色视角搜索、右侧/底部配置抽屉与本页清单审计的打磨；为支持所有 `auth-client` 业务子系统零复制接入，并兼容 `ez-portal-platform` 门户宿主托管模式，需将整套 UI 与标准 `adapter` 能力以 `@ant-design/cssinjs` 下沉到 `ez-react-antd` 统一导出。

## 目标

- 在 `FeaturePointInspectContext` 暴露 `hostConnected: boolean`，门户宿主接管时本地标注器自动隐身退让，避免双工具条冲突。
- 在 `src/FeaturePointInspector/` 以 `createEzStyle` + `useEzAppFeedback` + `useResponsive` 实现完整三端（桌面/平板/手机）响应式的 `<FeaturePointInspector />` 通用组件，不依赖 `ez-saga` 或特定业务 CSS 变量。
- 提供开箱即用的 `createEasyAuthClientInspectorAdapter`，默认对接 `easy-auth-client-spring-boot-starter` 的 `/featurePointInspect/**` 接口，并复用 `ConfigProvider` 提供的 `request` / `responseIsSuccess`。
- 补充完整 Vitest 单测与 README 文档，保证 `type-check`、`test`、`lint`、`build` 全量通过。

## 范围

- `src/FeaturePointInspect/`（`types.ts`、`FeaturePointInspectContext.tsx`、`FeaturePointInspect.test.tsx`）
- `src/FeaturePointInspector/`（组件主文件、样式、子组件 `FloatingToolbar/`、`FloatingToolbar/RolePreviewPicker/`、`InspectConfigDrawer/`、`RouteAuditPopover/`、`routeMatcher.ts`、`adapters.ts`、`types.ts`、`FeaturePointInspector.test.tsx`）
- `src/index.ts`、`README.md`

## 非目标

- 不引入任何新的第三方依赖（全部基于现有 `antd`、`@ant-design/cssinjs`、`@ant-design/icons`、`react-router`）。
- 不破坏现有 `FeaturePointInspect` 探针协议与组件 API 兼容性。

## 关键设计

1. **门户宿主协同**：`FeaturePointInspectContext` 收到合法 `FeaturePointInspectHostMessage` 后将 `hostConnected` 置为 `true`（仅在探针被禁用时重置为 `false`）；`<FeaturePointInspector hideWhenHostConnected />` 默认在 `hostConnected === true` 时返回 `null`。
2. **全量 `@ant-design/cssinjs` 主题适配**：所有样式使用 `createEzStyle` 消费 Ant Design 6 `token`、`isDark`、`withAlpha`、`mixColors`（Portal 弹层同步挂载 `hashId`），彻底脱离 `--ea-*` 变量，自动兼容亮暗主题、自定义主色与紧凑密度。
3. **无状态库耦合的 Adapter 抽象**：支持传入自定义 `adapter`（如 `easy-auth-fe` 传入基于 `ez-saga` 的适配器），未传时自动基于 `useConfig().request` 创建 `createEasyAuthClientInspectorAdapter` 对接 `/featurePointInspect/**`。

## 验收标准

- [x] `FeaturePointInspectContext.hostConnected` 行为与单测通过。
- [x] `FeaturePointInspector` 完整保留桌面/平板/手机三端响应式、收起按钮自由拖动与位置记忆、可搜索角色选择器、配置抽屉、本页清单 Diff 与避让布局。
- [x] `npm run type-check`、`npm test -- --run`、`npm run build`（含 `eslint`、`tsc`、`vite build`）全部通过，所有文件均为 LF 换行。

## 任务清单

### 分析

- [x] 核查 `ez-react-antd` 打包配置、`createEzStyle`、`useEzAppFeedback`、`EzAntdConfig.request` 与 `hostConnected` 切入点

### 实施

- [x] 扩展 `FeaturePointInspectContext` 暴露 `hostConnected`（含动态禁用时清理 `hostWindowRef` / `hostOriginRef`）
- [x] 实现 `src/FeaturePointInspector/` 全套组件、样式（`@ant-design/cssinjs` + `@supports` 渐进增强 + 移动端 `RolePreviewPicker` Portal）、适配器、`src/index.ts` 导出与 `README.md` 说明
- [x] 修复独立评审检出的全部 P0/P1/P2 问题（`@supports` 替换裸数组 `maxHeight`、手机端角色弹层 `createPortal`、`ownedInspectRef` 防误杀宿主会话、宿主接管作废在途异步回调、变更失败降级与抽屉切目标 `resetFields()`、刷新目录保留当前预览角色、切账号清理 `fetchedCapabilities`）

### 验证

- [x] 补充 Vitest 单测并运行 `type-check`、`test`（33 文件 / 422 用例全通过）、`build`（`eslint` + `tsc` + `vite build` 全通过）
- [x] 配合 `easy-auth-fe` 联调、独立评审及 Chrome 桌面/移动端实机验收确认无回归

### 收尾

- [x] 核查 LF 换行（0 CRLF）与 `git status`
- [x] 更新进度并归档为 `-done.md`

## 当前进度

已完成全部开发、独立代码评审修复、自动化测试构建及 Chrome 桌面与移动端实机验收，归档收尾。

## 风险与阻塞

- 无阻塞；后续正式发布时需发布新版本 `ez-react-antd` 供业务子系统升级。
