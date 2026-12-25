import { Keyframes } from '@ant-design/cssinjs';
import type { CSSInterpolation } from '@ant-design/cssinjs';
import { createEzStyle, withAlpha } from '../../theme';

/** iframe 加载遮罩顶部不确定进度条流光动画 */
const portalIframeProgressSlide = new Keyframes('portalIframeProgressSlide', {
  '0%': {
    transform: 'translateX(-100%)',
  },
  '100%': {
    transform: 'translateX(350%)',
  },
});

/** iframe 加载提示胶囊轻柔入场动画 */
const portalIframeLoadingFadeIn = new Keyframes('portalIframeLoadingFadeIn', {
  from: {
    opacity: 0,
    transform: 'translateY(4px) scale(0.98)',
  },
  to: {
    opacity: 1,
    transform: 'translateY(0) scale(1)',
  },
});

/**
 * 门户 iframe 容器组件样式 Hook
 */
export const useIframeContainerStyle = createEzStyle(
  'PortalIframeContainer',
  ({ token, isDark }): CSSInterpolation => [
    portalIframeProgressSlide,
    portalIframeLoadingFadeIn,
    {
      '.portal_iframe_container': {
        position: 'relative',
        display: 'flex',
        flex: '1 1 auto',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        minHeight: 0,
        overflow: 'hidden',
        background: token.colorBgLayout,

        '.portal_iframe_container_frame': {
          flex: '1 1 auto',
          width: '100%',
          height: '100%',
          minHeight: 0,
          border: 'none',
          display: 'block',
          overflow: 'hidden',
          background: token.colorBgLayout,
          opacity: 1,
          transition: 'opacity 0.18s ease-out',
        },

        '.portal_iframe_container_frame_loading': {
          opacity: 0,
          pointerEvents: 'none',
          transition: 'none',
        },

        '.portal_iframe_container_loading': {
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          zIndex: 2,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          background: token.colorBgLayout,
          pointerEvents: 'none',

          '&::before': {
            content: '""',
            position: 'absolute',
            top: 0,
            left: 0,
            width: '32%',
            height: 2,
            borderRadius: 999,
            background: `linear-gradient(90deg, transparent 0%, ${token.colorPrimary} 50%, transparent 100%)`,
            animationName: portalIframeProgressSlide,
            animationDuration: '1.35s',
            animationTimingFunction: 'cubic-bezier(0.4, 0, 0.2, 1)',
            animationIterationCount: 'infinite',
          },
        },

        '.portal_iframe_container_loading_content': {
          display: 'inline-flex',
          alignItems: 'center',
          gap: token.marginXS,
          padding: `${token.paddingXS}px ${token.paddingSM}px`,
          borderRadius: token.borderRadius,
          background: withAlpha(token.colorBgElevated, 0.92),
          border: `1px solid ${token.colorBorderSecondary}`,
          boxShadow: isDark
            ? `0 8px 20px ${withAlpha('#000000', 0.45)}`
            : `0 8px 20px ${withAlpha('#0f172a', 0.08)}`,
          color: token.colorTextSecondary,
          fontSize: Math.max(token.fontSize - 1, 12),
          animationName: portalIframeLoadingFadeIn,
          animationDuration: '0.16s',
          animationTimingFunction: 'ease-out',
          animationFillMode: 'both',
        },

        '@media (prefers-reduced-motion: reduce)': {
          '.portal_iframe_container_frame': {
            transition: 'none',
          },

          '.portal_iframe_container_loading::before': {
            animationName: 'none',
            width: '100%',
            opacity: 0.45,
          },

          '.portal_iframe_container_loading_content': {
            animationName: 'none',
          },
        },
      },

      '.portal_iframe_container_state': {
        flex: '1 1 auto',
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        color: token.colorTextSecondary,

        '.portal_iframe_container_title': {
          fontSize: Number(token.fontSizeHeading5) + 2,
          fontWeight: 600,
          color: token.colorText,
        },

        '.portal_iframe_container_desc': {
          fontSize: token.fontSize,
          color: token.colorTextTertiary,
        },

        '&.portal_iframe_container_timeout': {
          position: 'absolute',
          inset: 0,
          zIndex: 2,
          background: withAlpha(token.colorBgLayout, 0.94),
        },

        '&.portal_iframe_container_error': {
          background: token.colorBgContainer,
          borderRadius: token.borderRadiusLG,
        },
      },
    },
  ]
);
