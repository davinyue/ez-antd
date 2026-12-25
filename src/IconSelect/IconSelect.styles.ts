import { createEzStyle } from '../theme';

/**
 * IconSelect 组件主题样式 Hook
 */
export const useIconSelectStyle = createEzStyle('IconSelect', ({ token }) => ({
  '.icon_select_container': {
    '.icon_select__control': {
      padding: '0 8px',
      minWidth: 'unset',
      minHeight: token.controlHeight,
      borderRadius: token.borderRadius,
      borderColor: token.colorBorder,
      backgroundColor: token.colorBgContainer,
      transition: `border-color ${token.motionDurationMid} ${token.motionEaseInOut}, box-shadow ${token.motionDurationMid} ${token.motionEaseInOut}`,
    },

    '.icon_select__value-container': {
      padding: '1px 8px',
    },

    '.icon_select__indicators': {
      height: token.controlHeight,
    },

    '.icon_select__single-value': {
      gridArea: '1 / 1 / 2 / 3',
      maxWidth: '100%',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
      color: token.colorText,
      marginLeft: 2,
      marginRight: 2,
      boxSizing: 'border-box',
      display: 'inline-flex',
      alignItems: 'center',
    },

    '.icon_select_option_container': {
      display: 'flex',
      gap: 4,
      padding: '4px 0 0 4px',

      '.option_item': {
        width: 32,
        height: 32,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        border: `1px solid ${token.colorBorderSecondary}`,
        borderRadius: token.borderRadiusSM,
        color: token.colorText,
        cursor: 'pointer',
        transition: `background-color ${token.motionDurationMid}, border-color ${token.motionDurationMid}, color ${token.motionDurationMid}`,

        '&:hover': {
          backgroundColor: token.colorFillTertiary,
        },
      },

      '.option_item_selected': {
        backgroundColor: token.colorPrimaryBg,
        borderColor: token.colorPrimary,
        color: token.colorPrimary,
      },
    },
  },
}));
