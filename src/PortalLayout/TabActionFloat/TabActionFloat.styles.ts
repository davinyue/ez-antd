import { Keyframes } from '@ant-design/cssinjs';
import type { CSSInterpolation, CSSObject } from '@ant-design/cssinjs';
import { createEzStyle, withAlpha } from '../../theme';

/** 下拉菜单入场微动效 */
const portalTabActionMenuIn = new Keyframes('portalTabActionMenuIn', {
  from: {
    opacity: 0,
    transform: 'translateY(-4px) scale(0.98)',
  },
  to: {
    opacity: 1,
    transform: 'translateY(0) scale(1)',
  },
});

/** 刷新图标单次轻旋转动效 */
const portalTabActionSpin = new Keyframes('portalTabActionSpin', {
  from: {
    transform: 'rotate(0deg)',
  },
  to: {
    transform: 'rotate(360deg)',
  },
});

/**
 * 门户页签快捷操作组件样式 Hook（支持顶栏模式与旧版右侧悬浮模式）
 */
export const useTabActionFloatStyle = createEzStyle(
  'PortalTabActionFloat',
  ({ token, isDark }): CSSInterpolation => {
    const panelShadow = isDark
      ? `0 12px 32px -4px ${withAlpha('#000000', 0.56)}, 0 0 0 1px ${withAlpha('#ffffff', 0.06)}`
      : `0 12px 30px -6px ${withAlpha('#0f172a', 0.14)}, 0 4px 10px -2px ${withAlpha('#0f172a', 0.06)}`;
    const menuSurface = isDark
      ? withAlpha(token.colorBgElevated, 0.98)
      : token.colorBgElevated;
    const itemHoverBg = isDark
      ? withAlpha(token.colorPrimary, 0.16)
      : withAlpha(token.colorPrimary, 0.08);
    const dangerHoverBg = isDark
      ? withAlpha(token.colorError, 0.16)
      : token.colorErrorBg;

    const sharedMenuStyles: CSSObject = {
      '.portal_tab_action_float_menu': {
        position: 'absolute',
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
        padding: 6,
        minWidth: 156,
        borderRadius: token.borderRadiusLG + 2,
        background: menuSurface,
        border: `1px solid ${token.colorBorderSecondary}`,
        boxShadow: panelShadow,
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        zIndex: 1050,
        animationName: portalTabActionMenuIn,
        animationDuration: '0.16s',
        animationTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },

      '.portal_tab_action_menu_group': {
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
      },

      '.portal_tab_action_menu_divider': {
        height: 1,
        margin: '4px 6px',
        background: token.colorBorderSecondary,
      },

      '.portal_tab_action_menu_item': {
        display: 'flex',
        alignItems: 'center',
        gap: 9,
        width: '100%',
        height: 34,
        padding: '0 10px',
        border: 'none',
        borderRadius: Math.max(token.borderRadius, 6),
        background: 'transparent',
        color: token.colorText,
        fontSize: 13,
        fontWeight: 500,
        lineHeight: 1,
        textAlign: 'left',
        cursor: 'pointer',
        whiteSpace: 'nowrap',
        transition: `background-color ${token.motionDurationFast} ease, color ${token.motionDurationFast} ease`,

        '&:hover:not(:disabled)': {
          background: itemHoverBg,
          color: token.colorPrimary,

          '.portal_tab_action_menu_item_icon': {
            color: token.colorPrimary,
          },
        },

        '&:focus-visible': {
          outline: `2px solid ${withAlpha(token.colorPrimary, 0.45)}`,
          outlineOffset: -2,
        },

        '&.portal_tab_action_menu_item_danger:hover:not(:disabled)': {
          background: dangerHoverBg,
          color: token.colorError,

          '.portal_tab_action_menu_item_icon': {
            color: token.colorError,
          },
        },

        '&.portal_tab_action_menu_item_disabled, &:disabled': {
          color: token.colorTextDisabled,
          cursor: 'not-allowed',

          '.portal_tab_action_menu_item_icon': {
            color: token.colorTextDisabled,
          },
        },
      },

      '.portal_tab_action_menu_item_icon': {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 15,
        fontSize: 14,
        color: token.colorTextSecondary,
        flexShrink: 0,
        transition: `color ${token.motionDurationFast} ease`,
      },

      '.portal_tab_action_menu_item_label': {
        flex: '1 1 auto',
        minWidth: 0,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
      },
    };

    return [
      portalTabActionMenuIn,
      portalTabActionSpin,
      {
        '.portal_tab_action_header': {
          position: 'relative',
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          height: '100%',
          paddingLeft: 8,
          paddingRight: 4,
          flexShrink: 0,

          '@media (max-width: 767.98px)': {
            display: 'none',
          },

          '.portal_tab_action_header_sep': {
            width: 1,
            height: 18,
            marginRight: 6,
            background: token.colorBorderSecondary,
            flexShrink: 0,
          },

          '.portal_tab_action_header_btn': {
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 32,
            height: 32,
            padding: 0,
            border: '1px solid transparent',
            borderRadius: token.borderRadiusLG,
            background: 'transparent',
            color: token.colorTextSecondary,
            fontSize: 14,
            cursor: 'pointer',
            transition: `background-color ${token.motionDurationFast} ease, color ${token.motionDurationFast} ease, border-color ${token.motionDurationFast} ease`,

            '&:hover:not(:disabled)': {
              background: isDark ? token.colorFillSecondary : token.colorFillTertiary,
              color: token.colorPrimary,
            },

            '&:focus-visible': {
              outline: `2px solid ${withAlpha(token.colorPrimary, 0.45)}`,
              outlineOffset: 1,
            },

            '&:disabled': {
              color: token.colorTextDisabled,
              cursor: 'not-allowed',
            },

            '&.portal_tab_action_header_btn_active': {
              background: isDark ? withAlpha(token.colorPrimary, 0.2) : token.colorPrimaryBg,
              borderColor: isDark
                ? withAlpha(token.colorPrimary, 0.4)
                : token.colorPrimaryBorder,
              color: token.colorPrimary,

              '.portal_tab_action_header_chevron': {
                transform: 'rotate(180deg)',
              },
            },

            '&.portal_tab_action_header_btn_spinning .anticon': {
              animationName: portalTabActionSpin,
              animationDuration: '0.45s',
              animationTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
            },
          },

          '.portal_tab_action_header_chevron': {
            fontSize: 12,
            transition: 'transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)',
          },

          ...sharedMenuStyles,

          '.portal_tab_action_header_menu': {
            top: 'calc(100% - 6px)',
            right: 4,
          },
        },

        '.portal_tab_action_float': {
          position: 'fixed',
          right: 18,
          top: '50%',
          transform: 'translateY(-50%)',
          zIndex: 20,
          display: 'flex',
          alignItems: 'center',
          gap: 10,

          ...sharedMenuStyles,

          '.portal_tab_action_float_menu': {
            ...(sharedMenuStyles['.portal_tab_action_float_menu'] as CSSObject),
            right: 42,

            '&::after': {
              content: '""',
              position: 'absolute',
              top: 0,
              right: -16,
              width: 16,
              height: '100%',
            },
          },

          '@media (max-width: 768px)': {
            top: 'auto',
            right: 14,
            bottom: 22,
            transform: 'none',

            '.portal_tab_action_float_menu': {
              right: 0,
              bottom: 48,
            },
          },
        },

        '@media (prefers-reduced-motion: reduce)': {
          '.portal_tab_action_float_menu, .portal_tab_action_header_btn_spinning .anticon': {
            animationName: 'none !important',
          },
        },
      },
    ];
  }
);
