import { createEzStyle, mixColors, withAlpha } from '../../../theme';

/**
 * RolePreviewPicker 角色视角选择器样式 Hook
 */
export const useRolePreviewPickerStyle = createEzStyle(
  'FeaturePointInspectorRolePreviewPicker',
  ({ token, isDark }) => {
    const bgSubtle = isDark
      ? mixColors(token.colorBgElevated, '#ffffff', 0.96)
      : token.colorFillAlter;
    const primaryShadow = withAlpha(token.colorPrimary, isDark ? 0.28 : 0.14);
    const sheetShadow = isDark
      ? `0 18px 45px ${withAlpha('#000000', 0.6)}`
      : `0 18px 45px ${withAlpha('#0e1e3e', 0.18)}`;

    return {
      '.role-preview-picker': {
        display: 'inline-flex',
        alignItems: 'center',
        minWidth: 0,

        '&.role-preview-picker--mobile': {
          flex: 1,
          width: '100%',
        },

        '.role-preview-picker__trigger': {
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          height: 30,
          maxWidth: 196,
          padding: '0 10px',
          border: `1px solid ${token.colorBorderSecondary}`,
          borderRadius: 999,
          background: bgSubtle,
          color: token.colorText,
          fontSize: 12,
          fontWeight: 500,
          cursor: 'pointer',
          transition: 'all 0.18s ease',
          WebkitTapHighlightColor: 'transparent',

          '&:hover': {
            borderColor: token.colorBorder,
            background: token.colorFillTertiary,
          },

          '&:focus': {
            outline: 'none',
          },

          '&:focus-visible': {
            outline: `2px solid ${token.colorPrimary}`,
            outlineOffset: 1,
          },

          '&.role-preview-picker__trigger--open': {
            borderColor: token.colorPrimaryBorder,
            background: token.colorBgContainer,
            boxShadow: `0 0 0 2px ${primaryShadow}`,
          },

          '&.role-preview-picker__trigger--previewing': {
            borderColor: token.colorWarningBorder,
            background: token.colorWarningBg,
            color: token.colorWarningText,

            '&:hover': {
              borderColor: token.colorWarning,
              background: token.colorWarningBg,
            },

            '.role-preview-picker__trigger-prefix': {
              color: token.colorWarning,
            },
          },

          '&.role-preview-picker__trigger--mobile': {
            width: '100%',
            maxWidth: 'none',
            height: 32,
            padding: '0 12px',
          },
        },

        '.role-preview-picker__trigger-prefix': {
          display: 'inline-flex',
          alignItems: 'center',
          color: token.colorTextSecondary,
          fontSize: 13,
          flexShrink: 0,
        },

        '.role-preview-picker__trigger-text': {
          flex: 1,
          minWidth: 0,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          textAlign: 'left',
        },

        '.role-preview-picker__trigger-clear': {
          display: 'inline-flex',
          alignItems: 'center',
          color: token.colorTextTertiary,
          fontSize: 12,
          flexShrink: 0,
          transition: 'color 0.15s ease',

          '&:hover': {
            color: token.colorText,
          },
        },

        '.role-preview-picker__trigger-arrow': {
          color: token.colorTextTertiary,
          fontSize: 10,
          flexShrink: 0,
          transition: 'transform 0.18s ease',

          '&.role-preview-picker__trigger-arrow--open': {
            transform: 'rotate(180deg)',
          },
        },
      },

      '.role-preview-picker__panel': {
        display: 'flex',
        flexDirection: 'column',
        width: 320,
        maxWidth: 'calc(100vw - 24px)',
        background: token.colorBgElevated,
        color: token.colorText,

        '.role-preview-picker__panel-header': {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 14px 8px',
        },

        '.role-preview-picker__panel-title': {
          fontSize: 13,
          fontWeight: 600,
          color: token.colorText,
        },

        '.role-preview-picker__sheet-close': {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 28,
          height: 28,
          border: 'none',
          borderRadius: 999,
          background: 'transparent',
          color: token.colorTextSecondary,
          cursor: 'pointer',

          '&:hover': {
            background: token.colorFillTertiary,
            color: token.colorText,
          },
        },

        '.role-preview-picker__search-box': {
          padding: '0 12px 10px',
          borderBottom: `1px solid ${token.colorBorderSecondary}`,
        },

        '.role-preview-picker__search-icon': {
          color: token.colorTextTertiary,
        },

        '.role-preview-picker__list': {
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
          maxHeight: 280,
          overflowY: 'auto',
          padding: 6,
          scrollbarWidth: 'thin',
          scrollbarColor: `${token.colorFill} transparent`,

          '&::-webkit-scrollbar': {
            width: 5,
          },

          '&::-webkit-scrollbar-thumb': {
            borderRadius: 999,
            background: token.colorFill,
          },

          '&::-webkit-scrollbar-track': {
            background: 'transparent',
          },
        },

        '.role-preview-picker__section-label': {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '6px 8px 4px',
          fontSize: 11,
          fontWeight: 600,
          color: token.colorTextTertiary,
        },

        '.role-preview-picker__section-count': {
          fontWeight: 500,
        },

        '.role-preview-picker__option': {
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          width: '100%',
          padding: '8px 10px',
          border: 'none',
          borderRadius: token.borderRadius,
          background: 'transparent',
          color: token.colorText,
          textAlign: 'left',
          cursor: 'pointer',
          transition: 'background-color 0.15s ease',

          '&:hover': {
            background: token.colorFillTertiary,
          },

          '&.role-preview-picker__option--active': {
            background: token.colorPrimaryBg,
            color: token.colorPrimaryText,

            '&:hover': {
              background: token.colorPrimaryBgHover,
            },
          },

          '&.role-preview-picker__option--self': {
            borderBottom: `1px solid ${token.colorBorderSecondary}`,
            marginBottom: 2,
          },
        },

        '.role-preview-picker__option-icon': {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 26,
          height: 26,
          borderRadius: 999,
          background: token.colorPrimaryBg,
          color: token.colorPrimary,
          fontSize: 13,
          flexShrink: 0,
        },

        '.role-preview-picker__option-info': {
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
          flex: 1,
          minWidth: 0,
        },

        '.role-preview-picker__option-title-row': {
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          minWidth: 0,
        },

        '.role-preview-picker__option-name': {
          fontSize: 13,
          fontWeight: 500,
          lineHeight: '18px',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        },

        '.role-preview-picker__option-app': {
          flexShrink: 0,
          padding: '1px 6px',
          borderRadius: 999,
          background: token.colorFillTertiary,
          color: token.colorTextSecondary,
          fontSize: 11,
          lineHeight: '16px',
          maxWidth: 108,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        },

        '.role-preview-picker__option-sub': {
          fontSize: 11,
          lineHeight: '15px',
          color: token.colorTextTertiary,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        },

        '.role-preview-picker__option-check': {
          color: token.colorPrimary,
          fontSize: 13,
          flexShrink: 0,
        },

        '.role-preview-picker__empty': {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          padding: '20px 12px',
          fontSize: 12,
          color: token.colorTextSecondary,
        },
      },

      '.role-preview-picker__backdrop': {
        position: 'fixed',
        inset: 0,
        zIndex: 1054,
        background: token.colorBgMask,
      },

      '.role-preview-picker__sheet': {
        position: 'fixed',
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 1055,
        borderRadius: '16px 16px 0 0',
        background: token.colorBgElevated,
        boxShadow: sheetShadow,
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        overflow: 'hidden',

        '.role-preview-picker__grabber': {
          display: 'flex',
          justifyContent: 'center',
          padding: '8px 0 2px',
        },

        '.role-preview-picker__grabber-bar': {
          width: 36,
          height: 4,
          borderRadius: 999,
          background: token.colorBorder,
        },

        '.role-preview-picker__panel': {
          width: '100%',
          maxWidth: '100%',
        },

        '.role-preview-picker__list': {
          maxHeight: '52vh',
          '@supports (max-height: 52dvh)': {
            maxHeight: '52dvh',
          },
          padding: '8px 10px 12px',
          WebkitOverflowScrolling: 'touch',
        },

        '.role-preview-picker__option': {
          padding: '10px 12px',
        },
      },
    };
  },
);
