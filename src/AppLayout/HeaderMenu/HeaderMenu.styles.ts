import { createEzStyle } from '../../theme';

/**
 * HeaderMenu 头部菜单组件样式 Hook
 * 适配亮色/暗色主题文本颜色及移动端下拉弹层宽度
 */
export const useHeaderMenuStyle = createEzStyle('HeaderMenu', ({ token }) => ({
  '.app_layout_header_menu_dropdown_xs': {
    width: '100% !important',
  },

  '.app_layout_header_box': {
    padding: '0 20px',
    display: 'flex',
    flex: '1 1 auto',
    alignItems: 'center',
    justifyContent: 'flex-end',
    color: token.colorText,
    width: '100%',
    minWidth: 0,
    height: 64,

    '.app_layout_header_menu': {
      display: 'flex',
      flex: '1 1 auto',
      alignItems: 'center',
      justifyContent: 'flex-end',
      minWidth: 0,
    },

    '.app_layout_header_extra': {
      display: 'flex',
      alignItems: 'center',
      minWidth: 0,
      lineHeight: 'normal',
    },

    '.app_layout_header_userinfo': {
      display: 'flex',
      flex: '0 0 auto',
      alignItems: 'center',
      marginLeft: 16,

      '.app_layout_header_userinfo_name': {
        margin: '0 10px',
        display: 'inline',
      },
    },
  },
}));
