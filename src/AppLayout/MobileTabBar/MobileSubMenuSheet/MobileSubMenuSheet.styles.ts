import { Keyframes } from '@ant-design/cssinjs';
import { createEzStyle } from '../../../theme';

/** 遮罩淡入关键帧动画 */
const maskFadeIn = new Keyframes('appMobileSubMenuMaskFadeIn', {
  from: {
    opacity: 0,
  },
  to: {
    opacity: 1,
  },
});

/** 上拉面板滑入关键帧动画 */
const sheetSlideUp = new Keyframes('appMobileSubMenuSheetSlideUp', {
  from: {
    opacity: 0,
    transform: 'translateY(16px)',
  },
  to: {
    opacity: 1,
    transform: 'translateY(0)',
  },
});

/**
 * MobileSubMenuSheet 移动端多级子菜单上拉面板样式 Hook
 * 使用 Keyframes 注册动画，并全面映射亮色/暗色主题 Token
 */
export const useMobileSubMenuSheetStyle = createEzStyle(
  'MobileSubMenuSheet',
  ({ token, isDark }) => ({
    '.app_mobile_submenu_sheet': {
      '.app_mobile_submenu_sheet__mask': {
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 1,
        backgroundColor: token.colorBgMask,
        backdropFilter: 'blur(2px)',
        animationName: maskFadeIn,
        animationDuration: token.motionDurationMid,
        animationTimingFunction: 'ease-out',
      },

      '.app_mobile_submenu_sheet__panel': {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: '100%',
        zIndex: 2,
        display: 'flex',
        flexDirection: 'column',
        maxHeight: 'min(65vh, 460px)',
        backgroundColor: token.colorBgElevated,
        borderRadius: `${token.borderRadiusLG * 2}px ${token.borderRadiusLG * 2}px 0 0`,
        borderTop: `1px solid ${token.colorBorderSecondary}`,
        boxShadow: isDark
          ? '0 -8px 30px rgba(0, 0, 0, 0.45)'
          : '0 -8px 30px rgba(15, 23, 42, 0.14)',
        overflow: 'hidden',
        animationName: sheetSlideUp,
        animationDuration: '0.22s',
        animationTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },

      '.app_mobile_submenu_sheet__handle_wrap': {
        display: 'flex',
        justifyContent: 'center',
        padding: '8px 0 2px',
        flex: '0 0 auto',
      },

      '.app_mobile_submenu_sheet__handle': {
        width: 36,
        height: 4,
        borderRadius: 999,
        backgroundColor: token.colorFill,
      },

      '.app_mobile_submenu_sheet__header': {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '8px 14px 10px 16px',
        borderBottom: `1px solid ${token.colorBorderSecondary}`,
        flex: '0 0 auto',
      },

      '.app_mobile_submenu_sheet__header_title': {
        display: 'flex',
        alignItems: 'center',
        minWidth: 0,
        gap: 8,
        fontSize: Math.max(13, token.fontSizeLG - 1),
        fontWeight: 600,
        color: token.colorText,
      },

      '.app_mobile_submenu_sheet__header_icon': {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: token.fontSizeLG,
        color: token.colorPrimary,
        flex: '0 0 auto',
      },

      '.app_mobile_submenu_sheet__header_text': {
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      },

      '.app_mobile_submenu_sheet__close': {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 32,
        height: 32,
        padding: 0,
        border: 'none',
        borderRadius: token.borderRadiusLG,
        backgroundColor: 'transparent',
        color: token.colorTextSecondary,
        fontSize: 15,
        cursor: 'pointer',
        flex: '0 0 auto',
        transition: 'background-color 0.18s ease, color 0.18s ease',

        '&:hover, &:active': {
          backgroundColor: token.colorFillTertiary,
          color: token.colorText,
        },

        '&:focus-visible': {
          outline: `2px solid ${token.colorPrimary}`,
          outlineOffset: 1,
        },
      },

      '.app_mobile_submenu_sheet__body': {
        flex: '1 1 auto',
        minHeight: 0,
        overflowY: 'auto',
        WebkitOverflowScrolling: 'touch',
        overscrollBehavior: 'contain',
        padding: '8px 10px 12px',
      },

      '.app_mobile_submenu_sheet__list': {
        listStyle: 'none',
        margin: 0,
        padding: 0,
      },

      '.app_mobile_submenu_sheet__node': {
        margin: '2px 0',
      },

      '.app_mobile_submenu_sheet__item': {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        width: '100%',
        minHeight: 44,
        paddingTop: 10,
        paddingBottom: 10,
        paddingRight: 14,
        border: 'none',
        borderRadius: token.borderRadiusLG + 2,
        backgroundColor: 'transparent',
        color: token.colorText,
        fontSize: token.fontSize,
        fontWeight: 400,
        textAlign: 'left',
        cursor: 'pointer',
        transition: 'background-color 0.18s ease, color 0.18s ease',

        '&:hover': {
          backgroundColor: token.colorFillTertiary,
        },

        '&:active': {
          backgroundColor: token.colorFillSecondary,
        },

        '&:focus-visible': {
          outline: `2px solid ${token.colorPrimary}`,
          outlineOffset: -2,
        },

        '&.app_mobile_submenu_sheet__item--branch': {
          fontWeight: 500,
          color: token.colorText,
        },

        '&.app_mobile_submenu_sheet__item--active-branch': {
          color: token.colorPrimary,
        },

        '&.app_mobile_submenu_sheet__item--active': {
          backgroundColor: token.colorPrimaryBg,
          color: token.colorPrimary,
          fontWeight: 600,

          '&:hover, &:active': {
            backgroundColor: token.colorPrimaryBgHover,
          },
        },
      },

      '.app_mobile_submenu_sheet__item_main': {
        display: 'flex',
        alignItems: 'center',
        minWidth: 0,
        flex: '1 1 auto',
        gap: 10,
      },

      '.app_mobile_submenu_sheet__item_icon': {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 15,
        flex: '0 0 auto',
        color: 'inherit',
      },

      '.app_mobile_submenu_sheet__item_title': {
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      },

      '.app_mobile_submenu_sheet__item_arrow': {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        marginLeft: 8,
        fontSize: token.fontSizeSM,
        color: token.colorTextTertiary,
        flex: '0 0 auto',
        transition: 'transform 0.2s ease, color 0.2s ease',

        '&.app_mobile_submenu_sheet__item_arrow--expanded': {
          transform: 'rotate(90deg)',
          color: token.colorPrimary,
        },
      },
    },
  }),
);
