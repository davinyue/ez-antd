import { createEzStyle, withAlpha } from '../theme';

/**
 * RemoteTable 组件主题样式 Hook
 */
export const useRemoteTableStyle = createEzStyle(
  'RemoteTable',
  ({ token, antPrefixCls, iconPrefixCls, isDark }) => ({
    // 表格主容器
    '.remote_table_box': {
      background: token.colorBgContainer,
      borderRadius: token.borderRadiusLG,
      boxShadow: isDark ? '0 2px 10px rgba(0, 0, 0, 0.35)' : token.boxShadowTertiary,
      padding: token.paddingXS,
      transition: `all ${token.motionDurationSlow} ease`,
      border: `1px solid ${token.colorBorderSecondary}`,

      // 表格上方操作栏容器
      '.romote_table_menu_box': {
        marginBottom: token.margin,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: `0 ${token.paddingXS}px`,
      },

      '.romote_table_title': {
        color: token.colorText,
        fontSize: Math.max(token.fontSizeLG + 2, 16),
        fontWeight: 600,
        lineHeight: `${Math.max(token.fontSizeLG + 12, 24)}px`,
      },

      '.romote_table_menu': {
        display: 'flex',
        alignItems: 'center',
        gap: token.marginXS,
      },

      // Ant Design Table 样式修饰（尊重原生 Table Token 与暗黑算法）
      [`.${antPrefixCls}-table-wrapper`]: {
        [`.${antPrefixCls}-table`]: {
          background: 'transparent',

          // 表头样式
          [`.${antPrefixCls}-table-thead > tr > th`]: {
            fontWeight: 600,
            fontSize: token.fontSize,
            transition: `background ${token.motionDurationSlow}`,

            '&::before': {
              display: 'none',
            },
          },

          // 表格主体
          [`.${antPrefixCls}-table-tbody > tr`]: {
            transition: `all ${token.motionDurationSlow}`,

            '> td': {
              fontSize: token.fontSize,
            },

            // 悬停效果: 轻微上浮 + 投影（行背景交由 Ant Design 原生 Table.rowHoverBg Token 处理，避免固定列半透明透字）
            '&:hover': {
              transform: 'translateY(-2px)',
              boxShadow: isDark
                ? '0 4px 12px rgba(0, 0, 0, 0.36)'
                : '0 4px 12px rgba(0, 0, 0, 0.08)',
              zIndex: 2,
              position: 'relative',
            },
          },
        },

        // 分页器优化
        [`.${antPrefixCls}-pagination`]: {
          marginTop: token.marginLG,

          [`.${antPrefixCls}-pagination-item`]: {
            borderRadius: token.borderRadius,

            [`&.${antPrefixCls}-pagination-item-active`]: {
              background: token.colorPrimary,
              borderColor: token.colorPrimary,

              a: {
                color: token.colorTextLightSolid,
              },
            },
          },
        },

        // 空状态
        [`.${antPrefixCls}-empty-normal`]: {
          margin: `${token.marginLG + token.marginXS}px 0`,
          color: token.colorTextTertiary,
        },
      },

      // 展开行修饰
      [`.${antPrefixCls}-table-expand-icon-col, .${antPrefixCls}-table-row-expand-icon-cell`]: {
        width: 32,
      },

      // 移动端卡片列表样式
      '.remote-table-mobile': {
        '.remote-table-mobile-selection-bar': {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: token.marginSM,
          marginBottom: token.marginSM,
          padding: `${token.paddingXS}px ${token.paddingSM}px`,
          background: token.colorFillAlter,
          border: `1px solid ${token.colorBorderSecondary}`,
          borderRadius: token.borderRadiusLG,

          '&__left': {
            display: 'flex',
            alignItems: 'center',
            minWidth: 0,
          },

          '&__hint': {
            color: token.colorTextSecondary,
            fontSize: Math.max(token.fontSizeSM, 12),
          },

          '&__stats': {
            color: token.colorTextSecondary,
            fontSize: Math.max(token.fontSizeSM, 12),
            whiteSpace: 'nowrap',

            strong: {
              color: token.colorPrimary,
              fontWeight: 600,
            },
          },
        },

        '.remote-table-mobile-empty': {
          minHeight: 160,
          marginBottom: token.margin,
          padding: '40px 16px',
          color: token.colorTextTertiary,
          background: token.colorBgContainer,
          border: `1px dashed ${token.colorBorder}`,
          borderRadius: token.borderRadiusLG,
          textAlign: 'center',
        },

        '.remote-table-card': {
          marginBottom: token.marginSM,
          background: token.colorBgContainer,
          borderRadius: token.borderRadiusLG,
          border: `1px solid ${token.colorBorderSecondary}`,
          boxShadow: isDark ? '0 2px 10px rgba(0, 0, 0, 0.3)' : token.boxShadowTertiary,
          overflow: 'hidden',
          transition: `border-color ${token.motionDurationMid} ease, background-color ${token.motionDurationMid} ease, box-shadow ${token.motionDurationMid} ease`,

          '&--selectable': {
            cursor: 'pointer',

            '&:active:not(.remote-table-card--disabled)': {
              transform: 'scale(0.995)',
            },
          },

          '&--selected': {
            borderColor: token.colorPrimary,
            background: token.colorPrimaryBg,
            boxShadow: `0 2px 10px ${withAlpha(token.colorPrimary, 0.14)}`,
          },

          '&--disabled': {
            cursor: 'not-allowed',
            background: token.colorBgContainerDisabled,
            opacity: 0.65,
          },

          '&__selectable-body': {
            display: 'flex',
            alignItems: 'flex-start',
            gap: token.marginSM,
          },

          '&__selector': {
            flexShrink: 0,
            paddingTop: 2,
            lineHeight: 1,
          },

          '&__content': {
            flex: 1,
            minWidth: 0,
          },

          // 覆盖 Antd Card
          [`.${antPrefixCls}-card-head`]: {
            borderBottom: `1px solid ${token.colorBorderSecondary}`,
            minHeight: 40,
            padding: `0 ${token.padding}px`,
            background: token.colorFillAlter,

            [`.${antPrefixCls}-card-head-title`]: {
              fontSize: token.fontSize,
              padding: `${token.paddingSM}px 0`,
              color: token.colorText,
            },
          },

          [`.${antPrefixCls}-card-body`]: {
            padding: `14px ${token.padding}px`,
          },

          '.card-row': {
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            marginBottom: 10,
            lineHeight: 1.5,

            '&:last-child': {
              marginBottom: 0,
            },

            '.label': {
              color: token.colorTextTertiary,
              fontSize: Math.max(token.fontSize - 1, 12),
              whiteSpace: 'nowrap',
              marginRight: token.marginSM,
              minWidth: 72,
            },

            '.value': {
              flex: 1,
              textAlign: 'right',
              wordBreak: 'break-all',
              fontSize: token.fontSize,
              color: token.colorText,
              fontWeight: 500,
            },
          },

          '.card-actions': {
            display: 'flex',
            justifyContent: 'flex-end',
            gap: token.marginXS,
            marginTop: token.marginSM,
            paddingTop: token.marginSM,
            borderTop: `1px solid ${token.colorBorderSecondary}`,

            '.action-wrapper': {
              flex: 1,
              minWidth: 0,
              display: 'flex',
              justifyContent: 'flex-end',

              '> .table-actions.table-actions--mobile': {
                width: '100%',
              },

              '.role_action': {
                display: 'flex',
                gap: token.margin,

                // 操作图标按钮稍微加大，方便触控
                [`.${iconPrefixCls}`]: {
                  fontSize: 20,
                  cursor: 'pointer',
                  padding: token.paddingXS,
                  borderRadius: token.borderRadiusLG,
                  background: token.colorFillTertiary,
                  color: token.colorTextSecondary,
                  transition: `all ${token.motionDurationSlow}`,

                  '&:active, &:hover': {
                    background: token.colorPrimaryBg,
                    color: token.colorPrimary,
                  },
                },
              },
            },
          },
        },

        // 移动端分页
        '.mobile-pagination': {
          padding: token.padding,
          background: token.colorBgContainer,
          borderRadius: token.borderRadiusLG,
          marginBottom: token.marginLG,
          boxShadow: isDark ? '0 2px 10px rgba(0, 0, 0, 0.3)' : token.boxShadowTertiary,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        },

        // 全局操作按钮颜色定义
        '.action_preview': {
          color: token.colorPrimary,
        },

        '.action_download': {
          color: token.colorSuccess,
        },

        '.action_his_task': {
          color: token.colorWarning,
        },

        '.action_prediction': {
          color: token.purple,
        },

        '.action_delete': {
          color: token.colorError,
        },
      },
    },
  }),
);
