import React from 'react';
import { Modal, message } from 'antd';
import {
  EyeOutlined,
  EditOutlined,
  DeleteOutlined,
  SafetyOutlined,
  TeamOutlined,
  HistoryOutlined,
  ReloadOutlined,
  SettingOutlined,
  ExclamationCircleOutlined
} from '@ant-design/icons';
import {
  evaluateAccess,
  type EzAntdConfig,
} from '../ConfigProvider';
import {
  resolveInspectVisualState,
  type FeaturePointInspectVisualState,
} from '../FeaturePointInspect';
import type { ActionButtonProps } from './ActionButton';
import type { EzAppFeedback } from '../theme';

/**
 * 表格操作类型
 */
export type ActionType =
  | 'view'          // 查看
  | 'edit'          // 编辑
  | 'delete'        // 删除
  | 'permission'    // 权限
  | 'authorisation' // 授权
  | 'session'       // 登录记录
  | 'reset'         // 重置
  | 'setting'       // 设置
  | 'custom';       // 自定义

/**
 * 操作配置接口
 * 继承 ActionButtonProps，只添加 type 与移动端扩展属性
 * icon 和 tooltip 可选，因为预设类型会自动配置
 */
export interface ActionConfig extends Omit<ActionButtonProps, 'record' | 'icon' | 'tooltip'> {
  /** 操作类型（预设类型会自动配置图标和提示） */
  type: ActionType;
  /** 自定义图标（覆盖预设，可选） */
  icon?: React.ReactNode;
  /** 自定义提示文字（覆盖预设，可选） */
  tooltip?: string;
  /** 移动端胶囊按钮及操作面板展示文案（可选，默认回退 tooltip / '操作'） */
  mobileLabel?: string;
  /** 是否标记为危险操作（可选，显式设置优先于自动推断） */
  danger?: boolean;
}

/**
 * 预设操作元信息接口
 */
export interface PresetActionConfig {
  /** 默认图标 */
  icon: React.ReactNode;
  /** 默认提示文案 */
  tooltip: string;
  /** 默认样式类名 */
  className: string;
}

/**
 * 解析后的表格操作项接口
 */
export interface ResolvedTableAction {
  /** 稳定键名（基于原始数组索引） */
  key: string;
  /** 操作类型 */
  type: ActionType;
  /** 最终渲染图标 */
  icon: React.ReactNode;
  /** 最终提示文案 */
  tooltip: string;
  /** 移动端展示文案 */
  label: string;
  /** 合并后的样式类名 */
  className: string;
  /** 是否为危险操作 */
  danger: boolean;
  /** 是否禁用 */
  disabled: boolean;
  /** 功能点编码（当配置了 featurePointCode 时透传供巡检探针绑定） */
  featurePointCode?: string;
  /** 巡检态下的视觉状态 */
  inspectState?: FeaturePointInspectVisualState;
  /** 二次确认配置 */
  confirm?: ActionButtonProps['confirm'];
  /** 点击回调 */
  onClick: ActionButtonProps['onClick'];
}

/**
 * 移动端操作分组结果接口
 */
export interface MobileActionSplitResult {
  /** 直接内联展示的操作项 */
  inlineActions: ResolvedTableAction[];
  /** 折叠进底部操作面板的操作项 */
  overflowActions: ResolvedTableAction[];
}

/**
 * 预设操作配置
 * 使用统一的 Ant Design Outlined 风格图标，视觉更现代、更统一
 */
export const PRESET_ACTIONS: Record<ActionType, PresetActionConfig> = {
  view: {
    icon: React.createElement(EyeOutlined),
    tooltip: '查看',
    className: 'action-view'
  },
  edit: {
    icon: React.createElement(EditOutlined),
    tooltip: '修改',
    className: 'action-edit'
  },
  delete: {
    icon: React.createElement(DeleteOutlined),
    tooltip: '删除',
    className: 'action-delete'
  },
  permission: {
    icon: React.createElement(SafetyOutlined),
    tooltip: '权限',
    className: 'action-permission'
  },
  authorisation: {
    icon: React.createElement(TeamOutlined),
    tooltip: '授权',
    className: 'action-authorisation'
  },
  session: {
    icon: React.createElement(HistoryOutlined),
    tooltip: '记录',
    className: 'action-session'
  },
  reset: {
    icon: React.createElement(ReloadOutlined),
    tooltip: '重置',
    className: 'action-reset'
  },
  setting: {
    icon: React.createElement(SettingOutlined),
    tooltip: '设置',
    className: 'action-setting'
  },
  custom: {
    icon: null as any,
    tooltip: '',
    className: ''
  }
};

/**
 * 判断操作项是否为危险操作
 * 优先使用显式 danger 标记，其次根据操作类型、确认框 okType 和高危样式类名推断
 *
 * @param action 操作判定参数
 * @returns 是否为危险操作
 */
export function isDangerAction(action: {
  danger?: boolean;
  type: ActionType;
  confirm?: ActionButtonProps['confirm'];
  className: string;
}): boolean {
  if (action.danger !== undefined) {
    return action.danger;
  }
  if (action.type === 'delete') {
    return true;
  }
  if (typeof action.confirm === 'object' && action.confirm?.okType === 'danger') {
    return true;
  }
  return /\b(action-delete|action-high-risk)\b/.test(action.className);
}

/**
 * 判断单个操作项当前是否可见
 * 与 ActionButton 中的 isShow、FeaturePoint、Auth 判定顺序和逻辑保持一致
 *
 * @param action 操作配置
 * @param config 全局配置对象
 * @returns 是否可见
 */
export function isTableActionVisible(
  action: ActionConfig,
  config: EzAntdConfig
): boolean {
  if (action.isShow !== undefined && !action.isShow) {
    return false;
  }

  if (action.featurePointCode) {
    return evaluateAccess(
      { type: 'featurePoint', code: action.featurePointCode },
      config,
    ).allowed;
  }

  // eslint-disable-next-line @typescript-eslint/no-deprecated -- 兼容旧版 permission/role/requireAuth 属性
  const legacyPermission = action.permission;
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- 兼容旧版 permission/role/requireAuth 属性
  const legacyRole = action.role;
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- 兼容旧版 permission/role/requireAuth 属性
  const legacyRequireAuth = action.requireAuth;

  if (
    legacyPermission !== undefined ||
    legacyRole !== undefined ||
    (legacyRequireAuth !== undefined && legacyRequireAuth !== true)
  ) {
    return evaluateAccess(
      {
        type: 'auth',
        permission: legacyPermission,
        role: legacyRole,
        requireAuth: legacyRequireAuth,
      },
      config,
    ).allowed;
  }

  return true;
}

/**
 * 解析并过滤出可见的表格操作项列表
 * 在移动端折叠前完成真实权限与显隐过滤，确保无权项不会占用内联位置或触发折叠
 *
 * @param actions 原始操作配置列表
 * @param config 全局配置对象
 * @param options 解析可选项（如巡检态下保留无权限功能点项）
 * @returns 解析后的可见操作列表
 */
export function resolveTableActions(
  actions: ActionConfig[],
  config: EzAntdConfig,
  options?: {
    /** 巡检模式下是否保留无权限的功能点操作项用于高亮展示 */
    includeDeniedFeaturePoints?: boolean;
  },
): ResolvedTableAction[] {
  const resolved: ResolvedTableAction[] = [];

  actions.forEach((action, index) => {
    if (action.isShow !== undefined && !action.isShow) {
      return;
    }

    let featurePointCode: string | undefined;
    let inspectState: FeaturePointInspectVisualState | undefined;

    if (action.featurePointCode) {
      const evaluation = evaluateAccess(
        { type: 'featurePoint', code: action.featurePointCode },
        config,
        { skipInspectRecord: true },
      );
      if (!evaluation.allowed && !options?.includeDeniedFeaturePoints) {
        return;
      }
      featurePointCode = action.featurePointCode;
      inspectState = resolveInspectVisualState(evaluation);
    } else {
      // eslint-disable-next-line @typescript-eslint/no-deprecated -- 兼容旧版 permission/role/requireAuth 属性
      const legacyPermission = action.permission;
      // eslint-disable-next-line @typescript-eslint/no-deprecated -- 兼容旧版 permission/role/requireAuth 属性
      const legacyRole = action.role;
      // eslint-disable-next-line @typescript-eslint/no-deprecated -- 兼容旧版 permission/role/requireAuth 属性
      const legacyRequireAuth = action.requireAuth;

      if (
        legacyPermission !== undefined ||
        legacyRole !== undefined ||
        (legacyRequireAuth !== undefined && legacyRequireAuth !== true)
      ) {
        if (
          !evaluateAccess(
            {
              type: 'auth',
              permission: legacyPermission,
              role: legacyRole,
              requireAuth: legacyRequireAuth,
            },
            config,
          ).allowed
        ) {
          return;
        }
      }
    }

    const preset = PRESET_ACTIONS[action.type];
    const finalIcon = action.icon || preset?.icon;

    if (!finalIcon) {
      console.warn(`TableActions: 操作类型 "${action.type}" 需要提供 icon`);
      return;
    }

    const finalTooltip = action.tooltip || preset?.tooltip || '';
    const label = action.mobileLabel || finalTooltip || '操作';
    const finalClassName = action.className || preset?.className || '';
    const danger = isDangerAction({
      danger: action.danger,
      type: action.type,
      confirm: action.confirm,
      className: finalClassName
    });

    resolved.push({
      key: `${action.type}-${index}`,
      type: action.type,
      icon: finalIcon,
      tooltip: finalTooltip,
      label,
      className: finalClassName,
      danger,
      disabled: Boolean(action.disabled),
      ...(featurePointCode ? { featurePointCode, inspectState } : {}),
      confirm: action.confirm,
      onClick: action.onClick
    });
  });

  return resolved;
}

/**
 * 拆分移动端内联操作与溢出操作
 * 当可见数量不超过 mobileMaxInline + 1 时全部内联展示，避免只多 1 项却出现“更多”按钮
 *
 * @param visibleActions 已过滤的可见操作列表
 * @param mobileMaxInline 触发折叠时允许的最大内联数量，默认 2
 * @returns 内联操作与折叠面板操作分组
 */
export function splitMobileActions(
  visibleActions: ResolvedTableAction[],
  mobileMaxInline = 2
): MobileActionSplitResult {
  const normalizedMaxInline = Number.isNaN(mobileMaxInline) ? 2 : mobileMaxInline;
  const safeMaxInline = Math.max(0, Math.floor(normalizedMaxInline));
  const shouldCollapse =
    safeMaxInline === 0
      ? visibleActions.length > 0
      : visibleActions.length > safeMaxInline + 1;

  return {
    inlineActions: shouldCollapse ? visibleActions.slice(0, safeMaxInline) : visibleActions,
    overflowActions: shouldCollapse ? visibleActions.slice(safeMaxInline) : []
  };
}

/**
 * 根据容器可用宽度与按钮实测宽度计算移动端自适应内联数量（Priority+ 策略）
 * 测量数据无效或处于无布局环境（如 SSR / jsdom）时自动回退到固定数量折叠规则
 *
 * @param containerWidth 容器可用宽度（px）
 * @param itemWidths 各可见操作按钮的实测宽度列表（px）
 * @param moreWidth 「更多」触发按钮的实测宽度（px）
 * @param gap 按钮间距（px），默认 8
 * @param mobileMaxInline 可选的最大内联上限（传入时限制上限，0 表示全部折叠）
 * @returns 应当内联渲染的操作按钮数量
 */
export function calculateAdaptiveInlineCount(
  containerWidth: number,
  itemWidths: number[],
  moreWidth: number,
  gap = 8,
  mobileMaxInline?: number
): number {
  const total = itemWidths.length;
  if (total === 0) {
    return 0;
  }

  const normalizedMaxInline =
    mobileMaxInline !== undefined && !Number.isNaN(mobileMaxInline)
      ? Math.max(0, Math.floor(mobileMaxInline))
      : undefined;

  if (normalizedMaxInline === 0) {
    return 0;
  }

  const safeGap = Number.isFinite(gap) && gap >= 0 ? gap : 8;
  const safeMoreWidth = Number.isFinite(moreWidth) && moreWidth > 0 ? moreWidth : 0;

  const hasValidMeasurements =
    Number.isFinite(containerWidth) &&
    containerWidth > 0 &&
    itemWidths.every((w) => Number.isFinite(w) && w > 0);

  if (!hasValidMeasurements) {
    const fallbackMax = normalizedMaxInline ?? 2;
    return total > fallbackMax + 1 ? fallbackMax : total;
  }

  const totalAllWidth =
    itemWidths.reduce((sum, w) => sum + w, 0) + Math.max(0, total - 1) * safeGap;

  if (
    (normalizedMaxInline === undefined || total <= normalizedMaxInline + 1) &&
    totalAllWidth <= containerWidth
  ) {
    return total;
  }

  const cap =
    normalizedMaxInline !== undefined
      ? Math.min(normalizedMaxInline, total - 1)
      : total - 1;

  let usedWidth = 0;
  let fitCount = 0;

  for (let i = 0; i < cap; i += 1) {
    const nextWidth = usedWidth + itemWidths[i] + safeGap + safeMoreWidth;
    if (nextWidth <= containerWidth) {
      usedWidth += itemWidths[i] + safeGap;
      fitCount = i + 1;
    } else {
      break;
    }
  }

  return fitCount;
}

/**
 * 执行表格操作（支持禁用拦截、二次确认框与统一异常提示）
 *
 * @param action 操作执行所需的配置片段
 * @param record 当前行记录数据
 * @param feedback 可选动态主题反馈 API 集合，未传时回退静态 Modal 与 message
 */
export async function executeTableAction(
  action: Pick<ActionButtonProps, 'disabled' | 'confirm' | 'onClick'>,
  record?: any,
  feedback?: Pick<EzAppFeedback, 'message' | 'modal'>
): Promise<void> {
  if (action.disabled) {
    return;
  }

  const modalApi = feedback?.modal ?? Modal;
  const messageApi = feedback?.message ?? message;

  // 如果需要确认
  if (action.confirm) {
    const confirmConfig = typeof action.confirm === 'boolean' ? {} : action.confirm;

    modalApi.confirm({
      title: confirmConfig.title || '确认操作?',
      icon: React.createElement(ExclamationCircleOutlined),
      content: confirmConfig.content || '请确认是否继续',
      okText: confirmConfig.okText || '确认',
      okType: confirmConfig.okType || 'primary',
      cancelText: confirmConfig.cancelText || '取消',
      async onOk() {
        try {
          await action.onClick(record);
        } catch (error) {
          console.error('操作失败:', error);
          messageApi.error('操作失败');
        }
      }
    });
    return;
  }

  // 直接执行
  try {
    await action.onClick(record);
  } catch (error) {
    console.error('操作失败:', error);
    messageApi.error('操作失败');
  }
}
