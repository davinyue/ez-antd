import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Menu } from 'antd';
import type { MenuProps } from 'antd';
import type { PortalMenuItem, PortalMenuPermissionChecker, PortalTheme } from '../types';
import {
  buildMenuIndex,
  getParentMenuIds,
  isMenuVisibleInNav,
  normalizeMenuType,
  renderPortalIcon,
} from '../utils';
import { useSiderMenuStyle } from './SiderMenu.styles';

const VISIBLE_EDGE_PADDING = 16;
const SUBMENU_EXPAND_FALLBACK_MS = 650;
const SUBMENU_LISTEN_WINDOW_MS = 1200;

/**
 * 收起态悬浮子菜单定位配置：开启 shiftY 纵向平移，防止长子菜单撑破 100vh 视口触发整页滚动
 */
const SUBMENU_BUILTIN_PLACEMENTS: MenuProps['builtinPlacements'] = {
  rightTop: {
    points: ['tl', 'tr'],
    overflow: { adjustX: 1, adjustY: 1, shiftY: true },
  },
  rightBottom: {
    points: ['bl', 'br'],
    overflow: { adjustX: 1, adjustY: 1, shiftY: true },
  },
  leftTop: {
    points: ['tr', 'tl'],
    overflow: { adjustX: 1, adjustY: 1, shiftY: true },
  },
  leftBottom: {
    points: ['br', 'bl'],
    overflow: { adjustX: 1, adjustY: 1, shiftY: true },
  },
};

/**
 * 向上查找最近的纵向可滚动祖先容器（不穿透至 body/html，避免劫持外层页面滚动）
 */
function findScrollableAncestor(element: HTMLElement | null): HTMLElement | null {
  let current = element?.parentElement ?? null;
  while (current && current !== document.body && current !== document.documentElement) {
    const { overflowY } = window.getComputedStyle(current);
    if (overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay') {
      return current;
    }
    current = current.parentElement;
  }
  return null;
}

/**
 * 判断系统是否开启减少动态效果偏好
 */
function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

interface ScrollMenuResult {
  positioned: boolean;
  targetScrollTop: number | null;
}

/**
 * 将当前选中的菜单项滚入侧栏纵向滚动容器的可视区
 *
 * @param wrapper 菜单包裹容器
 * @param collapsed 侧栏是否处于收起状态
 * @param behavior 滚动行为（首屏即时定位或后续平滑滚动）
 * @param lastScrolledTarget 本次定位周期内最近一次已发出的目标 scrollTop，避免平滑滚动中途重复触发
 * @returns 定位状态与本次滚动目标位置
 */
function scrollSelectedMenuIntoView(
  wrapper: HTMLElement | null,
  collapsed: boolean,
  behavior: ScrollBehavior,
  lastScrolledTarget: number | null,
  antPrefixCls: string
): ScrollMenuResult {
  if (!wrapper) {
    return { positioned: false, targetScrollTop: lastScrolledTarget };
  }

  const selector = collapsed
    ? `.${antPrefixCls}-menu-item-selected, .${antPrefixCls}-menu-submenu-selected > .${antPrefixCls}-menu-submenu-title`
    : `.${antPrefixCls}-menu-item-selected`;
  const selectedEl = wrapper.querySelector<HTMLElement>(selector);
  if (!selectedEl) {
    return { positioned: false, targetScrollTop: lastScrolledTarget };
  }

  const scrollContainer = findScrollableAncestor(wrapper);
  if (!scrollContainer) {
    return { positioned: false, targetScrollTop: lastScrolledTarget };
  }

  const containerRect = scrollContainer.getBoundingClientRect();
  const itemRect = selectedEl.getBoundingClientRect();
  if (containerRect.height <= 0 || itemRect.height <= 0) {
    return { positioned: false, targetScrollTop: lastScrolledTarget };
  }

  const maxScrollTop = Math.max(0, scrollContainer.scrollHeight - scrollContainer.clientHeight);
  const effectivePadding = Math.min(
    VISIBLE_EDGE_PADDING,
    Math.max(0, (containerRect.height - itemRect.height) / 4)
  );
  const isFullyVisible =
    itemRect.top >= containerRect.top + effectivePadding
    && itemRect.bottom <= containerRect.bottom - effectivePadding;

  if (isFullyVisible || maxScrollTop <= 0) {
    return { positioned: true, targetScrollTop: lastScrolledTarget };
  }

  const itemOffsetTop = itemRect.top - containerRect.top + scrollContainer.scrollTop;
  const centeredTop = itemOffsetTop - (scrollContainer.clientHeight - itemRect.height) / 2;
  const nextScrollTop = Math.min(Math.max(0, centeredTop), maxScrollTop);

  if (
    Math.abs(nextScrollTop - scrollContainer.scrollTop) < 1
    || (lastScrolledTarget !== null && Math.abs(nextScrollTop - lastScrolledTarget) < 1)
  ) {
    return { positioned: true, targetScrollTop: lastScrolledTarget };
  }

  const effectiveBehavior: ScrollBehavior =
    behavior === 'smooth' && !prefersReducedMotion() ? 'smooth' : 'auto';

  if (typeof scrollContainer.scrollTo === 'function') {
    scrollContainer.scrollTo({ top: nextScrollTop, behavior: effectiveBehavior });
  } else {
    scrollContainer.scrollTop = nextScrollTop;
  }

  return { positioned: true, targetScrollTop: nextScrollTop };
}

/**
 * 门户侧边栏导航菜单属性
 */
export interface PortalSiderMenuProps {
  /** 菜单树数据 */
  menus: PortalMenuItem[];
  /** 当前选中菜单 ID */
  currentMenuId?: string;
  /** 菜单主题，默认 'dark' */
  theme?: PortalTheme;
  /** 点击菜单回调 */
  onClickMenu?: (menu: PortalMenuItem, menuParam?: string) => void;
  /** 侧边栏是否处于收起状态 */
  collapsed?: boolean;
  /** 自定义菜单权限校验函数 */
  checkMenuPermission?: PortalMenuPermissionChecker;
}

type AntdMenuItem = NonNullable<MenuProps['items']>[number];

/**
 * 递归构建 Ant Design Menu items
 */
function constructMenuItems(
  menuList: PortalMenuItem[],
  checkPermission?: PortalMenuPermissionChecker
): MenuProps['items'] {
  if (!menuList || menuList.length === 0) {
    return [];
  }

  const items: AntdMenuItem[] = [];

  for (const menu of menuList) {
    if (!menu || !menu.id) {
      continue;
    }
    if (checkPermission && !checkPermission(menu)) {
      continue;
    }
    if (!isMenuVisibleInNav(menu)) {
      continue;
    }

    const iconNode = renderPortalIcon(menu.icon);

    if (menu.children && menu.children.length > 0) {
      const childItems = constructMenuItems(menu.children, checkPermission);
      if (!childItems || childItems.length === 0) {
        continue;
      }
      items.push({
        key: menu.id,
        label: menu.title,
        icon: iconNode,
        children: childItems,
      });
      continue;
    }

    const normalizedType = normalizeMenuType(menu.type);
    if (normalizedType === 'group' || normalizedType === 'business') {
      continue;
    }

    items.push({
      key: menu.id,
      label: menu.title,
      icon: iconNode,
    });
  }

  return items;
}

/**
 * 门户侧边栏导航菜单组件
 */
const SiderMenu: React.FC<PortalSiderMenuProps> = ({
  menus,
  currentMenuId,
  theme = 'dark',
  onClickMenu,
  collapsed = false,
  checkMenuPermission,
}) => {
  const { hashId, cx, antPrefixCls } = useSiderMenuStyle();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const hasAutoScrolledRef = useRef(false);
  const [prevMenus, setPrevMenus] = useState<PortalMenuItem[]>(menus);
  const [prevCurrentMenuId, setPrevCurrentMenuId] = useState<string | undefined>(currentMenuId);
  const [prevCollapsed, setPrevCollapsed] = useState<boolean>(collapsed);
  const [userOpenKeys, setUserOpenKeys] = useState<string[] | undefined>(undefined);

  // 菜单树、当前激活菜单或侧栏折叠状态变化时重置手动展开记录，恢复展开态后自动展开激活菜单的父级链
  if (prevMenus !== menus || prevCurrentMenuId !== currentMenuId || prevCollapsed !== collapsed) {
    if (prevMenus !== menus) {
      setPrevMenus(menus);
    }
    if (prevCurrentMenuId !== currentMenuId) {
      setPrevCurrentMenuId(currentMenuId);
    }
    if (prevCollapsed !== collapsed) {
      setPrevCollapsed(collapsed);
    }
    if (userOpenKeys !== undefined) {
      setUserOpenKeys(undefined);
    }
  }

  const menuIndex = useMemo(() => buildMenuIndex(menus), [menus]);

  const menuItems = useMemo(
    () => constructMenuItems(menus, checkMenuPermission),
    [menus, checkMenuPermission]
  );

  const autoOpenKeys = useMemo(
    () => (currentMenuId ? getParentMenuIds(currentMenuId, menuIndex) : []),
    [currentMenuId, menuIndex]
  );

  const selectedKeys = useMemo(
    () => (currentMenuId ? [currentMenuId] : []),
    [currentMenuId]
  );

  const handleMenuClick: MenuProps['onClick'] = (info) => {
    const menu = menuIndex.menuMap.get(info.key);
    if (!menu) {
      return;
    }
    onClickMenu?.(menu, menu.menuParam);
  };

  const handleOpenChange: MenuProps['onOpenChange'] = (keys) => {
    if (collapsed) {
      return;
    }
    setUserOpenKeys(keys);
  };

  const menuClassName =
    theme === 'dark'
      ? 'portal_sider_menu portal_sider_menu_dark'
      : 'portal_sider_menu portal_sider_menu_light';

  const menuClassNames = useMemo<MenuProps['classNames']>(
    () => ({
      popup: {
        root: cx(
          hashId,
          'portal_sider_menu_popup',
          theme === 'dark' ? 'portal_sider_menu_popup_dark' : 'portal_sider_menu_popup_light'
        ),
      },
    }),
    [cx, hashId, theme]
  );

  // 当前选中菜单初始化、切换或侧栏展开时，自动将不可见的选中菜单滚入可视区
  useEffect(() => {
    if (!currentMenuId) {
      return undefined;
    }

    const wrapper = wrapperRef.current;
    if (!wrapper) {
      return undefined;
    }

    const scrollContainer = findScrollableAncestor(wrapper);
    const behavior: ScrollBehavior = hasAutoScrolledRef.current ? 'smooth' : 'auto';
    let cancelled = false;
    let lastScrolledTarget: number | null = null;
    let rafId = 0;
    let transitionRafId = 0;
    let fallbackTimer: ReturnType<typeof setTimeout> | undefined;
    let windowEndTimer: ReturnType<typeof setTimeout> | undefined;

    const runScroll = (force = false) => {
      if (cancelled) {
        return;
      }
      // 子菜单折叠/展开动画进行中时 scrollHeight 尚未稳定，待动画结束后再精准滚入
      if (!force && wrapper.querySelector(`.${antPrefixCls}-motion-collapse`)) {
        return;
      }
      const result = scrollSelectedMenuIntoView(
        wrapper,
        collapsed,
        behavior,
        lastScrolledTarget,
        antPrefixCls
      );
      lastScrolledTarget = result.targetScrollTop;
      if (result.positioned) {
        hasAutoScrolledRef.current = true;
      }
    };

    const stopListening = () => {
      cancelled = true;
      if (rafId && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (transitionRafId && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(transitionRafId);
        transitionRafId = 0;
      }
      if (fallbackTimer !== undefined) {
        clearTimeout(fallbackTimer);
        fallbackTimer = undefined;
      }
      if (windowEndTimer !== undefined) {
        clearTimeout(windowEndTimer);
        windowEndTimer = undefined;
      }
      wrapper.removeEventListener('transitionend', handleTransitionEnd);
      if (scrollContainer) {
        scrollContainer.removeEventListener('wheel', stopListening);
        scrollContainer.removeEventListener('touchmove', stopListening);
        scrollContainer.removeEventListener('pointerdown', stopListening);
      }
    };

    const handleTransitionEnd = (event: TransitionEvent) => {
      if (event.propertyName === 'height') {
        if (transitionRafId && typeof cancelAnimationFrame === 'function') {
          cancelAnimationFrame(transitionRafId);
        }
        if (typeof requestAnimationFrame === 'function') {
          transitionRafId = requestAnimationFrame(() => runScroll(true));
        } else {
          runScroll(true);
        }
      }
    };

    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(() => runScroll(false));
    } else {
      runScroll(false);
    }

    wrapper.addEventListener('transitionend', handleTransitionEnd);
    if (scrollContainer) {
      scrollContainer.addEventListener('wheel', stopListening, { passive: true });
      scrollContainer.addEventListener('touchmove', stopListening, { passive: true });
      scrollContainer.addEventListener('pointerdown', stopListening, { passive: true });
    }

    fallbackTimer = setTimeout(() => runScroll(true), SUBMENU_EXPAND_FALLBACK_MS);
    windowEndTimer = setTimeout(stopListening, SUBMENU_LISTEN_WINDOW_MS);

    return stopListening;
  }, [antPrefixCls, currentMenuId, menus, collapsed]);

  return (
    <div
      ref={wrapperRef}
      className={cx(
        hashId,
        'portal_sider_menu_wrapper',
        collapsed && 'portal_sider_menu_collapsed'
      )}
    >
      <Menu
        theme={theme}
        className={menuClassName}
        classNames={menuClassNames}
        builtinPlacements={SUBMENU_BUILTIN_PLACEMENTS}
        mode="inline"
        inlineIndent={12}
        onClick={handleMenuClick}
        onOpenChange={handleOpenChange}
        selectedKeys={selectedKeys}
        openKeys={collapsed ? undefined : (userOpenKeys ?? autoOpenKeys)}
        items={menuItems}
      />
    </div>
  );
};

export default SiderMenu;
