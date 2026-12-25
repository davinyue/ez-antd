import { createEzStyle } from '../theme';

/**
 * DrawerRemoteTableSelect 组件主题样式 Hook
 */
export const useDrawerRemoteTableSelectStyle = createEzStyle(
  'DrawerRemoteTableSelect',
  ({ token, antPrefixCls, isDark }) => ({
    '&': {
      '.drawer-remote-table-select': {
        [`.${antPrefixCls}-drawer-body`]: {
          padding: `${token.padding}px !important`,
        },

        [`.${antPrefixCls}-drawer-footer`]: {
          padding: `${token.paddingSM}px ${token.padding}px`,
          background: token.colorBgElevated,
          borderTop: `1px solid ${token.colorBorderSecondary}`,
          boxShadow: isDark
            ? '0 -4px 12px rgba(0, 0, 0, 0.32)'
            : '0 -4px 12px rgba(0, 0, 0, 0.04)',
        },

        '.drawer-remote-table-select__body': {
          display: 'flex',
          flexDirection: 'column',
          gap: token.marginSM,
        },

        '.drawer-remote-table-select__footer': {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: token.marginSM,
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        },

        '.drawer-remote-table-select__footer-summary': {
          display: 'flex',
          alignItems: 'center',
          gap: token.marginXS,
          minWidth: 0,
          color: token.colorTextSecondary,
          fontSize: Math.max(token.fontSize - 1, 12),
          whiteSpace: 'nowrap',
        },

        '.drawer-remote-table-select__footer-count': {
          color: token.colorPrimary,
          fontSize: token.fontSize,
          fontWeight: 600,
        },

        '.drawer-remote-table-select__clear-btn': {
          padding: '0 4px',
          height: 'auto',
        },

        '.drawer-remote-table-select__footer-actions': {
          display: 'flex',
          alignItems: 'center',
          gap: token.marginXS,
          flexShrink: 0,
        },

        '&.drawer-remote-table-select--mobile': {
          [`.${antPrefixCls}-drawer-body`]: {
            padding: `${token.paddingSM}px !important`,
            background: token.colorBgLayout,
          },

          [`.${antPrefixCls}-drawer-footer`]: {
            padding: `10px ${token.paddingSM}px`,
          },
        },
      },

      '.drawer_box.drawer-remote-table-select': {
        [`.${antPrefixCls}-drawer-body`]: {
          padding: `${token.padding}px !important`,
        },

        '&.drawer-remote-table-select--mobile': {
          [`.${antPrefixCls}-drawer-body`]: {
            padding: `${token.paddingSM}px !important`,
          },
        },
      },
    },
  }),
  { order: 20 },
);
