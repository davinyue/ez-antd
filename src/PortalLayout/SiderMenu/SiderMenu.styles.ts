import { Keyframes } from '@ant-design/cssinjs';
import { createEzStyle, withAlpha } from '../../theme';
import { getLayoutPalette } from '../../ThemeSwitcher';

/** 侧边栏菜单选中项流光动画 */
const portalSiderItemSweep = new Keyframes('portalSiderItemSweep', {
  '0%': {
    transform: 'translateX(-120%) skewX(-18deg)',
    opacity: 0,
  },
  '18%': {
    opacity: 1,
  },
  '75%': {
    opacity: 0.88,
  },
  '100%': {
    transform: 'translateX(185%) skewX(-18deg)',
    opacity: 0,
  },
});

/** 侧边栏菜单选中图标弹跳动画 */
const portalSiderIconPop = new Keyframes('portalSiderIconPop', {
  '0%': {
    transform: 'scale(1)',
  },
  '45%': {
    transform: 'scale(1.16)',
  },
  '100%': {
    transform: 'scale(1)',
  },
});

/**
 * 门户侧边栏导航菜单样式 Hook
 */
export const useSiderMenuStyle = createEzStyle(
  'PortalSiderMenu',
  ({ token, antPrefixCls, iconPrefixCls, isDark }) => {
    const palette = getLayoutPalette(token, isDark);
    const itemHeight = token.controlHeight + 12;
    const itemRadius = Math.max(token.borderRadiusLG, 0);
    const darkSelectedBg = palette.darkMenuSelectedBg;
    const lightSelectedBg = palette.lightMenuSelectedBg;
    const lightSelectedColor = palette.lightMenuSelectedColor;

    return [
      portalSiderItemSweep,
      portalSiderIconPop,
      {
        '.portal_sider_menu_wrapper': {
          '.portal_sider_menu': {
            transition: 'width var(--portal-collapse-transition, 0.2s ease)',

            [`.${antPrefixCls}-menu-item`]: {
              position: 'relative',
              overflow: 'hidden',
              isolation: 'isolate',

              [`> .${antPrefixCls}-menu-item-icon, > .${iconPrefixCls}, > .${antPrefixCls}-menu-title-content`]:
                {
                  position: 'relative',
                  zIndex: 2,
                },
            },

            [`.${antPrefixCls}-menu-item-selected`]: {
              boxShadow: `inset 3px 0 0 ${withAlpha(token.colorPrimary, 0.85)}`,

              '&::before': {
                content: '""',
                position: 'absolute',
                inset: '-4px 0',
                width: '58%',
                background:
                  'linear-gradient(90deg, transparent 0%, var(--portal-sider-sweep-fill, rgba(96, 165, 250, 0.26)) 50%, transparent 100%)',
                pointerEvents: 'none',
                zIndex: 1,
                animationName: portalSiderItemSweep,
                animationDuration: '0.58s',
                animationTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
                animationIterationCount: 1,
                animationFillMode: 'forwards',
              },

              '&::after': {
                display: 'none',
              },

              [`> .${antPrefixCls}-menu-item-icon, > .${iconPrefixCls}`]: {
                animationName: portalSiderIconPop,
                animationDuration: '0.24s',
                animationTimingFunction: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
                animationIterationCount: 1,
              },
            },

            [`&.${antPrefixCls}-menu-inline`]: {
              [`.${antPrefixCls}-menu-item, .${antPrefixCls}-menu-submenu-title`]: {
                margin: '3px 0',
                width: '100% !important',

                [`> .${antPrefixCls}-menu-item-icon, > .${iconPrefixCls}, > .${antPrefixCls}-menu-title-content`]:
                  {
                    transition: 'transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)',
                  },
              },

              [`.${antPrefixCls}-menu-item:not(.${antPrefixCls}-menu-item-selected):not(.${antPrefixCls}-menu-item-disabled):hover`]:
                {
                  [`> .${antPrefixCls}-menu-item-icon, > .${iconPrefixCls}, > .${antPrefixCls}-menu-title-content`]:
                    {
                      transform: 'translateX(3px)',
                    },
                },

              [`.${antPrefixCls}-menu-submenu:not(.${antPrefixCls}-menu-submenu-disabled) > .${antPrefixCls}-menu-submenu-title:hover`]:
                {
                  [`> .${antPrefixCls}-menu-item-icon, > .${iconPrefixCls}, > .${antPrefixCls}-menu-title-content`]:
                    {
                      transform: 'translateX(2px)',
                    },
                },

              [`.${antPrefixCls}-menu-item`]: {
                paddingInlineEnd: '10px !important',
              },

              [`.${antPrefixCls}-menu-submenu-title`]: {
                paddingInlineEnd: '28px !important',
              },

              [`.${antPrefixCls}-menu-submenu-arrow`]: {
                insetInlineEnd: 10,
              },

              [`.${antPrefixCls}-menu-title-content`]: {
                marginInlineStart: '8px !important',
              },
            },
          },

          '.portal_sider_menu_dark': {
            '--portal-sider-sweep-fill': withAlpha(token.colorPrimaryHover, 0.28),
            background: 'transparent !important',
            borderRight: 'none !important',
            color: '#e5edff',

            [`.${antPrefixCls}-menu-item, .${antPrefixCls}-menu-submenu-title`]: {
              height: itemHeight,
              lineHeight: `${itemHeight}px`,
              margin: 4,
              borderRadius: itemRadius,
              transition: 'all var(--portal-collapse-transition, 0.18s ease)',
            },

            [`.${antPrefixCls}-menu-item`]: {
              color: '#d7deef',
            },

            [`.${antPrefixCls}-menu-submenu-title`]: {
              color: '#d7e2f8',
            },

            [`> .${antPrefixCls}-menu-submenu > .${antPrefixCls}-menu-submenu-title, > .${antPrefixCls}-menu-item`]:
              {
                fontWeight: 600,
              },

            [`.${antPrefixCls}-menu-item:hover, .${antPrefixCls}-menu-submenu-title:hover`]: {
              background: 'rgba(255, 255, 255, 0.08) !important',
            },

            [`.${antPrefixCls}-menu-item-selected`]: {
              background: `${darkSelectedBg} !important`,
              color: '#ffffff !important',
            },

            [`.${antPrefixCls}-menu-submenu-selected > .${antPrefixCls}-menu-submenu-title`]: {
              color: '#ffffff',
            },

            [`.${iconPrefixCls}`]: {
              fontSize: 16,
            },

            [`.${antPrefixCls}-menu-inline`]: {
              borderRight: 'none',
            },

            [`.${antPrefixCls}-menu-sub`]: {
              background: 'transparent !important',
            },

            [`.${antPrefixCls}-menu-item-group-title`]: {
              color: '#92a0bf',
            },
          },

          '.portal_sider_menu_light': {
            '--portal-sider-sweep-fill': withAlpha(token.colorPrimary, 0.2),
            background: 'transparent !important',
            borderRight: 'none !important',
            color: token.colorText,

            [`.${antPrefixCls}-menu-item, .${antPrefixCls}-menu-submenu-title`]: {
              height: itemHeight,
              lineHeight: `${itemHeight}px`,
              margin: 4,
              borderRadius: itemRadius,
              transition: 'all var(--portal-collapse-transition, 0.18s ease)',
            },

            [`.${antPrefixCls}-menu-item`]: {
              color: token.colorTextSecondary,
            },

            [`.${antPrefixCls}-menu-submenu-title`]: {
              color: token.colorTextSecondary,
            },

            [`> .${antPrefixCls}-menu-submenu > .${antPrefixCls}-menu-submenu-title, > .${antPrefixCls}-menu-item`]:
              {
                fontWeight: 600,
              },

            [`.${antPrefixCls}-menu-item:hover, .${antPrefixCls}-menu-submenu-title:hover`]: {
              background: `${token.colorFillTertiary} !important`,
              color: token.colorText,
            },

            [`.${antPrefixCls}-menu-item-selected`]: {
              background: `${lightSelectedBg} !important`,
              color: `${lightSelectedColor} !important`,
            },

            [`.${antPrefixCls}-menu-submenu-selected > .${antPrefixCls}-menu-submenu-title`]: {
              color: lightSelectedColor,
            },

            [`.${iconPrefixCls}`]: {
              fontSize: 16,
            },

            [`.${antPrefixCls}-menu-inline`]: {
              borderRight: 'none',
            },

            [`.${antPrefixCls}-menu-sub`]: {
              background: 'transparent !important',
            },

            [`.${antPrefixCls}-menu-item-group-title`]: {
              color: token.colorTextTertiary,
            },
          },

          [`&.portal_sider_menu_collapsed, .${antPrefixCls}-layout-sider-collapsed &`]: {
            '.portal_sider_menu': {
              [`.${antPrefixCls}-menu-item, .${antPrefixCls}-menu-submenu-title`]: {
                width: '48px !important',
                height: 48,
                margin: '6px auto !important',
                padding: '0 !important',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
              },

              [`.${antPrefixCls}-menu-title-content`]: {
                display: 'none !important',
              },

              [`.${antPrefixCls}-menu-item-icon, .${iconPrefixCls}`]: {
                margin: '0 !important',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 20,
                width: 20,
                height: 20,
                lineHeight: 1,
              },

              [`.${antPrefixCls}-menu-item:hover, .${antPrefixCls}-menu-submenu-title:hover`]: {
                [`> .${antPrefixCls}-menu-item-icon, > .${iconPrefixCls}, > .${antPrefixCls}-menu-title-content`]:
                  {
                    transform: 'none',
                  },
              },
            },

            '.portal_sider_menu_dark': {
              [`.${antPrefixCls}-menu-item-icon, .${iconPrefixCls}`]: {
                color: '#d7deef',
              },
            },

            '.portal_sider_menu_light': {
              [`.${antPrefixCls}-menu-item-icon, .${iconPrefixCls}`]: {
                color: token.colorTextSecondary,
              },
            },

            [`.portal_sider_menu.${antPrefixCls}-menu`]: {
              transition: 'width var(--portal-collapse-transition, 0.2s ease)',
            },

            [`.portal_sider_menu .${antPrefixCls}-menu-inline`]: {
              transition: 'width var(--portal-collapse-transition, 0.2s ease)',
            },
          },

          '@media (prefers-reduced-motion: reduce)': {
            [`.portal_sider_menu.${antPrefixCls}-menu-inline`]: {
              [`.${antPrefixCls}-menu-item, .${antPrefixCls}-menu-submenu-title`]: {
                [`> .${antPrefixCls}-menu-item-icon, > .${iconPrefixCls}, > .${antPrefixCls}-menu-title-content`]:
                  {
                    transition: 'none !important',
                  },
              },
            },

            [`.portal_sider_menu .${antPrefixCls}-menu-item-selected`]: {
              '&::before': {
                animationName: 'none',
                display: 'none !important',
              },

              [`> .${antPrefixCls}-menu-item-icon, > .${iconPrefixCls}`]: {
                animationName: 'none',
              },
            },
          },
        },

        '.portal_sider_menu_popup': {
          '--portal-popup-scrollbar-thumb': 'rgba(148, 163, 184, 0.22)',
          '--portal-popup-scrollbar-thumb-hover': 'rgba(148, 163, 184, 0.42)',
          '--portal-popup-scrollbar-thumb-active': 'rgba(148, 163, 184, 0.64)',
          padding: '8px 0',

          [`> .${antPrefixCls}-menu-vertical.${antPrefixCls}-menu-sub`]: {
            minWidth: 210,
            maxHeight: {
              _multi_value_: true,
              value: ['calc(100vh - 80px) !important', 'calc(100dvh - 80px) !important'],
            },
            padding: '6px 2px 6px 6px !important',
            borderRadius: `${token.borderRadiusLG}px !important`,
            scrollbarGutter: 'stable',
            overscrollBehavior: 'contain',

            '&::-webkit-scrollbar': {
              width: 6,
              height: 6,
            },

            '&::-webkit-scrollbar-track, &::-webkit-scrollbar-corner': {
              background: 'transparent',
            },

            '&::-webkit-scrollbar-thumb': {
              borderRadius: 999,
              backgroundColor: 'var(--portal-popup-scrollbar-thumb)',
              border: '1px solid transparent',
              backgroundClip: 'content-box',
            },

            '&:hover::-webkit-scrollbar-thumb': {
              backgroundColor: 'var(--portal-popup-scrollbar-thumb-hover)',
            },

            '&::-webkit-scrollbar-thumb:hover, &::-webkit-scrollbar-thumb:active': {
              backgroundColor: 'var(--portal-popup-scrollbar-thumb-active)',
            },

            '@supports not selector(::-webkit-scrollbar)': {
              scrollbarWidth: 'thin',
              scrollbarColor: 'var(--portal-popup-scrollbar-thumb) transparent',

              '&:hover': {
                scrollbarColor: 'var(--portal-popup-scrollbar-thumb-hover) transparent',
              },
            },

            [`.${antPrefixCls}-menu-item, .${antPrefixCls}-menu-submenu-title`]: {
              borderRadius: token.borderRadius,
              margin: '2px 0',
              paddingInline: token.paddingSM,
            },
          },

          '&.portal_sider_menu_popup_dark': {
            [`> .${antPrefixCls}-menu-vertical.${antPrefixCls}-menu-sub`]: {
              background: `${palette.darkPopupBg} !important`,
              border: `1px solid ${palette.darkPopupBorder}`,
              boxShadow: `${palette.darkPopupShadow} !important`,

              [`.${antPrefixCls}-menu-item, .${antPrefixCls}-menu-submenu-title`]: {
                color: '#dbe4f7',

                '&:hover': {
                  background: 'rgba(255, 255, 255, 0.08) !important',
                  color: '#ffffff !important',
                },
              },

              [`.${antPrefixCls}-menu-item-selected`]: {
                background: `${darkSelectedBg} !important`,
                color: '#ffffff !important',
              },
            },
          },

          '&.portal_sider_menu_popup_light': {
            '--portal-popup-scrollbar-thumb': withAlpha(token.colorTextTertiary, 0.22),
            '--portal-popup-scrollbar-thumb-hover': withAlpha(token.colorTextTertiary, 0.4),
            '--portal-popup-scrollbar-thumb-active': withAlpha(token.colorTextSecondary, 0.58),

            [`> .${antPrefixCls}-menu-vertical.${antPrefixCls}-menu-sub`]: {
              background: `${token.colorBgElevated} !important`,
              border: `1px solid ${token.colorBorderSecondary}`,
              boxShadow: `${token.boxShadowSecondary} !important`,

              [`.${antPrefixCls}-menu-item, .${antPrefixCls}-menu-submenu-title`]: {
                color: token.colorTextSecondary,

                '&:hover': {
                  background: `${token.controlItemBgHover} !important`,
                  color: `${token.colorText} !important`,
                },
              },

              [`.${antPrefixCls}-menu-item-selected`]: {
                background: `${lightSelectedBg} !important`,
                color: `${lightSelectedColor} !important`,
              },
            },
          },
        },
      },
    ];
  }
);
