import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { EllipsisOutlined } from '@ant-design/icons';
import { useConfig } from '../ConfigProvider';
import {
  buildFeaturePointDataAttrs,
  useFeaturePointInspect,
} from '../FeaturePointInspect';
import { useResponsive } from '../Grid';
import { useEzAppFeedback } from '../theme';
import ActionButton from './ActionButton';
import MobileActionSheet from './MobileActionSheet';
import {
  PRESET_ACTIONS,
  calculateAdaptiveInlineCount,
  executeTableAction,
  resolveTableActions,
  splitMobileActions,
  type ActionConfig,
  type ActionType,
  type ResolvedTableAction
} from './actionUtils';
import { useTableActionsStyle } from './TableActions.styles';

export type { ActionConfig, ActionType };

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/**
 * 表格操作列组件属性接口
 */
export interface TableActionsProps {
  /** 操作配置列表 */
  actions: ActionConfig[];
  /** 记录数据（可用于条件判断） */
  record?: any;
  /** 自定义样式类名 */
  className?: string;
  /** 移动端内联操作数量上限。未传入时按容器宽度智能自适应展示单行可容纳的全部按钮，超出再折叠进「更多」；传入数字时作为最大内联上限，`0` 表示全部收进「更多」 */
  mobileMaxInline?: number;
  /** 展示模式（auto 自适应、desktop 强制桌面端、mobile 强制移动端），默认 'auto' */
  mobileMode?: 'auto' | 'desktop' | 'mobile';
  /** 移动端底部操作面板标题，默认 '更多操作' */
  mobileSheetTitle?: string;
}

/**
 * 表格操作列组件
 * 统一管理表格操作按钮，支持预设类型、权限控制以及移动端轻量胶囊与底部操作面板折叠
 */
const TableActions: React.FC<TableActionsProps> = ({
  actions,
  record,
  className,
  mobileMaxInline,
  mobileMode = 'auto',
  mobileSheetTitle = '更多操作'
}) => {
  const { isMobile } = useResponsive();
  const config = useConfig();
  const inspect = useFeaturePointInspect();
  const { registerComponent } = inspect;
  const instanceId = useId();
  const { hashId, cx } = useTableActionsStyle();
  const feedback = useEzAppFeedback();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [measuredInlineCount, setMeasuredInlineCount] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const measureRef = useRef<HTMLDivElement | null>(null);

  const isMobileView =
    mobileMode === 'mobile' ? true : mobileMode === 'desktop' ? false : isMobile;

  // 直接基于当前配置解析可见操作，避免外部动态权限仓库变更时命中过期缓存
  const visibleActions = isMobileView
    ? resolveTableActions(actions, config, {
        includeDeniedFeaturePoints: inspect.active,
      })
    : [];
  const visibleActionsCount = visibleActions.length;
  const visibleActionsSignature = visibleActions
    .map(
      (action) =>
        `${action.key}:${action.label}:${action.className}:${action.danger ? '1' : '0'}:${action.disabled ? '1' : '0'}:${action.featurePointCode || ''}:${action.inspectState || ''}`
    )
    .join('|');
  const mobileFeaturePointEntries = isMobileView
    ? visibleActions
        .filter((action): action is ResolvedTableAction & { featurePointCode: string } =>
          Boolean(action.featurePointCode),
        )
        .map((action) => ({
          key: action.key,
          code: action.featurePointCode,
        }))
    : [];
  const mobileFeaturePointKey = mobileFeaturePointEntries
    .map((entry) => `${entry.key}:${entry.code}`)
    .join('|');

  useEffect(() => {
    if (!isMobileView || !mobileFeaturePointKey) {
      return undefined;
    }
    const cleanups = mobileFeaturePointEntries.map((entry) =>
      registerComponent(`${instanceId}:${entry.key}`, entry.code, 'TableActions.mobile'),
    );
    return () => {
      cleanups.forEach((cleanup) => cleanup());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 仅在移动端可见功能点编码集合变化时重新注册
  }, [isMobileView, mobileFeaturePointKey, registerComponent, instanceId]);

  const shouldMeasure = isMobileView && visibleActionsCount > 1 && mobileMaxInline !== 0;

  if (!shouldMeasure && measuredInlineCount !== null) {
    setMeasuredInlineCount(null);
  }

  useIsomorphicLayoutEffect(() => {
    if (!shouldMeasure) {
      return undefined;
    }

    const containerEl = containerRef.current;
    const measureEl = measureRef.current;
    if (!containerEl || !measureEl) {
      return undefined;
    }

    const updateMeasuredCount = () => {
      const containerWidth = Math.floor(containerEl.clientWidth);
      const actionEls = Array.from(
        measureEl.querySelectorAll<HTMLElement>('[data-measure-action]')
      );
      const moreEl = measureEl.querySelector<HTMLElement>('[data-measure-more="true"]');

      const itemWidths = actionEls.map((el) =>
        Math.ceil(el.getBoundingClientRect().width || el.offsetWidth)
      );
      const moreWidth = moreEl
        ? Math.ceil(moreEl.getBoundingClientRect().width || moreEl.offsetWidth)
        : 0;
      const parsedGap =
        typeof window !== 'undefined' && typeof window.getComputedStyle === 'function'
          ? parseFloat(window.getComputedStyle(containerEl).columnGap)
          : NaN;
      const gap = Number.isFinite(parsedGap) ? parsedGap : 8;

      const nextCount =
        containerWidth > 0 &&
        itemWidths.length === visibleActionsCount &&
        itemWidths.every((w) => w > 0)
          ? calculateAdaptiveInlineCount(
              containerWidth,
              itemWidths,
              moreWidth,
              gap,
              mobileMaxInline
            )
          : null;

      setMeasuredInlineCount((prev) => (prev === nextCount ? prev : nextCount));
    };

    updateMeasuredCount();

    let resizeObserver: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        updateMeasuredCount();
      });
      resizeObserver.observe(containerEl);
    }

    return () => {
      resizeObserver?.disconnect();
    };
  }, [shouldMeasure, visibleActionsSignature, visibleActionsCount, mobileMaxInline]);

  let inlineActions: ResolvedTableAction[];
  let overflowActions: ResolvedTableAction[];

  if (mobileMaxInline === 0) {
    inlineActions = [];
    overflowActions = visibleActions;
  } else if (visibleActionsCount <= 1) {
    inlineActions = visibleActions;
    overflowActions = [];
  } else if (measuredInlineCount !== null) {
    const clamped = Math.min(measuredInlineCount, visibleActionsCount);
    inlineActions = visibleActions.slice(0, clamped);
    overflowActions = visibleActions.slice(clamped);
  } else {
    const fallbackResult = splitMobileActions(visibleActions, mobileMaxInline ?? 2);
    inlineActions = fallbackResult.inlineActions;
    overflowActions = fallbackResult.overflowActions;
  }

  const canShowSheet = isMobileView && overflowActions.length > 0;
  if (sheetOpen && !canShowSheet) {
    setSheetOpen(false);
  }

  if (!isMobileView) {
    return (
      <div className={cx('table-actions', className, hashId)}>
        {actions.map((action, index) => {
          // 获取预设配置
          const preset = PRESET_ACTIONS[action.type];

          // 合并配置（自定义优先）
          const finalIcon = action.icon || preset?.icon;
          const finalTooltip = action.tooltip || preset?.tooltip || '';
          const finalClassName = action.className || preset?.className || '';

          if (!finalIcon) {
            console.warn(`TableActions: 操作类型 "${action.type}" 需要提供 icon`);
            return null;
          }

          // 解构 action，移除组件内部及移动端扩展属性，避免透传到 ActionButton
          const {
            type,
            icon: _icon,
            tooltip: _tooltip,
            className: _actionClassName,
            mobileLabel: _mobileLabel,
            danger: _danger,
            ...restProps
          } = action;
          void _icon;
          void _tooltip;
          void _actionClassName;
          void _mobileLabel;
          void _danger;

          return (
            <ActionButton
              key={`${type}-${index}`}
              icon={finalIcon}
              tooltip={finalTooltip}
              className={finalClassName}
              record={record}
              {...restProps}
            />
          );
        })}
      </div>
    );
  }

  if (visibleActionsCount === 0) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      className={cx(
        'table-actions',
        'table-actions--mobile',
        measuredInlineCount !== null && 'table-actions--mobile-measured',
        className,
        hashId
      )}
    >
      {shouldMeasure && (
        <div
          ref={measureRef}
          className="table-actions__mobile-measure"
          aria-hidden="true"
        >
          {visibleActions.map((action) => (
            <span
              key={`measure-${action.key}`}
              data-measure-action={action.key}
              className={`table-actions__mobile-btn${action.danger ? ' table-actions__mobile-btn--danger' : ''}${action.className ? ` ${action.className}` : ''}${action.disabled ? ' table-actions__mobile-btn--disabled' : ''}`}
            >
              <span className="table-actions__mobile-btn-icon" aria-hidden="true">
                {action.icon}
              </span>
              <span className="table-actions__mobile-btn-label">{action.label}</span>
            </span>
          ))}
          <span
            data-measure-more="true"
            className="table-actions__mobile-btn table-actions__mobile-btn--more"
          >
            <span className="table-actions__mobile-btn-icon" aria-hidden="true">
              <EllipsisOutlined />
            </span>
            <span className="table-actions__mobile-btn-label">更多</span>
          </span>
        </div>
      )}

      {inlineActions.map((action) => {
        const fpDataAttrs = action.featurePointCode
          ? buildFeaturePointDataAttrs({
              code: action.featurePointCode,
              inspectActive: inspect.active,
              selectedCode: inspect.selectedCode,
              visualState: action.inspectState,
              componentHint: 'TableActions.mobile',
            })
          : undefined;
        return (
          <button
            key={action.key}
            type="button"
            disabled={action.disabled}
            {...fpDataAttrs}
            className={`table-actions__mobile-btn${action.danger ? ' table-actions__mobile-btn--danger' : ''}${action.className ? ` ${action.className}` : ''}${action.disabled ? ' table-actions__mobile-btn--disabled' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              void executeTableAction(action, record, feedback);
            }}
          >
            <span className="table-actions__mobile-btn-icon" aria-hidden="true">
              {action.icon}
            </span>
            <span className="table-actions__mobile-btn-label">{action.label}</span>
          </button>
        );
      })}

      {overflowActions.length > 0 && (
        <button
          type="button"
          className="table-actions__mobile-btn table-actions__mobile-btn--more"
          aria-haspopup="dialog"
          aria-expanded={sheetOpen}
          onClick={(e) => {
            e.stopPropagation();
            setSheetOpen(true);
          }}
        >
          <span className="table-actions__mobile-btn-icon" aria-hidden="true">
            <EllipsisOutlined />
          </span>
          <span className="table-actions__mobile-btn-label">更多</span>
        </button>
      )}

      <MobileActionSheet
        open={sheetOpen && overflowActions.length > 0}
        title={mobileSheetTitle}
        className={className}
        actions={overflowActions}
        onClose={() => setSheetOpen(false)}
        onSelectAction={(action) => {
          setSheetOpen(false);
          void executeTableAction(action, record, feedback);
        }}
      />
    </div>
  );
};

export default TableActions;
