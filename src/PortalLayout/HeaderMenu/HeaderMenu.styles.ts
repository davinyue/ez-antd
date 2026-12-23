import { createEzStyle, withAlpha } from '../../theme';

/**
 * 门户头部右侧用户信息与菜单样式 Hook
 */
export const useHeaderMenuStyle = createEzStyle(
  'PortalHeaderMenu',
  ({ token, antPrefixCls, isDark }) => ({
    '.portal_header_menu_dropdown_xs': {
      width: '100% !important',
    },

    '.portal_header_menu_box': {
      padding: `0 ${token.padding}px`,
      display: 'flex',
      alignItems: 'center',
      height: '100%',
      lineHeight: 'normal',
      color: token.colorText,
      width: 'auto',
      gap: token.margin,

      '.portal_header_menu_extra': {
        display: 'flex',
        alignItems: 'center',
        minWidth: 0,
        lineHeight: 'normal',
      },

      '.portal_header_menu_userinfo': {
        display: 'flex',
        alignItems: 'center',
        gap: token.marginSM,

        '.portal_header_menu_userinfo_name': {
          display: 'inline-block',
          whiteSpace: 'nowrap',
          fontWeight: 500,
          color: token.colorText,

          '@media (max-width: 767.98px)': {
            display: 'none',
          },
        },

        [`.${antPrefixCls}-avatar`]: {
          cursor: 'pointer',
          transition: `transform ${token.motionDurationSlow}, box-shadow ${token.motionDurationSlow}`,

          '&:hover': {
            transform: 'scale(1.05)',
            boxShadow: isDark
              ? `0 4px 12px ${withAlpha('#000000', 0.45)}`
              : `0 2px 8px ${withAlpha('#000000', 0.15)}`,
          },
        },
      },
    },
  })
);
