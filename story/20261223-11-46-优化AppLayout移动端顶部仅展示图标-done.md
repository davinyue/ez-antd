# 优化 AppLayout 移动端顶部仅展示图标

## 背景

在移动端小屏幕（`isMobile`，视口宽度 `< 768px`）下，`AppLayout` 顶部左侧 `.app_layout_mobile_brand` 同时展示应用图标和应用标题（`.app_layout_mobile_brand_txt`）。由于屏幕宽度有限，标题经常被截断为不完整文本；同时 `.app_layout_mobile_brand` 使用 `flex: 1 1 auto` 抢占空间，导致 `.app_layout_header_box` 与 `.app_layout_header_menu` 被压缩，右侧自定义 `headerExtra` 内容溢出并覆盖用户头像。

## 目标

1. 在 `AppLayout` 小屏模式（`isMobile`）下隐藏顶部应用标题文字，仅展示应用图标，并保留 `title` 与 `alt` 无障碍/提示语义。
2. 修复移动端顶栏 Flex 空间分配与溢出保护，确保 `headerExtra` 拥有充足空间且不再与右侧用户头像重叠。

## 范围

- `src/AppLayout/AppLayout.tsx`
- `src/AppLayout/AppLayout.styles.ts`
- `src/AppLayout/AppLayout.test.tsx`
- `src/AppLayout/AppLayout.theme.test.tsx`

## 非目标

- 不改动桌面端/平板端侧边栏 Logo 与标题展示逻辑。
- 不改动 `PortalLayout` 或 `MobileTabBar` 结构。
- 不改动 `AppLayout` 对外 Props 接口。

## 关键设计

- `AppLayout.tsx`：`isMobile` 分支仅渲染 `.app_layout_mobile_brand` 与 `.app_layout_mobile_brand_icon`，移除 `.app_layout_mobile_brand_txt`，为容器设置 `title={appName || undefined}`，为图标设置 `alt={appName || 'logo'}`。
- `AppLayout.styles.ts`（`&.app_layout_mobile`）：
  - `.app_layout_mobile_brand` 调整为 `flex: '0 0 auto'`，清理失效的 `.app_layout_mobile_brand_txt` 样式规则。
  - `.app_layout_header_box` 调整为 `flex: '1 1 auto'`、`minWidth: 0`。
  - `.app_layout_header_menu` 调整为 `flex: '1 1 auto'`、`minWidth: 0`、`overflow: 'hidden'`。
  - `.app_layout_header_extra` 补充 `minWidth: 0`、`maxWidth: '100%'`。
  - `.app_layout_header_userinfo` 显式保持 `flex: '0 0 auto'`。

## 验收标准

1. `isMobile` 模式下不再渲染 `.app_layout_mobile_brand_txt`，仅展示 `.app_layout_mobile_brand_icon` 且保留 `title`/`alt` 属性。
2. 移动端顶栏样式满足图标固定宽、中间内容弹性伸展且溢出裁剪、头像区不被挤压覆盖。
3. `npx vitest run src/AppLayout`、`npx tsc -p example/tsconfig.json --noEmit`、`npm run build`（含 `lint`、`tsc`、`vite build`）全部通过。

## 任务清单

### 分析

- [x] 核查 `AppLayout`、`HeaderMenu` 移动端渲染与样式溢出成因

### 实施

- [x] 移除 `AppLayout` 移动端品牌标题文本并补充无障碍属性
- [x] 修复 `AppLayout.styles.ts` 移动端顶栏 Flex 分配与防覆盖样式
- [x] 更新并补充 `AppLayout` 单元测试与主题样式测试

### 验证

- [x] 执行 `vitest`、`tsc`（含 `example`）、`npm run build` 与 `git diff --check`

### 收尾

- [x] 更新当前进度并重命名为 `-done.md`

## 当前进度

已全部完成并验证通过：
- `npx vitest run src/AppLayout`：6 个测试文件、85 条用例全部通过。
- `npx tsc -p example/tsconfig.json --noEmit`：0 errors。
- `npm run build`（含 `eslint src example`、`tsc`、`vite build`）：通过（3.91s）。
- `git diff --check`：通过，全部改动文件均为 LF 换行。

## 风险与阻塞

- 消费方项目（如 `voucher-bridge-fe`）当前通过 `node_modules/ez-react-antd` 安装固定版本依赖，而非符号链接本地源码，需待依赖版本更新/重新安装后方可在消费方页面直接生效。
