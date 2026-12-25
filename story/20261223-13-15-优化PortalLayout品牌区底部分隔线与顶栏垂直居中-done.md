# 优化 PortalLayout 品牌区底部分隔线与顶栏垂直居中

## 背景

排查 `PortalLayout` 源码与线上门户页面实测发现四类顶部布局与对齐问题：
1. `--portal-logo-height` 为 `72px` 而右侧 `--portal-header-height` 为 `64px`，且 `.portal_layout_logo` 缺少底部分隔线，导致左侧品牌区整体偏低 `4~5px`、无法与右侧顶栏形成贯穿基线。
2. `.portal_layout_container_header_normal` 与 `.portal_layout_header_row` 重复声明了 `borderBottom`，导致右侧顶栏出现 `2px` 双层底边框并压缩内区至 `62px`。
3. `.portal_layout_sider_switch_button` 写死 `height: var(--portal-header-height)` 导致上偏 `1px`（`top: -1px`）；`.portal_top_tab_bar` 继承 `<Header>` 的 `line-height: 64px` 叠加上下 `6px` 内边距导致高度被撑至 `76px`（`top: -7px`）；`.portal_header_menu_box` 也因继承 `64px` 行高上偏 `1px`。
4. 实测确认 `.portal_layout_logo_txt` 在 `14px` 下中英文均已与图标对称居中（偏差 `0px`），无需加 `paddingTop` 偏移，但图标 `img` 需补充 `display: block`。

## 目标

1. 将 `.portal_layout_logo` 高度统一为 `64px` 并补充与右侧顶栏无缝对齐的 `1px` 底部分隔线，同时为下方系统切换器容器补充顶部留白。
2. 消除右侧顶栏双层底边框，修复折叠按钮、页签栏与右侧用户信息区因 `line-height: 64px` 和固定 `64px` 高度引起的垂直偏移。

## 范围

- `src/PortalLayout/PortalLayout.styles.ts`
- `src/PortalLayout/TopTabBar/TopTabBar.styles.ts`
- `src/PortalLayout/HeaderMenu/HeaderMenu.styles.ts`
- `src/PortalLayout/PortalLayout.test.tsx`

## 非目标

- 不改动 `PortalLayout` 对外 Props 与 DOM 结构。
- 不给 `.portal_layout_logo_txt` 增加不必要的 `paddingTop` 偏移，保持其块级单行省略能力。

## 关键设计

- `PortalLayout.styles.ts`：
  - `--portal-logo-height` 调整为 `'64px'`；新增 `--portal-logo-divider`（暗色侧栏为 `isDark ? palette.borderColor : 'rgba(255, 255, 255, 0.1)'`，浅色侧栏覆盖为 `palette.lightSiderDivider`）。
  - `.portal_layout_logo` 增加 `flex: '0 0 auto'`、`boxSizing: 'border-box'`、`borderBottom: '1px solid var(--portal-logo-divider)'`；`.portal_layout_brand_icon img` 增加 `display: 'block'`。
  - `.portal_layout_system_container`（展开与收起态）补齐顶部内边距 `${token.paddingSM}px`。
  - `.portal_layout_container_header_normal` 增加 `boxSizing: 'border-box'`；移除 `.portal_layout_header_row` 上重复的 `borderBottom` 并补充 `lineHeight: 'normal'`；`.portal_layout_header_left` 增加 `height: '100%'`；`.portal_layout_sider_switch_button` 改为 `height: '100%'; display: 'flex'; alignItems: 'center'; justifyContent: 'center'`。
- `TopTabBar.styles.ts`：`.portal_top_tab_bar` 增加 `display: 'flex'`、`alignItems: 'center'`、`height: '100%'`、`boxSizing: 'border-box'`、`lineHeight: 'normal'`。
- `HeaderMenu.styles.ts`：`.portal_header_menu_box` 增加 `height: '100%'`、`lineHeight: 'normal'`；`.portal_header_menu_extra` 增加 `minWidth: 0`、`lineHeight: 'normal'`。

## 验收标准

1. `PortalLayout` 品牌区与右侧顶栏同为 `64px` 且共用 `y = 63~64px` 单层 `1px` 贯穿分隔线，无双层底边。
2. 折叠按钮、页签栏与右侧用户信息区严格在 `63px` 顶栏内区垂直居中，无 `-7px` / `-1px` 偏移。
3. `npx vitest run src/PortalLayout`、`npx tsc -p example/tsconfig.json --noEmit`、`npm run build`、`git diff --check` 全部通过。

## 任务清单

### 分析

- [x] 核查 `PortalLayout` 源码样式与线上门户实例，确认 4 处顶部对齐问题与品牌文字度量结论

### 实施

- [x] 更新 `PortalLayout.styles.ts` 品牌区高度、底部分隔线、系统切换器顶部留白及顶栏单层底边与居中样式
- [x] 更新 `TopTabBar.styles.ts` 与 `HeaderMenu.styles.ts` 消除 `64px` 行高偏移
- [x] 在 `PortalLayout.test.tsx` 补充品牌区分隔线、单层顶栏边框与居中样式测试

### 验证

- [x] 执行 `npx vitest run src/PortalLayout src/AppLayout`、`npx tsc -p example/tsconfig.json --noEmit`、`npm run build` 与 `git diff --check`

### 收尾

- [x] 更新当前进度并重命名为 `-done.md`

## 当前进度

已全部完成并验证通过：
- `npx vitest run src/PortalLayout src/AppLayout`：15 个测试文件、194 条用例全部通过。
- `npx tsc -p example/tsconfig.json --noEmit`：0 errors。
- `npm run build`（含 `eslint src example`、`tsc`、`vite build`）：通过（3.80s）。
- `git diff --check`：通过，全部改动文件均为 LF 换行。

## 风险与阻塞

- 线上门户实例（`http://192.168.8.3:31048`）为已打包远程服务，本地未挂载其前端开发服务，无法直接热更新该页面，将通过完整单元测试、类型检查与库构建进行验证。
