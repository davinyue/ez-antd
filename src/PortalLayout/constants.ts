import {
  DEFAULT_LAYOUT_BORDER_RADIUS_OPTIONS,
  DEFAULT_LAYOUT_THEME_COLORS,
  DEFAULT_LAYOUT_THEME_CONFIG,
  LAYOUT_THEME,
  LAYOUT_THEME_MODE,
} from '../ThemeSwitcher';

/**
 * 门户布局默认常量配置
 */
export const PORTAL_LAYOUT_CONSTANTS = {
  /** PC 端侧边栏收起宽度 */
  COLLAPSED_WIDTH_PC: 80,
  /** 移动端侧边栏收起宽度 */
  COLLAPSED_WIDTH_MOBILE: 0,
  /** 侧边栏自动收起响应式断点宽度 */
  BREAKPOINT_WIDTH: 1300,
  /** 移动端判定断点宽度 */
  MOBILE_BREAKPOINT_WIDTH: 768,
  /** 默认首页页签 key */
  DEFAULT_HOME_TAB_KEY: 'index',
  /** 默认首页页签名称 */
  DEFAULT_HOME_TAB_LABEL: '欢迎',
  /** 默认页签本地持久化存储 key */
  DEFAULT_PERSISTENCE_KEY: 'ezPortalLayoutTabs',
  /** 默认 iframe 加载超时时间（毫秒） */
  DEFAULT_IFRAME_TIMEOUT_MS: 15000,
  /** 顶级菜单父级 ID 标识 */
  TOP_MENU_PARENT_ID: '$',
  /** 默认应用名称 */
  DEFAULT_APP_NAME: 'Portal',
  /** 默认退出菜单文案 */
  DEFAULT_LOGOUT_TEXT: '退出',
} as const;

/**
 * 门户侧边栏主题风格常量（复用公共 LAYOUT_THEME）
 */
export const PORTAL_THEME = LAYOUT_THEME;

/**
 * 门户全局外观模式常量（复用公共 LAYOUT_THEME_MODE）
 */
export const PORTAL_THEME_MODE = LAYOUT_THEME_MODE;

/**
 * 门户方案 C 外露默认全局主色色板（复用公共 DEFAULT_LAYOUT_THEME_COLORS）
 */
export const DEFAULT_PORTAL_THEME_COLORS = DEFAULT_LAYOUT_THEME_COLORS;

/**
 * 门户主题默认圆角选项（复用公共 DEFAULT_LAYOUT_BORDER_RADIUS_OPTIONS）
 */
export const DEFAULT_PORTAL_BORDER_RADIUS_OPTIONS = DEFAULT_LAYOUT_BORDER_RADIUS_OPTIONS;

/**
 * 门户全功能主题默认配置（复用公共 DEFAULT_LAYOUT_THEME_CONFIG）
 */
export const DEFAULT_PORTAL_THEME_CONFIG = DEFAULT_LAYOUT_THEME_CONFIG;
