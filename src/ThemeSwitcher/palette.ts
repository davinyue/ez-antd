import type { GlobalToken } from 'antd';
import { mixColors, withAlpha } from '../theme';

/**
 * 布局通用调色板（以 PortalLayout 视觉配色为准，供 AppLayout 与 PortalLayout 共用）
 */
export interface LayoutPalette {
  /** 页面整体画布背景 */
  pageBg: string;
  /** 顶部栏与卡片表面背景 */
  cardBg: string;
  /** 通用边框分割色 */
  borderColor: string;
  /** 顶部栏柔和阴影 */
  shadowSoft: string;
  /** 菜单选中项左侧指示条颜色 */
  selectedIndicatorColor: string;
  /** 暗色侧栏主背景 */
  darkSidebarBg: string;
  /** 暗色侧栏内嵌面板（含主题切换器条/浮层）背景 */
  darkSidebarPanel: string;
  /** 暗色侧栏内嵌面板边框 */
  darkSidebarPanelBorder: string;
  /** 暗色侧栏主文字色 */
  darkSidebarText: string;
  /** 暗色侧栏次级/弱化文字色 */
  darkSidebarTextMuted: string;
  /** 暗色侧栏右侧 1px 分割线颜色 */
  darkSiderDivider: string;
  /** 暗色侧栏 Logo 渐变色 */
  darkLogoGradient: string;
  /** 暗色收起态子菜单/下拉弹层背景 */
  darkPopupBg: string;
  /** 暗色收起态子菜单/下拉弹层边框 */
  darkPopupBorder: string;
  /** 暗色收起态子菜单/下拉弹层阴影 */
  darkPopupShadow: string;
  /** 暗色菜单项文字色 */
  darkMenuItemText: string;
  /** 暗色子菜单标题文字色 */
  darkMenuSubmenuText: string;
  /** 暗色悬浮弹层菜单项文字色 */
  darkMenuPopupText: string;
  /** 暗色菜单悬浮背景 */
  darkMenuHoverBg: string;
  /** 暗色菜单选中背景 */
  darkMenuSelectedBg: string;
  /** 暗色菜单选中文字色 */
  darkMenuSelectedText: string;
  /** 暗色侧栏滚动条默认滑块色 */
  darkScrollbarThumb: string;
  /** 暗色侧栏滚动条悬浮滑块色 */
  darkScrollbarThumbHover: string;
  /** 暗色侧栏滚动条激活滑块色 */
  darkScrollbarThumbActive: string;
  /** 浅色侧栏主背景 */
  lightSidebarBg: string;
  /** 浅色侧栏内嵌面板背景 */
  lightSidebarPanel: string;
  /** 浅色侧栏内嵌面板边框 */
  lightSidebarPanelBorder: string;
  /** 浅色侧栏主文字色 */
  lightSidebarText: string;
  /** 浅色侧栏次级/弱化文字色 */
  lightSidebarTextMuted: string;
  /** 浅色侧栏右侧 1px 分割线颜色 */
  lightSiderDivider: string;
  /** 浅色侧栏 Logo 渐变色 */
  lightLogoGradient: string;
  /** 浅色菜单项文字色 */
  lightMenuItemText: string;
  /** 浅色菜单悬浮背景 */
  lightMenuHoverBg: string;
  /** 浅色菜单悬浮文字色 */
  lightMenuHoverText: string;
  /** 浅色菜单选中背景 */
  lightMenuSelectedBg: string;
  /** 浅色菜单选中文字色 */
  lightMenuSelectedColor: string;
  /** 浅色侧栏滚动条默认滑块色 */
  lightScrollbarThumb: string;
  /** 浅色侧栏滚动条悬浮滑块色 */
  lightScrollbarThumbHover: string;
  /** 浅色侧栏滚动条激活滑块色 */
  lightScrollbarThumbActive: string;
  /** 内容区滚动条滑块色 */
  contentScrollbarThumb: string;
  /** 内容区滚动条轨道色 */
  contentScrollbarTrack: string;
}

/**
 * 根据当前 Ant Design Token 与暗黑算法态生成统一布局调色板
 *
 * 严格遵循 PortalLayout 的配色体系，确保 AppLayout 与 PortalLayout
 * 在浅色、暗黑、自定义主色及紧凑模式下具备一致的视觉观感。
 *
 * @param token Ant Design 全局设计令牌
 * @param isDark 当前是否处于暗黑算法主题
 * @returns 统一布局调色板
 */
export function getLayoutPalette(token: GlobalToken, isDark: boolean): LayoutPalette {
  const darkSidebarBg = isDark ? mixColors(token.colorBgContainer, '#0b1120', 0.45) : '#0f1629';
  const darkSidebarPanel = isDark ? mixColors(token.colorBgElevated, '#111a2e', 0.45) : '#151f35';
  const darkSidebarPanelBorder = isDark
    ? mixColors(token.colorBorderSecondary, '#233153', 0.5)
    : '#233153';
  const darkPopupBg = isDark ? mixColors(token.colorBgElevated, '#0f172a', 0.55) : '#151f35';
  const darkPopupBorder = isDark ? token.colorBorderSecondary : '#263556';

  return {
    pageBg: token.colorBgLayout,
    cardBg: token.colorBgContainer,
    borderColor: token.colorBorderSecondary,
    shadowSoft: isDark
      ? `0 10px 30px ${withAlpha('#000000', 0.42)}`
      : `0 10px 30px ${withAlpha('#0f172a', 0.08)}`,
    selectedIndicatorColor: withAlpha(token.colorPrimary, 0.85),

    darkSidebarBg,
    darkSidebarPanel,
    darkSidebarPanelBorder,
    darkSidebarText: '#e5edff',
    darkSidebarTextMuted: '#92a0bf',
    darkSiderDivider: isDark
      ? withAlpha(token.colorBorderSecondary, 0.4)
      : 'rgba(255, 255, 255, 0.06)',
    darkLogoGradient: `linear-gradient(90deg, #ffffff 0%, ${mixColors('#ffffff', token.colorPrimaryHover, 0.35)} 55%, ${mixColors(token.colorPrimaryHover, '#7dd3fc', 0.4)} 100%)`,
    darkPopupBg,
    darkPopupBorder,
    darkPopupShadow: `0 14px 36px ${withAlpha('#020617', 0.48)}`,
    darkMenuItemText: '#d7deef',
    darkMenuSubmenuText: '#d7e2f8',
    darkMenuPopupText: '#dbe4f7',
    darkMenuHoverBg: 'rgba(255, 255, 255, 0.08)',
    darkMenuSelectedBg: withAlpha(token.colorPrimary, 0.24),
    darkMenuSelectedText: '#ffffff',
    darkScrollbarThumb: 'rgba(148, 163, 184, 0.2)',
    darkScrollbarThumbHover: 'rgba(148, 163, 184, 0.4)',
    darkScrollbarThumbActive: 'rgba(148, 163, 184, 0.62)',

    lightSidebarBg: token.colorBgContainer,
    lightSidebarPanel: token.colorFillTertiary,
    lightSidebarPanelBorder: token.colorBorderSecondary,
    lightSidebarText: token.colorText,
    lightSidebarTextMuted: token.colorTextSecondary,
    lightSiderDivider: token.colorBorderSecondary,
    lightLogoGradient: `linear-gradient(90deg, ${token.colorText} 0%, ${token.colorPrimary} 100%)`,
    lightMenuItemText: token.colorTextSecondary,
    lightMenuHoverBg: token.colorFillTertiary,
    lightMenuHoverText: token.colorText,
    lightMenuSelectedBg: withAlpha(token.colorPrimary, isDark ? 0.22 : 0.14),
    lightMenuSelectedColor: isDark ? token.colorTextLightSolid : token.colorPrimary,
    lightScrollbarThumb: withAlpha(token.colorTextTertiary, 0.22),
    lightScrollbarThumbHover: withAlpha(token.colorTextTertiary, 0.4),
    lightScrollbarThumbActive: withAlpha(token.colorTextSecondary, 0.58),

    contentScrollbarThumb: withAlpha(token.colorTextTertiary, 0.3),
    contentScrollbarTrack: token.colorFillQuaternary,
  };
}
