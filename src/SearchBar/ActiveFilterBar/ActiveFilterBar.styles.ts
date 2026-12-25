import { createEzStyle, withAlpha } from '../../theme';

/**
 * ActiveFilterBar 已生效筛选条件标签栏样式 Hook
 */
export const useActiveFilterBarStyle = createEzStyle('ActiveFilterBar', ({ token }) => {
  const chipHeight = token.controlHeightSM;

  return {
    '.ez-active-filter-bar': {
      display: 'flex',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: `6px ${token.marginXS}px`,
      padding: `7px ${token.paddingSM}px`,
      borderTop: `1px solid ${token.colorBorderSecondary}`,
      fontSize: token.fontSizeSM,

      '.ez-active-filter-bar__label': {
        flexShrink: 0,
        color: token.colorTextSecondary,
        fontSize: Math.max(11, token.fontSizeSM - 0.5),
      },

      '.ez-active-filter-bar__chips': {
        display: 'flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 6,
        minWidth: 0,
      },

      '.ez-active-filter-bar__chip': {
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        maxWidth: 240,
        height: chipHeight,
        padding: `0 7px 0 ${token.paddingXS + 1}px`,
        color: token.colorPrimaryText,
        background: token.colorPrimaryBg,
        border: `1px solid ${token.colorPrimaryBorder}`,
        borderRadius: token.borderRadius,
        fontSize: Math.max(11, token.fontSizeSM - 0.5),
        lineHeight: 1,
      },

      '.ez-active-filter-bar__chip-text': {
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      },

      '.ez-active-filter-bar__chip-close': {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 16,
        height: 16,
        padding: 0,
        color: token.colorPrimaryText,
        background: 'transparent',
        border: 0,
        borderRadius: token.borderRadiusSM,
        cursor: 'pointer',
        fontSize: 10,
        transition: `background-color ${token.motionDurationFast} ease, color ${token.motionDurationFast} ease`,

        '&:hover:not(:disabled)': {
          color: token.colorPrimary,
          background: withAlpha(token.colorPrimary, 0.12),
        },

        '&:disabled': {
          opacity: 0.45,
          cursor: 'not-allowed',
        },
      },

      '.ez-active-filter-bar__clear': {
        height: chipHeight,
        padding: '0 6px',
        color: token.colorPrimary,
        background: 'transparent',
        border: 0,
        borderRadius: token.borderRadiusSM,
        cursor: 'pointer',
        fontSize: Math.max(11, token.fontSizeSM - 0.5),
        fontWeight: 500,

        '&:hover:not(:disabled)': {
          background: withAlpha(token.colorPrimary, 0.08),
        },

        '&:disabled': {
          color: token.colorTextDisabled,
          cursor: 'not-allowed',
        },
      },
    },
  };
});
