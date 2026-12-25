import { createEzStyle } from '../theme';

/**
 * RemoteModalSelect 与 RemoteTableSelect 共享主题样式 Hook
 */
export const useRemoteModalSelectStyle = createEzStyle(
  'RemoteModalSelect',
  ({ token, antPrefixCls }) => ({
    '.davinyu_RemoteTableSelect_box': {
      display: 'inline-grid',
      width: '100%',

      '.davinyu_RemoteTableSelect_wrap': {
        width: '100%',
        height: 'auto',
        outline: 0,
        padding: '2px 7px',
        minHeight: token.controlHeight,
        lineHeight: 1,
        backgroundColor: token.colorBgContainer,
        border: `1px solid ${token.colorBorder}`,
        borderRadius: token.borderRadius,
        boxSizing: 'border-box',
        transition: `border-color ${token.motionDurationMid} ${token.motionEaseInOut}, box-shadow ${token.motionDurationMid} ${token.motionEaseInOut}`,

        '&:hover': {
          borderColor: token.colorPrimaryHover,
        },

        '&::after': {
          content: '""',
          display: 'block',
          height: 0,
          clear: 'both',
        },
      },

      '.davinyu_RemoteTableSelect_placeholder': {
        fontSize: Math.max(token.fontSize - 1, 12),
        color: token.colorTextPlaceholder,
        lineHeight: `${Math.max(token.controlHeight - 4, 24)}px`,
        textAlign: 'left',
      },

      '.davinyu_RemoteTableSelect_add_menu': {
        marginTop: 5,
        textAlign: 'left',
      },

      '.lochlan_RemoteTableSelect_option': {
        position: 'relative',
        width: '100%',
        color: token.colorTextLightSolid,
        lineHeight: `${Math.max(token.controlHeight - 4, 24)}px`,
        margin: '2px 0',
        padding: '0 22px 0 10px',
        borderRadius: token.borderRadiusSM,
        display: 'flex',

        '.lochlan_RemoteTableSelect_option_content': {
          lineHeight: `${Math.max(token.controlHeight - 8, 20)}px`,
        },

        '.lochlan_RemoteTableSelect_option_action': {
          width: 60,
          height: 24,
          textAlign: 'right',
          cursor: 'pointer',
          position: 'absolute',
          right: 0,

          '.lochlan_RemoteTableSelect_option_action_item': {
            fontSize: 18,
            lineHeight: '100%',
            marginRight: 10,
          },
        },
      },
    },

    '&': {
      '.davinyu_RemoteTableSelect_add_modal': {
        height: '100%',
        padding: 0,
        margin: 0,

        [`&.${antPrefixCls}-modal, .${antPrefixCls}-modal`]: {
          paddingBottom: 0,
          margin: 0,
        },

        [`&.${antPrefixCls}-modal .${antPrefixCls}-modal-content, &.${antPrefixCls}-modal .${antPrefixCls}-modal-container, .${antPrefixCls}-modal-content, .${antPrefixCls}-modal-container`]: {
          height: '100%',
        },

        [`.${antPrefixCls}-modal-body`]: {
          padding: '5px 20px !important',
        },
      },
    },
  }),
);
