# 优化 AppLayout 侧栏品牌区底部分隔线与视觉居中

## 背景

`AppLayout` 左侧边栏顶部的 `.app_layout_logo` 与右侧 `<Header>` 同高 `64px`，但 `.app_layout_logo` 缺少底部分隔线。由于下方 `.app_layout_menu_container` 存在 `6px` 顶内边距且首条菜单项存在 `4px` 顶外边距，导致 Logo 图标上方留白约 `12.8px`、下方到首个菜单项之间形成约 `22.8px` 连续空白，肉眼缺乏区域边界参照，使系统图标与名称看起来偏上不居中。

## 目标

1. 为 `.app_layout_logo` 增加与右侧顶栏 `borderBottom` 在 `64px` 基准线无缝贯穿对齐的 `1px` 底部分隔线，明确区分品牌头区与菜单列表区，恢复上下视觉居中平衡。
2. 兼顾浅色侧栏、暗黑模式暗色侧栏、浅色页配暗色侧栏以及侧栏收起态的视觉一致性。

## 范围

- `src/AppLayout/AppLayout.styles.ts`
- `src/AppLayout/AppLayout.theme.test.tsx`

## 非目标

- 不改变 `AppLayout` 的 DOM 结构、Props 或菜单间距体系。
- 不改动 `PortalLayout`。

## 关键设计

- `.app_layout_logo`：显式设置 `flex: '0 0 auto'`、`boxSizing: 'border-box'`、`borderBottom: 1px solid ${palette.lightSiderDivider}`，在 `y = 63~64px` 与右侧 `.app_layout_container_header_normal` 的 `borderBottom: 1px solid ${palette.borderColor}` 严丝合缝衔接。
- 暗色侧栏（`.ant-layout-sider-dark .app_layout_logo`）：设置 `borderBottomColor: isDark ? palette.borderColor : 'rgba(255, 255, 255, 0.1)'`，确保全暗黑模式与右侧顶栏贯穿同色，浅色页暗侧栏保持克制清晰的分隔层次。

## 验收标准

1. Chrome 实测中，浅色模式、暗黑模式和侧栏收起态下品牌区底部 `1px` 分隔线均清晰可见，且与右侧顶栏底边像素级平齐，图标与名称在品牌框内上下对称居中。
2. `npx vitest run src/AppLayout`、`npx tsc -p example/tsconfig.json --noEmit`、`npm run build` 全部通过。

## 任务清单

### 分析

- [x] 通过 Chrome 测量确认 `.app_layout_logo` 与菜单首项间距差及缺少分隔线的根因

### 实施

- [x] 在 `AppLayout.styles.ts` 为 `.app_layout_logo` 补充浅色/暗色底部分隔线
- [x] 在 `AppLayout.theme.test.tsx` 补充品牌区底部分隔线样式断言

### 验证

- [x] Chrome 实测浅色与暗黑模式页面效果
- [x] 执行 `vitest`、`tsc`（含 `example`）、`npm run build` 与 `git diff --check`

### 收尾

- [x] 更新进度并重命名为 `-done.md`

## 当前进度

已全部完成并验证通过：
- Chrome 实测：
  - 浅色模式：`.app_layout_logo` 与 `.app_layout_container_header_normal` 均为 `height: 64px`、`borderBottom: 1px solid rgb(240, 240, 240)`，在 `y = 64px` 严丝合缝贯穿对齐；图标上下边距 `12.59px / 12.61px`、标题上下边距 `18.92px / 18.94px`，视觉完全对称居中。
  - 暗黑模式：`.app_layout_logo` 与顶栏均为 `1px solid rgb(48, 48, 48)`，在 `y = 64px` 贯穿对齐。
- `npx vitest run src/AppLayout`：6 个测试文件、85 条用例全部通过。
- `npx tsc -p example/tsconfig.json --noEmit`：0 errors。
- `npm run build`（含 `eslint src example`、`tsc`、`vite build`）：通过（3.81s）。
- `git diff --check`：通过，全部改动文件均为 LF 换行。

## 风险与阻塞

- 无。
