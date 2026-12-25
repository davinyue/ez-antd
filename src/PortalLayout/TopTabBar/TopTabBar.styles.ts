import { Keyframes } from '@ant-design/cssinjs';
import type { CSSInterpolation } from '@ant-design/cssinjs';
import { createEzStyle, withAlpha } from '../../theme';

/** 页签右键菜单入场动效 */
const portalTabContextMenuIn = new Keyframes('portalTabContextMenuIn', {
  from: {
    opacity: 0,
    transform: 'translateY(-4px) scale(0.98)',
  },
  to: {
    opacity: 1,
    transform: 'translateY(0) scale(1)',
  },
});

/**
 * 门户顶部横向多页签栏与页签右键菜单样式 Hook
 */
export const useTopTabBarStyle = createEzStyle(
  'PortalTopTabBar',
  ({ token, isDark }): CSSInterpolation => {
    const itemHeight = token.controlHeight + 4;
    const horizontalPadding = token.paddingSM + 2;
    const contextShadow = isDark
      ? `0 12px 32px -4px ${withAlpha('#000000', 0.56)}, 0 0 0 1px ${withAlpha('#ffffff', 0.06)}`
      : `0 12px 30px -6px ${withAlpha('#0f172a', 0.14)}, 0 4px 10px -2px ${withAlpha('#0f172a', 0.06)}`;
    const itemHoverBg = isDark
      ? withAlpha(token.colorPrimary, 0.16)
      : withAlpha(token.colorPrimary, 0.08);
    const dangerHoverBg = isDark
      ? withAlpha(token.colorError, 0.16)
      : token.colorErrorBg;

    return [
      portalTabContextMenuIn,
      {
        '.portal_top_tab_bar': {
          display: 'flex',
          alignItems: 'center',
          height: '100%',
          boxSizing: 'border-box',
          lineHeight: 'normal',
          padding: '6px 0 6px 8px',
          overflowX: 'auto',
          overflowY: 'hidden',
          scrollbarWidth: 'none',
          msOverflowStyle: 'none',
          flex: '1 1 auto',
          minWidth: 0,
          cursor: 'grab',
          userSelect: 'none',

          '&:active': {
            cursor: 'grabbing',
          },

          '&::-webkit-scrollbar': {
            display: 'none',
          },

          '@media (max-width: 767.98px)': {
            display: 'none',
          },

          '.portal_top_tab_bar_inner': {
            display: 'inline-flex',
            alignItems: 'center',
            gap: token.marginXS,
            position: 'relative',
            width: 'max-content',
            minWidth: 'max-content',
            whiteSpace: 'nowrap',
            paddingRight: token.paddingXS,
          },

          '.portal_top_tab_bar_item': {
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: `0 ${horizontalPadding}px`,
            height: itemHeight,
            lineHeight: `${itemHeight}px`,
            background: token.colorBgContainer,
            border: '1px solid transparent',
            borderRadius: token.borderRadiusLG,
            color: token.colorText,
            cursor: 'pointer',
            transition: `all ${token.motionDurationMid} ease`,
            boxShadow: 'none',
            whiteSpace: 'nowrap',
            minWidth: 50,
            maxWidth: 200,
            width: 'auto',
            flex: '0 0 auto',
            overflow: 'hidden',

            '&:hover': {
              background: token.colorFillTertiary,
              color: token.colorPrimary,
            },
          },

          '.portal_top_tab_bar_item_active': {
            background: isDark ? withAlpha(token.colorPrimary, 0.2) : token.colorPrimaryBg,
            borderColor: isDark ? withAlpha(token.colorPrimary, 0.45) : token.colorPrimaryBorder,
            color: isDark ? token.colorPrimaryHover : token.colorPrimary,
            boxShadow: `0 8px 18px ${withAlpha(token.colorPrimary, isDark ? 0.24 : 0.14)}`,
            fontWeight: 600,

            '&:hover': {
              background: isDark ? withAlpha(token.colorPrimary, 0.24) : token.colorPrimaryBgHover,
              color: isDark ? token.colorPrimaryHover : token.colorPrimary,
            },
          },

          '.portal_top_tab_bar_icon': {
            display: 'inline-flex',
            alignItems: 'center',
          },

          '.portal_top_tab_bar_label': {
            display: 'inline-block',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            minWidth: 0,
            maxWidth: 140,
            flex: '1 1 140px',
          },

          '.portal_top_tab_bar_close': {
            fontSize: token.fontSizeSM,
            color: 'inherit',
            flexShrink: 0,
          },

          '.portal_top_tab_bar_divider': {
            width: 2,
            height: 20,
            background: token.colorBorder,
            borderRadius: 2,
          },
        },

        '.portal_top_tab_context_menu': {
          position: 'fixed',
          zIndex: 1100,
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
          padding: 6,
          minWidth: 156,
          borderRadius: token.borderRadiusLG + 2,
          background: isDark ? withAlpha(token.colorBgElevated, 0.98) : token.colorBgElevated,
          border: `1px solid ${token.colorBorderSecondary}`,
          boxShadow: contextShadow,
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          animationName: portalTabContextMenuIn,
          animationDuration: '0.16s',
          animationTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',

          '.portal_top_tab_context_menu_group': {
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
          },

          '.portal_top_tab_context_menu_divider': {
            height: 1,
            margin: '4px 6px',
            background: token.colorBorderSecondary,
          },

          '.portal_top_tab_context_menu_item': {
            display: 'flex',
            alignItems: 'center',
            gap: 9,
            width: '100%',
            height: 34,
            padding: '0 10px',
            border: 'none',
            borderRadius: Math.max(token.borderRadius, 6),
            background: 'transparent',
            color: token.colorText,
            fontSize: 13,
            fontWeight: 500,
            lineHeight: 1,
            textAlign: 'left',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            transition: `background-color ${token.motionDurationFast} ease, color ${token.motionDurationFast} ease`,

            '&:hover:not(:disabled)': {
              background: itemHoverBg,
              color: token.colorPrimary,

              '.portal_top_tab_context_menu_icon': {
                color: token.colorPrimary,
              },
            },

            '&:focus-visible': {
              outline: `2px solid ${withAlpha(token.colorPrimary, 0.45)}`,
              outlineOffset: -2,
            },

            '&.portal_top_tab_context_menu_item_danger:hover:not(:disabled)': {
              background: dangerHoverBg,
              color: token.colorError,

              '.portal_top_tab_context_menu_icon': {
                color: token.colorError,
              },
            },

            '&:disabled': {
              color: token.colorTextDisabled,
              cursor: 'not-allowed',

              '.portal_top_tab_context_menu_icon': {
                color: token.colorTextDisabled,
              },
            },
          },

          '.portal_top_tab_context_menu_icon': {
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 15,
            fontSize: 14,
            color: token.colorTextSecondary,
            flexShrink: 0,
            transition: `color ${token.motionDurationFast} ease`,
          },

          '.portal_top_tab_context_menu_label': {
            flex: '1 1 auto',
            minWidth: 0,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          },
        },

        '@media (prefers-reduced-motion: reduce)': {
          '.portal_top_tab_context_menu': {
            animationName: 'none !important',
          },
        },
      },
    ];
  }
);
