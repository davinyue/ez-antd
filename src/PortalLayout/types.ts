import type React from 'react';
import type { MenuProps } from 'antd';
import type {
  LayoutTheme,
  LayoutThemeColorPreset,
  LayoutThemeConfig,
  LayoutThemeMode,
} from '../ThemeSwitcher';

/**
 * 门户侧边栏主题风格类型（复用公共 LayoutTheme）
 */
export type PortalTheme = LayoutTheme;

/**
 * 门户全局外观模式类型（复用公共 LayoutThemeMode）
 */
export type PortalThemeMode = LayoutThemeMode;

/**
 * 门户全局主色预设项（复用公共 LayoutThemeColorPreset）
 */
export type PortalThemeColorPreset = LayoutThemeColorPreset;

/**
 * 门户全功能主题配置（复用公共 LayoutThemeConfig）
 */
export type PortalThemeConfig = LayoutThemeConfig;

/**
 * 门户菜单打开方式
 */
export type PortalMenuOpenType = 'iframe' | 'window' | 'custom' | 'IFRAME' | 'WINDOW' | 'CUSTOM';

/**
 * 门户菜单节点类型
 */
export type PortalMenuType = 'menu' | 'group' | 'business' | 'MENU' | 'GROUP' | 'BUSINESS';

/**
 * 门户菜单项定义
 */
export interface PortalMenuItem {
  /** 菜单唯一标识 */
  id: string;
  /** 菜单显示标题 */
  title: string;
  /** 菜单目标路径或外链地址 */
  path?: string;
  /** 菜单图标（支持 ReactNode 或 IconSelect 字符串标识） */
  icon?: React.ReactNode | string;
  /** 菜单附加查询参数 */
  menuParam?: string;
  /** 菜单打开方式 */
  openType?: PortalMenuOpenType;
  /** 菜单节点类型 */
  type?: PortalMenuType;
  /** 是否在侧边导航树中展示，默认 true；为 false 时仍可通过代码/初始参数/持久化恢复打开 */
  visible?: boolean;
  /** 对应页签是否允许关闭，默认 true */
  closable?: boolean;
  /** 所需权限标识 */
  permission?: string | string[];
  /** 所需角色标识 */
  role?: string | string[];
  /** 父级菜单 ID（可选，树形遍历时会自动推导） */
  parentId?: string;
  /** 子菜单列表 */
  children?: PortalMenuItem[];
  /** 自定义扩展元数据 */
  meta?: Record<string, any>;
}

/**
 * 门户页签数据项
 */
export interface PortalTabItem {
  /** 页签唯一 key */
  key: string;
  /** 页签展示标题 */
  label: React.ReactNode;
  /** 纯文本标题，用于 tooltip 与 iframe title */
  titleText?: string;
  /** 页签图标 */
  icon?: React.ReactNode;
  /** 关联的菜单对象 */
  menu?: PortalMenuItem;
  /** 菜单附加参数 */
  menuParam?: string;
  /** 最终渲染的页面地址 */
  url?: string;
  /** 是否允许关闭 */
  closable?: boolean;
  /** 是否为首页页签 */
  isHome?: boolean;
  /** 刷新版本号 */
  refreshVersion?: number;
  /** 自定义页签内容 */
  content?: React.ReactNode;
}

/**
 * 门户用户信息
 */
export interface PortalUserInfo {
  /** 用户名 */
  userName?: string;
  /** 用户头像地址或文件 ID */
  avatar?: string;
  /** 其它扩展字段 */
  [key: string]: any;
}

/**
 * 门户头部用户下拉菜单项类型
 */
export type PortalHeaderUserMenuItem = NonNullable<MenuProps['items']>[number];

/**
 * 门户头部用户区域属性
 */
export interface PortalHeaderMenuProps {
  /** 当前用户信息 */
  userInfo?: PortalUserInfo;
  /** 文件下载前缀 URL，用于拼接头像 ID */
  fileDownloadUrl?: string;
  /** 自定义用户下拉菜单项，展示在退出菜单之前 */
  userMenuItems?: MenuProps['items'];
  /** 自定义用户下拉菜单点击回调 */
  onUserMenuClick?: MenuProps['onClick'];
  /** 点击退出菜单回调 */
  onLogout?: () => void;
  /** 是否显示退出菜单项，默认 true */
  showLogout?: boolean;
  /** 退出菜单项文案，默认 '退出' */
  logoutText?: React.ReactNode;
  /** 用户问候语内容或渲染函数 */
  userGreeting?: React.ReactNode | ((userInfo: PortalUserInfo) => React.ReactNode);
  /** 头部右侧用户信息区域前的附加内容 */
  headerExtra?: React.ReactNode;
}

/**
 * 门户首页页签配置
 */
export interface PortalHomeTabConfig {
  /** 首页页签 key */
  key?: string;
  /** 首页页签标题 */
  label?: React.ReactNode;
  /** 首页页签图标 */
  icon?: React.ReactNode | string;
  /** 首页自定义内容 */
  content?: React.ReactNode;
  /** 首页页签是否允许关闭 */
  closable?: boolean;
}

/**
 * 打开自定义页签的入参配置
 */
export interface PortalOpenTabOptions {
  /** 页签唯一 key */
  key?: string;
  /** 页签显示标题 */
  label?: React.ReactNode;
  /** 纯文本标题 */
  titleText?: string;
  /** 页签图标 */
  icon?: React.ReactNode | string;
  /** 页面地址 */
  path?: string;
  /** 附加查询参数 */
  menuParam?: string;
  /** 是否允许关闭 */
  closable?: boolean;
  /** 自定义页签内容 */
  content?: React.ReactNode;
  /** 关联菜单对象 */
  menu?: PortalMenuItem;
}

/**
 * 首页渲染上下文
 */
export interface PortalHomeRenderContext {
  /** 按菜单 ID 或菜单对象打开页签 */
  openMenu: (menuOrId: string | PortalMenuItem, menuParam?: string) => boolean;
  /** 打开自定义页签 */
  openTab: (options: PortalOpenTabOptions) => void;
  /** 当前激活业务系统 ID */
  activeSystemId?: string;
  /** 当前菜单树 */
  menus: PortalMenuItem[];
}

/**
 * 自定义页签渲染辅助方法
 */
export interface PortalTabRenderHelpers {
  /** 刷新当前页签 */
  refresh: () => void;
  /** 关闭当前页签 */
  close: () => void;
}

/**
 * 门户页签快捷操作菜单展示位置
 * - `'header'`：固定在顶部页签栏右侧末端（默认，零遮挡内容区）
 * - `'float'`：悬浮在页面右侧中部（兼容旧版样式）
 * - `'none'`：隐藏页签快捷操作入口
 */
export type PortalTabActionPlacement = 'header' | 'float' | 'none';

/**
 * 页签快捷操作项配置
 */
export interface PortalTabActionItem {
  /** 操作唯一标识 */
  key: string;
  /** 操作按钮显示文案 */
  label: React.ReactNode;
  /** 无障碍标签 */
  ariaLabel?: string;
  /** 按钮图标 */
  icon?: React.ReactNode;
  /** 是否禁用 */
  disabled?: boolean;
  /** 点击回调 */
  onClick: () => void;
}

/**
 * 菜单权限校验函数类型
 */
export type PortalMenuPermissionChecker = (menu: PortalMenuItem) => boolean;

/**
 * 持久化存储的单个页签元数据
 */
export interface PortalPersistedTab {
  /** 页签 key（对应菜单 ID） */
  key: string;
  /** 菜单附加查询参数 */
  menuParam?: string;
}

/**
 * 持久化存储的页签状态集合
 */
export interface PortalPersistedTabsState {
  /** 当前激活页签 key */
  activeTabKey: string;
  /** 已打开页签列表 */
  tabs: PortalPersistedTab[];
}

/**
 * 可恢复的菜单页签信息
 */
export interface PortalRestorableTab {
  /** 菜单对象 */
  menu: PortalMenuItem;
  /** 菜单附加查询参数 */
  menuParam?: string;
}

/**
 * 门户布局组件对外暴露的实例方法
 */
export interface PortalLayoutRef {
  /** 打开指定菜单或菜单 ID */
  openMenu: (menuOrId: string | PortalMenuItem, menuParam?: string) => boolean;
  /** 打开或更新指定页签 */
  openTab: (options: PortalOpenTabOptions) => void;
  /** 激活指定页签 */
  activateTab: (key: string) => void;
  /** 关闭指定页签 */
  closeTab: (key: string) => void;
  /** 关闭除指定页签外的其它可关闭页签 */
  closeOtherTabs: (key?: string) => void;
  /** 关闭全部可关闭页签 */
  closeAllTabs: () => void;
  /** 刷新指定或当前激活页签 */
  refreshTab: (key?: string) => void;
  /** 切换当前激活业务系统 */
  setActiveSystem: (systemId: string) => void;
  /** 设置侧边栏收起状态 */
  setCollapsed: (collapsed: boolean) => void;
  /** 设置侧边栏主题风格（向后兼容旧版 theme API） */
  setTheme: (theme: PortalTheme) => void;
  /** 局部更新门户全功能主题配置 */
  setThemeConfig: (patch: Partial<PortalThemeConfig>) => void;
  /** 获取当前生效的门户全功能主题配置 */
  getThemeConfig: () => Required<PortalThemeConfig>;
  /** 获取当前全部页签列表 */
  getTabs: () => PortalTabItem[];
  /** 获取当前激活页签 key */
  getActiveTabKey: () => string;
}

/**
 * 门户布局组件属性定义
 */
export interface PortalLayoutProps extends PortalHeaderMenuProps {
  /** 菜单树数据 */
  menus: PortalMenuItem[];
  /** 应用名称 */
  appName?: React.ReactNode;
  /** 应用图标 */
  appIcon?: React.ReactNode | string | null;
  /** 点击 Logo 区域回调 */
  onLogoClick?: () => void;
  /** 是否开启顶级业务系统切换器，默认 true */
  enableSystemSwitch?: boolean;
  /** 受控的当前激活业务系统 ID */
  activeSystemId?: string;
  /** 非受控默认的当前激活业务系统 ID */
  defaultActiveSystemId?: string;
  /** 业务系统切换回调 */
  onSystemChange?: (systemId: string, system?: PortalMenuItem) => void;
  /** 侧边栏菜单上方附加内容 */
  siderExtra?: React.ReactNode;
  /** 侧边栏底部自定义内容 */
  siderFooter?: React.ReactNode;
  /** 头部左侧（折叠按钮右侧）附加内容 */
  headerLeftExtra?: React.ReactNode;
  /** 自定义渲染头部右侧区域 */
  headerRightRender?: (defaultNode: React.ReactNode) => React.ReactNode;
  /** 受控明暗主题（向后兼容旧 API，优先级低于 themeConfig.mode / themeConfig.siderTheme） */
  theme?: PortalTheme;
  /** 非受控默认明暗主题（向后兼容旧 API） */
  defaultTheme?: PortalTheme;
  /** 侧边栏主题切换回调（向后兼容） */
  onThemeChange?: (theme: PortalTheme) => void;
  /** 受控全功能主题配置（外观模式、侧栏风格、全局主色、紧凑密度、圆角） */
  themeConfig?: PortalThemeConfig;
  /** 非受控默认全功能主题配置 */
  defaultThemeConfig?: PortalThemeConfig;
  /** 全功能主题配置变更回调 */
  onThemeConfigChange?: (config: Required<PortalThemeConfig>) => void;
  /** 是否由 PortalLayout 内部包裹 Ant Design ConfigProvider 自动应用主题，默认 true；仅在显式配置或用户交互后生效，不覆盖外部既有主题 */
  applyThemeToProvider?: boolean;
  /** 是否将非受控主题切换结果自动持久化至 localStorage 并在页面刷新后自动恢复（复用 themeStorageKey），默认 true；局部沙箱预览可设为 false */
  persistTheme?: boolean;
  /** 是否将门户当前主题自动同步至同域 iframe 子应用（localStorage + 同源 postMessage 双通道），默认 true；局部沙箱预览或业务自管广播时可设为 false */
  syncThemeToIframe?: boolean;
  /** 同域主题同步共享 localStorage key 与 postMessage 通道标识，默认 EZ_THEME_SYNC_STORAGE_KEY */
  themeStorageKey?: string;
  /** 自定义主题切换器外露主色预设色板 */
  themeColorPresets?: readonly PortalThemeColorPreset[];
  /** 自定义主题切换器圆角选项（px） */
  themeRadiusOptions?: readonly number[];
  /** 是否在展开面板内允许自定义取色，默认 true */
  allowCustomPrimaryColor?: boolean;
  /** 主题切换器展开面板标题，默认 '外观与主题' */
  themeSwitchTitle?: React.ReactNode;
  /** 是否显示主题切换器，默认 true */
  showThemeSwitch?: boolean;
  /** 深色模式提示文案（向后兼容保留） */
  darkModeLabel?: React.ReactNode;
  /** 浅色模式提示文案（向后兼容保留） */
  lightModeLabel?: React.ReactNode;
  /** 受控侧边栏折叠状态 */
  collapsed?: boolean;
  /** 非受控侧边栏默认折叠状态 */
  defaultCollapsed?: boolean;
  /** 侧边栏折叠状态变化回调 */
  onCollapsedChange?: (collapsed: boolean) => void;
  /** 自动收起侧边栏断点宽度 */
  breakpointWidth?: number;
  /** 移动端断点宽度 */
  mobileBreakpointWidth?: number;
  /** 数据是否准备就绪（如菜单异步加载状态）。若菜单异步加载，建议在菜单就绪前传入 false，就绪后再设为 true，避免初始恢复与持久化在空菜单期间触发；默认 true */
  ready?: boolean;
  /** 首页页签配置 */
  homeTab?: PortalHomeTabConfig;
  /** 自定义首页内容渲染函数 */
  renderHome?: (context: PortalHomeRenderContext) => React.ReactNode;
  /** 是否展示首页页签，默认 true */
  showHomeTab?: boolean;
  /** 初始需要打开的菜单 ID */
  initialMenuId?: string;
  /** 初始打开菜单的附加参数 */
  initialMenuParam?: string;
  /** 初始自定义页签配置 */
  initialTab?: PortalOpenTabOptions;
  /** 是否持久化已打开页签（异步加载菜单时请配合 ready 属性使用，避免空菜单期间误覆盖本地存储），默认 false */
  persistTabs?: boolean;
  /** 页签持久化存储 key */
  persistenceKey?: string;
  /** 是否恢复本地持久化页签，默认 true */
  restorePersistedTabs?: boolean;
  /** 是否展示顶部页签栏，默认 true */
  showTopTabBar?: boolean;
  /** 页签快捷操作入口展示位置，默认 `'header'`（位于顶部页签栏右端，不遮挡内容区） */
  tabActionPlacement?: PortalTabActionPlacement;
  /** 是否展示页签快捷操作入口（向后兼容旧属性，传入 false 且未指定 tabActionPlacement 时隐藏），默认 true */
  showTabActionFloat?: boolean;
  /** 额外的页签快捷操作项 */
  extraTabActions?: PortalTabActionItem[];
  /** iframe 加载超时时间（毫秒） */
  iframeTimeoutMs?: number;
  /** 是否在 iframe URL 上追加时间戳防止缓存，默认 true */
  appendTimestamp?: boolean;
  /** 自定义菜单 URL 解析函数 */
  resolveMenuUrl?: (menu: PortalMenuItem, menuParam?: string) => string;
  /** 自定义页签内容渲染函数 */
  renderTabContent?: (tab: PortalTabItem, helpers: PortalTabRenderHelpers) => React.ReactNode;
  /** 获取页签分享链接 */
  getTabShareLink?: (tab: PortalTabItem) => string;
  /** 自定义菜单权限检查函数 */
  checkMenuPermission?: PortalMenuPermissionChecker;
  /** 点击菜单回调 */
  onMenuClick?: (menu: PortalMenuItem, menuParam?: string) => void;
  /** 激活页签变化回调 */
  onTabChange?: (activeKey: string, tab?: PortalTabItem) => void;
  /** 打开新页签回调 */
  onTabOpen?: (tab: PortalTabItem) => void;
  /** 关闭页签回调 */
  onTabClose?: (targetKey: string, nextActiveKey: string, nextTabs: PortalTabItem[]) => void;
  /** 刷新页签回调 */
  onTabRefresh?: (tab: PortalTabItem) => void;
  /** 页签列表变更回调 */
  onTabsChange?: (tabs: PortalTabItem[], activeKey: string) => void;
  /** iframe 加载完成回调 */
  onIframeLoad?: (iframe: HTMLIFrameElement, tab: PortalTabItem) => void;
  /** 复制链接回调 */
  onCopyLink?: (link: string, success: boolean, tab: PortalTabItem) => void;
  /** 根节点自定义类名 */
  className?: string;
  /** 根节点自定义样式 */
  style?: React.CSSProperties;
}
