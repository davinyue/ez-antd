import { createEzStyle } from '../../theme';

/**
 * MobileFilterDrawer 移动端底部筛选抽屉样式 Hook
 */
export const useMobileFilterDrawerStyle = createEzStyle(
  'MobileFilterDrawer',
  ({ token, antPrefixCls }) => {
    const fieldMinHeight = Math.max(30, token.controlHeightLG - 2);
    const footerBtnHeight = token.controlHeightLG;

    return {
      '.ez-mobile-filter-drawer': {
        position: 'fixed',
        inset: 0,
        zIndex: 1020,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-end',
        opacity: 0,
        visibility: 'hidden',
        pointerEvents: 'none',
        transition: `opacity ${token.motionDurationMid} ease, visibility ${token.motionDurationMid} ease`,

        '&.ez-mobile-filter-drawer--open': {
          opacity: 1,
          visibility: 'visible',
          pointerEvents: 'auto',

          '.ez-mobile-filter-drawer__sheet': {
            transform: 'translateY(0)',
          },
        },

        '.ez-mobile-filter-drawer__backdrop': {
          position: 'absolute',
          inset: 0,
          background: token.colorBgMask,
        },

        '.ez-mobile-filter-drawer__sheet': {
          position: 'relative',
          zIndex: 1,
          display: 'flex',
          flexDirection: 'column',
          maxHeight: '82vh',
          background: token.colorBgElevated,
          borderRadius: `${token.borderRadiusLG * 2}px ${token.borderRadiusLG * 2}px 0 0`,
          boxShadow: token.boxShadowSecondary,
          transform: 'translateY(100%)',
          transition: `transform ${token.motionDurationMid} ease`,
        },

        '.ez-mobile-filter-drawer__handle': {
          width: 38,
          height: 4,
          margin: '10px auto 4px',
          background: token.colorBorder,
          borderRadius: 999,
        },

        '.ez-mobile-filter-drawer__header': {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: `${token.paddingXS}px ${token.padding}px ${token.paddingSM}px`,
          borderBottom: `1px solid ${token.colorBorderSecondary}`,
        },

        '.ez-mobile-filter-drawer__title': {
          color: token.colorText,
          fontSize: token.fontSizeLG,
          fontWeight: 700,
        },

        '.ez-mobile-filter-drawer__close': {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 28,
          height: 28,
          padding: 0,
          color: token.colorTextTertiary,
          background: 'transparent',
          border: 0,
          borderRadius: token.borderRadius,
          cursor: 'pointer',
          fontSize: token.fontSize,

          '&:hover': {
            color: token.colorText,
            background: token.colorFillTertiary,
          },
        },

        '.ez-mobile-filter-drawer__body': {
          display: 'flex',
          flexDirection: 'column',
          gap: token.marginSM + 2,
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
              padding: '0 0 6px',
              textAlign: 'left',

              '> label': {
                height: 'auto',
                color: token.colorTextSecondary,
                fontSize: Math.max(12, token.fontSize - 1),
                fontWeight: 600,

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

            [`.${antPrefixCls}-input-affix-wrapper, .${antPrefixCls}-input, .${antPrefixCls}-select, .${antPrefixCls}-picker`]:
              {
                width: '100%',
                minHeight: fieldMinHeight,
                borderRadius: token.borderRadiusLG,
              },

            [`.${antPrefixCls}-input-affix-wrapper > .${antPrefixCls}-input`]: {
              height: 'auto',
              minHeight: 0,
              padding: 0,
              background: 'transparent',
              border: 0,
              borderRadius: 0,
              boxShadow: 'none',
            },
          },
        },

        '.ez-mobile-filter-drawer__footer': {
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 10,
          padding: `${token.paddingSM}px ${token.padding}px calc(14px + env(safe-area-inset-bottom, 0px))`,
          borderTop: `1px solid ${token.colorBorderSecondary}`,

          [`.${antPrefixCls}-btn`]: {
            height: footerBtnHeight,
            borderRadius: token.borderRadiusLG,
            fontSize: token.fontSize,
            fontWeight: 600,
          },
        },
      },
    };
  },
);
