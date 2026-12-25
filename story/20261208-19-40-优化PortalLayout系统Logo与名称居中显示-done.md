# 优化 PortalLayout 系统 Logo 与名称居中显示

## 背景

`PortalLayout` 侧边栏顶部的 `.portal_layout_logo` 与 `.portal_layout_brand` 仅在侧栏收起态（`.ant-layout-sider-collapsed`）配置了 `justify-content: center`，展开态缺少水平居中配置，导致系统 Logo 与名称整体偏左展示，与侧栏整体视觉重心不协调。

## 目标

1. 使 `PortalLayout` 在侧栏展开态、收起态及移动端抽屉态下，系统 Logo 与名称均保持水平与垂直居中显示。
2. 保证系统名称过长时仍可正常触发单行省略（`text-overflow: ellipsis`），不撑破容器或挤压 Logo 图标。

## 范围

- `src/PortalLayout/PortalLayout.styles.ts`
- `src/PortalLayout/PortalLayout.test.tsx`

## 非目标

- 不改动 `PortalLayout` 组件 Props、DOM 结构以及系统切换器、导航菜单样式。
- 不改动 `AppLayout` 或其他组件。

## 关键设计

- `.portal_layout_logo` 基础规则增加 `justifyContent: 'center'`，收起态仅保留 `padding: 0`。
- `.portal_layout_brand` 基础规则增加 `justifyContent: 'center'` 与 `maxWidth: '100%'`。
- `.portal_layout_logo_txt` 增加 `flex: '0 1 auto'` 与 `minWidth: 0`，确保在居中 Flex 容器内遇到超长系统名称时优先收缩并显示省略号，Logo 图标维持 `flexShrink: 0` 不变形。

## 验收标准

1. `PortalLayout` 展开态与收起态的 `.portal_layout_logo`、`.portal_layout_brand` 均具备水平居中样式，且超长名称具备防溢出省略保护。
2. `npx vitest run src/PortalLayout`、`npx tsc -p example/tsconfig.json --noEmit`、`npm run build`（含 `lint`、`tsc`、`vite build`）全部通过。

## 任务清单

### 分析

- [x] 核查 `PortalLayout` 与 `AppLayout` 品牌区域样式实现

### 实施

- [x] 修改 `PortalLayout.styles.ts` 品牌区域居中与溢出保护样式

### 验证

- [x] 在 `PortalLayout.test.tsx` 补充品牌居中样式测试
- [x] 执行 `vitest`、`tsc`（含 `example`）、`lint` 与 `vite build`

### 收尾

- [x] 更新当前进度并归档为 `-done.md`

## 当前进度

已全部完成并验证通过：
- `npx vitest run src/PortalLayout`：9 个测试文件、109 条用例全部通过。
- `npx tsc -p example/tsconfig.json --noEmit`：0 errors。
- `npm run build`（含 `eslint src example`、`tsc`、`vite build`）：通过（5.08s）。
- 全部改动文件均为 LF 换行。

## 风险与阻塞

- 无。消费方项目（如 `ez-portal-platform-fe`）需更新/重新安装构建后的 `ez-react-antd` 依赖后即可在页面生效。
