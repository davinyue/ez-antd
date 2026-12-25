import { createEzStyle } from '../../theme';

/**
 * MobileActionSheet 移动端底部操作面板样式 Hook
 */
export const useMobileActionSheetStyle = createEzStyle(
  'MobileActionSheet',
  ({ token, iconPrefixCls }) => {
    const itemMinHeight = Math.max(40, token.controlHeightLG + 8);
    const iconBoxSize = Math.max(26, token.controlHeight);

    return {
      '.table-actions-sheet': {
        position: 'fixed',
        inset: 0,
        zIndex: 1020,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-end',

        '.table-actions-sheet__backdrop': {
          position: 'absolute',
          inset: 0,
          background: token.colorBgMask,
        },

        '.table-actions-sheet__panel': {
          position: 'relative',
          zIndex: 1,
          display: 'flex',
          flexDirection: 'column',
          maxHeight: '75vh',
          background: token.colorBgElevated,
          borderRadius: `${token.borderRadiusLG * 2}px ${token.borderRadiusLG * 2}px 0 0`,
          overflow: 'hidden',
          outline: 'none',
          boxShadow: token.boxShadowSecondary,
        },

        '.table-actions-sheet__handle': {
          width: 36,
          height: 4,
          margin: '10px auto 4px',
          borderRadius: 999,
          background: token.colorBorder,
          flexShrink: 0,
        },

        '.table-actions-sheet__header': {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: `10px ${token.padding}px ${token.paddingSM}px`,
          borderBottom: `1px solid ${token.colorBorderSecondary}`,
          flexShrink: 0,
        },

        '.table-actions-sheet__title': {
          fontSize: Math.max(14, token.fontSize + 1),
          fontWeight: 600,
          color: token.colorText,
          lineHeight: '22px',
        },

        '.table-actions-sheet__count': {
          fontSize: token.fontSizeSM,
          color: token.colorTextTertiary,
          lineHeight: '18px',
        },

        '.table-actions-sheet__body': {
          flex: 1,
          overflowY: 'auto',
          WebkitOverflowScrolling: 'touch',
        },

        '.table-actions-sheet__group': {
          display: 'flex',
          flexDirection: 'column',
        },

        '.table-actions-sheet__item': {
          display: 'flex',
          alignItems: 'center',
          gap: token.marginSM,
          width: '100%',
          minHeight: itemMinHeight,
          padding: `10px ${token.padding}px`,
          border: 0,
          borderBottom: `1px solid ${token.colorBorderSecondary}`,
          background: token.colorBgElevated,
          color: token.colorText,
          fontSize: Math.max(14, token.fontSize + 1),
          textAlign: 'left',
          cursor: 'pointer',
          transition: `background-color ${token.motionDurationFast} ease`,

          '&:last-child': {
            borderBottom: 'none',
          },

          '&:active:not(:disabled)': {
            background: token.colorFillTertiary,
          },

          '&.table-actions-sheet__item--disabled, &:disabled': {
            opacity: 0.45,
            cursor: 'not-allowed',
          },

          '&.table-actions-sheet__item--danger': {
            color: token.colorError,

            '.table-actions-sheet__item-icon.table-actions-sheet__item-icon--danger': {
              background: token.colorErrorBg,
              color: token.colorError,
            },

            '.table-actions-sheet__item-label': {
              color: token.colorError,
            },
          },
        },

        '.table-actions-sheet__item-icon': {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: iconBoxSize,
          height: iconBoxSize,
          margin: '0 !important',
          borderRadius: token.borderRadiusLG,
          background: token.colorFillTertiary,
          color: token.colorTextSecondary,
          fontSize: token.fontSizeLG,
          flexShrink: 0,

          [`.${iconPrefixCls}`]: {
            fontSize: token.fontSize,
          },

          svg: {
            width: '1em',
            height: '1em',
          },

          '&.action-edit, &.action-user': {
            background: token.colorPrimaryBg,
            color: token.colorPrimary,
          },

          '&.action-delete, &.action-high-risk': {
            background: token.colorErrorBg,
            color: token.colorError,
          },

          '&.action-view': {
            background: token.colorSuccessBg,
            color: token.colorSuccess,
          },

          '&.action-permission': {
            background: token.colorWarningBg,
            color: token.colorWarningText,
          },

          '&.action-authorisation, &.action-app': {
            background: token.purple1,
            color: token.purple6,
          },

          '&.action-session, &.action-third-info, &.action-see-secret': {
            background: token.cyan1,
            color: token.cyan7,
          },

          '&.action-reset': {
            background: token.magenta1,
            color: token.magenta6,
          },

          '&.action-setting': {
            background: token.colorFillTertiary,
            color: token.colorTextSecondary,
          },
        },

        '.table-actions-sheet__item-label': {
          flex: 1,
          minWidth: 0,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          fontWeight: 500,
        },

        '.table-actions-sheet__item-arrow': {
          color: token.colorTextTertiary,
          fontSize: 18,
          lineHeight: 1,
          flexShrink: 0,
        },

        '.table-actions-sheet__item-hint': {
          color: token.colorErrorHover,
          fontSize: token.fontSizeSM,
          flexShrink: 0,
        },

        '.table-actions-sheet__divider': {
          height: 8,
          background: token.colorBgLayout,
          flexShrink: 0,
        },

        '.table-actions-sheet__footer': {
          borderTop: `8px solid ${token.colorBgLayout}`,
          background: token.colorBgElevated,
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',
          flexShrink: 0,
        },

        '.table-actions-sheet__cancel': {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '100%',
          minHeight: itemMinHeight,
          padding: `${token.paddingSM}px ${token.padding}px`,
          border: 0,
          background: token.colorBgElevated,
          color: token.colorTextSecondary,
          fontSize: Math.max(14, token.fontSize + 1),
          fontWeight: 500,
          cursor: 'pointer',
          transition: `background-color ${token.motionDurationFast} ease`,

          '&:active': {
            background: token.colorFillTertiary,
          },
        },
      },
    };
  },
);
