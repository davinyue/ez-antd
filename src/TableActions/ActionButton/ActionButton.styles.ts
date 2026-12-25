import { createEzStyle } from '../../theme';

/**
 * ActionButton 操作按钮样式 Hook
 */
export const useActionButtonStyle = createEzStyle('ActionButton', ({ token }) => {
  const buttonSize = Math.max(24, token.controlHeight - 2);

  return {
    '.action-button': {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: buttonSize,
      height: buttonSize,
      margin: `0 ${token.marginXXS}px`,
      background: token.colorBgContainer,
      border: `1px solid ${token.colorBorderSecondary}`,
      borderRadius: token.borderRadius,
      fontSize: Math.max(14, token.fontSize + 2),
      lineHeight: `${buttonSize}px`,
      transition: `all ${token.motionDurationSlow} ease`,

      '&:hover:not(.action-button-disabled)': {
        background: token.colorFillTertiary,
        borderColor: token.colorPrimaryBorder,
      },

      '&:active:not(.action-button-disabled)': {
        background: token.colorPrimaryBg,
        borderColor: token.colorPrimaryBorderHover,
      },

      '&-disabled': {
        opacity: 0.4,
        cursor: 'not-allowed !important',
      },

      '&.action-edit, &.action-user': {
        color: token.colorPrimary,

        '&:hover': {
          color: token.colorPrimaryHover,
        },
      },

      '&.action-delete, &.action-high-risk': {
        color: token.colorError,

        '&:hover': {
          color: token.colorErrorHover,
        },
      },

      '&.action-view': {
        color: token.colorSuccess,

        '&:hover': {
          color: token.colorSuccessHover,
        },
      },

      '&.action-permission': {
        color: token.colorWarning,

        '&:hover': {
          color: token.colorWarningHover,
        },
      },

      '&.action-authorisation, &.action-app': {
        color: token.purple6,

        '&:hover': {
          color: token.purple5,
        },
      },

      '&.action-session, &.action-third-info, &.action-see-secret': {
        color: token.cyan6,

        '&:hover': {
          color: token.cyan5,
        },
      },

      '&.action-reset': {
        color: token.magenta6,

        '&:hover': {
          color: token.magenta5,
        },
      },

      '&.action-setting': {
        color: token.colorTextSecondary,

        '&:hover': {
          color: token.colorTextTertiary,
        },
      },
    },
  };
});
