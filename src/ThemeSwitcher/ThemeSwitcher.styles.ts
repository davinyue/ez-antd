import { Keyframes, type CSSObject } from '@ant-design/cssinjs';
import { createEzStyle, withAlpha } from '../theme';

/** 原地向上展开面板入场动效 */
const ezThemePanelSlideUp = new Keyframes('portalThemePanelSlideUp', {
  from: {
    opacity: 0,
    transform: 'translateY(8px) scale(0.98)',
  },
  to: {
    opacity: 1,
    transform: 'translateY(0) scale(1)',
  },
});

/**
 * 公共 ThemeSwitcher（方案 C）样式 Hook
 *
 * 供 AppLayout 与 PortalLayout 共用，支持：
 * 1. 展开态侧栏底部单行快捷条（明暗快切 + 5 主色圆点 + 展开箭头）
 * 2. 侧栏内原地向上浮层展开的高级主题面板（浅色下不透明防底字穿透，不挤压菜单高度）
 * 3. 收起态（80px）居中徽章按钮及右侧 Popover 弹层面板
 * 4. 通过 `--ez-theme-switcher-*` 与 `--portal-sidebar-*` 兼容变量自适应不同布局侧栏底色
 */
export const useThemeSwitcherStyle = createEzStyle(
  'PortalThemeSwitcher',
  ({ token, antPrefixCls, isDark }) => {
    const surfaceBg = isDark ? token.colorBgElevated : token.colorBgContainer;
    const elevatedSurfaceBg = token.colorBgElevated;
    const subtleBg = isDark ? withAlpha(token.colorText, 0.08) : token.colorFillTertiary;
    const panelShadow = isDark
      ? `0 -12px 32px ${withAlpha('#000000', 0.48)}, 0 4px 16px ${withAlpha('#000000', 0.36)}`
      : `0 -10px 28px ${withAlpha('#0f172a', 0.14)}, 0 2px 10px ${withAlpha('#0f172a', 0.06)}`;

    /** 展开态原地浮层与收起态 Popover 复用的内部表单项样式 */
    const panelContentRules: CSSObject = {
      '.portal_theme_switcher__panel_header': {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
        paddingBottom: 10,
        marginBottom: 10,
        borderBottom: '1px solid var(--pts-divider)',
      },

      '.portal_theme_switcher__panel_title': {
        display: 'inline-flex',
        alignItems: 'center',
        gap: 7,
        fontSize: 12,
        fontWeight: 600,
        color: 'var(--pts-text)',
        minWidth: 0,
      },

      '.portal_theme_switcher__title_dot': {
        width: 8,
        height: 8,
        borderRadius: '50%',
        background: token.colorPrimary,
        boxShadow: `0 0 0 3px ${withAlpha(token.colorPrimary, 0.22)}`,
        flexShrink: 0,
      },

      '.portal_theme_switcher__reset_btn': {
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        padding: '2px 6px',
        border: 'none',
        borderRadius: Math.min(token.borderRadiusSM, 6),
        background: 'transparent',
        color: 'var(--pts-muted)',
        fontSize: 11,
        lineHeight: 1.4,
        cursor: 'pointer',
        transition: `color ${token.motionDurationMid} ease, background-color ${token.motionDurationMid} ease`,

        '&:hover': {
          color: token.colorPrimary,
          background: 'var(--pts-hover-bg)',
        },
      },

      '.portal_theme_switcher__section': {
        display: 'flex',
        flexDirection: 'column',
        gap: 6,

        '& + .portal_theme_switcher__section': {
          marginTop: 10,
        },
      },

      '.portal_theme_switcher__row': {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
        marginTop: 10,
      },

      '.portal_theme_switcher__label': {
        fontSize: 12,
        color: 'var(--pts-muted)',
        whiteSpace: 'nowrap',
        flexShrink: 0,
      },

      '.portal_theme_switcher__segment': {
        display: 'flex',
        alignItems: 'center',
        gap: 2,
        padding: 2,
        borderRadius: Math.min(token.borderRadius, 8),
        background: 'var(--pts-segment-bg)',
        border: '1px solid var(--pts-divider)',
      },

      '.portal_theme_switcher__segment_btn': {
        flex: '1 1 0',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
        height: 24,
        padding: '0 8px',
        border: 'none',
        borderRadius: Math.max(Math.min(token.borderRadiusSM, 6), 2),
        background: 'transparent',
        color: 'var(--pts-muted)',
        fontSize: 11,
        fontWeight: 500,
        cursor: 'pointer',
        whiteSpace: 'nowrap',
        transition: `all ${token.motionDurationFast} ease`,

        '&:hover:not(:disabled)': {
          color: 'var(--pts-text)',
        },

        '&:disabled': {
          opacity: 0.42,
          cursor: 'not-allowed',
        },

        '&.portal_theme_switcher__segment_btn--active': {
          background: token.colorPrimary,
          color: token.colorTextLightSolid,
          fontWeight: 600,
          boxShadow: `0 2px 6px ${withAlpha(token.colorPrimary, 0.3)}`,
        },
      },

      '.portal_theme_switcher__color_row': {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
      },

      '.portal_theme_switcher__swatches': {
        display: 'flex',
        alignItems: 'center',
        gap: 7,
        flexWrap: 'wrap',
      },

      '.portal_theme_switcher__custom_color': {
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
      },

      '.portal_theme_switcher__hex': {
        fontSize: 11,
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
        color: token.colorPrimary,
        fontWeight: 600,
      },

      '.portal_theme_switcher__picker_label': {
        position: 'relative',
        width: 20,
        height: 20,
        borderRadius: '50%',
        border: '1.5px solid var(--pts-divider)',
        background:
          'conic-gradient(#ff4d4f, #faad14, #52c41a, #1677ff, #722ed1, #eb2f96, #ff4d4f)',
        cursor: 'pointer',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        flexShrink: 0,
        transition: `transform ${token.motionDurationFast} ease`,

        '&:hover': {
          transform: 'scale(1.1)',
        },

        'input[type="color"]': {
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          opacity: 0,
          cursor: 'pointer',
          padding: 0,
          border: 'none',
        },
      },

      '.portal_theme_switcher__dot': {
        position: 'relative',
        width: 16,
        height: 16,
        padding: 0,
        border: 'none',
        borderRadius: '50%',
        cursor: 'pointer',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        opacity: 0.88,
        transition: `transform ${token.motionDurationFast} ease, box-shadow ${token.motionDurationFast} ease, opacity ${token.motionDurationFast} ease`,

        '&:hover': {
          opacity: 1,
          transform: 'scale(1.14)',
        },

        '&:focus-visible': {
          outline: `2px solid ${token.colorPrimary}`,
          outlineOffset: 2,
        },

        '&.portal_theme_switcher__dot--active': {
          opacity: 1,
          transform: 'scale(1.12)',
          boxShadow: '0 0 0 2px var(--pts-dot-ring-gap), 0 0 0 3.5px currentColor',
        },
      },

      '.portal_theme_switcher__dot_check': {
        color: '#ffffff',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none',
      },
    };

    const rootStyles: CSSObject = {
      '.portal_theme_switcher': {
        // 优先级：通用 --ez-theme-switcher-* > PortalLayout 既有的 --portal-sidebar-* > Ant Design Token fallback
        '--pts-text': `var(--ez-theme-switcher-text, var(--portal-sidebar-text, ${token.colorText}))`,
        '--pts-muted': `var(--ez-theme-switcher-muted, var(--portal-sidebar-text-muted, ${token.colorTextSecondary}))`,
        '--pts-bar-bg': `var(--ez-theme-switcher-bar-bg, var(--portal-sidebar-panel, ${subtleBg}))`,
        '--pts-floating-bg': `var(--ez-theme-switcher-panel-bg, ${elevatedSurfaceBg})`,
        '--pts-panel-border': `var(--ez-theme-switcher-border, var(--portal-sidebar-panel-border, ${token.colorBorderSecondary}))`,
        '--pts-divider': `var(--ez-theme-switcher-border, var(--portal-sidebar-panel-border, ${token.colorBorderSecondary}))`,
        '--pts-hover-bg': subtleBg,
        '--pts-segment-bg': subtleBg,
        '--pts-dot-ring-gap': isDark ? elevatedSurfaceBg : token.colorBgContainer,

        '&.portal_theme_switcher--dark': {
          '--pts-text': `var(--ez-theme-switcher-text, var(--portal-sidebar-text, ${isDark ? token.colorText : '#e5edff'}))`,
          '--pts-muted': `var(--ez-theme-switcher-muted, var(--portal-sidebar-text-muted, ${isDark ? token.colorTextSecondary : '#92a0bf'}))`,
          '--pts-bar-bg': `var(--ez-theme-switcher-bar-bg, var(--portal-sidebar-panel, ${isDark ? subtleBg : '#151f35'}))`,
          '--pts-floating-bg': `var(--ez-theme-switcher-panel-bg, var(--portal-sidebar-panel, ${isDark ? elevatedSurfaceBg : '#151f35'}))`,
          '--pts-panel-border': `var(--ez-theme-switcher-border, var(--portal-sidebar-panel-border, ${isDark ? token.colorBorderSecondary : '#233153'}))`,
          '--pts-divider': `var(--ez-theme-switcher-border, var(--portal-sidebar-panel-border, ${isDark ? token.colorBorderSecondary : '#233153'}))`,
          '--pts-hover-bg': 'rgba(148, 163, 184, 0.14)',
          '--pts-segment-bg': 'rgba(148, 163, 184, 0.1)',
          '--pts-dot-ring-gap': `var(--ez-theme-switcher-panel-bg, var(--portal-sidebar-panel, ${isDark ? elevatedSurfaceBg : '#151f35'}))`,
        },

        position: 'relative',
        zIndex: 20,
        width: '100%',
        minHeight: 'var(--portal-theme-switch-height, 64px)',
        padding: `10px ${token.paddingSM}px`,
        marginTop: 'auto',
        boxSizing: 'border-box',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',

        '.portal_theme_switcher__bar': {
          width: '100%',
          height: 40,
          padding: '0 8px',
          borderRadius: Math.min(token.borderRadiusLG + 4, 12),
          background: 'var(--pts-bar-bg)',
          border: '1px solid var(--pts-panel-border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
          boxSizing: 'border-box',
          transition: `border-color ${token.motionDurationMid} ease, box-shadow ${token.motionDurationMid} ease, background-color ${token.motionDurationMid} ease`,

          '&.portal_theme_switcher__bar--open': {
            borderColor: withAlpha(token.colorPrimary, 0.58),
            boxShadow: `0 0 0 2px ${withAlpha(token.colorPrimary, 0.14)}`,
          },
        },

        '.portal_theme_switcher__icon_btn': {
          width: 26,
          height: 26,
          padding: 0,
          border: 'none',
          borderRadius: Math.min(token.borderRadius, 7),
          background: 'var(--pts-hover-bg)',
          color: 'var(--pts-text)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          flexShrink: 0,
          transition: `background-color ${token.motionDurationFast} ease, color ${token.motionDurationFast} ease, transform ${token.motionDurationMid} cubic-bezier(0.22, 1, 0.36, 1)`,

          '&:hover': {
            color: token.colorPrimary,
            background: withAlpha(token.colorPrimary, 0.16),
          },

          '&:focus-visible': {
            outline: `2px solid ${token.colorPrimary}`,
            outlineOffset: 1,
          },

          '&.portal_theme_switcher__icon_btn--active': {
            background: token.colorPrimary,
            color: token.colorTextLightSolid,
          },
        },

        '.portal_theme_switcher__arrow': {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: `transform ${token.motionDurationMid} cubic-bezier(0.22, 1, 0.36, 1)`,

          '&.portal_theme_switcher__arrow--open': {
            transform: 'rotate(180deg)',
          },
        },

        '.portal_theme_switcher__bar_swatches': {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 7,
          flex: '1 1 auto',
          minWidth: 0,
        },

        '.portal_theme_switcher__panel': {
          position: 'absolute',
          left: token.paddingSM,
          right: token.paddingSM,
          bottom: 'calc(100% + 2px)',
          zIndex: 30,
          padding: 12,
          borderRadius: Math.min(token.borderRadiusLG + 4, 14),
          background: 'var(--pts-floating-bg)',
          border: '1px solid var(--pts-panel-border)',
          boxShadow: panelShadow,
          animationName: ezThemePanelSlideUp,
          animationDuration: '0.18s',
          animationTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
          animationFillMode: 'both',
        },

        '.portal_theme_switcher__compact_btn': {
          position: 'relative',
          width: 40,
          height: 40,
          padding: 0,
          borderRadius: Math.min(token.borderRadiusLG + 4, 12),
          background: 'var(--pts-bar-bg)',
          border: '1px solid var(--pts-panel-border)',
          color: 'var(--pts-text)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          transition: `border-color ${token.motionDurationMid} ease, box-shadow ${token.motionDurationMid} ease, transform ${token.motionDurationFast} ease`,

          '&:hover': {
            borderColor: withAlpha(token.colorPrimary, 0.65),
            transform: 'translateY(-1px)',
          },

          '&:focus-visible': {
            outline: `2px solid ${token.colorPrimary}`,
            outlineOffset: 2,
          },

          '&.portal_theme_switcher__compact_btn--open': {
            borderColor: token.colorPrimary,
            boxShadow: `0 0 0 2px ${withAlpha(token.colorPrimary, 0.2)}`,
          },
        },

        '.portal_theme_switcher__compact_badge': {
          width: 22,
          height: 22,
          borderRadius: '50%',
          background: token.colorPrimary,
          color: token.colorTextLightSolid,
          boxShadow: `0 0 0 3px ${withAlpha(token.colorPrimary, 0.22)}`,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
        },

        ...panelContentRules,
      },

      // 收起态通过 Ant Design Popover 挂载至 body 的主题面板
      '.portal_theme_switcher_popover': {
        '--pts-text': token.colorText,
        '--pts-muted': token.colorTextSecondary,
        '--pts-bar-bg': surfaceBg,
        '--pts-floating-bg': surfaceBg,
        '--pts-panel-border': token.colorBorderSecondary,
        '--pts-divider': token.colorBorderSecondary,
        '--pts-hover-bg': subtleBg,
        '--pts-segment-bg': subtleBg,
        '--pts-dot-ring-gap': surfaceBg,

        [`.${antPrefixCls}-popover-container, .${antPrefixCls}-popover-inner`]: {
          padding: 14,
          borderRadius: Math.min(token.borderRadiusLG + 4, 14),
          background: surfaceBg,
          border: `1px solid ${token.colorBorderSecondary}`,
          boxShadow: isDark
            ? `0 16px 40px ${withAlpha('#000000', 0.56)}`
            : `0 14px 36px ${withAlpha('#0f172a', 0.14)}`,
        },

        '.portal_theme_switcher__popover_content': {
          width: 248,
        },

        ...panelContentRules,
      },

      '@media (prefers-reduced-motion: reduce)': {
        '.portal_theme_switcher': {
          '.portal_theme_switcher__panel': {
            animationDuration: '0.001ms !important',
            animationIterationCount: 1,
          },
          '.portal_theme_switcher__bar, .portal_theme_switcher__compact_btn, .portal_theme_switcher__arrow, .portal_theme_switcher__dot, .portal_theme_switcher__icon_btn, .portal_theme_switcher__segment_btn, .portal_theme_switcher__picker_label, .portal_theme_switcher__reset_btn': {
            transition: 'none !important',
          },
        },
        '.portal_theme_switcher_popover': {
          '.portal_theme_switcher__dot, .portal_theme_switcher__segment_btn, .portal_theme_switcher__picker_label, .portal_theme_switcher__reset_btn': {
            transition: 'none !important',
          },
        },
      },
    };

    return [ezThemePanelSlideUp, rootStyles];
  },
);
