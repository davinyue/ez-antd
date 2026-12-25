import { Keyframes } from '@ant-design/cssinjs';
import type { CSSInterpolation } from '@ant-design/cssinjs';
import { createEzStyle, withAlpha } from '../theme';
import { getLayoutPalette } from '../ThemeSwitcher';

/** 下拉选项入场动画 */
const portalSelectItemIn = new Keyframes('portalSelectItemIn', {
  from: {
    opacity: 0,
    transform: 'translateX(-8px) scale(0.96)',
  },
  to: {
    opacity: 1,
    transform: 'translateX(0) scale(1)',
  },
});

/** 业务系统切换器流光波纹动画 */
const portalSelectLiquidWave = new Keyframes('portalSelectLiquidWave', {
  '0%': {
    transform: 'translateX(-115%) skewX(-18deg)',
    opacity: 0,
  },
  '20%': {
    opacity: 1,
  },
  '80%': {
    opacity: 1,
  },
  '100%': {
    transform: 'translateX(175%) skewX(-18deg)',
    opacity: 0,
  },
});

/** 业务系统状态圆点波纹扩散动画 */
const portalSelectDotRipple = new Keyframes('portalSelectDotRipple', {
  '0%': {
    transform: 'scale(1)',
    opacity: 0.78,
  },
  '75%': {
    transform: 'scale(3.4)',
    opacity: 0,
  },
  '100%': {
    transform: 'scale(3.4)',
    opacity: 0,
  },
});

/**
 * 门户多页签布局主样式 Hook
 */
export const usePortalLayoutStyle = createEzStyle(
  'PortalLayout',
  ({ token, antPrefixCls, isDark }): CSSInterpolation => {
    const palette = getLayoutPalette(token, isDark);
    const darkDropdownBg = palette.darkPopupBg;
    const darkDropdownBorder = palette.darkPopupBorder;
    const selectOptionHeight = Math.max(token.controlHeight + 8, 32);

    return [
      portalSelectItemIn,
      portalSelectLiquidWave,
      portalSelectDotRipple,
      {
        '.portal_layout_box': {
          '--portal-collapse-transition': '0.2s ease',
          '--portal-sidebar-width': '268px',
          '--portal-sidebar-collapsed-width': '80px',
          '--portal-header-height': '64px',
          '--portal-logo-height': '64px',
          '--portal-theme-switch-height': '64px',

          '--portal-page-bg': palette.pageBg,
          '--portal-card-bg': palette.cardBg,
          '--portal-border-color': palette.borderColor,
          '--portal-logo-divider': isDark ? palette.borderColor : 'rgba(255, 255, 255, 0.1)',
          '--portal-primary': token.colorPrimary,
          '--portal-sidebar-bg': palette.darkSidebarBg,
          '--portal-sidebar-panel': palette.darkSidebarPanel,
          '--portal-sidebar-panel-border': palette.darkSidebarPanelBorder,
          '--portal-sidebar-text': palette.darkSidebarText,
          '--portal-sidebar-text-muted': palette.darkSidebarTextMuted,
          '--portal-logo-gradient': palette.darkLogoGradient,
          '--portal-system-ripple-ring': withAlpha(token.colorPrimaryHover, 0.65),
          '--portal-system-ripple-fill': withAlpha(token.colorPrimaryHover, 0.16),
          '--portal-scrollbar-thumb': palette.darkScrollbarThumb,
          '--portal-scrollbar-thumb-hover': palette.darkScrollbarThumbHover,
          '--portal-scrollbar-thumb-active': palette.darkScrollbarThumbActive,
          '--portal-shadow-soft': palette.shadowSoft,

          background: 'var(--portal-page-bg)',
          height: {
            _multi_value_: true,
            value: ['100vh', '100dvh'],
          },
          overflow: 'hidden',

          [`> .${antPrefixCls}-layout`]: {
            background: 'var(--portal-page-bg)',
            height: '100%',
            minHeight: 0,
          },

          '.portal_layout_logo': {
            flex: '0 0 auto',
            height: 'var(--portal-logo-height)',
            boxSizing: 'border-box',
            padding: `0 ${token.paddingSM}px`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderBottom: '1px solid var(--portal-logo-divider)',
            transition:
              'padding var(--portal-collapse-transition), height var(--portal-collapse-transition)',
          },

          '.portal_layout_brand': {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            minWidth: 0,
            maxWidth: '100%',

            '&.portal_layout_brand_clickable': {
              cursor: 'pointer',
            },
          },

          '.portal_layout_brand_icon': {
            width: 34,
            height: 34,
            borderRadius: token.borderRadiusLG,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            flexShrink: 0,

            img: {
              display: 'block',
              width: '70%',
              height: '70%',
              objectFit: 'contain',
            },
          },

          [`.${antPrefixCls}-layout-sider-collapsed .portal_layout_brand_icon`]: {
            width: 40,
            height: 40,
            transition:
              'width var(--portal-collapse-transition), height var(--portal-collapse-transition)',
          },

          '.portal_layout_logo_txt': {
            display: 'inline-block',
            flex: '0 1 auto',
            minWidth: 0,
            maxWidth: '100%',
            fontSize: token.fontSize,
            letterSpacing: '0.6px',
            textTransform: 'uppercase',
            fontWeight: 700,
            backgroundImage: 'var(--portal-logo-gradient)',
            backgroundClip: 'text',
            WebkitBackgroundClip: 'text',
            color: 'transparent',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          },

          '.portal_layout_system_container': {
            padding: `${token.paddingSM}px`,
            transition: 'padding var(--portal-collapse-transition)',
          },

          '.portal_layout_system': {
            background: 'var(--portal-sidebar-panel)',
            border: '1px solid var(--portal-sidebar-panel-border)',
            borderRadius: token.borderRadiusLG,
            padding: 0,
            color: 'var(--portal-sidebar-text)',
            position: 'relative',
            overflow: 'hidden',
            isolation: 'isolate',
            transition:
              'padding var(--portal-collapse-transition), border-color var(--portal-collapse-transition), box-shadow var(--portal-collapse-transition)',

            '&:not(.portal_layout_system_collapsed)::before': {
              content: '""',
              position: 'absolute',
              inset: '-4px 0',
              width: '55%',
              background:
                'linear-gradient(90deg, transparent 0%, var(--portal-system-ripple-fill) 50%, transparent 100%)',
              pointerEvents: 'none',
              zIndex: 1,
              animationName: portalSelectLiquidWave,
              animationDuration: '3.2s',
              animationTimingFunction: 'ease-in-out',
              animationIterationCount: 'infinite',
            },

            [`&:has(.${antPrefixCls}-select-open)::before`]: {
              animationName: 'none',
              opacity: 0,
            },

            [`&:has(.${antPrefixCls}-select-open) .portal_layout_system_dot::after`]: {
              animationName: 'none',
              opacity: 0,
            },

            '&:focus-within': {
              borderColor: withAlpha(token.colorPrimary, 0.55),
              boxShadow: `0 0 0 2px ${withAlpha(token.colorPrimary, 0.14)}`,
            },
          },

          '.portal_layout_system_row': {
            position: 'relative',
            zIndex: 2,
            display: 'flex',
            alignItems: 'center',
            minWidth: 0,
            width: '100%',
          },

          '.portal_layout_system_static': {
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: 10,
            minWidth: 0,
            width: '100%',
          },

          '.portal_layout_system_collapsed': {
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 10,

            '.portal_layout_system_dot': {
              width: 10,
              height: 10,
              boxShadow: `0 0 0 4px ${withAlpha(token.colorPrimary, 0.2)}`,
            },
          },

          '.portal_layout_system_title': {
            flex: '1 1 auto',
            minWidth: 0,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            fontWeight: 600,
            fontSize: token.fontSize,
            lineHeight: '22px',
          },

          '.portal_layout_system_dot': {
            position: 'relative',
            width: 8,
            height: 8,
            borderRadius: '50%',
            flexShrink: 0,
            background: 'var(--portal-primary)',
            boxShadow: `0 0 0 3px ${withAlpha(token.colorPrimary, 0.24)}`,

            '&::after': {
              content: '""',
              position: 'absolute',
              inset: 0,
              borderRadius: '50%',
              border: '1.5px solid var(--portal-system-ripple-ring)',
              pointerEvents: 'none',
              animationName: portalSelectDotRipple,
              animationDuration: '2.4s',
              animationTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
              animationIterationCount: 'infinite',
            },
          },

          '.portal_layout_system_select': {
            width: '100%',

            [`&.${antPrefixCls}-select`]: {
              background: 'transparent',
              border: 'none',
              boxShadow: 'none !important',
              outline: 'none !important',
              padding: 10,
              height: 'auto',
              color: 'var(--portal-sidebar-text)',
            },

            [`&.${antPrefixCls}-select-focused`]: {
              boxShadow: 'none !important',
              outline: 'none !important',
            },

            [`.${antPrefixCls}-select-prefix`]: {
              display: 'inline-flex',
              alignItems: 'center',
              marginInlineEnd: 10,
            },

            [`.${antPrefixCls}-select-content`]: {
              color: 'var(--portal-sidebar-text) !important',
              fontWeight: 600,
              lineHeight: '22px',
            },

            [`&.${antPrefixCls}-select-open .${antPrefixCls}-select-content-has-value`]: {
              opacity: '0.85 !important',
            },

            [`.${antPrefixCls}-select-suffix`]: {
              color: 'var(--portal-sidebar-text-muted) !important',
              transition: 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), color 0.2s ease',
            },

            [`&.${antPrefixCls}-select-open .${antPrefixCls}-select-suffix`]: {
              transform: 'rotate(180deg)',
            },
          },

          '.portal_layout_system_select_dark': {
            [`.${antPrefixCls}-select-content`]: {
              color: 'var(--portal-sidebar-text) !important',
            },
          },

          '.portal_layout_sider_extra': {
            padding: `0 ${token.paddingSM}px 10px`,
          },

          '.portal_layout_sider_normal': {
            background: 'var(--portal-sidebar-bg) !important',
            boxShadow: `inset -1px 0 0 ${
              isDark ? withAlpha(token.colorBorderSecondary, 0.4) : 'rgba(255, 255, 255, 0.06)'
            }`,
            display: 'flex',
            flexDirection: 'column',
            transition:
              'width var(--portal-collapse-transition), min-width var(--portal-collapse-transition), max-width var(--portal-collapse-transition)',

            [`.${antPrefixCls}-layout-sider-children`]: {
              display: 'flex',
              flexDirection: 'column',
              height: '100%',
              minHeight: 0,
              transition: 'width var(--portal-collapse-transition)',
            },
          },

          '.portal_layout_sider_open': {
            flex: '0 0 var(--portal-sidebar-width) !important',
            maxWidth: 'var(--portal-sidebar-width) !important',
            minWidth: 'var(--portal-sidebar-width) !important',
            width: 'var(--portal-sidebar-width) !important',
          },

          '.portal_layout_sider_open_broken': {
            position: 'fixed !important' as any,
            top: 0,
            left: 0,
            height: {
              _multi_value_: true,
              value: ['100vh', '100dvh'],
            },
            width: 'min(82vw, 280px) !important',
            minWidth: 'min(82vw, 280px) !important',
            maxWidth: 'min(82vw, 280px) !important',
            overflow: 'hidden',
            zIndex: 88,
            borderRadius: '0 18px 18px 0',
            boxShadow: isDark
              ? `16px 0 40px ${withAlpha('#000000', 0.55)}`
              : `16px 0 40px ${withAlpha('#000000', 0.28)}`,
          },

          '.portal_layout_sider_collapsed_broken': {
            position: 'fixed !important' as any,
            top: 0,
            left: '-100%',
            height: {
              _multi_value_: true,
              value: ['100vh', '100dvh'],
            },
            zIndex: -1,
          },

          '.portal_layout_menu_container': {
            flex: '1 1 auto',
            minHeight: 0,
            overflow: 'hidden',
            padding: '4px 0 10px',
            display: 'flex',
            flexDirection: 'column',
            transition: 'padding var(--portal-collapse-transition)',

            '.portal_layout_scrollbar_container': {
              flex: '1 1 auto',
              height: '100%',
              minHeight: 0,
              padding: `0 6px 0 ${token.paddingSM}px`,
              boxSizing: 'border-box',
              overflowY: 'auto',
              overflowX: 'hidden',
              scrollbarGutter: 'stable',
              overscrollBehavior: 'contain',

              '&::-webkit-scrollbar': {
                width: 6,
                height: 6,
              },

              '&::-webkit-scrollbar-track': {
                background: 'transparent',
              },

              '&::-webkit-scrollbar-corner': {
                background: 'transparent',
              },

              '&::-webkit-scrollbar-thumb': {
                borderRadius: 999,
                backgroundColor: 'var(--portal-scrollbar-thumb)',
                border: '1px solid transparent',
                backgroundClip: 'content-box',
              },

              '&:hover::-webkit-scrollbar-thumb': {
                backgroundColor: 'var(--portal-scrollbar-thumb-hover)',
              },

              '&::-webkit-scrollbar-thumb:hover, &::-webkit-scrollbar-thumb:active': {
                backgroundColor: 'var(--portal-scrollbar-thumb-active)',
              },

              '@supports not selector(::-webkit-scrollbar)': {
                scrollbarWidth: 'thin',
                scrollbarColor: 'var(--portal-scrollbar-thumb) transparent',

                '&:hover': {
                  scrollbarColor: 'var(--portal-scrollbar-thumb-hover) transparent',
                },
              },
            },
          },

          [`.${antPrefixCls}-layout-sider-collapsed .portal_layout_system_container`]: {
            padding: `${token.paddingSM}px 10px`,
          },

          [`.${antPrefixCls}-layout-sider-collapsed .portal_layout_logo`]: {
            padding: 0,
          },

          [`.${antPrefixCls}-layout-sider-collapsed .portal_layout_menu_container`]: {
            padding: '0 0 10px',

            '.portal_layout_scrollbar_container': {
              padding: 0,
              scrollbarGutter: 'stable both-edges',
            },
          },

          '.portal_layout_sider_footer': {
            padding: `0 ${token.paddingSM}px ${token.paddingSM}px`,
            color: 'var(--portal-sidebar-text)',
          },

          '.portal_layout_container': {
            paddingTop: 'var(--portal-header-height)',
            height: {
              _multi_value_: true,
              value: ['100vh', '100dvh'],
            },
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column',
            flex: '1 1 auto',
            minWidth: 0,
            minHeight: 0,
            overflowY: 'hidden',
            overflowX: 'hidden',
            background: 'var(--portal-page-bg)',

            [`&::-webkit-scrollbar`]: {
              width: 10,
              height: 5,
            },

            [`&::-webkit-scrollbar-thumb`]: {
              borderRadius: 10,
              background: withAlpha(token.colorTextTertiary, 0.3),
            },

            [`&::-webkit-scrollbar-track`]: {
              borderRadius: 10,
              background: token.colorFillQuaternary,
            },

            [`.${antPrefixCls}-layout-content`]: {
              display: 'flex',
              flex: '1 1 auto',
              flexDirection: 'column',
              minHeight: 0,
              overflow: 'hidden',
              position: 'relative',
            },

            '.portal_layout_content_children': {
              position: 'relative',
              display: 'flex',
              flex: '1 1 auto',
              flexDirection: 'column',
              minHeight: 0,
              width: '100%',
              boxSizing: 'border-box',
              padding: `${token.paddingXS}px ${token.paddingXS}px 0`,
              overflow: 'hidden',
            },

            '.portal_layout_tabs': {
              display: 'flex',
              flex: '1 1 auto',
              flexDirection: 'column',
              minHeight: 0,

              [`.${antPrefixCls}-tabs-body-holder, .${antPrefixCls}-tabs-content-holder`]: {
                display: 'flex',
                flex: '1 1 auto',
                flexDirection: 'column',
                minHeight: 0,
              },

              [`.${antPrefixCls}-tabs-body, .${antPrefixCls}-tabs-content, .${antPrefixCls}-tabs-tabpane`]:
                {
                  flex: '1 1 auto',
                  height: '100%',
                  minHeight: 0,
                },

              [`.${antPrefixCls}-tabs-content`]: {
                overflow: 'auto',
              },
            },

            '.portal_layout_container_header_normal': {
              position: 'fixed',
              top: 0,
              right: 0,
              zIndex: 9,
              transition: 'width var(--portal-collapse-transition)',
              padding: 0,
              boxSizing: 'border-box',
              display: 'flex',
              justifyContent: 'space-between',
              height: 'var(--portal-header-height)',
              alignItems: 'center',
              background: token.colorBgContainer,
              borderBottom: '1px solid var(--portal-border-color)',
              boxShadow: 'var(--portal-shadow-soft)',
            },

            '.portal_layout_header_row': {
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: `0 ${token.padding}px 0 0`,
              gap: token.marginSM,
              height: '100%',
              width: '100%',
              lineHeight: 'normal',
            },

            '.portal_layout_header_left': {
              display: 'flex',
              alignItems: 'center',
              height: '100%',
              minWidth: 0,
              flex: '1 1 auto',
            },

            '.portal_layout_header_left_extra': {
              display: 'flex',
              alignItems: 'center',
              flexShrink: 0,
              marginRight: token.marginXS,
            },

            '.portal_layout_container_header_open': {
              width: 'calc(100% - var(--portal-sidebar-width))',
            },

            '.portal_layout_container_header_close': {
              width: 'calc(100% - var(--portal-sidebar-collapsed-width))',
            },

            '.portal_layout_container_header_broken': {
              width: '100%',
            },

            '.portal_layout_sider_switch_button': {
              width: 'var(--portal-header-height)',
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 18,
              cursor: 'pointer',
              transition: `all ${token.motionDurationMid} ease`,
              color: token.colorTextSecondary,
              flexShrink: 0,

              '&:hover': {
                color: token.colorPrimary,
              },
            },
          },

          '.portal_layout_container_drawer_open': {
            position: 'fixed',
            left: 0,
            width: '100%',
          },

          '&.portal_layout_theme_light': {
            '--portal-logo-divider': palette.lightSiderDivider,
            '--portal-sidebar-bg': palette.lightSidebarBg,
            '--portal-sidebar-panel': palette.lightSidebarPanel,
            '--portal-sidebar-panel-border': palette.lightSidebarPanelBorder,
            '--portal-sidebar-text': palette.lightSidebarText,
            '--portal-sidebar-text-muted': palette.lightSidebarTextMuted,
            '--portal-logo-gradient': palette.lightLogoGradient,
            '--portal-system-ripple-ring': withAlpha(token.colorPrimary, 0.48),
            '--portal-system-ripple-fill': withAlpha(token.colorPrimary, 0.12),
            '--portal-scrollbar-thumb': palette.lightScrollbarThumb,
            '--portal-scrollbar-thumb-hover': palette.lightScrollbarThumbHover,
            '--portal-scrollbar-thumb-active': palette.lightScrollbarThumbActive,

            '.portal_layout_sider_normal': {
              boxShadow: `inset -1px 0 0 ${palette.lightSiderDivider}`,
            },
          },

          '@media (prefers-reduced-motion: reduce)': {
            [`.portal_layout_system_select .${antPrefixCls}-select-suffix`]: {
              transition: 'none !important',
            },

            '.portal_layout_system::before, .portal_layout_system_dot::after': {
              animationName: 'none',
              display: 'none !important' as any,
            },
          },
        },

        '.portal_layout_select_dropdown': {
          '--portal-select-ripple-ring': withAlpha(token.colorPrimary, 0.52),
          '--portal-select-ripple-fill': withAlpha(token.colorPrimary, 0.16),

          padding: '8px !important',
          borderRadius: `${token.borderRadiusLG}px !important`,
          background: token.colorBgElevated,
          border: `1px solid ${token.colorBorderSecondary}`,
          boxShadow: `${token.boxShadowSecondary} !important`,

          [`.${antPrefixCls}-select-item`]: {
            position: 'relative',
            overflow: 'hidden',
            isolation: 'isolate',
            padding: '10px 14px !important',
            minHeight: `${selectOptionHeight}px !important`,
            lineHeight: '20px !important',
            fontSize: token.fontSize,
            color: token.colorText,
            borderRadius: `${token.borderRadius}px !important`,
            margin: '2px 0',
            transition: 'background-color 0.18s ease, color 0.18s ease',
          },

          [`.${antPrefixCls}-select-item-option-content`]: {
            position: 'relative',
            zIndex: 2,
            paddingLeft: 0,
            transition: 'padding-left 0.22s cubic-bezier(0.22, 1, 0.36, 1)',

            '&::before': {
              content: '""',
              position: 'absolute',
              left: 0,
              top: '50%',
              width: 6,
              height: 6,
              marginTop: -3,
              borderRadius: '50%',
              background: token.colorPrimary,
              transform: 'scale(0)',
              opacity: 0,
              pointerEvents: 'none',
              transition:
                'transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.18s ease',
            },
          },

          [`.${antPrefixCls}-select-item-option:not(.${antPrefixCls}-select-item-option-disabled):hover, .${antPrefixCls}-select-item-option-active:not(.${antPrefixCls}-select-item-option-disabled)`]:
            {
              [`.${antPrefixCls}-select-item-option-content`]: {
                paddingLeft: 15,

                '&::before': {
                  transform: 'scale(0.85)',
                  opacity: 0.78,
                },
              },
            },

          [`.${antPrefixCls}-select-item-option-selected:not(.${antPrefixCls}-select-item-option-disabled)`]:
            {
              fontWeight: 600,

              [`.${antPrefixCls}-select-item-option-content`]: {
                paddingLeft: 15,

                '&::before': {
                  transform: 'scale(1)',
                  opacity: 1,
                },
              },

              '&::before': {
                content: '""',
                position: 'absolute',
                inset: '-4px 0',
                width: '55%',
                background:
                  'linear-gradient(90deg, transparent 0%, var(--portal-select-ripple-fill) 50%, transparent 100%)',
                pointerEvents: 'none',
                zIndex: 1,
                animationName: portalSelectLiquidWave,
                animationDuration: '2.8s',
                animationTimingFunction: 'ease-in-out',
                animationIterationCount: 'infinite',
              },

              '&::after': {
                content: '""',
                position: 'absolute',
                left: 14,
                top: '50%',
                width: 6,
                height: 6,
                marginTop: -3,
                borderRadius: '50%',
                border: '1.5px solid var(--portal-select-ripple-ring)',
                pointerEvents: 'none',
                zIndex: 1,
                animationName: portalSelectDotRipple,
                animationDuration: '2.4s',
                animationTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
                animationIterationCount: 'infinite',
              },
            },

          [`&:not(.${antPrefixCls}-select-dropdown-hidden)`]: {
            [`.${antPrefixCls}-select-item-option`]: {
              animationName: portalSelectItemIn,
              animationDuration: '0.24s',
              animationTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
              animationFillMode: 'both',
            },

            [`.${antPrefixCls}-select-item-option:nth-child(1)`]: {
              animationDelay: '0ms',
            },
            [`.${antPrefixCls}-select-item-option:nth-child(2)`]: {
              animationDelay: '40ms',
            },
            [`.${antPrefixCls}-select-item-option:nth-child(3)`]: {
              animationDelay: '80ms',
            },
            [`.${antPrefixCls}-select-item-option:nth-child(4)`]: {
              animationDelay: '120ms',
            },
            [`.${antPrefixCls}-select-item-option:nth-child(5)`]: {
              animationDelay: '160ms',
            },
            [`.${antPrefixCls}-select-item-option:nth-child(6)`]: {
              animationDelay: '200ms',
            },
            [`.${antPrefixCls}-select-item-option:nth-child(n + 7)`]: {
              animationDelay: '220ms',
            },
          },

          '&.portal_layout_select_dropdown_dark': {
            '--portal-select-ripple-ring': withAlpha(token.colorPrimaryHover, 0.68),
            '--portal-select-ripple-fill': withAlpha(token.colorPrimaryHover, 0.22),

            background: `${darkDropdownBg} !important`,
            border: `1px solid ${darkDropdownBorder} !important`,
            boxShadow: `0 14px 36px ${withAlpha('#020617', 0.48)} !important`,

            [`.${antPrefixCls}-select-item`]: {
              color: '#dbe4f7 !important',

              '&:hover': {
                backgroundColor: 'rgba(255, 255, 255, 0.08) !important',
                color: '#ffffff !important',
              },
            },

            [`.${antPrefixCls}-select-item-option-active:not(.${antPrefixCls}-select-item-option-disabled)`]:
              {
                backgroundColor: 'rgba(255, 255, 255, 0.08) !important',
                color: '#ffffff !important',
              },

            [`.${antPrefixCls}-select-item-option-selected:not(.${antPrefixCls}-select-item-option-disabled)`]:
              {
                backgroundColor: `${withAlpha(token.colorPrimary, 0.24)} !important`,
                color: '#ffffff !important',

                [`.${antPrefixCls}-select-item-option-content`]: {
                  color: '#ffffff !important',
                },
              },
          },

          '@media (prefers-reduced-motion: reduce)': {
            [`.${antPrefixCls}-select-item-option-content, .${antPrefixCls}-select-item-option-content::before`]:
              {
                transition: 'none !important',
              },

            [`&:not(.${antPrefixCls}-select-dropdown-hidden) .${antPrefixCls}-select-item-option`]: {
              animationName: 'none',
            },

            [`.${antPrefixCls}-select-item-option-selected::before, .${antPrefixCls}-select-item-option-selected::after`]:
              {
                animationName: 'none',
                display: 'none !important' as any,
              },
          },
        },

        '.portal_layout_mobile_mask': {
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 80,
          backgroundColor: isDark ? withAlpha('#000000', 0.64) : token.colorBgMask,
          backdropFilter: 'blur(2px)',
        },
      },
    ];
  }
);
