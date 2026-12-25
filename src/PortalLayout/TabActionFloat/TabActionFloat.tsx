import React, { useEffect, useRef, useState } from 'react';
import { Button, Tooltip } from 'antd';
import {
  CloseCircleOutlined,
  CloseOutlined,
  CopyOutlined,
  DownOutlined,
  MoreOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import type { PortalTabActionItem } from '../types';
import { useTabActionFloatStyle } from './TabActionFloat.styles';

/**
 * 门户页签快捷操作菜单属性
 */
export interface PortalTabActionFloatProps {
  /** 展示位置：`'header'` 嵌入顶栏页签右端（无遮挡），`'float'` 右侧悬浮（兼容旧模式）；单独引用默认 `'float'` */
  placement?: 'header' | 'float';
  /** 是否存在当前激活页签 */
  hasActiveTab: boolean;
  /** 是否允许刷新当前页签 */
  canRefreshCurrent?: boolean;
  /** 是否允许关闭当前页签 */
  canCloseCurrent: boolean;
  /** 是否允许关闭其它页签 */
  canCloseOthers?: boolean;
  /** 是否允许关闭全部可关闭页签 */
  canCloseAll?: boolean;
  /** 是否允许复制当前页签链接 */
  canCopyLink?: boolean;
  /** 刷新当前页签回调 */
  onRefresh: () => void;
  /** 关闭当前页签回调 */
  onCloseCurrent: () => void;
  /** 关闭其它页签回调 */
  onCloseOthers: () => void;
  /** 关闭全部可关闭页签回调 */
  onCloseAll: () => void;
  /** 复制当前页签链接回调 */
  onCopyLink: () => void;
  /** 扩展自定义操作项 */
  extraActions?: PortalTabActionItem[];
}

interface InternalTabActionEntry extends PortalTabActionItem {
  /** 是否为高危操作（用于悬停柔和警示色） */
  danger?: boolean;
}

/**
 * 门户页签快捷操作组件
 * - `placement="header"`：固定在顶部页签栏右侧末端，提供「一键刷新 + 更多操作下拉」两个极简无框图标按钮，点击展开分组菜单且不遮挡页面内容；
 * - `placement="float"`：兼容旧版右侧悬浮模式，并同步采用轻量分组菜单样式。
 */
const TabActionFloat: React.FC<PortalTabActionFloatProps> = ({
  placement = 'float',
  hasActiveTab,
  canRefreshCurrent = true,
  canCloseCurrent,
  canCloseOthers = true,
  canCloseAll = true,
  canCopyLink = true,
  onRefresh,
  onCloseCurrent,
  onCloseOthers,
  onCloseAll,
  onCopyLink,
  extraActions,
}) => {
  const { hashId, cx } = useTabActionFloatStyle();
  const [open, setOpen] = useState(false);
  const [refreshSpinning, setRefreshSpinning] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const spinTimerRef = useRef<number | null>(null);
  const isHeaderMode = placement === 'header';
  const disableCommonActions = !hasActiveTab;
  const refreshDisabled = disableCommonActions || !canRefreshCurrent;

  useEffect(() => {
    return () => {
      if (spinTimerRef.current !== null) {
        window.clearTimeout(spinTimerRef.current);
        spinTimerRef.current = null;
      }
    };
  }, []);

  // 打开态下点击菜单外部、按 Escape 或焦点切入 iframe（window.blur）时自动关闭
  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (rootRef.current && target && !rootRef.current.contains(target)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    const handleWindowBlur = () => {
      setOpen(false);
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('contextmenu', handlePointerDown, true);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('blur', handleWindowBlur);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('contextmenu', handlePointerDown, true);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [open]);

  const handleQuickRefresh = () => {
    if (refreshDisabled) {
      return;
    }
    setOpen(false);
    setRefreshSpinning(true);
    if (spinTimerRef.current !== null) {
      window.clearTimeout(spinTimerRef.current);
    }
    spinTimerRef.current = window.setTimeout(() => {
      setRefreshSpinning(false);
      spinTimerRef.current = null;
    }, 450);
    onRefresh();
  };

  const pageActions: InternalTabActionEntry[] = [
    ...(!isHeaderMode
      ? [
          {
            key: 'refresh',
            label: '刷新当前',
            ariaLabel: '刷新当前',
            icon: <ReloadOutlined aria-hidden="true" />,
            disabled: refreshDisabled,
            onClick: onRefresh,
          },
        ]
      : []),
    {
      key: 'copy',
      label: '复制链接',
      ariaLabel: '复制链接',
      icon: <CopyOutlined aria-hidden="true" />,
      disabled: disableCommonActions || !canCopyLink,
      onClick: onCopyLink,
    },
  ];

  const closeActions: InternalTabActionEntry[] = [
    {
      key: 'closeCurrent',
      label: '关闭当前',
      ariaLabel: '关闭当前',
      icon: <CloseOutlined aria-hidden="true" />,
      disabled: disableCommonActions || !canCloseCurrent,
      onClick: onCloseCurrent,
    },
    {
      key: 'closeOthers',
      label: '关闭其他',
      ariaLabel: '关闭其他',
      icon: <CloseCircleOutlined aria-hidden="true" />,
      disabled: disableCommonActions || !canCloseOthers,
      onClick: onCloseOthers,
    },
    {
      key: 'closeAll',
      label: '关闭全部',
      ariaLabel: '关闭全部',
      icon: <CloseCircleOutlined aria-hidden="true" />,
      disabled: disableCommonActions || !canCloseAll,
      danger: true,
      onClick: onCloseAll,
    },
  ];

  const hasExtraActions = Boolean(extraActions && extraActions.length > 0);

  const renderActionItem = (action: InternalTabActionEntry) => (
    <button
      key={action.key}
      type="button"
      className={cx(
        'portal_tab_action_menu_item',
        action.danger && 'portal_tab_action_menu_item_danger',
        action.disabled && 'portal_tab_action_menu_item_disabled',
      )}
      aria-label={
        action.ariaLabel
        ?? (typeof action.label === 'string' ? action.label : action.key)
      }
      disabled={action.disabled}
      onClick={() => {
        if (action.disabled) {
          return;
        }
        setOpen(false);
        action.onClick();
      }}
    >
      {action.icon && (
        <span className="portal_tab_action_menu_item_icon" aria-hidden="true">
          {action.icon}
        </span>
      )}
      <span className="portal_tab_action_menu_item_label">{action.label}</span>
    </button>
  );

  const menuPanel = open ? (
    <div
      className={cx(
        'portal_tab_action_float_menu',
        isHeaderMode && 'portal_tab_action_header_menu',
      )}
      role="menu"
      aria-label="页签更多操作"
    >
      <div className="portal_tab_action_menu_group">
        {pageActions.map(renderActionItem)}
      </div>
      <div className="portal_tab_action_menu_divider" role="separator" />
      <div className="portal_tab_action_menu_group">
        {closeActions.map(renderActionItem)}
      </div>
      {hasExtraActions && (
        <>
          <div className="portal_tab_action_menu_divider" role="separator" />
          <div className="portal_tab_action_menu_group">
            {extraActions!.map((action) => renderActionItem(action))}
          </div>
        </>
      )}
    </div>
  ) : null;

  if (isHeaderMode) {
    return (
      <div
        ref={rootRef}
        className={cx(
          hashId,
          'portal_tab_action_header',
          open && 'portal_tab_action_header_open',
        )}
      >
        <span className="portal_tab_action_header_sep" aria-hidden="true" />
        <Tooltip title={refreshDisabled ? '当前页签不支持刷新' : '刷新当前'} mouseEnterDelay={0.4}>
          <button
            type="button"
            className={cx(
              'portal_tab_action_header_btn',
              refreshSpinning && 'portal_tab_action_header_btn_spinning',
            )}
            aria-label="刷新当前"
            disabled={refreshDisabled}
            onClick={handleQuickRefresh}
          >
            <ReloadOutlined aria-hidden="true" />
          </button>
        </Tooltip>

        <Tooltip title={open ? undefined : '页签更多操作'} mouseEnterDelay={0.4}>
          <button
            type="button"
            className={cx(
              'portal_tab_action_header_btn',
              'portal_tab_action_header_btn_more',
              open && 'portal_tab_action_header_btn_active',
            )}
            aria-label="页签操作"
            aria-expanded={open}
            aria-haspopup="menu"
            onClick={() => setOpen((prevOpen) => !prevOpen)}
          >
            <DownOutlined
              aria-hidden="true"
              className="portal_tab_action_header_chevron"
            />
          </button>
        </Tooltip>

        {menuPanel}
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      className={cx(hashId, 'portal_tab_action_float', open && 'portal_tab_action_float_open')}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setOpen(false);
        }
      }}
    >
      <Button
        type="primary"
        shape="circle"
        aria-label="页签操作"
        aria-expanded={open}
        aria-haspopup="menu"
        icon={<MoreOutlined aria-hidden="true" />}
        onClick={() => setOpen((prevOpen) => !prevOpen)}
      />
      {menuPanel}
    </div>
  );
};

export default TabActionFloat;
