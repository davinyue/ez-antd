# 重命名 AdminLayout 为 AppLayout 并保持历史兼容导出

## 背景

`AdminLayout` 与 `PortalLayout` 在组件库中实际承担“单应用/门户子应用壳层”与“多系统聚合门户壳层”的对偶职责。`Admin` 语义偏向后台管理角色，容易与 `PortalLayout` 定位混淆。经确认，将 `AdminLayout` 重命名为 `AppLayout`，同步将内部 `admin_*` 样式类名与变量统一为 `app_*`，同时在包根入口保留 `AdminLayout` / `AdminLayoutProp` 兼容别名以平滑兼容历史项目。

## 目标

1. 将组件目录 `src/AdminLayout/` 重命名为 `src/AppLayout/`，主组件与样式/测试/Storybook 文件同步重命名为 `AppLayout.tsx`、`AppLayout.styles.ts`、`AppLayout.test.tsx`、`AppLayout.theme.test.tsx`、`AppLayout.stories.tsx`。
2. Props 主类型升级为 `AppLayoutProps`（与 `PortalLayoutProps` 复数命名对齐），并保留 `@deprecated` 别名 `AdminLayoutProp = AppLayoutProps`。
3. 所有组件样式类名、CSS 自定义变量与 Keyframes 从 `admin_*` / `--admin-*` / `adminMobile*` 统一调整为 `app_*` / `--app-*` / `appMobile*`。
4. 包根入口 `src/index.ts` 同时导出 `AppLayout` 与兼容别名 `AdminLayout`（`AdminLayout === AppLayout`），以及 `AppLayoutProps` 与兼容别名 `AdminLayoutProp`（附 `@deprecated` JSDoc 提示）。
5. 同步更新 `src/ThemeSwitcher/` 注释、`example/` 示例应用（`AppLayoutPage` 及路由、菜单文案，并保留 `/layout/admin-layout` 兼容路由）与 `README.md`。
6. 补充向后兼容断言测试并通过全仓单测、lint、双 tsc 与生产构建（含 `.d.ts` 检查）。

## 范围

- `src/AdminLayout/` -> `src/AppLayout/`（含 `HeaderMenu`、`SiderMenu`、`MobileTabBar`、`MobileSubMenuSheet`、`constants.ts`、`index.ts`、全部单测与 Storybook）。
- `src/index.ts`、`src/ThemeSwitcher/` 注释。
- `example/pages/AdminLayoutPage/` -> `example/pages/AppLayoutPage/` 及 `example/App/App.tsx`、`example/pages/{OverviewPage,PortalLayoutPage,PortalPreviewPage}`、`example/context/ExampleDemoContext.tsx`。
- `README.md`。

## 非目标

- 不改变 `AppLayout` 既有功能行为、响应式断点、主题切换逻辑或移动端 `MobileTabBar` 交互。
- 不修改 `ez-portal-platform` 仓库代码。

## 关键设计

1. **双导出向后兼容**：在 `src/AppLayout/index.ts` 中导出 `export default AppLayout` 与 `/** @deprecated 请使用 AppLayout */ export const AdminLayout = AppLayout`，在 `src/index.ts` 导出 `export { default as AppLayout, AdminLayout } from './AppLayout'` 与 `export type { AppLayoutProps, AdminLayoutProp, ... } from './AppLayout'`，确保历史项目零改动升级且 IDE 自动提示迁移。
2. **类名彻底规范化**：因确认暂无下游项目覆写 `.admin_layout_*` / `.admin_sider_menu*` / `.admin_mobile_*` 样式，同步统一为 `app_layout_*` / `app_sider_menu*` / `app_mobile_*`、`--app-scrollbar-thumb*` 及 `appMobileSubMenu*`，保持全库命名一致性。
3. **示例路由兼容**：示例应用主路由更新为 `/layout/app-layout`，同时保留 `/layout/admin-layout` 路由指向 `AppLayoutPage`，兼容历史链接或门户持久化页签。

## 验收标准

- [x] `src/AppLayout/` 下全部组件、样式、Storybook 与测试完成重命名，`admin_` 类名与变量全部统一为 `app_`（全仓 0 处残留）；
- [x] `src/index.ts` 与生成的 `dist/index.d.ts` 同时导出 `AppLayout` / `AdminLayout` 与 `AppLayoutProps` / `AdminLayoutProp`，且运行时严格相等（`AdminLayout === AppLayout`）；
- [x] `example/` 与 `README.md` 同步更新为 `AppLayout`；
- [x] `npm test -- --run`、`npm run lint`、`npx tsc --noEmit`、`npx tsc -p example/tsconfig.json --noEmit` 与 `npm run build` 全部通过；所有变更文件为 LF 换行符。

## 任务清单

### 分析

- [x] 核查全仓 `AdminLayout` 与 `admin_*` 类名引用分布

### 实施

- [x] 将 `src/AdminLayout/` 重命名为 `src/AppLayout/` 并同步重命名内部组件、类型、类名、样式变量与 Storybook
- [x] 更新 `src/index.ts` 双导出（`AppLayout` + `@deprecated AdminLayout` / `AppLayoutProps` + `@deprecated AdminLayoutProp`）与 `src/ThemeSwitcher/` 注释
- [x] 同步更新 `example/` 演示应用（含清理移除顶栏弹窗后的未使用声明）与 `README.md`

### 验证

- [x] 补充 `AdminLayout === AppLayout` 与兼容渲染回归测试
- [x] 运行全仓单测（28/28 测试文件、318/318 用例）、`npm run lint`、双 `tsc --noEmit` 与 `npm run build`，核查 `dist/index.d.ts` 与 `dist/AppLayout/index.d.ts`

### 收尾

- [x] 校验全文件 LF 换行符（0 处 CRLF）与全仓 0 处 `admin_*` 样式残留
- [x] 更新需求记录并归档为 `-done.md`

## 当前进度

- **已完成**：全部重命名、双别名兼容导出、类名统一、示例与文档更新及全量构建验证均已通过：
  - `npm test -- --run`：`28 passed (28)` 测试文件 / `318 passed (318)` 用例通过（`src/AppLayout` 下 5 个测试文件全部通过）；
  - `npm run lint`、`npx tsc --noEmit`、`npx tsc -p example/tsconfig.json --noEmit` 全部 0 错误；
  - `npm run build`（含 `vite-plugin-dts`）构建通过，已核验 `dist/index.d.ts` 与 `dist/AppLayout/index.d.ts` 正确导出 `AppLayout` / `@deprecated AdminLayout` 及 `AppLayoutProps` / `@deprecated AdminLayoutProp`。

## 风险与阻塞

- 无遗留阻塞项。下游业务项目继续 `import { AdminLayout, type AdminLayoutProp } from 'ez-react-antd'` 无需修改代码，后续可按 IDE `@deprecated` 提示平滑切换至 `AppLayout` / `AppLayoutProps`。
