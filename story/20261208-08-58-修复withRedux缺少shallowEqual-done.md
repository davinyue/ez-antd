# 修复 withRedux 缺少 shallowEqual 导致的告警与多余重渲染

## 背景

`src/hoc/withRedux.tsx` 内部直接调用 `useSelector(selector)` 而未传入 `shallowEqual`。在 `react-redux` 9.x 下，当业务传入返回新对象字面量的 `stateMapProps`（例如 `(state) => ({ loading: state.x.loading })`）时，会触发开发态 `stabilityCheck` 警告，并在无关 store 切片更新时引发多余重渲染。

## 目标

为 `withRedux` 内部的 `useSelector` 接入 `shallowEqual` 浅比较，消除不稳定 selector 告警与无关重渲染，同时保持既有 API 签名与默认行为完全兼容。

## 范围

- `src/hoc/withRedux.tsx`：`useSelector(selector, shallowEqual)`，且当映射结果为空时复用稳定 `defaultState`。
- `src/hoc/withRedux.test.tsx`：补充单元测试验证无 `console.warn`、无关切片更新不重渲染、目标字段变更正常更新，以及无参/`null` 返回场景。

## 非目标

- 不改动 `withRedux` 对外函数签名。
- 不修改 `RemoteTable.tsx` / `SearchBar.tsx` 内部 `connect`（若后续统一清理可另起需求）。

## 关键设计

- 经核验 `react-redux` 9.x `useSelector` 源码，`stabilityCheck` 直接使用传入的 `equalityFn(selected, toCompare)`；传入 `shallowEqual` 可同时解决开发态稳定性告警与运行期无关切片重渲染。
- `stateMapProps` 返回 `null`/`undefined` 时回退复用模块级常量 `defaultState`，避免每次渲染分配新 `{}`。

## 验收标准

1. `npx vitest run src/hoc/withRedux.test.tsx` 通过，无 `console.warn`。
2. `npm run build`（含 `lint`、`tsc`、`vite build`）通过。

## 任务清单

### 分析

- [x] 核验 `withRedux.tsx` 与 `react-redux` 9.x `stabilityCheck` 实现

### 实施

- [x] 在 `src/hoc/withRedux.tsx` 为 `useSelector` 传入 `shallowEqual` 并复用 `defaultState`
- [x] 新增 `src/hoc/withRedux.test.tsx` 覆盖告警、重渲染及空值场景

### 验证

- [x] 执行 `npx vitest run src/hoc/withRedux.test.tsx` 与 `npm run build`

### 收尾

- [x] 更新当前进度与剩余风险

## 当前进度

已完成 `src/hoc/withRedux.tsx` 修复与 `src/hoc/withRedux.test.tsx` 单元测试；`npx vitest run src/hoc/withRedux.test.tsx`（2/2 通过）及 `npm run build`（`eslint`、`tsc`、`vite build` 与类型声明生成）全部通过。

## 风险与阻塞

- `ez-react-antd` 需重新打包/发布或重新安装后，消费端 `node_modules` 才会同步该修复；不涉及版本号自动变更。
