# 升级依赖、强化 ESLint 过期 API 检查并清理废弃用法

## 背景

`ez-react-antd` 当前部分 `devDependencies` 落后于最新版本，且 `eslint.config.js` 中的 `@typescript-eslint/no-deprecated` 仅配置为 `'warn'` 且仅覆盖 `src/**/*.{ts,tsx}`，未覆盖 `example/**/*.{ts,tsx}`，也无法在构建阶段强制拦截新增过期 API 调用。

## 目标

1. 升级 `ez-react-antd` 兼容的依赖版本；存在 peerDependencies 或构建不兼容的版本保持原版本并记录原因。
2. 在 `eslint.config.js` 中将 `@typescript-eslint/no-deprecated` 提升为 `'error'` 并覆盖 `src/**/*.{ts,tsx}` 与 `example/**/*.{ts,tsx}`。
3. 清理 `src/` 与 `example/` 扫出的全部过期 API 调用，实现 `npm run lint` 0 error / 0 warning。
4. 升级组件库版本号至 `0.4.7`（同步更新 `package.json` 与 `README.md`），通过全量单测、类型检查与构建验证。

## 范围

- `package.json`
- `README.md`
- `eslint.config.js`
- `.storybook/storybook.lock`（Storybook 11 首次构建自动生成）
- `example/pages/` 下 8 个使用 `<Descriptions.Item>` 的示例页

## 非目标

- 不升级与 `typescript-eslint@8.77.0` 不兼容的 `typescript@7.1.2`（`typescript-eslint` 约束 `typescript >=4.8.4 <6.1.0`）。
- 不升级与 `antd@6.7.4` 不兼容的 `@ant-design/cssinjs@2.2.0`（`antd@6.7.4` 依赖 `~2.1.2`，升级 `2.2.0` 会安装双份实例导致 `Theme` 私有字段 `TS2322` 类型冲突与运行时 `StyleContext` 隔离，故锁定为 `~2.1.2` 保持单实例去重）。
- 不移除对下游仍需保持向后兼容的已标注 `@deprecated` 对外别名/降级兜底（如 `AdminLayout`、`onSubment`、`moreItem`、`rowSelection.onSelectAll` 透传、HTTP 剪贴板降级、Safari < 14 媒体查询降级）。

## 关键设计

- **依赖升级**：升级 18 项兼容 `devDependencies`（含 `antd 6.7.4`、`vite 8.4.5`、`@vitejs/plugin-react 6.4.0`、`eslint 10.17.0`、`typescript-eslint 8.77.0`、`jsdom 31.3.0`、`react-router 8.5.5`、`react-redux 9.3.2`、`react-window 2.5.7`、`globals 17.15.1`、`@types/react 19.3.4`、`@types/node 26.6.12`、`@testing-library/user-event 14.6.15` 及 Storybook 11.1.0 套件 5 项），跳过不兼容的 `typescript@7.1.2` 与 `@ant-design/cssinjs@2.2.0`。
- **ESLint 过期 API 检查**：在 `eslint.config.js` 扩展类型感知规则块覆盖 `['src/**/*.{ts,tsx}', 'example/**/*.{ts,tsx}']`，将 `'@typescript-eslint/no-deprecated'` 从 `'warn'` 提升为 `'error'`；同时补充 `no-restricted-syntax` 规则拦截 TypeScript `no-deprecated` 无法覆盖的隐式 JSX 废弃子组件（`Descriptions.Item`、`Tabs.TabPane`、`Collapse.Panel`、`Menu.Item/SubMenu`、`Steps.Step`、`Timeline.Item`、`Tree.TreeNode`）。
- **清理过期 API**：将 `example/pages/` 下 8 个文件（11 处）`<Descriptions.Item>` 全部迁移为 `<Descriptions items={[...]} />`；复核 `src/` 与 `example/` 其余代码无未处理的过期 API 或运行时废弃告警。
- **版本号更新**：同步更新 `package.json` 与 `README.md` 版本号从 `0.4.6` 至 `0.4.7`。

## 验收标准

1. 全部兼容依赖完成升级，无 peerDependencies 冲突与重复实例，不兼容项明确记录原因。
2. `eslint.config.js` 对 `src` 与 `example` 强制执行 `@typescript-eslint/no-deprecated: 'error'` 与废弃 JSX 子组件规则，且 `npm run lint` 0 error / 0 warning。
3. `npx vitest run`、`npx tsc -p example/tsconfig.json --noEmit`、`npm run build`、`npm run build-storybook` 全部通过。
4. `package.json` 与 `README.md` 版本号更新为 `0.4.7`，改动文件均为 LF 换行。

## 任务清单

### 分析

- [x] 排查 `npm outdated`、peerDependencies 兼容性与现有 ESLint 配置

### 实施

- [x] 升级 18 项兼容依赖，保留 `typescript@^6.0.3` 与 `@ant-design/cssinjs@~2.1.2`
- [x] 配置 `eslint.config.js` 强制检查 `src` 与 `example` 的过期 API 及废弃 JSX 子组件
- [x] 清理 `example/` 全部 8 个文件（11 处）`<Descriptions.Item>` 过期用法
- [x] 更新 `package.json` 与 `README.md` 版本号至 `0.4.7`

### 验证

- [x] 执行 `npm run lint`、`npx vitest run`、`npx tsc -p example/tsconfig.json --noEmit`、`npm run build`、`npm run build-storybook` 与 `git diff --check`

### 收尾

- [x] 更新当前进度并重命名为 `-done.md`

## 当前进度

已全部完成并验证通过：
- `npm run lint`：通过（0 error / 0 warning）。
- `npx vitest run`：30 个测试文件、370 条用例全部通过。
- `npx tsc -p example/tsconfig.json --noEmit`：0 errors。
- `npm run build`（含 `npm run lint && tsc && vite build` 及 `.d.ts` 生成）：通过。
- `npm run build-storybook`（Storybook `11.1.0`）：通过（0 TypeScript errors）。
- `git diff --check`：通过，全部改动文件均为 LF 换行。

## 风险与阻塞

- `typescript@7.1.2`（`typescript-eslint` 要求 `< 6.1.0`）与 `@ant-design/cssinjs@2.2.0`（`antd@6.7.4` 依赖 `~2.1.2`）暂不兼容，待上游放宽约束后再跟进升级。
