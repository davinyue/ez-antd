import { createEzStyle, mixColors, withAlpha } from '../../theme';

/**
 * FloatingToolbar 悬浮巡检工具条样式 Hook
 */
export const useFloatingToolbarStyle = createEzStyle(
  'FeaturePointInspectorFloatingToolbar',
  ({ token, isDark }) => {
    const bgSubtle = isDark
      ? mixColors(token.colorBgElevated, '#ffffff', 0.96)
      : token.colorFillAlter;
    const shadowMd = isDark
      ? `0 8px 24px ${withAlpha('#000000', 0.45)}`
      : `0 6px 16px ${withAlpha('#132744', 0.1)}`;
    const shadowLg = isDark
      ? `0 18px 45px ${withAlpha('#000000', 0.6)}`
      : `0 18px 45px ${withAlpha('#0e1e3e', 0.18)}`;

    return {
      '.floating-toolbar': {
        position: 'fixed',
        zIndex: 1010,

        '&.floating-toolbar--collapsed': {
          right: 20,
          bottom: 20,
        },

        '.floating-toolbar__trigger': {
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          height: 40,
          padding: '0 14px 0 8px',
          border: `1px solid ${token.colorBorderSecondary}`,
          borderRadius: 999,
          background: token.colorBgElevated,
          color: token.colorText,
          fontSize: 13,
          fontWeight: 600,
          cursor: 'grab',
          touchAction: 'none',
          userSelect: 'none',
          boxShadow: shadowMd,
          transition: 'all 0.2s ease',
          WebkitTapHighlightColor: 'transparent',

          '&:hover': {
            borderColor: token.colorPrimaryBorder,
            color: token.colorPrimaryText,
            boxShadow: shadowLg,
            transform: 'translateY(-1px)',
          },

          '&.floating-toolbar__trigger--dragging': {
            cursor: 'grabbing',
            transition: 'none',
            borderColor: token.colorPrimaryBorder,
            boxShadow: shadowLg,
            transform: 'scale(1.03)',

            '&:hover': {
              transform: 'scale(1.03)',
            },
          },

          '&:focus': {
            outline: 'none',
          },

          '&:focus-visible': {
            outline: `2px solid ${token.colorPrimary}`,
            outlineOffset: 2,
          },
        },

        '.floating-toolbar__trigger-badge': {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 24,
          height: 24,
          borderRadius: 999,
          background: token.colorPrimaryBg,
        },

        '.floating-toolbar__trigger-icon': {
          color: token.colorPrimary,
          fontSize: 14,
        },

        '&.floating-toolbar--expanded': {
          left: '50%',
          bottom: 20,
          transform: 'translateX(-50%)',
          display: 'inline-flex',
          alignItems: 'center',
          flexWrap: 'nowrap',
          gap: 8,
          maxWidth: 'calc(100vw - 24px)',
          padding: '6px 8px',
          border: `1px solid ${token.colorBorder}`,
          borderRadius: 999,
          background: token.colorBgElevated,
          color: token.colorText,
          boxShadow: shadowLg,
        },

        '&.floating-toolbar--dragging': {
          userSelect: 'none',
        },

        '.floating-toolbar__grip': {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 24,
          height: 30,
          padding: 0,
          border: 'none',
          borderRadius: 999,
          background: 'transparent',
          color: token.colorTextQuaternary,
          cursor: 'grab',
          touchAction: 'none',
          flexShrink: 0,
          transition: 'all 0.16s ease',

          '&:hover': {
            background: token.colorFillTertiary,
            color: token.colorTextSecondary,
          },

          '&:active': {
            cursor: 'grabbing',
          },

          '&:focus': {
            outline: 'none',
          },

          '&:focus-visible': {
            outline: `2px solid ${token.colorPrimary}`,
            outlineOffset: 1,
          },
        },

        '.floating-toolbar__mode-group': {
          display: 'inline-flex',
          alignItems: 'center',
          padding: 2,
          borderRadius: 999,
          background: token.colorFillTertiary,
          flexShrink: 0,
        },

        '.floating-toolbar__mode-btn': {
          display: 'inline-flex',
          alignItems: 'center',
          gap: 5,
          height: 26,
          padding: '0 11px',
          border: 'none',
          borderRadius: 999,
          background: 'transparent',
          color: token.colorTextSecondary,
          fontSize: 12,
          fontWeight: 500,
          whiteSpace: 'nowrap',
          cursor: 'pointer',
          transition: 'all 0.18s ease',
          WebkitTapHighlightColor: 'transparent',

          '&:hover': {
            color: token.colorText,
          },

          '&:focus': {
            outline: 'none',
          },

          '&:focus-visible': {
            outline: `2px solid ${token.colorPrimary}`,
            outlineOffset: 1,
          },

          '&.floating-toolbar__mode-btn--active': {
            background: token.colorPrimary,
            color: token.colorTextLightSolid,
            boxShadow: token.boxShadowTertiary,

            '&:hover': {
              color: token.colorTextLightSolid,
            },
          },
        },

        '.floating-toolbar__section': {
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          minWidth: 0,
          flexShrink: 0,
        },

        '.floating-toolbar__label': {
          color: token.colorTextTertiary,
          fontSize: 12,
          fontWeight: 500,
          whiteSpace: 'nowrap',
          flexShrink: 0,
        },

        '.floating-toolbar__divider': {
          width: 1,
          height: 16,
          background: token.colorBorderSecondary,
          flexShrink: 0,
        },

        '.floating-toolbar__actions': {
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          flexShrink: 0,
        },

        '.floating-toolbar__audit-btn, .floating-toolbar__route-btn': {
          display: 'inline-flex',
          alignItems: 'center',
          gap: 5,
          height: 30,
          padding: '0 10px',
          border: `1px solid ${token.colorBorderSecondary}`,
          borderRadius: 999,
          background: bgSubtle,
          color: token.colorText,
          fontSize: 12,
          fontWeight: 500,
          whiteSpace: 'nowrap',
          cursor: 'pointer',
          transition: 'all 0.18s ease',
          WebkitTapHighlightColor: 'transparent',

          '&:hover': {
            borderColor: token.colorPrimaryBorder,
            background: token.colorPrimaryBg,
            color: token.colorPrimaryText,
          },

          '&:focus': {
            outline: 'none',
          },

          '&:focus-visible': {
            outline: `2px solid ${token.colorPrimary}`,
            outlineOffset: 1,
          },

          '&.floating-toolbar__audit-btn--active, &.floating-toolbar__route-btn--active': {
            borderColor: token.colorPrimaryBorder,
            background: token.colorPrimaryBg,
            color: token.colorPrimaryText,

            '.floating-toolbar__count-pill': {
              background: token.colorPrimary,
              color: token.colorTextLightSolid,
            },
          },
        },

        '.floating-toolbar__route-dot': {
          display: 'inline-block',
          width: 7,
          height: 7,
          borderRadius: '50%',
          flexShrink: 0,

          '&.floating-toolbar__route-dot--synced': {
            background: token.colorSuccess,
            boxShadow: `0 0 0 2px ${withAlpha(token.colorSuccess, 0.22)}`,
          },

          '&.floating-toolbar__route-dot--draft': {
            background: token.colorWarning,
            boxShadow: `0 0 0 2px ${withAlpha(token.colorWarning, 0.24)}`,
          },
        },

        '.floating-toolbar__count-pill': {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          minWidth: 18,
          height: 18,
          padding: '0 5px',
          borderRadius: 999,
          background: token.colorFillTertiary,
          color: token.colorTextSecondary,
          fontSize: 11,
          fontWeight: 600,
          lineHeight: 1,
        },

        '.floating-toolbar__pending-pill': {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          minWidth: 18,
          height: 18,
          padding: '0 5px',
          borderRadius: 999,
          background: token.colorWarningBg,
          border: `1px solid ${token.colorWarningBorder}`,
          color: token.colorWarningText,
          fontSize: 11,
          fontWeight: 600,
          lineHeight: 1,
        },

        '.floating-toolbar__icon-btn': {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 30,
          height: 30,
          padding: 0,
          border: 'none',
          borderRadius: 999,
          background: 'transparent',
          color: token.colorTextSecondary,
          fontSize: 13,
          cursor: 'pointer',
          transition: 'all 0.16s ease',
          WebkitTapHighlightColor: 'transparent',

          '&:hover:not(:disabled)': {
            background: token.colorFillTertiary,
            color: token.colorText,
          },

          '&:disabled': {
            cursor: 'not-allowed',
            opacity: 0.55,
          },

          '&:focus': {
            outline: 'none',
          },

          '&:focus-visible': {
            outline: `2px solid ${token.colorPrimary}`,
            outlineOffset: 1,
          },

          '&.floating-toolbar__icon-btn--close:hover': {
            background: token.colorErrorBg,
            color: token.colorErrorText,
          },
        },

        // 平板端（768px–991px）：单行紧凑可拖拽胶囊，收缩角色选择框防止 768px 宽度溢出
        '&.floating-toolbar--tablet': {
          '&.floating-toolbar--collapsed': {
            right: 16,
            bottom: 16,
          },

          '&.floating-toolbar--expanded': {
            bottom: 16,
            gap: 5,
            padding: '5px 6px',
            maxWidth: 'calc(100vw - 20px)',
          },

          '.floating-toolbar__section': {
            flexShrink: 1,
            minWidth: 0,
          },

          '.role-preview-picker': {
            maxWidth: '100%',
            minWidth: 0,
          },

          '.role-preview-picker__trigger': {
            maxWidth: 124,
          },

          '.floating-toolbar__mode-btn': {
            padding: '0 8px',
          },

          '.floating-toolbar__audit-btn, .floating-toolbar__route-btn': {
            padding: '0 8px',
          },
        },

        // 手机端（< 768px）：整体抬升至 AppLayout MobileTabBar 上方，展开态采用多行卡片布局避免横向溢出
        '&.floating-toolbar--mobile': {
          '&.floating-toolbar--collapsed': {
            right: 12,
            bottom: 'calc(74px + env(safe-area-inset-bottom, 0px))',

            '.floating-toolbar__trigger': {
              height: 36,
              padding: '0 12px 0 6px',
              gap: 6,
              fontSize: 12,
            },

            '.floating-toolbar__trigger-badge': {
              width: 22,
              height: 22,
            },

            '.floating-toolbar__trigger-icon': {
              fontSize: 13,
            },
          },

          '&.floating-toolbar--expanded': {
            left: 10,
            right: 10,
            bottom: 'calc(68px + env(safe-area-inset-bottom, 0px))',
            transform: 'none',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'stretch',
            gap: 8,
            width: 'auto',
            maxWidth: 'none',
            padding: '8px 10px',
            borderRadius: 14,
          },

          '.floating-toolbar__mode-btn': {
            padding: '0 10px',
          },

          '.floating-toolbar__actions': {
            gap: 4,
          },
        },

        '.floating-toolbar__mobile-row': {
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          minWidth: 0,

          '&.floating-toolbar__mobile-row--top': {
            justifyContent: 'space-between',
          },

          '&.floating-toolbar__mobile-row--actions': {
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(0, 1fr))',
            gap: 8,

            '.floating-toolbar__route-btn, .floating-toolbar__audit-btn': {
              justifyContent: 'center',
              width: '100%',
            },
          },

          '&.floating-toolbar__mobile-row--role': {
            width: '100%',
          },
        },
      },
    };
  },
);
