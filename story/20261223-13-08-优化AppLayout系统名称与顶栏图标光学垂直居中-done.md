# 优化 AppLayout 系统名称与顶栏图标光学垂直居中

## 背景

在 Chrome 像素实测 `AppLayout` 顶部 `64px` 品牌区（内区 `y = 0~62`，底部分隔线 `y = 63`，中心 `31.5px`）时发现：
- 左侧图标实际可见像素位于 `y = 20~44`（中心 `32.0px`）；
- `.app_layout_logo_txt` 沿用 Ant Design 默认行高 `1.5715`（`25.14px`）与已失效的 `vertical-align: text-bottom`，叠加字体下伸部留白（`fontDescent = 3px`）与 `text-transform: uppercase`（`actualDescent = 0`），导致全大写英文实际字形位于 `y = 25~36`（中心 `30.5px`），中文位于 `y = 22~38`（中心 `30.0px`），整体视觉偏上 `1.5~2px`；
- 右侧折叠按钮 `.app_layout_sider_switch_button` 写死 `height: 64px` 置于扣减 `1px` 底边框后的 `63px` 顶栏内区，也会上偏 `0.5px`。

## 目标

1. 使 `.app_layout_logo_txt` 在全大写英文与中文系统名称下均与品牌图标及 `64px` 顶栏保持光学上下居中，且不被 `background-clip: text` 裁切中文笔画。
2. 使 `.app_layout_sider_switch_button` 在 `64px` 顶栏内区严格垂直居中，与左侧品牌图标、名称处于同一水平中线。

## 范围

- `src/AppLayout/AppLayout.styles.ts`
- `src/AppLayout/AppLayout.theme.test.tsx`

## 非目标

- 不改变 `AppLayout` 组件 Props、DOM 结构及移动端顶栏仅图标布局。
- 不使用会裁切中文 `background-clip: text` 的 `text-box-trim: trim-both`。

## 关键设计

- `.app_layout_logo_txt`：改为 `display: 'inline-flex'`、`alignItems: 'center'`、`lineHeight: 1.25`（`20px`，完整容纳 `17px` 中文字符且不裁切）及 `paddingTop: 2`（整数像素光学下移 `1px`，无 `transform` 子像素模糊），移除无意义的 `verticalAlign: 'text-bottom'`。
- `.app_layout_logo > img`：补充 `display: 'block'`、`flex: '0 0 auto'`。
- `.app_layout_sider_switch_button`：由 `height: 64; lineHeight: '64px'` 调整为 `height: '100%'; display: 'flex'; alignItems: 'center'; justifyContent: 'center'`。

## 验收标准

1. Chrome 像素实测中，`VOUCHER-BRIDGE` 实际字形上下边距对称（中心 `31.5px`）且与图标、折叠按钮水平对齐；中文系统名称居中且无上下笔画裁切。
2. `npx vitest run src/AppLayout`、`npx tsc -p example/tsconfig.json --noEmit`、`npm run build` 与 `git diff --check` 全部通过。

## 任务清单

### 分析

- [x] 通过 Chrome 像素采样与中英文对照试验定位偏上成因及避免中文裁切方案

### 实施

- [x] 更新 `AppLayout.styles.ts` 中 `.app_layout_logo_txt`、`.app_layout_logo` 与 `.app_layout_sider_switch_button` 样式
- [x] 在 `AppLayout.theme.test.tsx` 补充样式断言

### 验证

- [x] Chrome 实测像素居中与中英文渲染效果
- [x] 执行 `vitest`、`tsc`（含 `example`）、`npm run build` 与 `git diff --check`

### 收尾

- [x] 更新当前进度并重命名为 `-done.md`

## 当前进度

已全部完成并验证通过：
- Chrome 像素级实测（`3200×1779`，`64px` 顶栏内区 `y = 0~62`、分隔线 `y = 63`）：
  - 品牌图标：`y = 20..43`（中心 `31.50px`）；
  - 系统名称 `VOUCHER-BRIDGE`：`y = 26..37`（中心 `31.50px`，距图标上下沿均严格为 `6px`）；
  - 右侧折叠图标：`y = 25..38`（中心 `31.50px`）；
  - 三者位于完全一致的 `31.50px` 水平中线上，且 `line-height: 1.25`（`20px`）完整容纳中文系统名称不被 `background-clip: text` 裁切。
- `npx vitest run src/AppLayout`：6 个测试文件、85 条用例全部通过。
- `npx tsc -p example/tsconfig.json --noEmit`：0 errors。
- `npm run build`（含 `eslint src example`、`tsc`、`vite build`）：通过（3.80s）。
- `git diff --check`：通过，全部改动文件均为 LF 换行。

## 风险与阻塞

- 无。
