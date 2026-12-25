import { createEzStyle } from '../../theme';
import { getLayoutPalette } from '../../ThemeSwitcher';

/**
 * SiderMenu 侧边栏菜单组件样式 Hook
 * 与 PortalLayout 共用统一布局调色板，确保暗色/浅色侧栏、悬浮弹层及移动端内嵌菜单配色一致
 */
export const useSiderMenuStyle = createEzStyle(
  'SiderMenu',
  ({ token, antPrefixCls, isDark }) => {
    const palette = getLayoutPalette(token, isDark);

    return {
      '.app_sider_menu': {
        background: 'transparent !important',
        borderRight: 'none !important',

        [`&.${antPrefixCls}-menu-inline`]: {
          borderInlineEnd: 'none !important',
        },

        [`.${antPrefixCls}-menu-sub`]: {
          background: 'transparent !important',
        },

        [`& .${antPrefixCls}-menu-item-selected`]: {
          boxShadow: `inset 3px 0 0 ${palette.selectedIndicatorColor}`,
        },

        '&.app_dark_sider_menu': {
          color: palette.darkSidebarText,

          [`.${antPrefixCls}-menu-item`]: {
            color: palette.darkMenuItemText,
          },

          [`.${antPrefixCls}-menu-submenu-title`]: {
            color: palette.darkMenuSubmenuText,
          },

          [`.${antPrefixCls}-menu-item:hover, .${antPrefixCls}-menu-submenu-title:hover, .${antPrefixCls}-menu-item-active`]: {
            backgroundColor: `${palette.darkMenuHoverBg} !important`,
          },

          [`& .${antPrefixCls}-menu-item-selected`]: {
            backgroundColor: `${palette.darkMenuSelectedBg} !important`,
            color: `${palette.darkMenuSelectedText} !important`,
          },

          [`.${antPrefixCls}-menu-submenu-selected > .${antPrefixCls}-menu-submenu-title`]: {
            color: palette.darkMenuSelectedText,
          },

          [`.${antPrefixCls}-menu-item-group-title`]: {
            color: palette.darkSidebarTextMuted,
          },
        },

        '&.app_light_sider_menu': {
          color: palette.lightSidebarText,

          [`.${antPrefixCls}-menu-item`]: {
            color: palette.lightMenuItemText,
          },

          [`.${antPrefixCls}-menu-submenu-title`]: {
            color: palette.lightMenuItemText,
          },

          [`.${antPrefixCls}-menu-item:hover, .${antPrefixCls}-menu-submenu-title:hover, .${antPrefixCls}-menu-item-active`]: {
            backgroundColor: `${palette.lightMenuHoverBg} !important`,
            color: palette.lightMenuHoverText,
          },

          [`& .${antPrefixCls}-menu-item-selected`]: {
            backgroundColor: `${palette.lightMenuSelectedBg} !important`,
            color: `${palette.lightMenuSelectedColor} !important`,
          },

          [`.${antPrefixCls}-menu-submenu-selected > .${antPrefixCls}-menu-submenu-title`]: {
            color: palette.lightMenuSelectedColor,
          },

          [`.${antPrefixCls}-menu-item-group-title`]: {
            color: token.colorTextTertiary,
          },
        },

        '.app_layout_mobile &': {
          padding: '0 8px',

          [`&.${antPrefixCls}-menu-inline`]: {
            borderInlineEnd: 0,
          },

          [`& .${antPrefixCls}-menu-item, & .${antPrefixCls}-menu-submenu-title`]: {
            width: '100%',
            height: 44,
            margin: '4px 0',
            borderRadius: token.borderRadiusLG + 4,
            lineHeight: '44px',
          },

          [`& .${antPrefixCls}-menu-item-selected`]: {
            boxShadow: `inset 3px 0 0 ${palette.selectedIndicatorColor}`,
          },

          '&.app_dark_sider_menu': {
            [`& .${antPrefixCls}-menu-item-selected`]: {
              backgroundColor: `${palette.darkMenuSelectedBg} !important`,
              color: `${palette.darkMenuSelectedText} !important`,
            },

            [`& .${antPrefixCls}-menu-item-active, & .${antPrefixCls}-menu-submenu-title:hover`]: {
              backgroundColor: `${palette.darkMenuHoverBg} !important`,
            },
          },

          '&.app_light_sider_menu': {
            [`& .${antPrefixCls}-menu-item-active, & .${antPrefixCls}-menu-submenu-title:hover`]: {
              backgroundColor: `${palette.lightMenuHoverBg} !important`,
            },
          },
        },
      },

      '.app_sider_menu_popup': {
        padding: '8px 0',

        [`> .${antPrefixCls}-menu-vertical.${antPrefixCls}-menu-sub`]: {
          minWidth: 200,
          padding: '6px !important',
          borderRadius: `${token.borderRadiusLG}px !important`,

          [`.${antPrefixCls}-menu-item, .${antPrefixCls}-menu-submenu-title`]: {
            borderRadius: token.borderRadius,
            margin: '2px 0',
            paddingInline: token.paddingSM,
          },
        },

        '&.app_sider_menu_popup_dark': {
          [`> .${antPrefixCls}-menu-vertical.${antPrefixCls}-menu-sub`]: {
            background: `${palette.darkPopupBg} !important`,
            border: `1px solid ${palette.darkPopupBorder}`,
            boxShadow: `${palette.darkPopupShadow} !important`,

            [`.${antPrefixCls}-menu-item, .${antPrefixCls}-menu-submenu-title`]: {
              color: palette.darkMenuPopupText,

              '&:hover': {
                background: `${palette.darkMenuHoverBg} !important`,
                color: `${palette.darkMenuSelectedText} !important`,
              },
            },

            [`.${antPrefixCls}-menu-item-selected`]: {
              background: `${palette.darkMenuSelectedBg} !important`,
              color: `${palette.darkMenuSelectedText} !important`,
            },
          },
        },

        '&.app_sider_menu_popup_light': {
          [`> .${antPrefixCls}-menu-vertical.${antPrefixCls}-menu-sub`]: {
            background: `${token.colorBgElevated} !important`,
            border: `1px solid ${token.colorBorderSecondary}`,
            boxShadow: `${token.boxShadowSecondary} !important`,

            [`.${antPrefixCls}-menu-item, .${antPrefixCls}-menu-submenu-title`]: {
              color: palette.lightMenuItemText,

              '&:hover': {
                background: `${token.controlItemBgHover} !important`,
                color: `${palette.lightMenuHoverText} !important`,
              },
            },

            [`.${antPrefixCls}-menu-item-selected`]: {
              background: `${palette.lightMenuSelectedBg} !important`,
              color: `${palette.lightMenuSelectedColor} !important`,
            },
          },
        },
      },
    };
  },
);
