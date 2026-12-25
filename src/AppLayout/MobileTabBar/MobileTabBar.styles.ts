import { createEzStyle, withAlpha } from '../../theme';

/**
 * MobileTabBar 移动端底部横向滑动导航栏样式 Hook
 * 全面适配亮色/暗色主题、品牌主色、圆角与紧凑尺寸
 */
export const useMobileTabBarStyle = createEzStyle(
  'MobileTabBar',
  ({ token, isDark }) => {
    const navBg = withAlpha(token.colorBgElevated, isDark ? 0.92 : 0.96);
    const fadeEdgeEnd = withAlpha(token.colorBgElevated, 0);

    return {
      '.app_mobile_tab_bar': {
        position: 'relative',
        zIndex: 100,
        flex: '0 0 auto',
        width: '100%',
        boxSizing: 'border-box',

        '.app_mobile_tab_bar__nav': {
          position: 'relative',
          zIndex: 3,
          width: '100%',
          backgroundColor: navBg,
          backdropFilter: 'blur(12px)',
          borderTop: `1px solid ${token.colorBorderSecondary}`,
          boxShadow: isDark
            ? '0 -4px 16px rgba(0, 0, 0, 0.36)'
            : '0 -4px 16px rgba(15, 23, 42, 0.06)',
          paddingBottom: 'env(safe-area-inset-bottom)',
          boxSizing: 'border-box',
        },

        '.app_mobile_tab_bar__scroll': {
          position: 'relative',
          display: 'flex',
          flexWrap: 'nowrap',
          alignItems: 'stretch',
          width: '100%',
          overflowX: 'auto',
          overflowY: 'hidden',
          WebkitOverflowScrolling: 'touch',
          overscrollBehaviorX: 'contain',
          scrollbarWidth: 'none',
          padding: '4px 6px',
          boxSizing: 'border-box',
          gap: 2,
          userSelect: 'none',
          WebkitUserSelect: 'none',

          '&::-webkit-scrollbar': {
            display: 'none',
            width: 0,
            height: 0,
          },

          '&.app_mobile_tab_bar__scroll--scrollable': {
            cursor: 'grab',
          },

          '&.app_mobile_tab_bar__scroll--dragging': {
            cursor: 'grabbing',

            '.app_mobile_tab_bar__item': {
              cursor: 'grabbing',
            },
          },
        },

        '.app_mobile_tab_bar__item': {
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          flex: '1 0 auto',
          minWidth: 72,
          maxWidth: 120,
          minHeight: 50,
          padding: '6px 8px',
          border: 'none',
          borderRadius: token.borderRadiusLG + 2,
          backgroundColor: 'transparent',
          color: token.colorTextSecondary,
          cursor: 'pointer',
          boxSizing: 'border-box',
          transition: 'background-color 0.18s ease, color 0.18s ease',
          WebkitTapHighlightColor: 'transparent',

          '&.app_mobile_tab_bar__item--spread': {
            flex: '1 0 auto',
            minWidth: 64,
            maxWidth: 'none',
          },

          '&:hover': {
            backgroundColor: token.colorFillTertiary,
            color: token.colorText,
          },

          '&:active': {
            backgroundColor: token.colorFillSecondary,
          },

          '&:focus-visible': {
            outline: `2px solid ${token.colorPrimary}`,
            outlineOffset: -2,
          },

          '&.app_mobile_tab_bar__item--active': {
            color: token.colorPrimary,
            backgroundColor: token.colorPrimaryBg,

            '&:hover': {
              color: token.colorPrimary,
              backgroundColor: token.colorPrimaryBgHover,
            },
          },

          '&.app_mobile_tab_bar__item--open': {
            color: token.colorPrimary,
            backgroundColor: token.colorPrimaryBg,
          },
        },

        '.app_mobile_tab_bar__icon': {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: 20,
          marginBottom: 3,
          fontSize: 18,
          lineHeight: 1,
          color: 'inherit',
          flex: '0 0 auto',
        },

        '.app_mobile_tab_bar__label_row': {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          maxWidth: '100%',
          minWidth: 0,
          gap: 3,
        },

        '.app_mobile_tab_bar__label': {
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          fontSize: Math.max(10, token.fontSizeSM - 1),
          fontWeight: 500,
          lineHeight: 1.25,
        },

        '.app_mobile_tab_bar__arrow': {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flex: '0 0 auto',
          fontSize: 9,
          lineHeight: 1,
          color: 'currentColor',
          opacity: 0.78,
          transition: 'transform 0.2s ease',

          '&.app_mobile_tab_bar__arrow--open': {
            transform: 'rotate(180deg)',
            opacity: 1,
          },
        },

        '.app_mobile_tab_bar__fade': {
          position: 'absolute',
          top: 0,
          bottom: 0,
          width: 24,
          zIndex: 4,
          pointerEvents: 'none',

          '&.app_mobile_tab_bar__fade--left': {
            left: 0,
            background: `linear-gradient(to right, ${navBg}, ${fadeEdgeEnd})`,
          },

          '&.app_mobile_tab_bar__fade--right': {
            right: 0,
            background: `linear-gradient(to left, ${navBg}, ${fadeEdgeEnd})`,
          },
        },
      },
    };
  },
);
