# ez-react-antd

基于 **Ant Design 6.x**、**React 18/19** 与 **`@ant-design/cssinjs`** 的企业级中后台业务组件库（当前版本 `0.4.7`），提供单应用与多系统门户双布局体系、运行时主题自定义、全端响应式交互、权限控制以及与 Redux / React Router 深度协同的高频业务组件。

---

## 核心特性

- **原生 Ant Design 6 主题自定义**：全量组件基于 `@ant-design/cssinjs` 构建样式，支持运行时动态切换全局主色（`colorPrimary` / `colorInfo` / `colorLink`）、亮暗算法（`defaultAlgorithm` / `darkAlgorithm`）、紧凑模式（`compactAlgorithm`）、圆角、自定义 `prefixCls` 与嵌套多主题隔离。
- **双层企业布局体系**：内置 `AppLayout`（单应用/门户子应用壳层，原 `AdminLayout`）与 `PortalLayout`（多系统聚合门户与多页签保活壳层），共用统一配色体系与全功能主题切换器（主色快切、浅色/暗黑/跟随系统、自定义取色、紧凑密度与圆角），且 `AppLayout` 嵌入门户 `iframe` 时自动脱壳。
- **全端响应式体验**：桌面、平板与移动端自适应切换——涵盖 `AppLayout` 移动端底部滑动导航与多级子菜单抽屉、`RemoteTable` 卡片视图、`SearchBar` 轻量筛选与移动抽屉、`TableActions` 底部操作面板。
- **权限与数据流协同**：提供 `ConfigProvider`、`Auth`、`FeaturePoint` 与 5 个 HOC，开箱衔接 React Router 路由鉴权与 Redux 远程分页/搜索流程。
- **零依赖 ESM 打包与完整 TypeScript**：采用 Peer Dependencies 模式避免多实例冲突，所有组件、Hook、HOC 与工具函数均提供完整的 TypeScript 6 类型定义与 JSDoc 注释。

---

## 目录

- [版本与依赖兼容性](#版本与依赖兼容性)
- [安装](#安装)
- [快速开始](#快速开始)
- [主题自定义与 CSS-in-JS](#主题自定义与-css-in-js)
  - [同域宿主布局与 iframe 子系统主题同步](#同域宿主布局与-iframe-子系统主题同步)
- [组件文档](#组件文档)
  - [布局与响应式](#布局与响应式)
  - [核心配置与权限](#核心配置与权限)
  - [数据展示组件](#数据展示组件)
  - [表单与选择器组件](#表单与选择器组件)
  - [基础 UI、页面路由与反馈](#基础-ui页面路由与反馈)
  - [高阶组件（HOC）](#高阶组件hoc)
- [从 AdminLayout 迁移至 AppLayout](#从-adminlayout-迁移至-applayout)
- [本地开发与脚本](#本地开发与脚本)
- [TypeScript、浏览器支持与协议](#typescript浏览器支持与协议)

---

## 版本与依赖兼容性

### Peer Dependencies（与 `package.json` 保持一致）

| 依赖包 | 版本范围 | 说明 |
|---|---|---|
| `react` / `react-dom` | `>=18 <20` | 必需（支持 React 18 / 19） |
| `antd` | `>=6 <7` | 必需 |
| `@ant-design/cssinjs` | `>=2 <3` | 必需（运行时样式与主题隔离引擎） |
| `@ant-design/icons` | `>=6 <7` | 必需 |
| `react-router` | `>=7 <9` | 必需（支持 React Router 7 / 8） |
| `react-redux` | `>=9 <10` | 必需 |
| `redux` | `>=5 <6` | 必需 |
| `@fortawesome/fontawesome-svg-core` | `>=6 <8` | 可选（`IconSelect` / `IconShow`） |
| `@fortawesome/free-solid-svg-icons` | `>=6 <8` | 可选（`IconSelect` / `IconShow`） |
| `@fortawesome/free-regular-svg-icons` | `>=6 <8` | 可选（`IconSelect` / `IconShow`） |
| `@fortawesome/react-fontawesome` | `>=3 <4` | 可选（`IconSelect` / `IconShow`） |
| `react-select` | `>=5 <6` | 可选（`IconSelect`） |
| `react-window` | `>=2 <3` | 可选（`IconSelect` 虚拟滚动） |
| `antd-img-crop` | `>=4 <5` | 可选（`ImageUpload` 裁剪功能） |

### 开发环境基准版本

- **React**：`^19.3.1`
- **Ant Design**：`^6.7.2`（`@ant-design/cssinjs` `^2.1.2`、`@ant-design/icons` `^6.3.4`）
- **React Router**：`^8.5.3`
- **Redux / React-Redux**：`^5.0.1` / `^9.3.1`
- **TypeScript**：`^6.0.3`
- **Vite / Vitest**：`^8.4.0` / `^5.1.2`
- **ESLint**：`^10.16.0`（原生 Flat Config）
- **Storybook**：`^10.6.9`

---

## 安装

```bash
# 安装组件库
npm install ez-react-antd

# 安装必需的 Peer Dependencies
npm install react react-dom antd @ant-design/cssinjs @ant-design/icons react-redux react-router redux
```

按需安装可选依赖：

```bash
# 使用 IconSelect / IconShow 时安装
npm install @fortawesome/fontawesome-svg-core @fortawesome/free-regular-svg-icons @fortawesome/free-solid-svg-icons @fortawesome/react-fontawesome react-select react-window

# 使用 ImageUpload 裁切能力时安装
npm install antd-img-crop
```

---

## 快速开始

### 1. 配置应用入口

推荐在外层同时挂载 Ant Design 的 `ConfigProvider` + `App`（使 `message` / `notification` / `Modal` 自动消费动态主题）与 `ez-react-antd` 的 `ConfigProvider`：

```tsx
import { App as AntdApp, ConfigProvider as AntdConfigProvider, theme as antdTheme } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { BrowserRouter } from 'react-router';
import { ConfigProvider } from 'ez-react-antd';
import request from './utils/request';

export function RootApp() {
  return (
    <AntdConfigProvider
      locale={zhCN}
      theme={{
        algorithm: antdTheme.defaultAlgorithm,
        token: {
          colorPrimary: '#1677ff',
          colorInfo: '#1677ff',
          colorLink: '#1677ff',
          borderRadius: 6,
        },
      }}
    >
      <AntdApp>
        <ConfigProvider
          value={{
            request: {
              getRequest: (url, params) => request.get(url, { params }),
              postRequest: (url, data) => request.post(url, data),
              putRequest: (url, data) => request.put(url, data),
              deleteRequest: (url, params) => request.delete(url, { params }),
            },
            responseIsSuccess: (res) => res.status === 200 && res.data.code === 0,
            upload: (url, formData) => request.post(url, formData),
            isAuthenticated: () => Boolean(sessionStorage.getItem('token')),
            hasPermission: (permission) => checkPermission(permission),
            hasRole: (role) => checkRole(role),
            loginPath: '/login',
            forbiddenPath: '/403',
          }}
        >
          <BrowserRouter>
            <YourRoutes />
          </BrowserRouter>
        </ConfigProvider>
      </AntdApp>
    </AntdConfigProvider>
  );
}
```

### 2. 使用布局与业务组件

```tsx
import { HomeOutlined, UserOutlined } from '@ant-design/icons';
import { AppLayout, RemoteSelect, RemoteTable } from 'ez-react-antd';

<AppLayout
  appName="业务应用"
  menus={[
    { id: 'home', title: '首页', path: '/', icon: <HomeOutlined />, show: true },
    { id: 'users', title: '用户管理', path: '/users', icon: <UserOutlined />, show: true },
  ]}
  userInfo={{ userName: '张三', avatar: '/avatar.jpg' }}
  onLogout={handleLogout}
>
  <RemoteTable modelName="user" columns={columns} queryParam={{ status: 'active' }} />
  <RemoteSelect api="/api/users" labelKey="name" valueKey="id" onChange={handleChange} />
</AppLayout>;
```

---

## 主题自定义与 CSS-in-JS

`ez-react-antd` 所有内置组件样式均通过 `@ant-design/cssinjs` 在运行时按作用域注入：

- **无需手动引入样式文件**：导入组件即自动挂载对应作用域样式；`ez-react-antd/style.css` 保留为空占位文件以兼容历史项目引入。
- **完整响应 Ant Design `ConfigProvider`**：支持 `token.colorPrimary` / `colorInfo` / `colorLink` / `borderRadius`、`algorithm`（`defaultAlgorithm` / `darkAlgorithm` / `compactAlgorithm` 组合）、动态 `prefixCls` / `iconPrefixCls` 以及页面局部嵌套多套主题互不污染。
- **开箱即用与全站受控双模式**：
  - `AppLayout` 与 `PortalLayout` 默认开启 `applyThemeToProvider={true}` 与 `persistTheme={true}`：未交互时通过 `{ inherit: true }` 透明继承外层主题；用户通过侧栏底部主题切换器修改配置时，内部自动生效、自动持久化至 `localStorage`（刷新自动恢复，复用 `themeStorageKey`）并保持组件树恒定（**不卸载业务页面或 `iframe`**）。
  - 主题优先级遵循：`受控 themeConfig / theme` > `用户本次交互` > `本地持久化缓存（persistTheme 开启时）` > `defaultThemeConfig / defaultTheme` > `外层 AntdConfigProvider`。若仅关闭当前布局的本地读取与记忆可传 `persistTheme={false}`（不会覆盖已有用户持久化记录）；若用于独立沙箱预览需完全隔绝同域广播，请同时传入 `persistTheme={false}` 与 `syncThemeToIframe={false}`。
  - 如需由应用最外层根 `AntdConfigProvider` 统一掌管全站主题（或接入后端用户偏好接口），传入 `themeConfig`、`onThemeConfigChange` 与 `applyThemeToProvider={false}` 即可实现受控双向同步。

### 主题与样式工具导出

业务侧如需编写与 `ez-react-antd` 同源的动态主题样式，可直接使用库导出的主题工具：

| 导出项 | 说明 |
|---|---|
| `createEzStyle(componentName, styleFn, options?)` | 创建基于 `@ant-design/cssinjs` 的组件样式 Hook，入参注入 `{ token, antPrefixCls, iconPrefixCls, isDark }`，返回 `{ hashId, token, antPrefixCls, iconPrefixCls, isDark, cx }` |
| `useEzToken()` | 读取当前生效的 Ant Design `token`、暗黑态 `isDark` 与前缀配置 |
| `useEzAppFeedback()` | 优先消费 `<AntdApp>` 上下文的 `message` / `notification` / `modal`，在未包裹 `AntdApp` 时安全降级 |
| `joinClassNames(...classes)` | 轻量类名拼接工具 |
| `withAlpha(color, alpha)` / `mixColors(colorA, colorB, weight)` | 基于 Token 派生半透明色与混色 |
| `isDarkThemeToken(token)` / `isDarkColor(color)` | 依据亮度准确判断当前主题或颜色是否为暗色 |

```tsx
import { createEzStyle, withAlpha } from 'ez-react-antd';

const useCustomCardStyle = createEzStyle('CustomCard', ({ token, isDark }) => ({
  '.custom_card': {
    background: token.colorBgContainer,
    border: `1px solid ${token.colorBorderSecondary}`,
    borderRadius: token.borderRadiusLG,
    boxShadow: isDark ? 'none' : `0 6px 20px ${withAlpha(token.colorPrimary, 0.12)}`,
  },
}));
```

### 同域宿主布局与 `iframe` 子系统主题同步

无论是通过 **`PortalLayout`** 还是 **`AppLayout`** 以 `iframe` 形式集成同域下的多个子系统，组件库均默认提供 **「零配置内置同步 + 业务根级接管与异构扩展」** 双层机制（基于 `localStorage` 冷启动直读/`storage` 广播 + 严格校验同源 `origin === window.location.origin` 的 `postMessage` 握手与定向推送）：

#### 1. 默认零配置（`ez-react-antd` 子系统开箱生效）

- **宿主侧（`PortalLayout` / 顶层 `AppLayout`）**：两者均默认开启 `persistTheme={true}` 与 `syncThemeToIframe={true}`，切换外观模式、全局主色、紧凑密度或圆角时自动持久化到本地并向同源子 `iframe` 广播（刷新后先恢复持久化主题再广播，同时响应子 `iframe` 挂载时的握手拉取请求）。若用于独立沙箱预览，传入 `persistTheme={false}` 与 `syncThemeToIframe={false}` 即可彻底隔离不污染宿主缓存。
- **子系统侧（`iframe` 内 `AppLayout`）**：当检测到运行在 `iframe` 中脱壳时，默认开启 `syncThemeFromParent={true}` 与 `syncBodyBackground={true}`，自动接收父布局（`PortalLayout` 或 `AppLayout`）主题并基于恒定 `<AntdConfigProvider>` + `<AntdApp component={false}>` 零卸载应用至子页面（同时同步 `document.body` 背景与文字色，卸载时自动还原）。

#### 2. 业务根级接管（`useSyncedLayoutTheme`）

若子系统存在脱离 `AppLayout` 的根级组件、全局自定义 CSS 变量，或宿主希望把主题持久化接入后端用户偏好接口，可直接在应用入口使用 `useSyncedLayoutTheme`：

```tsx
import { App as AntdApp, ConfigProvider as AntdConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { AppLayout, useSyncedLayoutTheme } from 'ez-react-antd';

export function SubAppRoot() {
  const { antdThemeConfig, themeConfig, updateSyncedTheme } = useSyncedLayoutTheme({
    syncBodyBackground: true,
  });

  return (
    <AntdConfigProvider locale={zhCN} theme={antdThemeConfig}>
      <AntdApp>
        {/* 外层已应用等价同步主题时，AppLayout 在 iframe 内会自动避让，也可显式传 syncThemeFromParent={false} */}
        <AppLayout
          menus={menus}
          themeConfig={themeConfig}
          onThemeConfigChange={(next) => updateSyncedTheme(next)}
          applyThemeToProvider={false}
        >
          <YourRoutes />
        </AppLayout>
      </AntdApp>
    </AntdConfigProvider>
  );
}
```

#### 3. 非 React / 非 `ez-react-antd` 异构同域子系统接入

组件库公开了框架无关的标准同步协议，Vue、旧版 Antd 或原生页面可直接监听同一协议（约 15 行原生 JS）：

- 共享 `localStorage` 键名：`EZ_THEME_SYNC_STORAGE_KEY`（默认 `'ez-react-antd:portal-theme'`）
- 广播消息类型：`EZ_THEME_SYNC_MESSAGE_TYPE`（`'ez-react-antd:theme-sync'`）
- 子窗口拉取握手类型：`EZ_THEME_SYNC_REQUEST_TYPE`（`'ez-react-antd:theme-request'`）
- 载荷结构（`LayoutThemeSyncPayload`）：`{ mode, siderTheme, resolvedDark, colorPrimary, compact, borderRadius }`

```js
const STORAGE_KEY = 'ez-react-antd:portal-theme';
const SAFE_ORIGIN =
  window.location.origin && window.location.origin !== 'null' ? window.location.origin : null;

function applyTheme(payload) {
  if (!payload) return;
  document.documentElement.dataset.theme = payload.resolvedDark ? 'dark' : 'light';
  document.documentElement.style.setProperty('--app-primary', payload.colorPrimary);
}

// 1. 首屏读取最新主题
try {
  applyTheme(JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'));
} catch {}

// 2. 监听同域 storage 与严格同源 postMessage 实时更新
window.addEventListener('storage', (e) => {
  if (e.storageArea && e.storageArea !== window.localStorage) return;
  if (e.key === STORAGE_KEY && e.newValue) {
    try { applyTheme(JSON.parse(e.newValue)); } catch {}
  }
});
window.addEventListener('message', (e) => {
  if (!SAFE_ORIGIN || e.origin !== SAFE_ORIGIN) return;
  if (e.data?.type === 'ez-react-antd:theme-sync' && e.data?.storageKey === STORAGE_KEY) {
    applyTheme(e.data.payload);
  }
});

// 3. 可选：在禁用 localStorage 的无痕模式下向父门户主动握手拉取
if (SAFE_ORIGIN && window.parent !== window) {
  try {
    window.parent.postMessage(
      { type: 'ez-react-antd:theme-request', storageKey: STORAGE_KEY },
      SAFE_ORIGIN
    );
  } catch {}
}
```

**相关导出 API**：`useSyncedLayoutTheme`、`readSyncedLayoutTheme`、`writeSyncedLayoutTheme`、`buildAntdThemeFromLayoutConfig`、`broadcastThemeToIframe`、`EZ_THEME_SYNC_STORAGE_KEY`、`EZ_THEME_SYNC_MESSAGE_TYPE`、`EZ_THEME_SYNC_REQUEST_TYPE`。

---

## 组件文档

### 布局与响应式

#### `AppLayout` 与 `PortalLayout` 选型参考

| 维度 | `AppLayout` | `PortalLayout` |
|---|---|---|
| **适用场景** | 单页业务应用、工作台、门户子应用 | 多业务系统统一聚合门户、多页签工作台 |
| **路由 / 视图模式** | React Router 单主视图（`children`） | 顶部可拖拽多页签（`iframe` / 自定义 React 内容保活） |
| **导航特色** | 左侧菜单 + 移动端底部 `MobileTabBar` 与多级子菜单抽屉 | 顶级业务系统切换器 + 左侧导航树 + 悬浮页签操作栏 |
| **嵌套协作** | 顶层运行时支持向内嵌同域 `iframe` 广播主题；处于 `iframe` 中（`window.parent !== window`）时自动脱壳并同步父布局主题 | 作为外层总门户，通过 `iframe` 加载各子应用并默认同域广播主题 |
| **主题与配色** | 两者共用内部全功能主题切换器与统一调色板，浅色外观下侧栏同步为浅色 | 同左 |

---

#### AppLayout

单应用与门户子应用布局组件（原 `AdminLayout`，包根同时保留 `AdminLayout` 与 `AdminLayoutProp` 作为 `@deprecated` 向后兼容导出）。内置与 `PortalLayout` 视觉一致的全功能主题切换器、响应式侧边栏、菜单权限过滤、顶部用户菜单与移动端 `MobileTabBar`，并在 `iframe` 环境中自动脱壳。

**主要 Props（`AppLayoutProps`）：**

| 属性 | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `menus` | `MenuDef[]` | — | 必需。侧边栏菜单树（支持 `id`、`title`、`path`、`icon`、`show`、`permission`、`role`、`childrens`、`parentId`） |
| `appName` | `string` | `'System'` | 系统名称 |
| `appIcon` | `string` | 内置图标 | 系统 Logo 地址 |
| `userInfo` | `{ userName?: string; avatar?: string }` | — | 当前用户信息 |
| `fileDownloadUrl` | `string` | — | 头像文件 ID 拼接前缀 |
| `userMenuItems` / `onUserMenuClick` | `MenuProps['items']` / `MenuProps['onClick']` | — | 自定义用户下拉菜单项（展示于“退出”之前） |
| `onLogout` / `onModifyPassword` | `() => void` | — | 退出登录 / 修改密码回调 |
| `headerExtra` | `ReactNode` | — | 顶部用户信息左侧扩展区 |
| `theme` / `defaultTheme` / `onThemeChange` | `LayoutTheme` | 跟随外层 | 受控/非受控明暗主题（浅色/暗黑与左侧栏强一致） |
| `themeConfig` / `defaultThemeConfig` / `onThemeConfigChange` | `LayoutThemeConfig` | 跟随外层 | 全功能主题配置（`mode` / `siderTheme` / `colorPrimary` / `compact` / `borderRadius`） |
| `applyThemeToProvider` | `boolean` | `true` | 是否由内部包裹 `AntdConfigProvider` 自动生效主题 |
| `persistTheme` | `boolean` | `true` | 是否将非受控主题切换持久化到 `localStorage` 并在刷新后自动恢复（复用 `themeStorageKey`） |
| `showThemeSwitch` | `boolean` | `true` | 是否展示侧栏底部主题切换器 |
| `themeColorPresets` | `readonly LayoutThemeColorPreset[]` | 5 个默认主色 | 自定义外露与面板主色色板 |
| `themeRadiusOptions` | `readonly number[]` | `[2, 6, 10]` | 自定义圆角选项（px） |
| `allowCustomPrimaryColor` | `boolean` | `true` | 是否允许面板内使用自定义取色器 |
| `themeSwitchTitle` | `ReactNode` | `'外观与主题'` | 主题展开面板标题 |
| `syncThemeToIframe` | `boolean` | `true` | 作为顶层宿主运行时，是否将当前主题自动同步至内嵌同域 `iframe` 子应用 |
| `syncThemeFromParent` | `boolean` | `true` | 处于同域 `iframe` 脱壳态时是否自动接收父布局主题（外层根级已同步时自动避让） |
| `themeStorageKey` | `string` | `EZ_THEME_SYNC_STORAGE_KEY` | 本地主题持久化与同域主题同步共享 `localStorage` key 与 `postMessage` 通道标识 |
| `syncBodyBackground` | `boolean` | `true` | `iframe` 自动接管主题时是否同步 `document.body` 背景色与文字色 |

```tsx
import { useState } from 'react';
import { AppLayout, type LayoutThemeConfig } from 'ez-react-antd';

const [themeConfig, setThemeConfig] = useState<LayoutThemeConfig>({
  mode: 'light',
  colorPrimary: '#1677ff',
  compact: false,
  borderRadius: 6,
});

<AppLayout
  appName="订单工作台"
  menus={menus}
  themeConfig={themeConfig}
  onThemeConfigChange={setThemeConfig}
  userInfo={{ userName: '张三', avatar: '/avatar.jpg' }}
  onLogout={handleLogout}
>
  <Routes />
</AppLayout>;
```

---

#### PortalLayout

多业务系统聚合门户布局组件，支持业务系统下拉切换、左侧导航树、顶部多页签保活、`iframe` 超时检测与手动重试、右侧悬浮页签快捷栏、页签本地持久化、`PortalLayoutRef` 命令式控制以及与 `AppLayout` 一致的全功能主题切换器。

**主要 Props（`PortalLayoutProps`）：**

| 分组 | 核心属性 | 说明 |
|---|---|---|
| **导航与品牌** | `menus`、`appName`、`appIcon`、`onLogoClick`、`enableSystemSwitch`、`activeSystemId`、`defaultActiveSystemId`、`onSystemChange`、`checkMenuPermission` | 多业务系统树形菜单与权限过滤 |
| **首页与页签** | `homeTab`、`renderHome`、`showHomeTab`、`initialMenuId`、`initialMenuParam`、`initialTab`、`showTopTabBar`、`showTabActionFloat`、`extraTabActions` | 首页与多页签保活控制 |
| **持久化与异步就绪** | `ready`、`persistTabs`、`persistenceKey`、`restorePersistedTabs` | 异步加载菜单时建议先传 `ready={false}`，就绪后置为 `true` 避免空菜单覆盖缓存 |
| **渲染与回调** | `iframeTimeoutMs`、`appendTimestamp`、`resolveMenuUrl`、`renderTabContent`、`getTabShareLink`、`onMenuClick`、`onTabChange`、`onTabOpen`、`onTabClose`、`onTabRefresh`、`onTabsChange`、`onIframeLoad`、`onCopyLink` | 支持 `iframe` / 新窗口 / 自定义 React 页签渲染 |
| **主题与折叠** | `theme` / `defaultTheme` / `onThemeChange`、`themeConfig` / `defaultThemeConfig` / `onThemeConfigChange`、`applyThemeToProvider`、`persistTheme`、`syncThemeToIframe`、`themeStorageKey`、`showThemeSwitch`、`themeColorPresets`、`themeRadiusOptions`、`allowCustomPrimaryColor`、`themeSwitchTitle`、`collapsed` / `defaultCollapsed` / `onCollapsedChange`、`breakpointWidth`、`mobileBreakpointWidth` | 与 `AppLayout` 完全一致的受控/自治主题、本地持久化恢复、同域 `iframe` 广播与响应式折叠能力 |
| **插槽与头部** | `siderExtra`、`siderFooter`、`headerLeftExtra`、`headerRightRender`、`headerExtra`、`userInfo`、`userGreeting`、`userMenuItems`、`onUserMenuClick`、`onLogout`、`showLogout`、`logoutText` | 灵活扩展侧栏与顶栏内容 |

**命令式实例方法（`PortalLayoutRef`）：**
`openMenu`、`openTab`、`activateTab`、`closeTab`、`closeOtherTabs`、`closeAllTabs`、`refreshTab`、`setActiveSystem`、`setCollapsed`、`setTheme`、`setThemeConfig`、`getThemeConfig`、`getTabs`、`getActiveTabKey`。

**配套子组件与工具导出：**
- 子组件：`PortalHeaderMenu`、`PortalSiderMenu`、`PortalTopTabBar`、`PortalIframeContainer`、`PortalTabActionFloat`
- 常量与工具：`PORTAL_LAYOUT_CONSTANTS`、`PORTAL_THEME`、`buildMenuIndex`、`buildMenuPath`、`normalizeMenuPathToCurrentOrigin`

```tsx
import { useRef } from 'react';
import { PortalLayout, type PortalLayoutRef, type PortalMenuItem } from 'ez-react-antd';

const portalRef = useRef<PortalLayoutRef>(null);

<PortalLayout
  ref={portalRef}
  appName="统一门户平台"
  menus={portalMenus}
  persistTabs
  ready={!loadingMenus}
  renderHome={({ openMenu }) => (
    <Button type="primary" onClick={() => openMenu('user-list')}>
      打开用户管理
    </Button>
  )}
  userInfo={{ userName: '管理员' }}
  onLogout={handleLogout}
/>;
```

---

#### Grid 与 useResponsive

基于 Ant Design 标准断点（`xs` / `sm` / `md` / `lg` / `xl` / `xxl`）的响应式容器组件与 Hook。

- **`Grid` Props**：`onChange?: (type, width) => void`、`responsive?: WidthType | WidthType[]`、`debounceDelay?: number`（默认 `150`ms）、`style`
- **`useResponsive()` 返回值**：`{ type, width, isMobile, isTablet, isDesktop, breakpoints }`

```tsx
import { Grid, useResponsive } from 'ez-react-antd';

const { isMobile, type } = useResponsive();

<Grid responsive={['lg', 'xl', 'xxl']}>
  <DesktopOnlyPanel />
</Grid>;
```

---

### 核心配置与权限

#### ConfigProvider

全局业务配置提供者，为全部远程请求、上传与权限组件提供统一上下文，支持通过 `useConfig()` 读取并通过 `useUpdateConfig()` 动态更新。

**`value` 配置项（`EzAntdConfig`）：**
- `request`：`{ getRequest, postRequest, putRequest, deleteRequest }`
- `responseIsSuccess`：判断接口业务响应是否成功
- `upload`：文件上传方法 `(url, formData) => Promise<any>`
- `isAuthenticated`：登录态校验函数
- `hasPermission` / `hasRole`：权限与角色校验函数（支持 `string | string[] | undefined | null`）
- `getRoutePermissions` / `getFeaturePointPermissions`：动态获取路由权限与功能点权限映射表
- `loginPath`（默认 `'/login'`）/ `forbiddenPath`（默认 `'/403'`）
- `featurePointInspect`：功能点巡检探针配置（`boolean | FeaturePointInspectConfig`，默认启用；支持 `enabled`、`allowedOrigins`、`channel`；将 `ConfigProvider` 放在 `BrowserRouter` / `HashRouter` 内时会自动读取 React Router 去 `basename` 后的真实路由）

**统一鉴权核心与 Hook**：
- `evaluateAccess(target, config, options?)`：统一评估 `featurePoint`、`route` 与 `auth` 权限，返回结构化结果 `{ allowed, source, reason, configured?, requiredPermissions?, requiredRoles? }`（`reason` 支持 `'public' | 'unconfigured' | 'unauthenticated' | 'no_permission_required' | 'granted' | 'denied'`；`permissionIds: []` 等同于 `undefined`，表示无需权限）
- `checkAccess(target, config)`：返回 `evaluateAccess(target, config).allowed` 布尔值
- `useAccess()`：在组件中返回 `{ evaluate, check, canFeaturePoint, canRoute, canAuth }`（每次调用动态读取最新 `ConfigProvider` 配置，避免外部权限仓库变更产生过期闭包）
- **其他权限工具函数**：`getFirstAccessibleRoute`、`getRoutePermission`、`getFeaturePointPermission`、`hasRoutePermission`、`hasFeaturePointPermission`、`normalizeAuthValues`

> **旧版 API 迁移提示**：`Auth`、`AuthProps`、`withAuth`、`WithAuthProps`、`hasAuthPermission`、`AuthPermissionOptions` 以及 `ActionButtonProps` 的 `permission` / `role` / `requireAuth`、`useAccess().canAuth` 均已标注 `@deprecated`。新业务请统一迁移至 `FeaturePoint`、`withRouteAuth`、`evaluateAccess` / `useAccess` 与 `featurePointCode`。

#### Auth（`@deprecated`）

> 请改用 `FeaturePoint` 组件进行基于功能点编码的权限控制。

按登录态、权限标识或角色控制子元素渲染：
- **Props**：`permission?: string | string[]`、`role?: string | string[]`、`requireAuth?: boolean`（默认 `true`）、`children`

```tsx
<Auth permission="user:edit" role={['admin', 'editor']}>
  <Button>编辑用户</Button>
</Auth>
```

#### FeaturePoint

按功能点编码 `code` 从 `getFeaturePointPermissions()` 查询规则并控制子元素显隐；同时作为方案四巡检探针的采集节点，向子元素透传 `data-ez-fp-code`（巡检激活态下额外注入 `data-ez-fp-state`、`data-ez-fp-hint`、`data-ez-fp-selected`、`data-ez-fp-hidden`）。
- **Props**：`code: string`（必需）、`componentHint?: string`（巡检来源提示）、`children`
- **默认规则**：未配置的功能点默认**需要登录但不需要权限**；`permissionIds: []` 与 `undefined` 等价（仅需登录）。

```tsx
<FeaturePoint code="user.create" componentHint="UserToolbar">
  <Button type="primary">新增用户</Button>
</FeaturePoint>
```

#### FeaturePointInspect（方案四功能点巡检探针）

面向微前端 / 门户 `iframe` 架构的非侵入式页面功能点发现、权限状态预览与点选定位能力：
- **子应用侧**：`ConfigProvider` 默认自动挂载 `FeaturePointInspectProvider`，收集 `FeaturePoint`、`SearchBar`（`addMenuCode` / `deleteMenuCode` / `extraActions[].featurePointCode`）、`TableActions`（桌面与移动端 `MobileActionSheet`）以及命令式 `hasFeaturePointPermission` / `evaluateAccess({ type: 'featurePoint', code })` 调用，并向安全同源或 `allowedOrigins` 白名单内的父门户上报 `ready`、`snapshot`、`select` 事件。
- **门户宿主侧**：提供 `useFeaturePointInspectHost({ activeTabKey, channel, allowedOrigins, onSelect, onSnapshot })` Hook，支持 `registerIframe`、`pruneIframes`、`enterInspect`、`exitInspect`、`setInspectMode`（`'inspect' | 'interact'`）、`setRolePreview`（纯内存预览登录态与权限，不篡改业务会话）、`highlightCode`、`syncPermissions`、`requestSnapshot`，并内置激活页签严格隔离与非通配符 Origin 安全校验。
- **协议与辅助导出**：`EZ_FP_INSPECT_CHANNEL`、`EZ_FP_INSPECT_HOST_MESSAGE_TYPE`、`EZ_FP_INSPECT_PROBE_MESSAGE_TYPE`、`isInspectOriginAllowed`、`normalizeInspectPathname`、`isInspectHostMessage`、`isInspectProbeMessage`、`createInspectHostMessage`、`createInspectProbeMessage`、`postInspectHostMessage`、`postInspectProbeMessage`、`useFeaturePointInspect`。

#### FeaturePointInspector（通用应用内功能点可视化标注器）

内置悬浮可拖拽工具条、可搜索角色视角选择器、本页功能点审计清单及配置抽屉，支持桌面 / 平板 / 手机三端自适应与亮暗主题自动适配；当子应用被外层门户宿主通过 `postMessage` 接管巡检控制（`inspect.hostConnected === true`）时默认自动隐身退让，避免双工具条冲突。

- **开箱对接 `easy-auth-client`**：未传 `adapter` 时自动复用 `ConfigProvider` 中的 `request` / `responseIsSuccess`，调用 `createEasyAuthClientInspectorAdapter({ basePath })` 对接 `/featurePointInspect/**` 接口。
- **核心 Props（`FeaturePointInspectorProps`）**：`adapter?`、`apiBasePath?`（默认 `'/featurePointInspect'`）、`capabilities?`、`hideWhenHostConnected?`（默认 `true`）、`storageKey?`、`onPermissionsSynced?`、`onRoutesSynced?`。
- **配套工具导出**：`createEasyAuthClientInspectorAdapter`、`matchRouteForPathname`、`buildFeaturePointPermissionMap`、`buildRoutePermissionMap`、`filterRolesByKeyword`。

```tsx
import { ConfigProvider, FeaturePointInspector } from 'ez-react-antd';

<ConfigProvider
  value={{
    request,
    isAuthenticated: () => session.isAuthenticated(),
    hasPermission: (perm) => session.hasPermission(perm),
    getRoutePermissions: () => session.getRoutePermissions(),
    getFeaturePointPermissions: () => session.getFeaturePointPermissions(),
  }}
>
  <AppLayout menus={menus}>
    <Routes />
  </AppLayout>
  {/* 业务应用无需自建弹窗和表单，自动对接 /featurePointInspect/** 并在门户接管时自动隐藏 */}
  <FeaturePointInspector
    onPermissionsSynced={(permissionMap) => session.setFeaturePointPermissions(permissionMap)}
    onRoutesSynced={(routePermissionMap) => session.setRoutePermissions(routePermissionMap)}
  />
</ConfigProvider>;
```

---

### 数据展示组件

#### RemoteTable

与 Redux 集成的远程分页表格：桌面端渲染 Ant Design 表格，移动端自动切换为卡片视图与勾选工具条。

- **核心 Props（`RemoteTableProp`）**：`modelName`（必需）、`columns`（必需）、`queryParam`、`primaryKey`（默认 `'id'`）、`queryMethod`（默认 `'getPageInfo'`）、`paramName`（默认 `'queryParam'`）、`dataStore`（默认 `'pageData'`）、`title`、`rowSelection`、`expandable`、`showHeader`（默认 `true`）、`scrollSub`（默认 `0`）、`notShowLoading`、`locale`。

```tsx
<RemoteTable
  modelName="user"
  columns={columns}
  queryParam={{ status: 'active' }}
  rowSelection={{ type: 'checkbox', onChange: handleSelect }}
/>
```

#### TableActions

表格操作列组件，内置常用预设（`view`、`edit`、`delete`、`permission`、`authorisation`、`session`、`reset`、`setting`、`custom`），支持二次确认弹窗、权限/功能点过滤及移动端轻量胶囊与底部 `MobileActionSheet` 自动折叠。

- **核心 Props（`TableActionsProps`）**：`actions: ActionConfig[]`、`record`、`className`、`mobileMaxInline`、`mobileMode`（`'auto' | 'desktop' | 'mobile'`，默认 `'auto'`）、`mobileSheetTitle`（默认 `'更多操作'`）。

```tsx
<TableActions
  record={record}
  actions={[
    { type: 'view', onClick: openDetail },
    { type: 'edit', featurePointCode: 'user.edit', onClick: openEdit },
    {
      type: 'delete',
      featurePointCode: 'user.delete',
      confirm: { title: '确认删除该记录？', okType: 'danger' },
      onClick: removeRecord,
    },
  ]}
/>
```

#### RemoteTree

远程树形控件，支持异步懒加载子节点、关键字搜索、外部刷新与节点增删改（可绑定 `FeaturePoint` 权限码）。

- **核心 Props（`RemoteTreeProp`）**：`api`（必需）、`needQueryParam`、`queryParam`、`defaultParam`、`labelKey`（默认 `'name'`）、`valueKey`（默认 `'id'`）、`showSearch`、`showAddSon` / `showEdit` / `showDelete`、`addSonMenuCode` / `editMenuCode` / `deleteMenuCode`、`onReady`、`onLoadSonData`、`onSelect`、`onSearch`、`onClickAddSon` / `onClickEdit` / `onClickDelete`、`returnSourceData`、`titleRender`。

#### IconSelect 与 IconShow

支持 Ant Design Icons、FontAwesome Solid（`fs$`）与 Regular（`fr$`）的虚拟滚动图标选择器及展示组件，支持继承 Ant Design `Form` 禁用态。

- **`IconSelect` Props**：`value`、`onChange`、`disabled`
- **`IconShow` Props**：`iconValue`、`style`

```tsx
<IconSelect value={icon} onChange={setIcon} />
<IconShow iconValue={icon} style={{ fontSize: 20 }} />
```

---

### 表单与选择器组件

#### SearchBar

与 Redux 集成的自适应搜索栏：桌面端视口（`>= 600px`）自动呈现单行轻量筛选 + 更多筛选浮层与已选条件条（按容器宽度自动折叠，桌面窄容器下仍保持浮层形态），移动端视口（`< 600px`）自动切换为紧凑搜索条 + 底部筛选抽屉；支持通过 `mobileMode`（`'auto' | 'desktop' | 'mobile'`）显式控制展示形态。

- **核心 Props（`SearchBarProps`）**：`modelName`（必需）、`paramName`、`dataStore`、`queryMethod`、`onValuesChange`、`onSearch`、`disabled`、`mobileMode`、`showAddMenu` / `addMenuCode` / `addMenuName` / `addMenuIcon` / `showAddMenuIcon` / `onClickAdd`、`showDeleteMenu` / `deleteMenuCode` / `deleteMenuName` / `onClickDelete`。
- 注：`moreItem` 已标记 `@deprecated`，请将所有 `SearchBar.Item` 按优先级直接写在 `children` 中，组件会按容器宽度自动折叠。

```tsx
<SearchBar modelName="user" showAddMenu addMenuCode="user.create" onClickAdd={handleAdd}>
  <SearchBar.Item label="用户名" name="username">
    <Input placeholder="请输入用户名" />
  </SearchBar.Item>
  <SearchBar.Item label="状态" name="status">
    <Select options={statusOptions} />
  </SearchBar.Item>
</SearchBar>
```

#### RemoteSelect

远程下拉选择框，支持搜索、首项自动选中、返回原始数据、自定义标签渲染、继承表单禁用态及与 `SearchBar` 回显联动。

- **核心 Props（`RemoteSelectProp`）**：`api`（必需）、`labelKey`（默认 `'name'`）、`valueKey`（默认 `'id'`）、`queryParam`、`needQueryParam`、`placeholder`、`allowClear`、`showSearch`、`selectedFirst`、`metaDataInValue`、`labelBuilder`、`mode`（`'multiple' | 'tags'`）、`disabled`、`onChange`、`onLoadingChange`。

#### RemoteCascader

远程级联选择器，支持异步懒加载子节点与 `initValue` 逐级自动回显。

- **核心 Props（`RemoteCascaderProp`）**：`api`（必需）、`labelKey`、`valueKey`、`queryParam`、`defaultParam`、`disabledValue`、`initValue`、`value`、`placeholder`、`allowClear`、`disabled`、`onChange`、`onLoadSonData`。

#### ImageUpload

图片上传组件，支持裁切、旋转、服务器上传或 Base64 模式，支持继承表单禁用态。

- **核心 Props（`ImageUploadProp`）**：`limit`（默认 `1`）、`aspect`（默认 `1`）、`showGrid`（默认 `true`）、`quality`（默认 `1`）、`rotationSlider`、`cropShape`（`'rect' | 'round'`）、`value`、`onChange`、`enabledUpload`（默认 `true`）、`disabled`、`needCrop`（默认 `true`）、`uploadUrl`。

#### 表格选择器系列

| 组件 | 形态与定位 | 核心特有 Props |
|---|---|---|
| `RemoteTableSelect` | 弹窗表格选择 + 彩色已选标签展示（支持排序与删除） | 继承 `RemoteTableProp` + `placeholder`、`limit`（`1` 为单选）、`labelKey`、`labelRender`、`showSort`、`disabled`、`value`、`onChange` |
| `DrawerRemoteTableSelect` | 抽屉内置 `SearchBar` + `RemoteTable` + 底部汇总栏（移动端全宽） | 继承 `RemoteTableProp` + `open`、`onClose`、`width`、`title`、`limit`、`onSearch`、`returnSourceData`、`disabled`、`value`、`onChange` |
| `RemoteModalSelect` | 轻量弹窗选择器（仅渲染触发按钮与弹窗，结果由业务自定义渲染） | `tableProp: RemoteTableProp`、`primaryKey`、`limit`、`disabled`、`value`、`onSubmit` |

---

### 基础 UI、页面路由与反馈

- **`Drawer`**：封装 Ant Design `Drawer`，内置头部返回式关闭按钮与 `footer` 弹性内容区；扩展 Props：`closeTxt`（默认 `'关闭'`）、`showCloseButton`（默认 `true`）。
- **`Loading`**：局部加载蒙层组件；Props：`loading?: boolean`、`children`。
- **`Link`**：基于 `react-router` `Link` 的行内链接组件；Props：`to`、`children`。
- **`ModalAvatar`**：支持悬停提示与点击弹窗预览大图的头像组件；Props：`src`。
- **`ErrorPage` / `NoFoundPage` / `NotAuthorizedPage`**：内置 500 / 404 / 403 结果页（默认返回 `'/'`）；Props：`status`、`title`、`subTitle`、`onBackHome`。
- **`Redirect`**：路由重定向组件，保留查询参数与路由状态；Props：`from?`、`to`、`state?`。
- **`ErrorNotification`**：配合 Ant Design `notification` 展示格式化错误信息的描述组件；Props：`data?: { msg?: string; code?: string | number }`、`message?`、`title?`、`titleStyle` / `contentStyle` / `containerStyle`。

---

### 高阶组件（HOC）

| HOC | 作用 |
|---|---|
| `withRoute` | 为类组件注入 `navigate`、`location`、`params`、`searchParams`、`setSearchParams` |
| `withRedux` | 将 Redux state 与 `dispatch` 映射到组件 props |
| `withEzAntdConfig` | 为类组件注入 `ezAntdConfig` 与 `updateEzAntdConfig` |
| `withAuth` | **（`@deprecated`）** 按登录态、`permission` / `role` 鉴权，未通过时重定向至 `loginPath` 或 `forbiddenPath`；请改用 `withRouteAuth` |
| `withRouteAuth` | 根据当前路由路径与 `getRoutePermissions()` 配置自动鉴权拦截 |

---

## 从 `AdminLayout` 迁移至 `AppLayout`

- **零破坏升级**：根入口继续导出 `AdminLayout`（指向与 `AppLayout` 同一组件实例）与 `AdminLayoutProp`（等同 `AppLayoutProps`），并标注 `@deprecated`，历史代码无需改动即可升级；推荐新代码统一改用 `AppLayout` 与 `AppLayoutProps`。
- **默认明暗行为**：未显式传入 `theme` / `defaultTheme` / `themeConfig` 时，`AppLayout` 与 `PortalLayout` 统一跟随外层 `AntdConfigProvider` 明暗状态（浅色外层下左侧菜单栏同步为浅色）；如需固定默认暗色，可显式传入 `defaultTheme="dark"` 或 `defaultThemeConfig={{ mode: 'dark' }}`。
- **内部类名统一**：组件内部样式类名已由 `.admin_layout_*` / `.admin_sider_menu*` / `.admin_mobile_*` 统一为 `.app_layout_*` / `.app_sider_menu*` / `.app_mobile_*`；如业务侧存在自定义样式覆盖，按前缀替换即可。

---

## 本地开发与脚本

```bash
# 安装依赖
npm install

# 启动全组件交互式示例应用（实时源码热更新，支持一键切换 AppLayout / PortalLayout 外壳）
npm run dev:example

# 监听模式构建组件库 / 本地 npm link 联调
npm run watch
npm run link:watch

# 代码检查（ESLint 10 Flat Config）
npm run lint

# TypeScript 类型检查
npm run type-check

# 运行单元测试 / UI 模式 / 覆盖率报告
npm test -- --run
npm run test:ui
npm run test:coverage

# 完整生产构建（Lint + tsc + Vite 打包 + 类型声明生成）
npm run build

# 启动 / 构建 Storybook
npm run storybook
npm run build-storybook
```

---

## TypeScript、浏览器支持与协议

- **TypeScript**：开箱提供完整 `.d.ts` 声明，并重新导出 Ant Design 常用表格类型（`ColumnsType`、`ColumnType`、`TableProps`、`TableRowSelection`），确保与业务项目类型一致。
- **浏览器支持**：Chrome >= 90、Firefox >= 88、Safari >= 14、Edge >= 90。
- **License**：MIT
- **贡献**：欢迎提交 Issue 与 Pull Request。
