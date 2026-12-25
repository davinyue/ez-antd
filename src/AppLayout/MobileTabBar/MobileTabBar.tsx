import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { UpOutlined } from '@ant-design/icons';
import { useConfig } from '../../ConfigProvider';
import type { MenuDef } from '../SiderMenu';
import {
  createMenuPermissionChecker,
  filterVisibleMenus,
  findActiveMenuChain,
  getMenuStableKey,
  hasVisibleChildren,
} from '../menuUtils';
import MobileSubMenuSheet from './MobileSubMenuSheet';
import { useMobileTabBarStyle } from './MobileTabBar.styles';

/** 鼠标左键拖拽判定阈值（px） */
const MOUSE_DRAG_THRESHOLD = 5;
/** 触摸后忽略合成鼠标事件的时间窗口（ms） */
const TOUCH_GUARD_WINDOW_MS = 500;
/** 横向滚动溢出判定容差（px，兼容 DPI 子像素误差） */
const SCROLL_OVERFLOW_TOLERANCE = 2;

/**
 * 移动端底部横向滑动导航栏属性接口
 */
export interface MobileTabBarProp {
  /** 菜单配置数组 */
  menus: Array<MenuDef>;
  /** 点击叶子菜单回调 */
  onClickMenu?: (menu: MenuDef) => void;
}

/**
 * 移动端底部横向滑动导航栏组件
 * - 支持多一级菜单横向滑动及少项均分布局
 * - 支持左右可滚边缘渐隐提示
 * - 页面刷新或路由变更后自动确保当前激活一级菜单滚动至可视区
 * - 点击有子菜单的一级项弹出多级子菜单上拉面板而不直接跳转
 */
const MobileTabBar: React.FC<MobileTabBarProp> = ({
  menus = [],
  onClickMenu,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { hasPermission, hasRole } = useConfig();
  const { hashId, cx } = useMobileTabBarStyle();

  const locationKey = `${location.pathname}${location.search}`;
  const [prevLocationKey, setPrevLocationKey] = useState(locationKey);
  const [openParentKey, setOpenParentKey] = useState<string | null>(null);
  if (prevLocationKey !== locationKey) {
    setPrevLocationKey(locationKey);
    if (openParentKey !== null) {
      setOpenParentKey(null);
    }
  }

  const [showLeftFade, setShowLeftFade] = useState(false);
  const [showRightFade, setShowRightFade] = useState(false);
  const [isScrollable, setIsScrollable] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const tabButtonRefs = useRef<Map<string, HTMLButtonElement | null>>(new Map());
  const hasInitialScrolledRef = useRef(false);
  const lastMetricsRef = useRef<{ clientWidth: number; scrollWidth: number } | null>(null);
  const lastTouchTimeRef = useRef(0);
  const dragStateRef = useRef({
    isMouseDown: false,
    isDragging: false,
    startX: 0,
    startScrollLeft: 0,
  });
  const suppressClickRef = useRef(false);
  const suppressClickTimerRef = useRef<number | null>(null);
  const cleanupDragListenersRef = useRef<(() => void) | null>(null);

  const checkMenuPermission = useMemo(
    () => createMenuPermissionChecker(hasPermission, hasRole),
    [hasPermission, hasRole],
  );

  // 过滤可见菜单树
  const visibleMenus = useMemo(
    () => filterVisibleMenus(menus, checkMenuPermission),
    [menus, checkMenuPermission],
  );

  // 稳定的一级菜单 Key 签名，避免父组件重渲染传入新引用时误触发横向定位
  const visibleTopMenuSignature = useMemo(
    () => visibleMenus.map((menu, index) => getMenuStableKey(menu, `tab-${index}`)).join('|'),
    [visibleMenus],
  );

  // 计算激活菜单链路与层级信息
  const activeChain = useMemo(
    () => findActiveMenuChain(visibleMenus, location.pathname),
    [visibleMenus, location.pathname],
  );

  const activeTopMenu = activeChain[0];
  const activeLeafMenu = activeChain.length > 0 ? activeChain[activeChain.length - 1] : undefined;

  const activeTopKey = useMemo(() => {
    if (!activeTopMenu) {
      return undefined;
    }
    const index = visibleMenus.indexOf(activeTopMenu);
    return getMenuStableKey(activeTopMenu, `tab-${index >= 0 ? index : 0}`);
  }, [activeTopMenu, visibleMenus]);

  const activeAncestors = useMemo(
    () => activeChain.slice(0, -1),
    [activeChain],
  );

  const activeAncestorIds = useMemo(
    () =>
      activeAncestors
        .map((item) => item.id)
        .filter((id): id is string => Boolean(id)),
    [activeAncestors],
  );

  const activeTopKeyRef = useRef<string | undefined>(activeTopKey);
  const openParentKeyRef = useRef<string | null>(openParentKey);

  useEffect(() => {
    activeTopKeyRef.current = activeTopKey;
    openParentKeyRef.current = openParentKey;
  }, [activeTopKey, openParentKey]);

  // 实时从可见菜单中查找当前展开的一级父菜单
  const openParentMenu = useMemo(() => {
    if (!openParentKey) {
      return null;
    }
    const found = visibleMenus.find(
      (menu, index) => getMenuStableKey(menu, `tab-${index}`) === openParentKey,
    );
    if (!found || !hasVisibleChildren(found)) {
      return null;
    }
    return found;
  }, [visibleMenus, openParentKey]);

  // 更新左右滚动渐隐提示状态与可滚标志
  const updateScrollFades = useCallback(() => {
    const container = scrollContainerRef.current;
    if (!container) {
      setShowLeftFade(false);
      setShowRightFade(false);
      setIsScrollable(false);
      return;
    }
    const maxScrollLeft = container.scrollWidth - container.clientWidth;
    setIsScrollable(maxScrollLeft > SCROLL_OVERFLOW_TOLERANCE);
    setShowLeftFade(container.scrollLeft > SCROLL_OVERFLOW_TOLERANCE);
    setShowRightFade(
      maxScrollLeft > SCROLL_OVERFLOW_TOLERANCE &&
        container.scrollLeft < maxScrollLeft - SCROLL_OVERFLOW_TOLERANCE,
    );
  }, []);

  /**
   * 将指定 Key 的一级菜单按钮滚动到可视范围居中位置
   * @param tabKey 目标一级菜单 Key
   * @param behavior 滚动行为（首次瞬时定位或平滑滚动）
   * @returns 是否实际定位并执行了滚动
   */
  const scrollTabIntoView = useCallback(
    (tabKey: string | undefined, behavior: ScrollBehavior): boolean => {
      if (!tabKey) {
        return false;
      }
      const activeEl = tabButtonRefs.current.get(tabKey) ?? null;
      const container = scrollContainerRef.current;
      if (!activeEl || !container || container.clientWidth === 0) {
        return false;
      }

      if (container.scrollWidth <= container.clientWidth) {
        if (container.scrollLeft !== 0) {
          container.scrollLeft = 0;
        }
        return true;
      }

      const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth);
      const targetLeft = Math.max(
        0,
        Math.min(
          activeEl.offsetLeft - (container.clientWidth - activeEl.clientWidth) / 2,
          maxScroll,
        ),
      );
      if (typeof container.scrollTo === 'function') {
        container.scrollTo({ left: targetLeft, behavior });
      } else {
        container.scrollLeft = targetLeft;
      }
      return true;
    },
    [],
  );

  const hasVisibleMenus = visibleMenus.length > 0;
  if (!hasVisibleMenus && isDragging) {
    setIsDragging(false);
  }

  // 挂载及激活项/一级菜单集合变化时自动将激活一级菜单滚动到可视范围
  useEffect(() => {
    const isFirstScroll = !hasInitialScrolledRef.current;
    const behavior: ScrollBehavior = isFirstScroll ? 'auto' : 'smooth';
    const didScroll = scrollTabIntoView(activeTopKey, behavior);
    if (didScroll) {
      hasInitialScrolledRef.current = true;
    }
    updateScrollFades();

    let rafId: number | undefined;
    if (
      isFirstScroll &&
      typeof window !== 'undefined' &&
      typeof window.requestAnimationFrame === 'function'
    ) {
      rafId = window.requestAnimationFrame(() => {
        const didRafScroll = scrollTabIntoView(activeTopKey, 'auto');
        if (didRafScroll) {
          hasInitialScrolledRef.current = true;
        }
        updateScrollFades();
      });
    }

    return () => {
      if (
        rafId !== undefined &&
        typeof window.cancelAnimationFrame === 'function'
      ) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [activeTopKey, visibleTopMenuSignature, scrollTabIntoView, updateScrollFades]);

  // 监听滚动容器尺寸与窗口缩放，及时校正渐隐提示与激活项可见性
  useEffect(() => {
    if (!hasVisibleMenus) {
      lastMetricsRef.current = null;
      return undefined;
    }
    const container = scrollContainerRef.current;
    if (!container) {
      return undefined;
    }

    lastMetricsRef.current = {
      clientWidth: container.clientWidth,
      scrollWidth: container.scrollWidth,
    };

    const handleResize = () => {
      const currentClientWidth = container.clientWidth;
      const currentScrollWidth = container.scrollWidth;
      if (currentClientWidth <= 0) {
        return;
      }
      const prevMetrics = lastMetricsRef.current;
      if (
        prevMetrics &&
        prevMetrics.clientWidth === currentClientWidth &&
        prevMetrics.scrollWidth === currentScrollWidth
      ) {
        return;
      }
      lastMetricsRef.current = {
        clientWidth: currentClientWidth,
        scrollWidth: currentScrollWidth,
      };
      updateScrollFades();
      const targetKey = openParentKeyRef.current ?? activeTopKeyRef.current;
      if (scrollTabIntoView(targetKey, 'auto')) {
        hasInitialScrolledRef.current = true;
      }
    };

    let resizeObserver: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(container);
    }

    window.addEventListener('resize', handleResize);
    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleResize);
    };
  }, [hasVisibleMenus, scrollTabIntoView, updateScrollFades]);

  // 统一清理拖拽全局监听、定时器和状态
  const resetDragSession = useCallback(() => {
    cleanupDragListenersRef.current?.();
    cleanupDragListenersRef.current = null;
    if (suppressClickTimerRef.current !== null) {
      window.clearTimeout(suppressClickTimerRef.current);
      suppressClickTimerRef.current = null;
    }
    dragStateRef.current = {
      isMouseDown: false,
      isDragging: false,
      startX: 0,
      startScrollLeft: 0,
    };
    suppressClickRef.current = false;
    setIsDragging(false);
  }, []);

  // 鼠标滚轮转横向滚动（纵向滚轮转换为容器水平滚动）
  useEffect(() => {
    if (!hasVisibleMenus) {
      return undefined;
    }
    const container = scrollContainerRef.current;
    if (!container) {
      return undefined;
    }

    const handleWheel = (event: WheelEvent) => {
      if (event.ctrlKey) {
        return;
      }
      const maxScrollLeft = container.scrollWidth - container.clientWidth;
      if (maxScrollLeft <= SCROLL_OVERFLOW_TOLERANCE) {
        return;
      }
      if (event.deltaY === 0 || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) {
        return;
      }
      let delta = event.deltaY;
      if (event.deltaMode === 1) {
        delta = event.deltaY * 32;
      } else if (event.deltaMode === 2) {
        delta = event.deltaY * container.clientWidth;
      }
      event.preventDefault();
      container.scrollLeft = Math.max(
        0,
        Math.min(container.scrollLeft + delta, maxScrollLeft),
      );
      updateScrollFades();
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      container.removeEventListener('wheel', handleWheel);
    };
  }, [hasVisibleMenus, updateScrollFades]);

  // 菜单为空或组件卸载时兜底清理残留的拖拽状态与全局监听
  useEffect(() => {
    if (!hasVisibleMenus) {
      cleanupDragListenersRef.current?.();
      cleanupDragListenersRef.current = null;
      if (suppressClickTimerRef.current !== null) {
        window.clearTimeout(suppressClickTimerRef.current);
        suppressClickTimerRef.current = null;
      }
      dragStateRef.current = {
        isMouseDown: false,
        isDragging: false,
        startX: 0,
        startScrollLeft: 0,
      };
      suppressClickRef.current = false;
    }
    return () => {
      resetDragSession();
    };
  }, [hasVisibleMenus, resetDragSession]);

  const markTouchInteraction = useCallback(() => {
    lastTouchTimeRef.current = Date.now();
  }, []);

  const handleMouseDown = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (
        dragStateRef.current.isMouseDown ||
        dragStateRef.current.isDragging ||
        cleanupDragListenersRef.current
      ) {
        resetDragSession();
      }

      const container = scrollContainerRef.current;
      if (!container) {
        return;
      }
      const maxScrollLeft = container.scrollWidth - container.clientWidth;
      if (
        event.button !== 0 ||
        Date.now() - lastTouchTimeRef.current <= TOUCH_GUARD_WINDOW_MS ||
        maxScrollLeft <= SCROLL_OVERFLOW_TOLERANCE
      ) {
        return;
      }

      dragStateRef.current = {
        isMouseDown: true,
        isDragging: false,
        startX: event.clientX,
        startScrollLeft: container.scrollLeft,
      };

      const finishDrag = () => {
        cleanupDragListenersRef.current?.();
        cleanupDragListenersRef.current = null;

        const wasDragging = dragStateRef.current.isDragging;
        dragStateRef.current = {
          isMouseDown: false,
          isDragging: false,
          startX: 0,
          startScrollLeft: 0,
        };
        setIsDragging(false);

        if (wasDragging) {
          suppressClickRef.current = true;
          if (suppressClickTimerRef.current !== null) {
            window.clearTimeout(suppressClickTimerRef.current);
          }
          suppressClickTimerRef.current = window.setTimeout(() => {
            suppressClickRef.current = false;
            suppressClickTimerRef.current = null;
          }, 0);
        }
      };

      const handleMouseMove = (moveEvent: MouseEvent) => {
        if (!dragStateRef.current.isMouseDown) {
          return;
        }
        if (typeof moveEvent.buttons === 'number' && (moveEvent.buttons & 1) === 0) {
          finishDrag();
          return;
        }
        const deltaX = moveEvent.clientX - dragStateRef.current.startX;
        if (
          !dragStateRef.current.isDragging &&
          Math.abs(deltaX) >= MOUSE_DRAG_THRESHOLD
        ) {
          dragStateRef.current.isDragging = true;
          setIsDragging(true);
        }

        if (dragStateRef.current.isDragging) {
          moveEvent.preventDefault();
          const currentMaxScroll = Math.max(0, container.scrollWidth - container.clientWidth);
          container.scrollLeft = Math.max(
            0,
            Math.min(dragStateRef.current.startScrollLeft - deltaX, currentMaxScroll),
          );
          updateScrollFades();
        }
      };

      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', finishDrag);
      window.addEventListener('blur', finishDrag);

      cleanupDragListenersRef.current = () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', finishDrag);
        window.removeEventListener('blur', finishDrag);
      };
    },
    [resetDragSession, updateScrollFades],
  );

  const handleClickCapture = useCallback((event: React.MouseEvent<HTMLDivElement>) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      if (suppressClickTimerRef.current !== null) {
        window.clearTimeout(suppressClickTimerRef.current);
        suppressClickTimerRef.current = null;
      }
      event.preventDefault();
      event.stopPropagation();
    }
  }, []);

  const handleCloseSheet = useCallback(() => {
    setOpenParentKey(null);
  }, []);

  const handleSelectLeaf = useCallback(
    (menu: MenuDef) => {
      setOpenParentKey(null);
      onClickMenu?.(menu);
      navigate(menu.path);
    },
    [navigate, onClickMenu],
  );

  if (visibleMenus.length === 0) {
    return null;
  }

  const isSpreadLayout = visibleMenus.length <= 5;
  const scrollClassNames = [
    'app_mobile_tab_bar__scroll',
    isScrollable ? 'app_mobile_tab_bar__scroll--scrollable' : '',
    isDragging ? 'app_mobile_tab_bar__scroll--dragging' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={cx(hashId, 'app_mobile_tab_bar')}>
      {openParentMenu && openParentKey && (
        <MobileSubMenuSheet
          key={openParentKey}
          parentMenu={openParentMenu}
          activeLeafMenu={activeLeafMenu}
          activeAncestors={activeAncestors}
          activeLeafId={activeLeafMenu?.id}
          activeAncestorIds={activeAncestorIds}
          onClose={handleCloseSheet}
          onSelectLeaf={handleSelectLeaf}
        />
      )}

      <nav className='app_mobile_tab_bar__nav' aria-label='移动端主导航'>
        {showLeftFade && (
          <div
            className='app_mobile_tab_bar__fade app_mobile_tab_bar__fade--left'
            aria-hidden='true'
          />
        )}

        <div
          ref={scrollContainerRef}
          className={scrollClassNames}
          onScroll={updateScrollFades}
          onTouchStart={markTouchInteraction}
          onTouchEnd={markTouchInteraction}
          onTouchCancel={markTouchInteraction}
          onMouseDown={handleMouseDown}
          onClickCapture={handleClickCapture}
          onDragStart={(event) => event.preventDefault()}
        >
          {visibleMenus.map((menu, index) => {
            const tabKey = getMenuStableKey(menu, `tab-${index}`);
            const hasChildren = hasVisibleChildren(menu);
            const isActive = activeTopKey === tabKey;
            const isOpen = Boolean(openParentMenu && openParentKey === tabKey);

            const itemClassNames = [
              'app_mobile_tab_bar__item',
              isSpreadLayout ? 'app_mobile_tab_bar__item--spread' : '',
              hasChildren ? 'app_mobile_tab_bar__item--has-children' : '',
              isActive ? 'app_mobile_tab_bar__item--active' : '',
              isOpen ? 'app_mobile_tab_bar__item--open' : '',
            ]
              .filter(Boolean)
              .join(' ');

            return (
              <button
                key={tabKey}
                ref={(el) => {
                  if (el) {
                    tabButtonRefs.current.set(tabKey, el);
                  } else {
                    tabButtonRefs.current.delete(tabKey);
                  }
                }}
                type='button'
                className={itemClassNames}
                aria-current={isActive ? (hasChildren ? 'true' : 'page') : undefined}
                aria-expanded={hasChildren ? isOpen : undefined}
                aria-haspopup={hasChildren ? 'dialog' : undefined}
                onClick={() => {
                  if (hasChildren) {
                    const nextKey = openParentKey === tabKey ? null : tabKey;
                    setOpenParentKey(nextKey);
                    if (nextKey) {
                      scrollTabIntoView(tabKey, 'smooth');
                    }
                    return;
                  }
                  setOpenParentKey(null);
                  onClickMenu?.(menu);
                  navigate(menu.path);
                }}
              >
                {menu.icon && (
                  <span className='app_mobile_tab_bar__icon' aria-hidden='true'>
                    {menu.icon}
                  </span>
                )}
                <span className='app_mobile_tab_bar__label_row'>
                  <span className='app_mobile_tab_bar__label'>{menu.title}</span>
                  {hasChildren && (
                    <span
                      className={`app_mobile_tab_bar__arrow${
                        isOpen ? ' app_mobile_tab_bar__arrow--open' : ''
                      }`}
                      aria-hidden='true'
                    >
                      <UpOutlined />
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {showRightFade && (
          <div
            className='app_mobile_tab_bar__fade app_mobile_tab_bar__fade--right'
            aria-hidden='true'
          />
        )}
      </nav>
    </div>
  );
};

export default MobileTabBar;
