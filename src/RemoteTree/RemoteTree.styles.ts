import { createEzStyle } from '../theme';

/**
 * RemoteTree 组件主题样式 Hook
 */
export const useRemoteTreeStyle = createEzStyle(
  'RemoteTree',
  ({ token, antPrefixCls, iconPrefixCls }) => {
    const rowHeight = Math.max(token.controlHeight + 6, 28);
    const switcherBgSize = Math.max(rowHeight - 10, 22);

    return {
      '.remote_tree_box': {
        /** 树节点 */
        [`.${antPrefixCls}-tree-treenode`]: {
          width: '100%',
          minHeight: rowHeight,
          alignItems: 'center',
        },

        [`.${antPrefixCls}-tree-treenode-motion`]: {
          width: '100%',
        },

        /** 展开收起图标 */
        [`.${antPrefixCls}-tree-switcher`]: {
          height: rowHeight,
          lineHeight: `${rowHeight}px`,
          fontSize: token.fontSizeLG + 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',

          '&::before': {
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            height: switcherBgSize,
            width: switcherBgSize,
            lineHeight: `${switcherBgSize}px`,
            fontSize: token.fontSizeLG + 2,
            borderRadius: token.borderRadiusSM,
            zIndex: 0,
          },

          [`.${iconPrefixCls}, svg`]: {
            position: 'relative',
            zIndex: 1,
            verticalAlign: 0,
          },
        },

        [`.${antPrefixCls}-tree-switcher_open::before`]: {
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          height: switcherBgSize,
          width: switcherBgSize,
          lineHeight: `${switcherBgSize}px`,
          fontSize: token.fontSizeLG + 2,
          borderRadius: token.borderRadiusSM,
          zIndex: 0,
        },

        /** title */
        [`.${antPrefixCls}-tree-node-content-wrapper`]: {
          width: '100%',
          minHeight: rowHeight,
          lineHeight: `${rowHeight}px`,
          fontSize: token.fontSizeLG,
        },

        [`.${antPrefixCls}-tree-title`]: {
          width: '100%',
        },

        '.remote_tree_title_box': {
          width: '100%',
          display: 'flex',
          alignItems: 'center',

          // 当鼠标悬停在行上时，显示操作按钮
          '&:hover': {
            '.remote_tree_menu_add, .remote_tree_menu_edit, .remote_tree_menu_delete': {
              opacity: 1,
              pointerEvents: 'auto',
            },
          },
        },

        '.remote_tree_title': {
          flex: 1,
        },

        // 默认隐藏操作按钮 (使用 opacity 避免布局抖动)
        '.remote_tree_menu_add': {
          margin: '0 10px 0 0',
          fontSize: token.fontSizeLG,
          opacity: 0,
          pointerEvents: 'none',
          transition: `opacity ${token.motionDurationMid} ease`,
        },

        '.remote_tree_menu_edit': {
          margin: '0 10px 0 0',
          opacity: 0,
          pointerEvents: 'none',
          transition: `opacity ${token.motionDurationMid} ease`,
        },

        '.remote_tree_menu_delete': {
          margin: 0,
          opacity: 0,
          pointerEvents: 'none',
          transition: `opacity ${token.motionDurationMid} ease`,
        },

        /** 统一的图标样式 */
        '.tree-icon': {
          fontSize: token.fontSizeLG,
          cursor: 'pointer',
          transition: `all ${token.motionDurationSlow} ease`,

          '&:hover': {
            transform: 'scale(1.2)',
          },
        },

        /** 新增图标 */
        '.tree-icon-add': {
          color: token.colorSuccess,

          '&:hover': {
            color: token.colorSuccessHover,
          },
        },

        /** 编辑图标 */
        '.tree-icon-edit': {
          color: token.colorPrimary,

          '&:hover': {
            color: token.colorPrimaryHover,
          },
        },

        /** 删除图标 */
        '.tree-icon-delete': {
          color: token.colorError,

          '&:hover': {
            color: token.colorErrorHover,
          },
        },
      },

      '.remote_tree_top_menu_box': {
        display: 'flex',
        width: '100%',
        marginBottom: 5,

        '.remote_tree_top_search': {
          flex: 1,

          [`.${antPrefixCls}-input-group-addon`]: {
            display: 'none',
          },
        },

        [`.${antPrefixCls}-input-affix-wrapper`]: {
          borderRadius: token.borderRadiusSM,
        },

        '.remote_tree_top_add': {
          width: '100%',
        },
      },
    };
  },
);
