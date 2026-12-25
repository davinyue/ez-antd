import { Keyframes } from '@ant-design/cssinjs';
import { createEzStyle, mixColors, withAlpha } from '../theme';

/** 搜索栏主操作按钮渐变流动动画 */
const ezSearchBarGradient = new Keyframes('ezSearchBarGradient', {
  '0%': {
    backgroundPosition: '0% 50%',
  },
  '50%': {
    backgroundPosition: '100% 50%',
  },
  '100%': {
    backgroundPosition: '0% 50%',
  },
});

/**
 * SearchBar 搜索栏样式 Hook
 */
export const useSearchBarStyle = createEzStyle('SearchBar', ({ token, antPrefixCls, isDark }) => {
  const controlHeight = token.controlHeight;
  const pillInnerHeight = Math.max(22, controlHeight - 2);
  const inputInnerHeight = Math.max(20, controlHeight - 4);
  const wideControlHeight = controlHeight + 2;

  const primaryGradient = `linear-gradient(-45deg, ${token.colorPrimaryActive}, ${token.colorPrimary}, ${token.colorPrimaryHover}, ${mixColors(token.colorPrimary, token.cyan6, 0.4)})`;
  const searchGradient = `linear-gradient(-45deg, ${token.colorPrimary}, ${token.colorPrimaryHover}, ${mixColors(token.colorPrimary, token.purple6, 0.35)}, ${token.colorPrimaryActive})`;
  const dangerGradient = `linear-gradient(-45deg, ${token.colorErrorActive}, ${token.colorError}, ${token.colorErrorHover}, ${mixColors(token.colorErrorHover, token.colorWarning, 0.35)})`;

  const geekblueColor = isDark ? token.geekblue8 : token.geekblue7;
  const geekblueBg = isDark
    ? `linear-gradient(135deg, ${withAlpha(token.geekblue6, 0.24)}, ${withAlpha(token.blue6, 0.14)})`
    : `linear-gradient(135deg, ${withAlpha(token.geekblue6, 0.11)}, ${withAlpha(token.blue6, 0.05)})`;
  const geekblueBgHover = isDark
    ? `linear-gradient(135deg, ${withAlpha(token.geekblue6, 0.36)}, ${withAlpha(token.blue6, 0.24)})`
    : `linear-gradient(135deg, ${withAlpha(token.geekblue6, 0.18)}, ${withAlpha(token.blue6, 0.1)})`;
  const geekblueBorder = withAlpha(
    isDark ? token.geekblue7 : token.geekblue6,
    isDark ? 0.5 : 0.3
  );
  const geekblueBorderHover = withAlpha(
    isDark ? token.geekblue8 : token.geekblue6,
    isDark ? 0.72 : 0.54
  );

  const cyanColor = isDark ? token.cyan8 : token.cyan7;
  const cyanBg = isDark
    ? `linear-gradient(135deg, ${withAlpha(token.cyan6, 0.22)}, ${withAlpha(token.green6, 0.12)})`
    : `linear-gradient(135deg, ${withAlpha(token.cyan6, 0.12)}, ${withAlpha(token.green6, 0.05)})`;
  const cyanBgHover = isDark
    ? `linear-gradient(135deg, ${withAlpha(token.cyan6, 0.34)}, ${withAlpha(token.green6, 0.2)})`
    : `linear-gradient(135deg, ${withAlpha(token.cyan6, 0.2)}, ${withAlpha(token.green6, 0.1)})`;
  const cyanBorder = withAlpha(isDark ? token.cyan7 : token.cyan6, isDark ? 0.5 : 0.32);
  const cyanBorderHover = withAlpha(isDark ? token.cyan8 : token.cyan6, isDark ? 0.72 : 0.56);

  const primaryToneColor = isDark ? token.colorPrimaryTextHover : token.colorPrimaryText;
  const primaryToneBg = withAlpha(token.colorPrimary, isDark ? 0.2 : 0.1);
  const primaryToneBgHover = withAlpha(token.colorPrimary, isDark ? 0.3 : 0.17);
  const primaryToneBorder = withAlpha(token.colorPrimary, isDark ? 0.48 : 0.32);
  const primaryToneBorderHover = withAlpha(token.colorPrimary, isDark ? 0.7 : 0.55);

  const dangerToneColor = isDark ? token.red8 : token.red7;
  const dangerToneBg = withAlpha(token.colorError, isDark ? 0.2 : 0.09);
  const dangerToneBgHover = withAlpha(token.colorError, isDark ? 0.3 : 0.16);
  const dangerToneBorder = withAlpha(token.colorError, isDark ? 0.48 : 0.32);
  const dangerToneBorderHover = withAlpha(token.colorError, isDark ? 0.7 : 0.55);

  return {
    '.table_search_bar': {
      position: 'relative',
      display: 'flex',
      flexDirection: 'column',
      boxSizing: 'border-box',
      gap: token.marginXS,
      minHeight: controlHeight + 20,
      padding: `${Math.max(6, token.paddingXS + 2)}px ${token.paddingSM}px`,
      marginBottom: token.marginLG,
      background: token.colorBgContainer,
      border: isDark ? `1px solid ${token.colorBorderSecondary}` : 'none',
      borderRadius: token.borderRadiusLG,
      boxShadow: isDark ? token.boxShadowTertiary : '0 2px 8px rgba(0, 0, 0, 0.05)',

      '& .ez-search-bar__main-row': {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        width: '100%',
        minHeight: wideControlHeight,

        '&--narrow': {
          gap: token.marginXS,
        },
      },

      '& .ez-search-bar__left': {
        display: 'flex',
        alignItems: 'center',
        flex: '1 1 auto',
        minWidth: 0,
        gap: token.marginXS,
      },

      '& .ez-search-bar__inline-host': {
        display: 'flex',
        alignItems: 'center',
        flexWrap: 'nowrap',
        gap: token.marginXS,
        minWidth: 0,

        '&:empty': {
          display: 'none',
        },

        '&--narrow': {
          flex: '1 1 auto',
        },
      },

      '& .ez-search-bar__pill': {
        display: 'inline-flex',
        alignItems: 'center',
        flex: '0 1 auto',
        height: controlHeight,
        padding: `0 ${token.paddingXS}px 0 ${token.paddingXS + 2}px`,
        background: token.colorFillAlter,
        border: `1px solid ${token.colorBorder}`,
        borderRadius: token.borderRadius,
        transition: `background-color ${token.motionDurationFast} ease, border-color ${token.motionDurationFast} ease`,

        '&:hover': {
          borderColor: token.colorPrimaryBorderHover,
        },

        '&:focus-within': {
          background: token.colorBgContainer,
          borderColor: token.colorPrimary,
        },

        '&--active': {
          background: token.colorPrimaryBg,
          borderColor: token.colorPrimaryBorder,

          '& .ez-search-bar__pill-label': {
            color: token.colorPrimaryText,
          },
        },

        '&--input': {
          minWidth: 148,
        },

        '&--select': {
          minWidth: 148,
        },

        '&--date': {
          minWidth: 168,
        },

        '&--range': {
          minWidth: 220,
        },

        '&--other': {
          minWidth: 148,
        },
      },

      '& .ez-search-bar__pill-label': {
        flexShrink: 0,
        color: token.colorTextSecondary,
        fontSize: Math.max(12, token.fontSizeSM),
        lineHeight: 1,
        whiteSpace: 'nowrap',
        userSelect: 'none',
      },

      '& .ez-search-bar__inline-form-item': {
        flex: '1 1 auto',
        minWidth: 0,
        marginBottom: '0 !important',

        [`& .${antPrefixCls}-form-item-row`]: {
          flexWrap: 'nowrap',
          alignItems: 'center',
        },

        [`& .${antPrefixCls}-form-item-control`]: {
          minWidth: 0,
        },

        [`& .${antPrefixCls}-form-item-control-input`]: {
          minHeight: pillInnerHeight,
        },

        [`& .${antPrefixCls}-form-item-control-input-content`]: {
          display: 'flex',
          alignItems: 'center',
          minWidth: 0,
        },

        [`& .${antPrefixCls}-input, & .${antPrefixCls}-input-affix-wrapper, & .${antPrefixCls}-input-outlined, & .${antPrefixCls}-select, & .${antPrefixCls}-select-outlined, & .${antPrefixCls}-picker, & .${antPrefixCls}-picker-outlined`]:
          {
            background: 'transparent !important',
            border: 'none !important',
            boxShadow: 'none !important',
          },

        [`& .${antPrefixCls}-input-affix-wrapper, & .${antPrefixCls}-select, & .${antPrefixCls}-picker`]:
          {
            width: '100%',
            height: pillInnerHeight,
            minHeight: pillInnerHeight,
            padding: '0 2px',
            fontSize: Math.max(12, token.fontSize - 1),
          },

        [`& .${antPrefixCls}-select-multiple`]: {
          height: 'auto',
          minHeight: pillInnerHeight,
        },

        [`& .${antPrefixCls}-select-clear`]: {
          insetInlineEnd: 2,
        },

        [`& .${antPrefixCls}-input`]: {
          height: inputInnerHeight,
          padding: '0 2px',
          fontSize: Math.max(12, token.fontSize - 1),
        },
      },

      '& .ez-search-bar__quick-search': {
        flex: '1 1 auto',
        minWidth: 0,
      },

      '& .ez-search-bar__quick-form-item': {
        width: '100%',
        marginBottom: '0 !important',

        [`& .${antPrefixCls}-form-item-control-input`]: {
          minHeight: wideControlHeight,
        },

        [`& .${antPrefixCls}-input-affix-wrapper, & .${antPrefixCls}-input`]: {
          height: wideControlHeight,
          fontSize: token.fontSize,
          background: token.colorFillAlter,
          borderColor: token.colorBorder,
          borderRadius: token.borderRadiusLG,
        },

        [`& .${antPrefixCls}-input-affix-wrapper > .${antPrefixCls}-input`]: {
          height: 'auto',
          minHeight: 0,
          padding: 0,
          background: 'transparent',
          border: 0,
          borderRadius: 0,
          boxShadow: 'none',
        },

        [`& .${antPrefixCls}-input-affix-wrapper-focused, & .${antPrefixCls}-input:focus`]: {
          background: token.colorBgContainer,
          borderColor: token.colorPrimary,
        },
      },

      '& .ez-search-bar__quick-icon': {
        color: token.colorTextTertiary,
      },

      '& .ez-search-bar__filter-btn': {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        gap: 5,
        height: controlHeight,
        padding: `0 ${token.paddingSM}px`,
        color: token.colorText,
        fontSize: Math.max(12, token.fontSizeSM),
        fontWeight: 500,
        whiteSpace: 'nowrap',
        cursor: 'pointer',
        background: token.colorBgContainer,
        border: `1px solid ${token.colorBorder}`,
        borderRadius: token.borderRadius,
        transition: `all ${token.motionDurationFast} ease`,

        '&:hover:not(:disabled)': {
          color: token.colorPrimary,
          background: token.colorPrimaryBg,
          borderColor: token.colorPrimaryBorder,
        },

        '&:disabled': {
          color: token.colorTextDisabled,
          cursor: 'not-allowed',
          background: token.colorBgContainerDisabled,
          borderColor: token.colorBorder,
        },

        '&--open, &--active': {
          color: token.colorPrimaryText,
          background: token.colorPrimaryBg,
          borderColor: token.colorPrimaryBorder,
        },

        '&--wide': {
          height: wideControlHeight,
          padding: `0 ${token.paddingSM}px`,
        },
      },

      '& .ez-search-bar__filter-badge': {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        minWidth: 18,
        height: 18,
        padding: '0 5px',
        color: token.colorTextLightSolid,
        fontSize: 11,
        fontWeight: 600,
        lineHeight: 1,
        background: token.colorPrimary,
        borderRadius: 999,
      },

      '& .ez-search-bar__right': {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-end',
        flexShrink: 0,
        gap: token.marginXS,

        [`& .ez-search-bar__btn-search.${antPrefixCls}-btn`]: {
          flexShrink: 0,
          width: controlHeight,
          height: controlHeight,
          padding: 0,
          color: token.colorTextLightSolid,
          background: searchGradient,
          backgroundSize: '400% 400%',
          border: 'none',
          borderRadius: token.borderRadiusLG,
          boxShadow: `0 4px 12px ${withAlpha(token.colorPrimary, 0.35)}`,
          animationName: ezSearchBarGradient,
          animationDuration: '15s',
          animationTimingFunction: 'ease',
          animationIterationCount: 'infinite',
          transition: `transform ${token.motionDurationMid} ease, box-shadow ${token.motionDurationMid} ease`,

          [`&:hover:not(:disabled):not(.${antPrefixCls}-btn-disabled)`]: {
            color: token.colorTextLightSolid,
            background: searchGradient,
            backgroundSize: '400% 400%',
            boxShadow: `0 6px 16px ${withAlpha(token.colorPrimary, 0.5)}`,
            transform: 'translateY(-1px)',
          },

          [`&:active:not(:disabled):not(.${antPrefixCls}-btn-disabled)`]: {
            transform: 'translateY(0)',
          },

          [`&:disabled, &.${antPrefixCls}-btn-disabled`]: {
            color: token.colorTextDisabled,
            cursor: 'not-allowed',
            background: token.colorBgContainerDisabled,
            border: `1px solid ${token.colorBorder}`,
            boxShadow: 'none',
            animationName: 'none',
            animation: 'none',

            '&:hover': {
              color: token.colorTextDisabled,
              background: token.colorBgContainerDisabled,
              border: `1px solid ${token.colorBorder}`,
              boxShadow: 'none',
              transform: 'none',
            },
          },
        },

        [`& .ez-search-bar__btn-add.${antPrefixCls}-btn-primary`]: {
          height: controlHeight,
          padding: `0 ${token.paddingSM + 2}px`,
          fontWeight: 500,
          background: primaryGradient,
          backgroundSize: '400% 400%',
          border: 'none',
          borderRadius: token.borderRadiusLG,
          boxShadow: `0 4px 12px ${withAlpha(token.colorPrimary, 0.35)}`,
          animationName: ezSearchBarGradient,
          animationDuration: '15s',
          animationTimingFunction: 'ease',
          animationIterationCount: 'infinite',
          transition: `transform ${token.motionDurationMid} ease, box-shadow ${token.motionDurationMid} ease`,

          [`&:hover:not(:disabled):not(.${antPrefixCls}-btn-disabled)`]: {
            background: primaryGradient,
            backgroundSize: '400% 400%',
            boxShadow: `0 6px 16px ${withAlpha(token.colorPrimary, 0.5)}`,
            transform: 'translateY(-1px)',
          },

          [`&:active:not(:disabled):not(.${antPrefixCls}-btn-disabled)`]: {
            transform: 'translateY(0)',
          },

          [`&[disabled], &.${antPrefixCls}-btn-disabled`]: {
            color: token.colorTextDisabled,
            cursor: 'not-allowed',
            background: token.colorBgContainerDisabled,
            borderColor: token.colorBorder,
            boxShadow: 'none',
            animationName: 'none',
            animation: 'none',

            '&:hover': {
              color: token.colorTextDisabled,
              background: token.colorBgContainerDisabled,
              boxShadow: 'none',
              transform: 'none',
            },
          },
        },

        [`& .ez-search-bar__btn-delete.${antPrefixCls}-btn-primary.${antPrefixCls}-btn-dangerous`]:
          {
            height: controlHeight,
            padding: `0 ${token.paddingSM + 2}px`,
            fontWeight: 500,
            background: dangerGradient,
            backgroundSize: '400% 400%',
            border: 'none',
            borderRadius: token.borderRadiusLG,
            boxShadow: `0 4px 12px ${withAlpha(token.colorError, 0.35)}`,
            animationName: ezSearchBarGradient,
            animationDuration: '15s',
            animationTimingFunction: 'ease',
            animationIterationCount: 'infinite',
            transition: `transform ${token.motionDurationMid} ease, box-shadow ${token.motionDurationMid} ease`,

            [`&:hover:not(:disabled):not(.${antPrefixCls}-btn-disabled)`]: {
              background: dangerGradient,
              backgroundSize: '400% 400%',
              boxShadow: `0 6px 16px ${withAlpha(token.colorError, 0.5)}`,
              transform: 'translateY(-1px)',
            },

            [`&:active:not(:disabled):not(.${antPrefixCls}-btn-disabled)`]: {
              transform: 'translateY(0)',
            },

            [`&[disabled], &.${antPrefixCls}-btn-disabled`]: {
              color: token.colorTextDisabled,
              cursor: 'not-allowed',
              background: token.colorBgContainerDisabled,
              borderColor: token.colorBorder,
              boxShadow: 'none',
              animationName: 'none',
              animation: 'none',

              '&:hover': {
                color: token.colorTextDisabled,
                background: token.colorBgContainerDisabled,
                boxShadow: 'none',
                transform: 'none',
              },
            },
          },

        [`& .ez-search-bar__btn-icon-only.${antPrefixCls}-btn`]: {
          width: wideControlHeight,
          minWidth: wideControlHeight,
          height: wideControlHeight,
          padding: '0 !important',
        },

        '& .ez-search-bar__btn-reset': {
          width: controlHeight,
          height: controlHeight,
          padding: 0,
          color: token.colorTextSecondary,
          background: token.colorFillTertiary,
          border: `1px solid ${token.colorBorderSecondary}`,
          borderRadius: token.borderRadius,

          '&:hover:not(:disabled)': {
            color: token.colorText,
            background: token.colorFillSecondary,
            borderColor: token.colorBorder,
          },

          '&:disabled': {
            color: token.colorTextDisabled,
            background: token.colorBgContainerDisabled,
            borderColor: token.colorBorder,
          },
        },
      },

      '& .ez-search-bar__divider': {
        display: 'inline-block',
        width: 1,
        height: 18,
        margin: '0 2px',
        flexShrink: 0,
        background: token.colorSplit,
      },

      '& .ez-search-bar__extra-content': {
        display: 'inline-flex',
        alignItems: 'center',
        flexShrink: 0,
        minWidth: 0,
      },

      '& .ez-search-bar__extra-row': {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: token.marginXS,
        width: '100%',
        paddingTop: token.paddingXS + 2,
        borderTop: `1px solid ${token.colorSplit}`,

        '&--narrow': {
          flexDirection: 'column',
          alignItems: 'stretch',

          '& .ez-search-bar__extra-actions': {
            width: '100%',
            flexWrap: 'nowrap',

            [`& > .${antPrefixCls}-btn`]: {
              flex: '1 1 0',
              minWidth: 0,
              justifyContent: 'center',
            },

            '&--grid': {
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',

              [`& > .${antPrefixCls}-btn`]: {
                width: '100%',
              },
            },
          },
        },
      },

      '& .ez-search-bar__extra-actions': {
        display: 'flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: token.marginXS,
      },

      [`& .ez-search-bar__btn-extra.${antPrefixCls}-btn`]: {
        height: controlHeight,
        padding: `0 ${token.paddingSM}px`,
        fontWeight: 500,
        borderRadius: token.borderRadiusLG,
        boxShadow: 'none',
        transition: `all ${token.motionDurationMid} ease`,

        [`&:active:not(:disabled):not(.${antPrefixCls}-btn-disabled)`]: {
          transform: 'translateY(0)',
        },

        [`&[disabled], &.${antPrefixCls}-btn-disabled`]: {
          color: token.colorTextDisabled,
          cursor: 'not-allowed',
          background: token.colorBgContainerDisabled,
          borderColor: token.colorBorder,
          boxShadow: 'none',
          transform: 'none',

          '&:hover': {
            color: token.colorTextDisabled,
            background: token.colorBgContainerDisabled,
            borderColor: token.colorBorder,
            boxShadow: 'none',
            transform: 'none',
          },
        },

        '&.ez-search-bar__btn-extra--default': {
          color: token.colorText,
          background: token.colorBgContainer,
          border: `1px solid ${token.colorBorder}`,

          [`&:hover:not(:disabled):not(.${antPrefixCls}-btn-disabled)`]: {
            color: token.colorPrimary,
            background: token.colorPrimaryBg,
            borderColor: token.colorPrimaryBorder,
            transform: 'translateY(-1px)',
          },
        },

        '&.ez-search-bar__btn-extra--primary': {
          color: primaryToneColor,
          background: primaryToneBg,
          border: `1px solid ${primaryToneBorder}`,

          [`&:hover:not(:disabled):not(.${antPrefixCls}-btn-disabled)`]: {
            color: primaryToneColor,
            background: primaryToneBgHover,
            borderColor: primaryToneBorderHover,
            boxShadow: `0 4px 12px ${withAlpha(token.colorPrimary, isDark ? 0.3 : 0.18)}`,
            transform: 'translateY(-1px)',
          },
        },

        '&.ez-search-bar__btn-extra--geekblue': {
          color: geekblueColor,
          background: geekblueBg,
          border: `1px solid ${geekblueBorder}`,

          [`&:hover:not(:disabled):not(.${antPrefixCls}-btn-disabled)`]: {
            color: geekblueColor,
            background: geekblueBgHover,
            borderColor: geekblueBorderHover,
            boxShadow: `0 4px 12px ${withAlpha(token.geekblue6, isDark ? 0.35 : 0.2)}`,
            transform: 'translateY(-1px)',
          },
        },

        '&.ez-search-bar__btn-extra--cyan': {
          color: cyanColor,
          background: cyanBg,
          border: `1px solid ${cyanBorder}`,

          [`&:hover:not(:disabled):not(.${antPrefixCls}-btn-disabled)`]: {
            color: cyanColor,
            background: cyanBgHover,
            borderColor: cyanBorderHover,
            boxShadow: `0 4px 12px ${withAlpha(token.cyan6, isDark ? 0.35 : 0.2)}`,
            transform: 'translateY(-1px)',
          },
        },

        '&.ez-search-bar__btn-extra--danger': {
          color: dangerToneColor,
          background: dangerToneBg,
          border: `1px solid ${dangerToneBorder}`,

          [`&:hover:not(:disabled):not(.${antPrefixCls}-btn-disabled)`]: {
            color: dangerToneColor,
            background: dangerToneBgHover,
            borderColor: dangerToneBorderHover,
            boxShadow: `0 4px 12px ${withAlpha(token.colorError, isDark ? 0.3 : 0.18)}`,
            transform: 'translateY(-1px)',
          },
        },
      },
    },
  };
});
