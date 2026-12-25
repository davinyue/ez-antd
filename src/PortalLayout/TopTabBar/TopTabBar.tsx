import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CloseCircleOutlined,
  CloseOutlined,
  CopyOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import type { PortalTabActionItem, PortalTabItem } from '../types';
import { useTopTabBarStyle } from './TopTabBar.styles';

/** 拖拽触发阈值（px） */
const DRAG_THRESHOLD_PX = 5;
/** 右键菜单预估宽度（用于视口边界防溢出） */
const CONTEXT_MENU_ESTIMATED_WIDTH = 168;
/** 右键菜单预估高度（用于视口边界防溢出） */
const CONTEXT_MENU_ESTIMATED_HEIGHT = 236;

/**
 * 判断页签是否允许关闭
 */
function isTabClosable(tab: PortalTabItem): boolean {
  return tab.isHome ? tab.closable === true : tab.closable !== false;
}

/**
 * 门户顶部多页签栏属性
 */
export interface PortalTopTabBarProps {
  /** 页签列表 */
  tabs: PortalTabItem[];
  /** 当前激活页签 key */
  activeKey: string;
  /** 点击页签回调 */
  onClick: (key: string) => void;
  /** 关闭页签回调 */
  onClose: (key: string) => void;
  /** 右键菜单刷新指定页签回调 */
  onRefreshTab?: (key: string) => void;
  /** 右键菜单关闭除指定页签外其它页签回调 */
  onCloseOthers?: (key: string) => void;
  /** 右键菜单关闭全部可关闭页签回调 */
  onCloseAll?: () => void;
  /** 右键菜单复制指定页签链接回调 */
  onCopyTabLink?: (key: string) => void;
  /** 扩展自定义页签操作项 */
  extraTabActions?: PortalTabActionItem[];
}

interface TabContextMenuState {
  /** 被右键点击的页签 key */
  tabKey: string;
  /** 菜单左上角 X 坐标 */
  left: number;
  /** 菜单左上角 Y 坐标 */
  top: number;
}

/**
 * 门户顶部横向可拖拽滚动多页签栏组件（支持右键页签上下文菜单）
 */
const TopTabBar: React.FC<PortalTopTabBarProps> = ({
  tabs,
  activeKey,
  onClick,
  onClose,
  onRefreshTab,
  onCloseOthers,
  onCloseAll,
  onCopyTabLink,
  extraTabActions,
}) => {
  const { hashId, cx } = useTopTabBarStyle();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const contextMenuRef = useRef<HTMLDivElement | null>(null);
  const [contextMenu, setContextMenu] = useState<TabContextMenuState | null>(null);
  const dragStateRef = useRef({
    isMouseDown: false,
    isDragging: false,
    startX: 0,
    startScrollLeft: 0,
  });
  const suppressClickRef = useRef(false);
  const suppressTimerRef = useRef<number | null>(null);
  const cleanupWindowDragRef = useRef<(() => void) | null>(null);

  const hasContextMenuCapabilities = Boolean(
    onRefreshTab || onCloseOthers || onCloseAll || onCopyTabLink,
  );

  const clearSuppressTimer = () => {
    if (suppressTimerRef.current !== null) {
      window.clearTimeout(suppressTimerRef.current);
      suppressTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      cleanupWindowDragRef.current?.();
      cleanupWindowDragRef.current = null;
      clearSuppressTimer();
    };
  }, []);

  // 打开右键菜单时绑定外部点击、Esc、窗口失焦（焦点进入 iframe）与滚动关闭
  useEffect(() => {
    if (!contextMenu) {
      return undefined;
    }

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (contextMenuRef.current && target && contextMenuRef.current.contains(target)) {
        return;
      }
      setContextMenu(null);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setContextMenu(null);
      }
    };

    const handleDismiss = () => {
      setContextMenu(null);
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('blur', handleDismiss);
    window.addEventListener('resize', handleDismiss);
    window.addEventListener('scroll', handleDismiss, true);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('blur', handleDismiss);
      window.removeEventListener('resize', handleDismiss);
      window.removeEventListener('scroll', handleDismiss, true);
    };
  }, [contextMenu]);

  // 激活页签或页签列表变化时自动滚动到可视区域
  useEffect(() => {
    const container = scrollRef.current;
    if (!container) {
      return undefined;
    }

    const frameId = requestAnimationFrame(() => {
      const currentContainer = scrollRef.current;
      if (!currentContainer) {
        return;
      }
      const activeTab = currentContainer.querySelector<HTMLElement>('.portal_top_tab_bar_item_active');
      if (!activeTab) {
        return;
      }

      const tabRect = activeTab.getBoundingClientRect();
      const containerRect = currentContainer.getBoundingClientRect();

      if (tabRect.right > containerRect.right) {
        const scrollAmount = tabRect.right - containerRect.right + 20;
        currentContainer.scrollTo({
          left: currentContainer.scrollLeft + scrollAmount,
          behavior: 'smooth',
        });
      } else if (tabRect.left < containerRect.left) {
        const scrollAmount = containerRect.left - tabRect.left + 20;
        currentContainer.scrollTo({
          left: currentContainer.scrollLeft - scrollAmount,
          behavior: 'smooth',
        });
      }
    });

    return () => cancelAnimationFrame(frameId);
  }, [activeKey, tabs]);

  if (!tabs || tabs.length === 0) {
    return null;
  }

  const contextMenuTab = contextMenu
    ? tabs.find((tab) => tab.key === contextMenu.tabKey) ?? null
    : null;

  const finishDrag = () => {
    const wasDragging = dragStateRef.current.isDragging;
    dragStateRef.current.isMouseDown = false;
    dragStateRef.current.isDragging = false;
    cleanupWindowDragRef.current?.();
    cleanupWindowDragRef.current = null;
    if (wasDragging) {
      clearSuppressTimer();
      suppressTimerRef.current = window.setTimeout(() => {
        suppressClickRef.current = false;
        suppressTimerRef.current = null;
      }, 0);
    }
  };

  const handleMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    const container = scrollRef.current;
    if (!container || event.button !== 0) {
      return;
    }
    clearSuppressTimer();
    cleanupWindowDragRef.current?.();
    dragStateRef.current = {
      isMouseDown: true,
      isDragging: false,
      startX: event.pageX,
      startScrollLeft: container.scrollLeft,
    };
    suppressClickRef.current = false;

    const handleWindowMouseMove = (moveEvent: MouseEvent) => {
      const currentContainer = scrollRef.current;
      const state = dragStateRef.current;
      if (!state.isMouseDown || !currentContainer) {
        return;
      }
      const deltaX = moveEvent.pageX - state.startX;
      if (!state.isDragging && Math.abs(deltaX) > DRAG_THRESHOLD_PX) {
        state.isDragging = true;
        suppressClickRef.current = true;
      }
      if (state.isDragging) {
        moveEvent.preventDefault();
        currentContainer.scrollLeft = state.startScrollLeft - deltaX * 1.5;
      }
    };

    const handleWindowFinish = () => {
      finishDrag();
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowFinish);
    window.addEventListener('blur', handleWindowFinish);

    cleanupWindowDragRef.current = () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowFinish);
      window.removeEventListener('blur', handleWindowFinish);
    };
  };

  const handleClickCapture = (event: React.MouseEvent<HTMLDivElement>) => {
    if (suppressClickRef.current) {
      event.stopPropagation();
      event.preventDefault();
      clearSuppressTimer();
      suppressClickRef.current = false;
    }
  };

  const handleWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    const container = scrollRef.current;
    if (!container || container.scrollWidth <= container.clientWidth) {
      return;
    }
    if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
      container.scrollLeft += event.deltaY;
    }
  };

  const handleTabContextMenu = (
    event: React.MouseEvent<HTMLDivElement>,
    tab: PortalTabItem,
  ) => {
    if (!hasContextMenuCapabilities) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const viewportH = typeof window !== 'undefined' ? window.innerHeight : 800;
    const left = Math.max(8, Math.min(event.clientX, viewportW - CONTEXT_MENU_ESTIMATED_WIDTH - 8));
    const top = Math.max(8, Math.min(event.clientY, viewportH - CONTEXT_MENU_ESTIMATED_HEIGHT - 8));
    setContextMenu({
      tabKey: tab.key,
      left,
      top,
    });
  };

  const renderContextMenu = () => {
    if (!contextMenu || !contextMenuTab || typeof document === 'undefined') {
      return null;
    }

    const canRefresh = Boolean(onRefreshTab && !contextMenuTab.isHome);
    const canCopy = Boolean(onCopyTabLink && !contextMenuTab.isHome);
    const canCloseCurrent = isTabClosable(contextMenuTab);
    const canCloseOthers = Boolean(
      onCloseOthers
      && tabs.some((tab) => tab.key !== contextMenuTab.key && isTabClosable(tab)),
    );
    const canCloseAll = Boolean(
      onCloseAll && tabs.some((tab) => isTabClosable(tab)),
    );

    const runAction = (fn?: () => void) => {
      setContextMenu(null);
      fn?.();
    };

    return createPortal(
      <div
        ref={contextMenuRef}
        className={cx(hashId, 'portal_top_tab_context_menu')}
        style={{ left: contextMenu.left, top: contextMenu.top }}
        role="menu"
        aria-label="页签右键菜单"
      >
        <div className="portal_top_tab_context_menu_group">
          {onRefreshTab && (
            <button
              type="button"
              className="portal_top_tab_context_menu_item"
              aria-label="刷新此页"
              disabled={!canRefresh}
              onClick={() => runAction(() => onRefreshTab(contextMenuTab.key))}
            >
              <span className="portal_top_tab_context_menu_icon" aria-hidden="true">
                <ReloadOutlined />
              </span>
              <span className="portal_top_tab_context_menu_label">刷新此页</span>
            </button>
          )}
          {onCopyTabLink && (
            <button
              type="button"
              className="portal_top_tab_context_menu_item"
              aria-label="复制链接"
              disabled={!canCopy}
              onClick={() => runAction(() => onCopyTabLink(contextMenuTab.key))}
            >
              <span className="portal_top_tab_context_menu_icon" aria-hidden="true">
                <CopyOutlined />
              </span>
              <span className="portal_top_tab_context_menu_label">复制链接</span>
            </button>
          )}
        </div>

        <div className="portal_top_tab_context_menu_divider" role="separator" />

        <div className="portal_top_tab_context_menu_group">
          <button
            type="button"
            className="portal_top_tab_context_menu_item"
            aria-label="关闭当前"
            disabled={!canCloseCurrent}
            onClick={() => runAction(() => onClose(contextMenuTab.key))}
          >
            <span className="portal_top_tab_context_menu_icon" aria-hidden="true">
              <CloseOutlined />
            </span>
            <span className="portal_top_tab_context_menu_label">关闭当前</span>
          </button>
          {onCloseOthers && (
            <button
              type="button"
              className="portal_top_tab_context_menu_item"
              aria-label="关闭其他"
              disabled={!canCloseOthers}
              onClick={() => runAction(() => onCloseOthers(contextMenuTab.key))}
            >
              <span className="portal_top_tab_context_menu_icon" aria-hidden="true">
                <CloseCircleOutlined />
              </span>
              <span className="portal_top_tab_context_menu_label">关闭其他</span>
            </button>
          )}
          {onCloseAll && (
            <button
              type="button"
              className="portal_top_tab_context_menu_item portal_top_tab_context_menu_item_danger"
              aria-label="关闭全部"
              disabled={!canCloseAll}
              onClick={() => runAction(() => onCloseAll())}
            >
              <span className="portal_top_tab_context_menu_icon" aria-hidden="true">
                <CloseCircleOutlined />
              </span>
              <span className="portal_top_tab_context_menu_label">关闭全部</span>
            </button>
          )}
        </div>

        {extraTabActions && extraTabActions.length > 0 && (
          <>
            <div className="portal_top_tab_context_menu_divider" role="separator" />
            <div className="portal_top_tab_context_menu_group">
              {extraTabActions.map((action) => (
                <button
                  key={action.key}
                  type="button"
                  className="portal_top_tab_context_menu_item"
                  aria-label={
                    action.ariaLabel
                    ?? (typeof action.label === 'string' ? action.label : action.key)
                  }
                  disabled={action.disabled}
                  onClick={() => runAction(action.onClick)}
                >
                  {action.icon && (
                    <span className="portal_top_tab_context_menu_icon" aria-hidden="true">
                      {action.icon}
                    </span>
                  )}
                  <span className="portal_top_tab_context_menu_label">{action.label}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>,
      document.body,
    );
  };

  return (
    <>
      <div
        className={cx(hashId, 'portal_top_tab_bar')}
        ref={scrollRef}
        onMouseDown={handleMouseDown}
        onClickCapture={handleClickCapture}
        onWheel={handleWheel}
      >
        <div className="portal_top_tab_bar_inner">
          {tabs.map((tab, index) => {
            const isActive = tab.key === activeKey;
            const closable = isTabClosable(tab);
            const titleText =
              tab.titleText ?? (typeof tab.label === 'string' ? tab.label : undefined);

            return (
              <React.Fragment key={tab.key}>
                {index > 0 && <div className="portal_top_tab_bar_divider" />}
                <div
                  className={`portal_top_tab_bar_item${isActive ? ' portal_top_tab_bar_item_active' : ''}`}
                  onClick={() => onClick(tab.key)}
                  onContextMenu={(event) => handleTabContextMenu(event, tab)}
                  title={titleText}
                >
                  {tab.icon && <span className="portal_top_tab_bar_icon">{tab.icon}</span>}
                  <span className="portal_top_tab_bar_label">{tab.label}</span>
                  {closable && (
                    <CloseOutlined
                      className="portal_top_tab_bar_close"
                      onClick={(event) => {
                        event.stopPropagation();
                        onClose(tab.key);
                      }}
                    />
                  )}
                </div>
              </React.Fragment>
            );
          })}
        </div>
      </div>
      {renderContextMenu()}
    </>
  );
};

export default TopTabBar;
