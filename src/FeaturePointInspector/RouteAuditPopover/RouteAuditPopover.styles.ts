import { createEzStyle, mixColors, withAlpha } from '../../theme';

/**
 * RouteAuditPopover 本页功能点审计清单弹层样式 Hook
 */
export const useRouteAuditPopoverStyle = createEzStyle(
  'FeaturePointInspectorRouteAuditPopover',
  ({ token, isDark }) => {
    const bgSubtle = isDark
      ? mixColors(token.colorBgElevated, '#ffffff', 0.96)
      : token.colorFillAlter;
    const shadowLg = isDark
      ? `0 18px 45px ${withAlpha('#000000', 0.6)}`
      : `0 18px 45px ${withAlpha('#0e1e3e', 0.18)}`;

    return {
      '.route-audit-popover__backdrop': {
        position: 'fixed',
        inset: 0,
        zIndex: 1044,
        background: token.colorBgMask,
      },

      '.route-audit-popover': {
        position: 'fixed',
        right: 20,
        bottom: 80,
        zIndex: 1045,
        display: 'flex',
        flexDirection: 'column',
        width: 440,
        maxWidth: 'calc(100vw - 24px)',
        maxHeight: 'min(65vh, 560px)',
        border: `1px solid ${token.colorBorder}`,
        borderRadius: token.borderRadiusLG,
        background: token.colorBgElevated,
        color: token.colorText,
        boxShadow: shadowLg,
        overflow: 'hidden',
        transition: 'right 0.2s ease',

        '&.route-audit-popover--with-drawer': {
          right: 536,
        },

        '&.route-audit-popover--tablet': {
          right: 16,
          bottom: 72,
          width: 'min(440px, calc(100vw - 32px))',
          maxHeight: '62vh',
        },

        '.route-audit-popover__grabber': {
          display: 'flex',
          justifyContent: 'center',
          padding: '8px 0 2px',
          background: bgSubtle,
        },

        '.route-audit-popover__grabber-bar': {
          width: 36,
          height: 4,
          borderRadius: 999,
          background: token.colorBorder,
        },

        '&.route-audit-popover--mobile': {
          left: 0,
          right: 0,
          bottom: 0,
          width: '100%',
          maxWidth: '100%',
          maxHeight: '78vh',
          '@supports (max-height: 78dvh)': {
            maxHeight: '78dvh',
          },
          borderLeft: 'none',
          borderRight: 'none',
          borderBottom: 'none',
          borderRadius: '16px 16px 0 0',
          paddingBottom: 'env(safe-area-inset-bottom, 0px)',

          '.route-audit-popover__header': {
            padding: '8px 14px 10px',
          },

          '.route-audit-popover__body': {
            padding: '12px 14px 16px',
            WebkitOverflowScrolling: 'touch',
          },

          '.route-audit-popover__item': {
            flexDirection: 'column',
            alignItems: 'stretch',
            gap: 8,
          },

          '.route-audit-popover__item-actions': {
            justifyContent: 'flex-end',
          },
        },

        '.route-audit-popover__header': {
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 12,
          padding: '12px 14px 10px',
          borderBottom: `1px solid ${token.colorBorderSecondary}`,
          background: bgSubtle,
        },

        '.route-audit-popover__title-group': {
          minWidth: 0,
          flex: 1,
        },

        '.route-audit-popover__title': {
          fontSize: 14,
          fontWeight: 600,
          lineHeight: '20px',
          color: token.colorText,
        },

        '.route-audit-popover__pathname': {
          marginTop: 2,
          fontSize: 12,
          color: token.colorTextSecondary,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        },

        '.route-audit-popover__route-bar': {
          padding: '10px 14px',
          borderBottom: `1px solid ${token.colorBorderSecondary}`,
          background: token.colorBgContainer,
        },

        '.route-audit-popover__matched-route-row': {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        },

        '.route-audit-popover__unmatched-route-row': {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          flexWrap: 'wrap',
        },

        '.route-audit-popover__unmatched-alert': {
          flex: 1,
          minWidth: 0,
        },

        '.route-audit-popover__matched-route': {
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          minWidth: 0,
          flex: 1,
          fontSize: 12,
        },

        '.route-audit-popover__route-name': {
          fontWeight: 600,
          color: token.colorText,
          whiteSpace: 'nowrap',
        },

        '.route-audit-popover__route-path': {
          color: token.colorTextSecondary,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        },

        '.route-audit-popover__body': {
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          padding: '12px 14px',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        },

        '.route-audit-popover__section': {
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        },

        '.route-audit-popover__section-header': {
          fontSize: 12,
          fontWeight: 600,
          color: token.colorTextSecondary,
        },

        '.route-audit-popover__list': {
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        },

        '.route-audit-popover__item': {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          padding: '10px 12px',
          border: `1px solid ${token.colorBorderSecondary}`,
          borderRadius: token.borderRadius,
          background: token.colorBgContainer,

          '&.route-audit-popover__item--unconfigured': {
            borderColor: token.colorWarningBorder,
            background: token.colorWarningBg,
          },

          '&.route-audit-popover__item--synced': {
            borderColor: token.colorSuccessBorder,
          },

          '&.route-audit-popover__item--unmounted': {
            background: bgSubtle,
          },
        },

        '.route-audit-popover__item-main': {
          minWidth: 0,
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          gap: 3,
        },

        '.route-audit-popover__item-tags': {
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 4,
        },

        '.route-audit-popover__source-tag': {
          marginInlineEnd: 0,
        },

        '.route-audit-popover__item-name': {
          fontSize: 13,
          fontWeight: 600,
          color: token.colorText,
          wordBreak: 'break-all',
        },

        '.route-audit-popover__item-code': {
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
          fontSize: 12,
          color: token.colorTextSecondary,
          wordBreak: 'break-all',
        },

        '.route-audit-popover__item-meta': {
          fontSize: 11,
          color: token.colorTextTertiary,
          wordBreak: 'break-all',
        },

        '.route-audit-popover__item-actions': {
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          flexShrink: 0,
        },
      },
    };
  },
);
