import type { CSSObject } from '@ant-design/cssinjs';
import { createEzStyle } from '../theme';
import { getLayoutPalette } from '../ThemeSwitcher';

/**
 * AppLayout 主布局组件样式 Hook
 * 与 PortalLayout 共用统一布局调色板，支持亮色/暗色算法、全局主色、圆角、紧凑模式及动态 antPrefixCls
 */
export const useAppLayoutStyle = createEzStyle(
  'AppLayout',
  ({ token, antPrefixCls, isDark }): CSSObject => {
    const palette = getLayoutPalette(token, isDark);
    const fullViewportHeight: CSSObject['height'] = {
      _multi_value_: true,
      value: ['100vh', '100dvh'],
    };

    const appLayoutBoxStyle: CSSObject = {
      background: palette.pageBg,
      height: fullViewportHeight,
      overflow: 'hidden',

      [`> .${antPrefixCls}-layout`]: {
        background: palette.pageBg,
        height: '100%',
        minHeight: 0,
      },

      '.app_layout_logo_txt': {
        marginLeft: 10,
        paddingTop: 2,
        fontSize: 16,
        lineHeight: 1.25,
        textTransform: 'uppercase',
        display: 'inline-flex',
        alignItems: 'center',
        fontWeight: 700,
        letterSpacing: '0.5px',
        whiteSpace: 'nowrap',
        marginBottom: 0,
        backgroundImage: palette.lightLogoGradient,
        backgroundClip: 'text',
        WebkitBackgroundClip: 'text',
        color: 'transparent',
      },

      '.app_layout_sider_normal': {
        background: `${palette.lightSidebarBg} !important`,
        boxShadow: `inset -1px 0 0 ${palette.lightSiderDivider}`,
        zIndex: 10,
        '--app-scrollbar-thumb': palette.lightScrollbarThumb,
        '--app-scrollbar-thumb-hover': palette.lightScrollbarThumbHover,
        '--app-scrollbar-thumb-active': palette.lightScrollbarThumbActive,
        '--ez-theme-switcher-bar-bg': palette.lightSidebarPanel,
        '--ez-theme-switcher-border': palette.lightSidebarPanelBorder,
        '--ez-theme-switcher-text': palette.lightSidebarText,
        '--ez-theme-switcher-muted': palette.lightSidebarTextMuted,
      },

      '.app_layout_sider_normal, .app_layout_sider_open_broken, .app_layout_sider_collapsed_broken': {
        [`.${antPrefixCls}-layout-sider-children`]: {
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
          minHeight: 0,
        },
      },

      '.app_layout_sider_open': {
        flex: '0 0 256px !important',
        maxWidth: '256px !important',
        minWidth: '256px !important',
        width: '256px !important',
      },

      '.app_layout_sider_open_broken': {
        position: 'fixed !important' as CSSObject['position'],
        top: 0,
        left: 0,
        height: '100vh',
        zIndex: 88,

        '& + .app_layout_container': {
          transition: 'none !important',

          '.app_layout_container_header_normal': {
            transition: 'none !important',
          },
        },
      },

      '.app_layout_sider_collapsed_broken': {
        position: 'fixed !important' as CSSObject['position'],
        top: 0,
        left: '-100%',
        height: '100vh',
        zIndex: -1,
      },

      '.app_layout_logo': {
        zIndex: 1,
        flex: '0 0 auto',
        height: 64,
        boxSizing: 'border-box',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '0 24px',
        backgroundColor: 'transparent',
        borderBottom: `1px solid ${palette.lightSiderDivider}`,

        '> img': {
          display: 'block',
          flex: '0 0 auto',
        },
      },

      '.app_layout_menu_container': {
        overflowX: 'hidden',
        flex: '1 1 auto',
        minHeight: 0,
        padding: '6px 0',

        '.app_layout_scrollbar_container': {
          position: 'relative',
          height: '100%',
          overflowY: 'auto',
          overflowX: 'hidden',
          overflowAnchor: 'none',
          msOverflowStyle: 'none',
          touchAction: 'auto',

          '&::-webkit-scrollbar': {
            width: 6,
            height: 6,
          },

          '&::-webkit-scrollbar-track, &::-webkit-scrollbar-corner': {
            background: 'transparent',
          },

          '&::-webkit-scrollbar-thumb': {
            borderRadius: 999,
            backgroundColor: 'var(--app-scrollbar-thumb)',
            border: '1px solid transparent',
            backgroundClip: 'content-box',
          },

          '&:hover::-webkit-scrollbar-thumb': {
            backgroundColor: 'var(--app-scrollbar-thumb-hover)',
          },

          '&::-webkit-scrollbar-thumb:hover, &::-webkit-scrollbar-thumb:active': {
            backgroundColor: 'var(--app-scrollbar-thumb-active)',
          },
        },
      },

      '.app_layout_container_drawer_open': {
        position: 'fixed',
        left: 0,
        width: '100%',
      },

      '.app_layout_container': {
        paddingTop: 64,
        height: fullViewportHeight,
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        flex: '1 1',
        minWidth: 0,
        minHeight: 0,
        overflowY: 'hidden',
        overflowX: 'hidden',
        backgroundColor: palette.pageBg,

        [`.${antPrefixCls}-layout-content`]: {
          display: 'flex',
          flex: '1 1 auto',
          flexDirection: 'column',
          minHeight: 0,
          overflow: 'hidden',
          position: 'relative',

          '.app_layout_content_children': {
            position: 'relative',
            flex: '1 1 auto',
            height: '100%',
            minHeight: 0,
            width: '100%',
            boxSizing: 'border-box',
            padding: '8px 8px 0px 8px',
            overflow: 'auto',
          },
        },

        '.app_layout_container_header_normal': {
          position: 'fixed',
          top: 0,
          right: 0,
          zIndex: 9,
          transition: 'width 0.2s',
          padding: 0,
          borderBottom: `1px solid ${palette.borderColor}`,
          boxShadow: palette.shadowSoft,
          display: 'flex',
          justifyContent: 'space-between',
          height: 64,
          alignItems: 'center',
          backgroundColor: palette.cardBg,
          color: token.colorText,
        },

        '.app_layout_container_header_open': {
          width: 'calc(100% - 256px)',
        },

        '.app_layout_container_header_close': {
          width: 'calc(100% - 80px)',
        },

        '.app_layout_container_header_broken': {
          width: 'calc(100% - 0px)',
        },

        '.app_layout_sider_switch_button': {
          width: 64,
          flex: '0 0 64px',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 18,
          color: token.colorTextSecondary,
          cursor: 'pointer',
          transition: `all ${token.motionDurationMid} ease`,

          '&:hover': {
            color: token.colorPrimary,
          },
        },
      } as CSSObject,

      '.app_layout_content_drawer': {
        width: '200px !important',
      },

      '.app_layout_content_children::-webkit-scrollbar': {
        width: 10,
        height: 5,
      },

      '.app_layout_content_children::-webkit-scrollbar-thumb': {
        borderRadius: 10,
        background: palette.contentScrollbarThumb,
      },

      '.app_layout_content_children::-webkit-scrollbar-track': {
        borderRadius: 10,
        background: palette.contentScrollbarTrack,
      },

      [`.${antPrefixCls}-layout-sider-dark`]: {
        background: `${palette.darkSidebarBg} !important`,
        boxShadow: `inset -1px 0 0 ${palette.darkSiderDivider}`,
        '--app-scrollbar-thumb': palette.darkScrollbarThumb,
        '--app-scrollbar-thumb-hover': palette.darkScrollbarThumbHover,
        '--app-scrollbar-thumb-active': palette.darkScrollbarThumbActive,
        '--ez-theme-switcher-bar-bg': palette.darkSidebarPanel,
        '--ez-theme-switcher-panel-bg': palette.darkSidebarPanel,
        '--ez-theme-switcher-border': palette.darkSidebarPanelBorder,
        '--ez-theme-switcher-text': palette.darkSidebarText,
        '--ez-theme-switcher-muted': palette.darkSidebarTextMuted,

        '.app_layout_logo': {
          backgroundColor: 'transparent',
          borderBottomColor: isDark ? palette.borderColor : 'rgba(255, 255, 255, 0.1)',
        },

        '.app_layout_logo_txt': {
          backgroundImage: palette.darkLogoGradient,
          backgroundClip: 'text',
          WebkitBackgroundClip: 'text',
          color: 'transparent',
        },
      },

      '&.app_layout_mobile': {
        '.app_layout_container': {
          paddingTop: 56,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',

          '.app_layout_container_header_normal': {
            height: 56,
            lineHeight: '56px',
          },

          [`.${antPrefixCls}-layout-content`]: {
            flex: '1 1 auto',
            minHeight: 0,
            overflow: 'hidden',

            '.app_layout_content_children': {
              padding: '8px 8px 12px 8px',
            },
          },
        },

        '.app_layout_mobile_brand': {
          display: 'flex',
          alignItems: 'center',
          flex: '0 0 auto',
          padding: '0 8px 0 12px',
          boxSizing: 'border-box',

          '.app_layout_mobile_brand_icon': {
            width: 28,
            height: 28,
            objectFit: 'contain',
            flex: '0 0 auto',
          },
        },

        '.app_layout_header_box': {
          width: 'auto',
          height: 56,
          padding: '0 12px 0 8px',
          flex: '1 1 auto',
          minWidth: 0,

          '.app_layout_header_menu': {
            flex: '1 1 auto',
            height: '100%',
            minWidth: 0,
            padding: '0 2px',
            boxSizing: 'border-box',
            overflow: 'hidden',

            '&:empty': {
              display: 'none',
            },
          },

          '.app_layout_header_extra': {
            minWidth: 0,
            maxWidth: '100%',
          },

          '.app_layout_header_userinfo': {
            flex: '0 0 auto',
            marginLeft: 8,

            '&:first-child': {
              marginLeft: 0,
            },
          },

          '.app_layout_header_menu:empty + .app_layout_header_userinfo': {
            marginLeft: 0,
          },
        },

        '.app_layout_container, .app_layout_container_header_normal': {
          transition: 'none !important',
        },
      },
    };

    return {
      '.app_layout_box': appLayoutBoxStyle,
    };
  },
);
