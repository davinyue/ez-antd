# 修复 AppLayout 移动端顶栏行高偏移与扩展区焦点裁切

## 背景

在移动端（`isMobile`）下，`AppLayout` 顶栏高度收紧为 `56px`，但仍继承 Ant Design `Layout.Header` 默认的 `line-height: 64px`；同时 `HeaderMenu` 中的 `.app_layout_header_extra` 为块级容器且缺少垂直居中，导致自定义扩展按钮（如工作范围切换器）向上偏移且焦点描边贴近视口顶部、右侧描边被 `.app_layout_header_menu` 的 `overflow: hidden` 轻微裁切。

## 目标

1. 使 `AppLayout` 移动端顶栏内自定义 `headerExtra` 元素严格垂直居中，不再因继承 `64px` 行高而向上偏移。
2. 为 `.app_layout_header_menu` 预留合理水平内边距与满高容器，避免焦点外框被 `overflow: hidden` 裁切。

## 范围

- `src/AppLayout/AppLayout.styles.ts`
- `src/AppLayout/HeaderMenu/HeaderMenu.styles.ts`
- `src/AppLayout/AppLayout.theme.test.tsx`

## 非目标

- 不改变 `AppLayout` 与 `HeaderMenu` 组件 Props 与 DOM 结构。

## 关键设计

- `HeaderMenu.styles.ts`：为 `.app_layout_header_extra` 增加 `display: 'flex'`、`alignItems: 'center'`、`lineHeight: 'normal'`。
- `AppLayout.styles.ts`（`&.app_layout_mobile`）：
  - `.app_layout_container_header_normal` 增加 `lineHeight: '56px'`。
  - `.app_layout_header_menu` 增加 `height: '100%'` 与 `padding: '0 2px'`、`boxSizing: 'border-box'`。

## 验收标准

1. 移动端 `56px` 顶栏内 `headerExtra` 垂直居中，焦点外框上下左右无裁切。
2. `npx vitest run src/AppLayout`、`npx tsc -p example/tsconfig.json --noEmit`、`npm run build` 全部通过。

## 任务清单

### 分析

- [x] 通过 Chrome 计算样式定位 `line-height: 64px` 与 `overflow: hidden` 裁切根因

### 实施

- [x] 更新 `HeaderMenu.styles.ts` 与 `AppLayout.styles.ts` 顶栏居中与留白样式
- [x] 在 `AppLayout.theme.test.tsx` 补充移动端顶栏行高与扩展区对齐断言

### 验证

- [x] 执行 `vitest`、`tsc`（含 `example`）与 `npm run build`

### 收尾

- [x] 更新进度并重命名为 `-done.md`

## 当前进度

已全部完成并验证通过：
- Chrome 移动端（`390×844`）实测：`Header` 行高 `56px`，工作范围按钮（高 `34px`）严格垂直居中（`top: 10.5px, bottom: 44.5px`）并与右侧头像水平中心对齐，焦点外框无裁切。
- `npx vitest run src/AppLayout`：6 个测试文件、85 条用例全部通过。
- `npx tsc -p example/tsconfig.json --noEmit`：0 errors。
- `npm run build`（含 `eslint src example`、`tsc`、`vite build`）：通过（3.87s）。
- `git diff --check`：通过，全部改动文件为 LF 换行。

## 风险与阻塞

- 无。
