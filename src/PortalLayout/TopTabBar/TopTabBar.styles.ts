import { createEzStyle, withAlpha } from '../../theme';

/**
 * 门户顶部横向多页签栏样式 Hook
 */
export const useTopTabBarStyle = createEzStyle('PortalTopTabBar', ({ token, isDark }) => {
  const itemHeight = token.controlHeight + 4;
  const horizontalPadding = token.paddingSM + 2;

  return {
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
  };
});
