import { createEzStyle, mixColors, withAlpha } from '../../theme';

/**
 * RouteConfigDrawer 前端路由实时配置抽屉样式 Hook
 */
export const useRouteConfigDrawerStyle = createEzStyle(
  'FeaturePointInspectorRouteConfigDrawer',
  ({ token, antPrefixCls, isDark }) => {
    const bgCanvas = isDark
      ? mixColors(token.colorBgElevated, '#000000', 0.92)
      : mixColors(token.colorBgLayout, token.colorBgContainer, 0.58);
    const bgCard = isDark
      ? mixColors(token.colorBgElevated, '#ffffff', 0.97)
      : token.colorBgContainer;
    const bgSubtle = isDark
      ? mixColors(token.colorBgElevated, '#ffffff', 0.94)
      : token.colorFillAlter;
    const primaryGradientStart = token.colorPrimary;
    const primaryGradientEnd = isDark
      ? mixColors(token.colorPrimary, '#ffffff', 0.85)
      : mixColors(token.colorPrimary, '#1d4ed8', 0.78);
    const primaryShadow = `0 6px 16px -4px ${withAlpha(token.colorPrimary, isDark ? 0.45 : 0.36)}`;
    const primaryShadowHover = `0 8px 20px -4px ${withAlpha(token.colorPrimary, isDark ? 0.56 : 0.46)}`;
    const cardShadow = isDark
      ? `0 2px 10px ${withAlpha('#000000', 0.28)}`
      : `0 2px 10px ${withAlpha('#0f172a', 0.04)}`;
    const draftSurface = isDark
      ? withAlpha(token.colorWarning, 0.1)
      : mixColors(token.colorWarningBg, token.colorBgContainer, 0.55);
    const syncedSurface = isDark
      ? withAlpha(token.colorSuccess, 0.1)
      : mixColors(token.colorSuccessBg, token.colorBgContainer, 0.52);
    const suggestionSurface = isDark
      ? withAlpha(token.colorWarning, 0.09)
      : mixColors(token.colorWarningBg, token.colorBgContainer, 0.6);
    const createPermSurface = isDark
      ? mixColors(token.colorBgElevated, token.colorPrimary, 0.92)
      : mixColors(token.colorPrimaryBg, token.colorBgContainer, 0.45);

    return {
      '.route-config-drawer-root': {
        [`.${antPrefixCls}-drawer-header`]: {
          padding: '15px 22px',
          borderBottom: `1px solid ${token.colorBorderSecondary}`,
          background: bgCard,
        },

        [`.${antPrefixCls}-drawer-body`]: {
          padding: '18px 22px 22px',
          background: bgCanvas,
        },

        [`.${antPrefixCls}-drawer-footer`]: {
          padding: '13px 22px',
          borderTop: `1px solid ${token.colorBorderSecondary}`,
          background: bgCard,
          boxShadow: isDark
            ? `0 -4px 16px ${withAlpha('#000000', 0.32)}`
            : `0 -4px 16px ${withAlpha('#0f172a', 0.05)}`,
        },

        '.route-config-drawer__title-bar': {
          display: 'flex',
          alignItems: 'center',
          gap: 10,
        },

        '.route-config-drawer__title-icon': {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 28,
          height: 28,
          borderRadius: 8,
          background: withAlpha(token.colorPrimary, isDark ? 0.2 : 0.1),
          color: token.colorPrimary,
          fontSize: 15,
          flexShrink: 0,
        },

        '.route-config-drawer__title-text': {
          fontSize: 16,
          fontWeight: 600,
          color: token.colorTextHeading,
          letterSpacing: '0.01em',
        },

        '.route-config-drawer__title-badge': {
          display: 'inline-flex',
          alignItems: 'center',
          height: 22,
          padding: '0 8px',
          borderRadius: 999,
          fontSize: 11,
          fontWeight: 600,
          lineHeight: 1,

          '&.route-config-drawer__title-badge--synced': {
            color: token.colorSuccessText,
            background: token.colorSuccessBg,
            border: `1px solid ${token.colorSuccessBorder}`,
          },

          '&.route-config-drawer__title-badge--draft': {
            color: token.colorWarningText,
            background: token.colorWarningBg,
            border: `1px solid ${token.colorWarningBorder}`,
          },
        },

        '.route-config-drawer__content': {
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        },

        '.route-config-drawer__status-card': {
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          padding: '13px 15px',
          border: `1px solid ${token.colorBorderSecondary}`,
          borderRadius: 12,
          background: bgCard,
          boxShadow: cardShadow,

          '&.route-config-drawer__status-card--synced': {
            background: syncedSurface,
            borderColor: withAlpha(token.colorSuccess, isDark ? 0.32 : 0.26),
          },

          '&.route-config-drawer__status-card--draft': {
            background: draftSurface,
            borderColor: withAlpha(token.colorWarning, isDark ? 0.34 : 0.28),
          },
        },

        '.route-config-drawer__status-top': {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        },

        '.route-config-drawer__status-row': {
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 6,
        },

        '.route-config-drawer__status-tag, .route-config-drawer__source-tag, .route-config-drawer__visibility-tag': {
          marginInlineEnd: 0,
          borderRadius: 6,
        },

        '.route-config-drawer__meta-grid': {
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
        },

        '.route-config-drawer__path-row, .route-config-drawer__visibility-row': {
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 6,
          fontSize: 12,
        },

        '.route-config-drawer__meta-label': {
          color: token.colorTextSecondary,
          minWidth: 74,
        },

        '.route-config-drawer__path-value': {
          fontSize: 12,
          wordBreak: 'break-all',
        },

        '.route-config-drawer__reason-text': {
          color: token.colorTextSecondary,
        },

        '.route-config-drawer__inherit-row': {
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          padding: '8px 10px',
          borderRadius: 8,
          border: `1px solid ${withAlpha(token.colorInfo, isDark ? 0.34 : 0.24)}`,
          background: isDark
            ? withAlpha(token.colorInfo, 0.12)
            : mixColors(token.colorInfoBg, token.colorBgContainer, 0.55),
          fontSize: 12,
          color: token.colorInfoText,
        },

        '.route-config-drawer__inherit-text': {
          flex: 1,
          minWidth: 0,
          lineHeight: '18px',
        },

        '.route-config-drawer__inherit-btn': {
          height: 24,
          paddingInline: 10,
          borderRadius: 999,
          fontSize: 12,
          fontWeight: 500,
          color: token.colorPrimaryText,
          borderColor: withAlpha(token.colorPrimary, isDark ? 0.42 : 0.32),
          background: bgCard,
          flexShrink: 0,

          '&:hover:not(:disabled)': {
            color: token.colorPrimaryHover,
            borderColor: token.colorPrimaryHover,
            background: withAlpha(token.colorPrimary, isDark ? 0.16 : 0.08),
          },
        },

        '.route-config-drawer__form': {
          display: 'flex',
          flexDirection: 'column',
          gap: 14,

          [`.${antPrefixCls}-form-item`]: {
            marginBottom: 14,
          },

          [`.${antPrefixCls}-form-item-label`]: {
            paddingBottom: 6,

            '> label': {
              fontSize: 13,
              fontWeight: 500,
              color: token.colorText,
            },
          },
        },

        '.route-config-drawer__section-card': {
          display: 'flex',
          flexDirection: 'column',
          padding: '15px 16px 16px',
          border: `1px solid ${token.colorBorderSecondary}`,
          borderRadius: 12,
          background: bgCard,
          boxShadow: cardShadow,
        },

        '.route-config-drawer__section-title': {
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          marginBottom: 12,
          fontSize: 13,
          fontWeight: 600,
          color: token.colorTextHeading,

          '&::before': {
            content: '""',
            display: 'inline-block',
            width: 3,
            height: 13,
            borderRadius: 999,
            background: token.colorPrimary,
          },
        },

        '.route-config-drawer__path-helper': {
          marginTop: 5,
          fontSize: 12,
          lineHeight: '18px',
          color: token.colorTextTertiary,
        },

        '.route-config-drawer__suggestion-card': {
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          marginBottom: 14,
          padding: '10px 12px',
          borderRadius: 9,
          border: `1px solid ${withAlpha(token.colorWarning, isDark ? 0.36 : 0.32)}`,
          background: suggestionSurface,
        },

        '.route-config-drawer__suggestion-title': {
          fontSize: 12,
          lineHeight: '18px',
          color: token.colorWarningText,
          fontWeight: 500,
        },

        '.route-config-drawer__suggestion-actions': {
          display: 'flex',
          flexWrap: 'wrap',
          gap: 6,
        },

        '.route-config-drawer__suggestion-btn': {
          height: 26,
          paddingInline: 10,
          borderRadius: 999,
          fontSize: 12,
          fontWeight: 500,
          color: token.colorPrimaryText,
          borderColor: withAlpha(token.colorPrimary, isDark ? 0.42 : 0.32),
          background: bgCard,

          '&:hover:not(:disabled)': {
            color: token.colorPrimaryHover,
            borderColor: token.colorPrimaryHover,
            background: withAlpha(token.colorPrimary, isDark ? 0.16 : 0.08),
          },
        },

        '.route-config-drawer__last-item': {
          marginBottom: '0 !important',
        },

        '.route-config-drawer__auth-segment': {
          display: 'inline-flex',
          padding: 3,
          borderRadius: 9,
          background: bgSubtle,
          border: `1px solid ${token.colorBorderSecondary}`,

          [`.${antPrefixCls}-radio-button-wrapper`]: {
            height: 30,
            lineHeight: '28px',
            paddingInline: 16,
            border: 'none',
            borderRadius: '6px !important',
            background: 'transparent',
            color: token.colorTextSecondary,
            fontWeight: 500,
            fontSize: 13,
            boxShadow: 'none !important',
            transition: 'all 0.2s ease',

            '&::before': {
              display: 'none',
            },

            '&:hover': {
              color: token.colorText,
            },
          },

          [`.${antPrefixCls}-radio-button-wrapper-checked`]: {
            background: `${token.colorPrimary} !important`,
            color: `${token.colorTextLightSolid} !important`,
            boxShadow: `0 2px 6px ${withAlpha(token.colorPrimary, 0.3)} !important`,
          },
        },

        '.route-config-drawer__perm-field': {
          display: 'flex',
          flexDirection: 'column',
          marginBottom: 0,
        },

        '.route-config-drawer__perm-header': {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          minHeight: 26,
          marginBottom: 8,
        },

        '.route-config-drawer__perm-label': {
          fontSize: 13,
          fontWeight: 500,
          color: token.colorText,
          lineHeight: '22px',
        },

        '.route-config-drawer__perm-subtip': {
          fontSize: 12,
          fontWeight: 400,
          color: token.colorTextTertiary,
          marginLeft: 4,
        },

        '.route-config-drawer__perm-create-trigger': {
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          height: 26,
          paddingInline: 11,
          borderRadius: 999,
          fontSize: 12,
          fontWeight: 500,
          color: token.colorPrimary,
          background: withAlpha(token.colorPrimary, isDark ? 0.16 : 0.08),
          borderColor: withAlpha(token.colorPrimary, isDark ? 0.36 : 0.28),
          boxShadow: 'none',
          transition: 'all 0.2s ease',

          '&:hover:not(:disabled)': {
            color: token.colorPrimaryHover,
            background: withAlpha(token.colorPrimary, isDark ? 0.24 : 0.14),
            borderColor: token.colorPrimaryHover,
          },

          '&.route-config-drawer__perm-create-trigger--active': {
            color: token.colorTextSecondary,
            background: bgSubtle,
            borderColor: token.colorBorder,

            '&:hover:not(:disabled)': {
              color: token.colorText,
              background: token.colorFillSecondary,
              borderColor: token.colorBorder,
            },
          },
        },

        '.route-config-drawer__perm-form-item': {
          marginBottom: '0 !important',
        },

        '.route-config-drawer__not-found': {
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          padding: '12px 10px',
          textAlign: 'center',
        },

        '.route-config-drawer__not-found-text': {
          fontSize: 12,
          color: token.colorTextSecondary,
          wordBreak: 'break-all',
        },

        '.route-config-drawer__not-found-btn': {
          borderRadius: 999,
          paddingInline: 12,
          fontWeight: 500,
        },

        '.route-config-drawer__create-perm-card': {
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          marginTop: 12,
          padding: '13px 14px',
          border: `1px solid ${withAlpha(token.colorPrimary, isDark ? 0.36 : 0.26)}`,
          borderRadius: 10,
          background: createPermSurface,
          boxShadow: isDark
            ? `inset 0 1px 0 ${withAlpha('#ffffff', 0.04)}`
            : `inset 0 1px 0 ${withAlpha('#ffffff', 0.8)}`,
        },

        '.route-config-drawer__create-perm-head': {
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
        },

        '.route-config-drawer__create-perm-title': {
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          fontSize: 12,
          fontWeight: 600,
          color: token.colorPrimaryText,
        },

        '.route-config-drawer__create-perm-title-icon': {
          fontSize: 12,
          color: token.colorPrimary,
        },

        '.route-config-drawer__create-perm-tip': {
          fontSize: 11,
          color: token.colorTextSecondary,
        },

        '.route-config-drawer__create-perm-inputs': {
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: 10,
        },

        '.route-config-drawer__create-perm-row': {
          display: 'flex',
          flexDirection: 'column',
          gap: 4,
        },

        '.route-config-drawer__create-perm-field-label': {
          fontSize: 12,
          fontWeight: 500,
          color: token.colorTextSecondary,
          lineHeight: '18px',
        },

        '.route-config-drawer__required-mark': {
          color: token.colorError,
          marginRight: 4,
        },

        '.route-config-drawer__create-perm-error': {
          padding: '6px 10px',
          borderRadius: 6,
          background: token.colorErrorBg,
          border: `1px solid ${token.colorErrorBorder}`,
          fontSize: 12,
          color: token.colorErrorText,
          lineHeight: '18px',
        },

        '.route-config-drawer__create-perm-actions': {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          gap: 8,
          paddingTop: 2,
        },

        '.route-config-drawer__inline-btn': {
          height: 28,
          paddingInline: 12,
          borderRadius: 7,
          fontSize: 12,
          fontWeight: 500,

          '&.route-config-drawer__inline-btn--cancel': {
            borderColor: token.colorBorder,
            color: token.colorTextSecondary,
            background: bgCard,

            '&:hover:not(:disabled)': {
              color: token.colorText,
              borderColor: token.colorBorder,
              background: bgSubtle,
            },
          },

          '&.route-config-drawer__inline-btn--confirm': {
            border: 'none',
            background: `linear-gradient(135deg, ${primaryGradientStart}, ${primaryGradientEnd})`,
            boxShadow: `0 4px 10px -2px ${withAlpha(token.colorPrimary, isDark ? 0.42 : 0.34)}`,

            '&:hover:not(:disabled)': {
              filter: 'brightness(1.06)',
            },
          },
        },

        '.route-config-drawer__roles-section': {
          gap: 8,
        },

        '.route-config-drawer__roles-hint': {
          fontSize: 12,
          color: token.colorTextSecondary,
        },

        '.route-config-drawer__roles-tags': {
          display: 'flex',
          flexWrap: 'wrap',
          gap: 6,
        },

        '.route-config-drawer__role-tag': {
          marginInlineEnd: 0,
          borderRadius: 6,
        },

        '.route-config-drawer__footer': {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
        },

        '.route-config-drawer__footer-left, .route-config-drawer__footer-right': {
          display: 'flex',
          alignItems: 'center',
          gap: 10,
        },

        '.route-config-drawer__btn': {
          height: 36,
          paddingInline: 16,
          borderRadius: 8,
          fontSize: 13,
          fontWeight: 500,
          transition: 'all 0.2s ease',

          '&.route-config-drawer__btn--secondary': {
            borderColor: token.colorBorder,
            color: token.colorTextSecondary,
            background: bgCard,

            '&:hover:not(:disabled)': {
              color: token.colorText,
              borderColor: token.colorTextTertiary,
              background: bgSubtle,
            },
          },

          '&.route-config-drawer__btn--danger': {
            borderColor: token.colorErrorBorder,
            background: isDark ? withAlpha(token.colorError, 0.1) : token.colorErrorBg,
            color: token.colorErrorText,

            '&:hover:not(:disabled)': {
              borderColor: token.colorError,
              background: isDark
                ? withAlpha(token.colorError, 0.2)
                : token.colorErrorBgHover,
              color: token.colorError,
            },
          },

          '&.route-config-drawer__btn--primary': {
            paddingInline: 20,
            border: 'none',
            background: `linear-gradient(135deg, ${primaryGradientStart}, ${primaryGradientEnd})`,
            boxShadow: primaryShadow,

            '&:hover:not(:disabled)': {
              filter: 'brightness(1.06)',
              boxShadow: primaryShadowHover,
              transform: 'translateY(-1px)',
            },

            '&:active:not(:disabled)': {
              transform: 'translateY(0)',
            },

            '&:disabled': {
              background: token.colorFillTertiary,
              color: token.colorTextDisabled,
              boxShadow: 'none',
              filter: 'none',
              transform: 'none',
            },
          },
        },

        '&.route-config-drawer-root--mobile': {
          '.route-config-drawer': {
            borderRadius: '18px 18px 0 0',
            overflow: 'hidden',
          },

          [`.${antPrefixCls}-drawer-header`]: {
            padding: '12px 16px',
          },

          [`.${antPrefixCls}-drawer-body`]: {
            padding: '14px 16px 18px',
            WebkitOverflowScrolling: 'touch',
          },

          [`.${antPrefixCls}-drawer-footer`]: {
            padding: '10px 16px calc(10px + env(safe-area-inset-bottom, 0px))',
          },

          '.route-config-drawer__create-perm-inputs': {
            gridTemplateColumns: '1fr',
          },

          '.route-config-drawer__footer': {
            flexWrap: 'wrap',
            gap: 8,
          },
        },

        '&.route-config-drawer-root--tablet': {
          [`.${antPrefixCls}-drawer-header`]: {
            padding: '14px 18px',
          },

          [`.${antPrefixCls}-drawer-body`]: {
            padding: '16px 18px 20px',
          },

          [`.${antPrefixCls}-drawer-footer`]: {
            padding: '12px 18px',
          },
        },
      },
    };
  },
);
