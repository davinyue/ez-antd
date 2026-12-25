import { createEzStyle, withAlpha } from '../theme';

/**
 * Loading 组件主题样式 Hook
 */
export const useLoadingStyle = createEzStyle('Loading', ({ token, isDark }) => ({
  '.loading_layout_box': {
    height: '100%',
    width: '100%',

    '.loading_box': {
      position: 'relative',
      top: 0,
      height: '100%',
      width: '100%',
      zIndex: 999,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: withAlpha(token.colorBgContainer, isDark ? 0.65 : 0.55),
    },

    '.loading_content_box': {
      top: 0,
      zIndex: 1,
      width: '100%',
    },

    '.loading_box_none': {
      display: 'none',
    },
  },
}));
