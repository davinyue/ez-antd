import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  buildFeaturePointDataAttrs,
  useFeaturePointInspect,
} from '../../FeaturePointInspect';
import type { ResolvedTableAction } from '../actionUtils';
import { useMobileActionSheetStyle } from './MobileActionSheet.styles';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

let activeSheetLockCount = 0;
let savedBodyOverflow = '';

/**
 * 移动端底部操作面板属性接口
 */
export interface MobileActionSheetProps {
  /** 是否打开底部操作面板 */
  open: boolean;
  /** 面板标题 */
  title?: string;
  /** 透传父级样式类名，便于匹配业务自定义操作颜色规则 */
  className?: string;
  /** 待展示的折叠操作列表 */
  actions: ResolvedTableAction[];
  /** 关闭面板回调 */
  onClose: () => void;
  /** 选择某个操作项时的回调 */
  onSelectAction: (action: ResolvedTableAction) => void;
}

/**
 * 移动端底部操作面板组件
 * 通过 Portal 挂载到 document.body，支持普通操作分组、危险操作隔离分组与无障碍键盘关闭
 */
const MobileActionSheet: React.FC<MobileActionSheetProps> = ({
  open,
  title = '更多操作',
  className,
  actions,
  onClose,
  onSelectAction
}) => {
  const { hashId, cx } = useMobileActionSheetStyle();
  const inspect = useFeaturePointInspect();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);

  useIsomorphicLayoutEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // 打开时通过引用计数锁定页面滚动，关闭或卸载时在 layout 阶段同步恢复（早于后续 Modal 挂载）
  useIsomorphicLayoutEffect(() => {
    if (!open || typeof document === 'undefined') {
      return undefined;
    }

    if (activeSheetLockCount === 0) {
      savedBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    activeSheetLockCount += 1;

    return () => {
      activeSheetLockCount = Math.max(0, activeSheetLockCount - 1);
      if (activeSheetLockCount === 0) {
        document.body.style.overflow = savedBodyOverflow;
      }
    };
  }, [open]);

  // 打开时将焦点移入面板，关闭或卸载时恢复先前聚焦元素
  useEffect(() => {
    if (!open || typeof document === 'undefined') {
      return undefined;
    }

    const previousActiveElement =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    panelRef.current?.focus({ preventScroll: true });

    return () => {
      if (previousActiveElement && previousActiveElement.isConnected) {
        previousActiveElement.focus({ preventScroll: true });
      }
    };
  }, [open]);

  // 捕获阶段监听 Escape 键关闭面板，并阻止冒泡以防同时关闭外层 Drawer/Modal
  useEffect(() => {
    if (!open || typeof document === 'undefined') {
      return undefined;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open]);

  if (!open || typeof document === 'undefined') {
    return null;
  }

  const normalActions = actions.filter((action) => !action.danger);
  const dangerActions = actions.filter((action) => action.danger);

  const handleActionClick = (action: ResolvedTableAction) => {
    if (action.disabled) {
      return;
    }
    onSelectAction(action);
  };

  return createPortal(
    <div
      className={cx('table-actions-sheet', className, hashId)}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => e.stopPropagation()}
    >
      <div
        className="table-actions-sheet__backdrop"
        aria-hidden="true"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        className="table-actions-sheet__panel"
        tabIndex={-1}
      >
        <div className="table-actions-sheet__handle" aria-hidden="true" />
        <div className="table-actions-sheet__header">
          <span className="table-actions-sheet__title">{title}</span>
          <span className="table-actions-sheet__count">共 {actions.length} 项</span>
        </div>

        <div className="table-actions-sheet__body">
          {normalActions.length > 0 && (
            <div className="table-actions-sheet__group">
              {normalActions.map((action) => {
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
                    className={`table-actions-sheet__item${action.disabled ? ' table-actions-sheet__item--disabled' : ''}`}
                    onClick={() => handleActionClick(action)}
                  >
                    <span
                      className={`table-actions-sheet__item-icon${action.className ? ` ${action.className}` : ''}`}
                      aria-hidden="true"
                    >
                      {action.icon}
                    </span>
                    <span className="table-actions-sheet__item-label">{action.label}</span>
                    <span className="table-actions-sheet__item-arrow" aria-hidden="true">
                      ›
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {normalActions.length > 0 && dangerActions.length > 0 && (
            <div className="table-actions-sheet__divider" aria-hidden="true" />
          )}

          {dangerActions.length > 0 && (
            <div className="table-actions-sheet__group table-actions-sheet__group--danger">
              {dangerActions.map((action) => {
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
                    className={`table-actions-sheet__item table-actions-sheet__item--danger${action.disabled ? ' table-actions-sheet__item--disabled' : ''}`}
                    onClick={() => handleActionClick(action)}
                  >
                    <span
                      className={`table-actions-sheet__item-icon table-actions-sheet__item-icon--danger${action.className ? ` ${action.className}` : ''}`}
                      aria-hidden="true"
                    >
                      {action.icon}
                    </span>
                    <span className="table-actions-sheet__item-label">{action.label}</span>
                    <span className="table-actions-sheet__item-hint">危险操作</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="table-actions-sheet__footer">
          <button
            type="button"
            className="table-actions-sheet__cancel"
            onClick={onClose}
          >
            取消
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default MobileActionSheet;
