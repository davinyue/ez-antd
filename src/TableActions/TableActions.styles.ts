import { createEzStyle } from '../theme';

/**
 * TableActions 表格操作列样式 Hook
 */
export const useTableActionsStyle = createEzStyle('TableActions', ({ token, iconPrefixCls }) => {
  const mobileBtnHeight = Math.max(24, token.controlHeight - 2);

  return {
    '.table-actions': {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: token.marginXXS,
      flexWrap: 'wrap',

      '&.table-actions--mobile.table-actions--mobile': {
        position: 'relative',
        justifyContent: 'flex-end',
        gap: token.marginXS,
        width: 'auto',
        maxWidth: '100%',
        flexShrink: 0,

        '&.table-actions--mobile-measured': {
          flexWrap: 'nowrap',
        },

        '& .table-actions__mobile-measure': {
          position: 'absolute',
          top: 0,
          left: 0,
          visibility: 'hidden',
          pointerEvents: 'none',
          height: 0,
          overflow: 'hidden',
          whiteSpace: 'nowrap',
          display: 'inline-flex',
          alignItems: 'center',
          gap: token.marginXS,
        },

        '& .table-actions__mobile-btn': {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: token.marginXXS,
          height: mobileBtnHeight,
          padding: `0 ${token.paddingXS + 2}px`,
          margin: '0 !important',
          borderRadius: 999,
          border: `1px solid ${token.colorBorderSecondary}`,
          background: token.colorFillTertiary,
          color: token.colorText,
          fontSize: token.fontSizeSM,
          fontWeight: 500,
          lineHeight: 1,
          whiteSpace: 'nowrap',
          cursor: 'pointer',
          transition: `background-color ${token.motionDurationMid} ease, border-color ${token.motionDurationMid} ease, opacity ${token.motionDurationMid} ease`,

          '&:active:not(:disabled)': {
            opacity: 0.85,
          },

          '&-icon': {
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: Math.max(12, token.fontSizeSM + 1),
            lineHeight: 1,

            [`.${iconPrefixCls}`]: {
              fontSize: Math.max(12, token.fontSizeSM + 1),
            },

            svg: {
              width: '1em',
              height: '1em',
            },

            '> span': {
              width: 'auto',
              height: 'auto',
              maxWidth: 14,
              maxHeight: 14,
            },
          },

          '&-label': {
            lineHeight: 1,
          },

          '&--disabled, &:disabled': {
            opacity: 0.45,
            cursor: 'not-allowed',
          },

          '&--more': {
            background: token.colorFillSecondary,
            borderColor: token.colorBorder,
            color: token.colorTextSecondary,
          },

          '&.action-edit, &.action-user': {
            background: token.colorPrimaryBg,
            borderColor: token.colorPrimaryBorder,
            color: token.colorPrimary,
          },

          '&.action-delete, &.action-high-risk': {
            background: token.colorErrorBg,
            borderColor: token.colorErrorBorder,
            color: token.colorError,
          },

          '&.action-view': {
            background: token.colorSuccessBg,
            borderColor: token.colorSuccessBorder,
            color: token.colorSuccess,
          },

          '&.action-permission': {
            background: token.colorWarningBg,
            borderColor: token.colorWarningBorder,
            color: token.colorWarningText,
          },

          '&.action-authorisation, &.action-app': {
            background: token.purple1,
            borderColor: token.purple3,
            color: token.purple6,
          },

          '&.action-session, &.action-third-info, &.action-see-secret': {
            background: token.cyan1,
            borderColor: token.cyan3,
            color: token.cyan7,
          },

          '&.action-reset': {
            background: token.magenta1,
            borderColor: token.magenta3,
            color: token.magenta6,
          },

          '&.action-setting': {
            background: token.colorFillTertiary,
            borderColor: token.colorBorder,
            color: token.colorTextSecondary,
          },

          '&.table-actions__mobile-btn--danger': {
            background: token.colorErrorBg,
            borderColor: token.colorErrorBorder,
            color: token.colorError,
          },
        },
      },
    },
  };
});
