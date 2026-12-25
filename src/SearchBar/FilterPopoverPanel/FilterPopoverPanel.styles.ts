import { createEzStyle } from '../../theme';

/**
 * FilterPopoverPanel 桌面端更多筛选浮层面板样式 Hook
 */
export const useFilterPopoverPanelStyle = createEzStyle(
  'FilterPopoverPanel',
  ({ token, antPrefixCls }) => {
    const footerBtnHeight = Math.max(24, token.controlHeight - 2);

    return {
      '.ez-filter-popover': {
        position: 'fixed',
        zIndex: 1020,
        width: 300,
        maxWidth: 'calc(100vw - 24px)',
        background: token.colorBgElevated,
        border: `1px solid ${token.colorBorderSecondary}`,
        borderRadius: token.borderRadiusLG,
        boxShadow: token.boxShadowSecondary,
        opacity: 0,
        visibility: 'hidden',
        pointerEvents: 'none',
        transform: 'translateY(-4px)',
        transition: `opacity ${token.motionDurationFast} ease, transform ${token.motionDurationFast} ease, visibility ${token.motionDurationFast} ease`,

        '&.ez-filter-popover--open': {
          opacity: 1,
          visibility: 'visible',
          pointerEvents: 'auto',
          transform: 'translateY(0)',
        },

        '.ez-filter-popover__arrow': {
          position: 'absolute',
          top: -6,
          width: 10,
          height: 10,
          background: token.colorBgElevated,
          borderTop: `1px solid ${token.colorBorderSecondary}`,
          borderLeft: `1px solid ${token.colorBorderSecondary}`,
          transform: 'rotate(45deg)',
        },

        '.ez-filter-popover__header': {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: `11px ${token.paddingSM + 2}px 10px`,
          borderBottom: `1px solid ${token.colorBorderSecondary}`,
        },

        '.ez-filter-popover__title': {
          color: token.colorText,
          fontSize: token.fontSize,
          fontWeight: 600,
        },

        '.ez-filter-popover__close': {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 24,
          height: 24,
          padding: 0,
          color: token.colorTextTertiary,
          background: 'transparent',
          border: 0,
          borderRadius: token.borderRadius,
          cursor: 'pointer',
          fontSize: token.fontSizeSM,

          '&:hover': {
            color: token.colorText,
            background: token.colorFillTertiary,
          },
        },

        '.ez-filter-popover__body': {
          display: 'flex',
          flexDirection: 'column',
          gap: token.marginSM,
          maxHeight: 'min(440px, 65vh)',
          padding: `${token.paddingSM + 2}px ${token.padding}px`,
          overflowY: 'auto',

          '.ez-search-bar__panel-item': {
            flexShrink: 0,
            width: '100%',

            [`.${antPrefixCls}-form-item`]: {
              marginBottom: '0 !important',
            },

            [`.${antPrefixCls}-form-item-row`]: {
              flexDirection: 'column',
              flexWrap: 'nowrap',
              alignItems: 'stretch',
            },

            [`.${antPrefixCls}-form-item-label`]: {
              flex: '0 0 auto',
              maxWidth: '100%',
              padding: '0 0 5px',
              textAlign: 'left',

              '> label': {
                height: 'auto',
                color: token.colorTextSecondary,
                fontSize: token.fontSizeSM,
                fontWeight: 500,

                '&::after': {
                  display: 'none',
                },
              },
            },

            [`.${antPrefixCls}-form-item-control`]: {
              flex: '0 0 auto',
              width: '100%',
              minWidth: 0,
            },

            [`.${antPrefixCls}-select, .${antPrefixCls}-picker`]: {
              width: '100%',
            },
          },
        },

        '.ez-filter-popover__footer': {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          gap: token.marginXS,
          padding: `10px ${token.paddingSM + 2}px ${token.paddingSM}px`,
          borderTop: `1px solid ${token.colorBorderSecondary}`,

          [`.${antPrefixCls}-btn`]: {
            height: footerBtnHeight,
            padding: `0 ${token.paddingSM}px`,
            borderRadius: token.borderRadius,
            fontSize: Math.max(12, token.fontSizeSM),
          },
        },
      },
    };
  },
);
