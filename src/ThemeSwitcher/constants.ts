import type { LayoutThemeColorPreset, LayoutThemeConfig } from './types';

/**
 * 布局侧边栏明暗风格常量
 */
export const LAYOUT_THEME = {
  /** 浅色主题 */
  LIGHT: 'light',
  /** 深色主题 */
  DARK: 'dark',
} as const;

/**
 * 布局全局外观模式常量
 */
export const LAYOUT_THEME_MODE = {
  /** 浅色外观 */
  LIGHT: 'light',
  /** 暗黑外观 */
  DARK: 'dark',
  /** 跟随操作系统外观 */
  SYSTEM: 'system',
} as const;

/**
 * 方案 C 外露默认全局主色色板（5 个核心品牌色）
 */
export const DEFAULT_LAYOUT_THEME_COLORS: readonly LayoutThemeColorPreset[] = [
  { label: '拂晓蓝', value: '#1677ff' },
  { label: '翡翠绿', value: '#00b96b' },
  { label: '极客靛', value: '#4c6fff' },
  { label: '酱紫色', value: '#722ed1' },
  { label: '火山橙', value: '#fa541c' },
] as const;

/**
 * 主题切换器默认圆角选项（单位：px）
 */
export const DEFAULT_LAYOUT_BORDER_RADIUS_OPTIONS: readonly number[] = [2, 6, 10] as const;

/**
 * 布局全功能主题默认配置
 */
export const DEFAULT_LAYOUT_THEME_CONFIG: Required<LayoutThemeConfig> = {
  mode: LAYOUT_THEME_MODE.LIGHT,
  siderTheme: LAYOUT_THEME.LIGHT,
  colorPrimary: '#1677ff',
  compact: false,
  borderRadius: 6,
};
