import type React from 'react';
import type { ThemeConfig } from 'antd';

/**
 * 布局侧边栏明暗风格类型
 */
export type LayoutTheme = 'light' | 'dark';

/**
 * 布局全局外观模式类型
 */
export type LayoutThemeMode = 'light' | 'dark' | 'system';

/**
 * 布局全局主色预设项
 */
export interface LayoutThemeColorPreset {
  /** 颜色名称（用于提示与无障碍标签） */
  label: string;
  /** 十六进制颜色值，如 '#1677ff' */
  value: string;
}

/**
 * 布局全功能主题配置（供 AppLayout / PortalLayout 共用）
 */
export interface LayoutThemeConfig {
  /** 全局外观模式：浅色 / 暗黑 / 跟随系统（同步驱动全局算法与左侧菜单栏明暗） */
  mode?: LayoutThemeMode;
  /** 导航侧栏风格（与全局外观明暗强一致；仅在未显式指定 mode 时作为兼容回退） */
  siderTheme?: LayoutTheme;
  /** 全局主色（同步驱动 colorPrimary / colorInfo / colorLink） */
  colorPrimary?: string;
  /** 是否开启紧凑模式（compactAlgorithm） */
  compact?: boolean;
  /** 基础组件圆角（单位：px） */
  borderRadius?: number;
}

/**
 * 公共方案 C 主题切换器组件属性
 */
export interface ThemeSwitcherProps {
  /** 当前生效的完整主题配置 */
  value: Required<LayoutThemeConfig>;
  /** 实际解析后的全局是否为暗黑外观（处理 mode='system' 后的结果） */
  resolvedDark: boolean;
  /** 当前侧边栏是否处于收起态（80px） */
  collapsed?: boolean;
  /** 主色预设色板列表（展开态快捷条展示前 5 项，自定义面板在超过 5 项或收起态 Popover 中全量展示） */
  colorPresets?: readonly LayoutThemeColorPreset[];
  /** 圆角可选项列表（默认 [2, 6, 10]） */
  radiusOptions?: readonly number[];
  /** 是否显示自定义取色器，默认 true */
  allowCustomColor?: boolean;
  /** 展开面板标题，默认 '外观与主题' */
  title?: React.ReactNode;
  /** 主题配置局部更新回调 */
  onChange: (patch: Partial<LayoutThemeConfig>) => void;
  /** 恢复默认主题回调 */
  onReset: () => void;
}

/**
 * useLayoutTheme Hook 入参配置（AppLayout 与 PortalLayout 共用）
 */
export interface UseLayoutThemeOptions {
  /** 受控明暗主题（兼容旧版 theme prop） */
  theme?: LayoutTheme;
  /** 非受控默认明暗主题（兼容旧版 defaultTheme prop） */
  defaultTheme?: LayoutTheme;
  /** 明暗主题切换回调（兼容旧版 onThemeChange prop） */
  onThemeChange?: (theme: LayoutTheme) => void;
  /** 受控全功能主题配置 */
  themeConfig?: LayoutThemeConfig;
  /** 非受控默认全功能主题配置 */
  defaultThemeConfig?: LayoutThemeConfig;
  /** 全功能主题配置变更回调 */
  onThemeConfigChange?: (config: Required<LayoutThemeConfig>) => void;
  /** 是否在布局内部包裹 Ant Design ConfigProvider 自动应用主题，默认 true */
  applyThemeToProvider?: boolean;
  /** 是否将非受控主题切换结果自动持久化到 localStorage 并在刷新后自动恢复，默认 true */
  persistTheme?: boolean;
  /** 本地主题持久化与同域同步共享 localStorage key，默认 EZ_THEME_SYNC_STORAGE_KEY */
  themeStorageKey?: string;
}

/**
 * useLayoutTheme Hook 返回结果
 */
export interface UseLayoutThemeResult {
  /** 当前完整解算后的主题配置 */
  resolvedThemeConfig: Required<LayoutThemeConfig>;
  /** 实际解析后的全局是否为暗黑外观 */
  resolvedDark: boolean;
  /** 当前生效的左侧菜单栏明暗风格（与全局明暗强一致） */
  effectiveSiderTheme: LayoutTheme;
  /** 是否需要启用内部 ConfigProvider 主题覆盖 */
  shouldApplyInternalTheme: boolean;
  /** 是否存在任意受控主题属性（受控 theme 或 themeConfig 字段） */
  hasControlledTheme: boolean;
  /** 是否存在已持久化的用户主题偏好（来自本地缓存恢复或本次非受控交互） */
  hasPersistedTheme: boolean;
  /** 传给内部 Ant Design ConfigProvider 的主题对象（未启用覆盖时为稳定继承对象） */
  providerTheme: ThemeConfig;
  /** 是否需要包裹内部 ConfigProvider */
  applyThemeToProvider: boolean;
  /** 局部更新主题配置 */
  updateThemeConfig: (patch: Partial<LayoutThemeConfig>) => void;
  /** 仅按明暗风格更新主题（兼容旧版 setTheme） */
  updateSiderTheme: (nextTheme: LayoutTheme) => void;
  /** 恢复默认主题配置 */
  resetThemeConfig: () => void;
  /** 同步获取最新生效主题配置快照（用于 ref.getThemeConfig） */
  getThemeConfig: () => Required<LayoutThemeConfig>;
  /** 使用稳定树结构的 AntdConfigProvider 包裹布局主体（切主题不卸载子组件） */
  wrapWithThemeProvider: (children: React.ReactNode) => React.ReactElement;
}
