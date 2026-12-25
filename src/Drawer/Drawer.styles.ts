import { createEzStyle } from '../theme';

/**
 * Drawer 组件主题样式 Hook
 */
export const useDrawerStyle = createEzStyle('Drawer', ({ antPrefixCls }) => ({
  '&': {
    '.drawer_box': {
      '.drawer_title': {
        marginLeft: 20,
      },

      '.drawer_title--no-close': {
        marginLeft: 0,
      },

      [`.${antPrefixCls}-drawer-body`]: {
        paddingBottom: '0 !important',
      },
    },
  },
}));
