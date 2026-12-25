import React from 'react';
import { Tooltip } from 'antd';
import Auth from '../../Auth';
import { evaluateAccess, useConfig } from '../../ConfigProvider';
import FeaturePoint from '../../FeaturePoint';
import {
  buildFeaturePointDataAttrs,
  useFeaturePointInspect,
} from '../../FeaturePointInspect';
import { useEzAppFeedback } from '../../theme';
import { executeTableAction } from '../actionUtils';
import { useActionButtonStyle } from './ActionButton.styles';

export interface ActionButtonProps {
  /** 图标元素 */
  icon: React.ReactNode;
  /** Tooltip 提示文字 */
  tooltip: string;
  /** 点击事件 */
  onClick: (record: any) => void | Promise<void>;
  /** 是否显示（优先级最高，默认为 true） */
  isShow?: boolean;
  /** 按钮权限编码（可选，用于 FeaturePoint 方式的权限验证，优先级高于 permission） */
  featurePointCode?: string;
  /**
   * 权限码（可选，不传则不进行权限控制）
   * @deprecated 请改用 featurePointCode
   */
  permission?: string | string[];
  /**
   * 角色码（可选，不传则不进行角色控制）
   * @deprecated 请改用 featurePointCode
   */
  role?: string | string[];
  /**
   * 是否需要验证登录状态，默认为 true
   * @deprecated 请改用 featurePointCode
   */
  requireAuth?: boolean;
  /** 确认配置（可选） */
  confirm?: boolean | {
    title?: string;
    content?: React.ReactNode;
    okText?: string;
    cancelText?: string;
    okType?: 'primary' | 'danger';
  };
  /** 自定义样式类名 */
  className?: string;
  /** 是否禁用 */
  disabled?: boolean;
  /** Tooltip 位置 */
  placement?: 'top' | 'left' | 'right' | 'bottom';
  /** 记录数据（可用于条件判断） */
  record?: any;
}

/**
 * 操作按钮组件
 * 统一封装了权限控制、Tooltip、确认框等常用功能
 *
 * @example
 * ```tsx
 * <ActionButton
 *   icon={<EditOutlined />}
 *   tooltip="编辑"
 *   featurePointCode="user.edit"
 *   onClick={(record: any) => handleEdit()}
 * />
 * ```
 */
const ActionButton: React.FC<ActionButtonProps> = ({
  icon,
  tooltip,
  onClick,
  isShow = true,
  featurePointCode,
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- 兼容旧版 permission 属性
  permission,
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- 兼容旧版 role 属性
  role,
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- 兼容旧版 requireAuth 属性
  requireAuth = true,
  confirm,
  className = '',
  disabled = false,
  placement = 'top',
  record,
}) => {
  const { hashId, cx } = useActionButtonStyle();
  const feedback = useEzAppFeedback();
  const config = useConfig();
  const inspect = useFeaturePointInspect();

  // 优先判断 isShow
  if (!isShow) {
    return null;
  }

  const handleClick = () => executeTableAction({ disabled, confirm, onClick }, record, feedback);

  const fpDataAttrs = featurePointCode
    ? buildFeaturePointDataAttrs({
        code: featurePointCode,
        inspectActive: inspect.active,
        selectedCode: inspect.selectedCode,
        evaluation: inspect.active
          ? evaluateAccess(
              { type: 'featurePoint', code: featurePointCode },
              config,
              { skipInspectRecord: true },
            )
          : undefined,
        componentHint: 'TableActions',
      })
    : undefined;

  const button = (
    <Tooltip placement={placement} title={tooltip}>
      <span
        className={cx('action-button', className, disabled && 'action-button-disabled', hashId)}
        onClick={handleClick}
        style={{ cursor: disabled ? 'not-allowed' : 'pointer' }}
        {...fpDataAttrs}
      >
        {icon}
      </span>
    </Tooltip>
  );

  // 优先使用 featurePointCode（基于配置的权限验证）
  if (featurePointCode) {
    return (
      <FeaturePoint code={featurePointCode} componentHint="TableActions">
        {button}
      </FeaturePoint>
    );
  }

  // 如果有权限或角色要求，使用 Auth 组件（兼容旧版方式）
  if (permission !== undefined || role !== undefined || requireAuth !== true) {
    return (
      // eslint-disable-next-line @typescript-eslint/no-deprecated -- 兼容旧版 Auth 鉴权方式
      <Auth
        permission={permission}
        role={role}
        requireAuth={requireAuth}
      >
        {button}
      </Auth>
    );
  }

  return button;
};

export default ActionButton;
