import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Layout, Select, Tabs, Tooltip } from 'antd';
import type { SelectProps } from 'antd';
import { MenuFoldOutlined, MenuUnfoldOutlined } from '@ant-design/icons';
import defaultAppIcon from '../assets/app_icon.png';
import { useConfig } from '../ConfigProvider';
import { useResponsive } from '../Grid';
import { useEzAppFeedback } from '../theme';
import ThemeSwitcher, {
  EZ_THEME_SYNC_STORAGE_KEY,
  useLayoutTheme,
  useLayoutThemeBroadcaster,
} from '../ThemeSwitcher';
import {
  DEFAULT_PORTAL_BORDER_RADIUS_OPTIONS,
  DEFAULT_PORTAL_THEME_COLORS,
  PORTAL_LAYOUT_CONSTANTS,
  PORTAL_THEME,
} from './constants';
import HeaderMenu from './HeaderMenu';
import IframeContainer from './IframeContainer';
import SiderMenu from './SiderMenu';
import TabActionFloat from './TabActionFloat';
import TopTabBar from './TopTabBar';
import type {
  PortalLayoutProps,
  PortalLayoutRef,
  PortalMenuItem,
  PortalOpenTabOptions,
  PortalTabItem,
  PortalTheme,
  PortalThemeConfig,
} from './types';
import {
  appendMenuParamToPath,
  buildMenuIndex,
  buildMenuPath,
  copyTextToClipboard,
  createPortalPermissionChecker,
  filterRestorableTabs,
  findTopMenu,
  hasAccessibleNavigationMenu,
  isMenuOpenable,
  isTabOpenableMenu,
  normalizeOpenType,
  readPersistedTabs,
  removePersistedTabs,
  renderPortalIcon,
  resolveRestoredActiveKey,
  serializeTabs,
  writePersistedTabs,
} from './utils';
import { usePortalLayoutStyle } from './PortalLayout.styles';

const { Header, Sider, Content } = Layout;

type SelectOptionType = NonNullable<SelectProps['options']>;

/**
 * 判断页签是否允许关闭
 */
function checkTabClosable(tab?: PortalTabItem): boolean {
  return Boolean(tab && (tab.isHome ? tab.closable === true : tab.closable !== false));
}

/**
 * 构建默认页签分享链接
 */
function buildDefaultShareLink(tab: PortalTabItem): string {
  if (typeof window === 'undefined') {
    return tab.url || '';
  }
  const url = new URL(window.location.href);
  url.searchParams.set('menuId', tab.key);
  const trimmedParam = tab.menuParam?.trim();
  if (trimmedParam) {
    url.searchParams.set('menuParam', trimmedParam);
  } else {
    url.searchParams.delete('menuParam');
  }
  return url.toString();
}

/**
 * 门户首页内容渲染槽位（避免在 useMemo 内直接向外部 renderHome 传入引用 ref 的方法）
 */
const PortalHomeSlot: React.FC<{
  renderHome?: PortalLayoutProps['renderHome'];
  fallbackContent?: React.ReactNode;
  openMenu: PortalLayoutRef['openMenu'];
  openTab: PortalLayoutRef['openTab'];
  activeSystemId?: string;
  menus: PortalMenuItem[];
}> = ({ renderHome, fallbackContent, openMenu, openTab, activeSystemId, menus }) => {
  if (renderHome) {
    return (
      <>
        {renderHome({
          openMenu,
          openTab,
          activeSystemId,
          menus,
        })}
      </>
    );
  }
  return <>{fallbackContent ?? null}</>;
};

/**
 * 门户自定义页签内容渲染槽位（避免在 useMemo 内直接调用含 ref 闭包辅助器的 renderTabContent）
 */
const PortalTabContentSlot: React.FC<{
  tab: PortalTabItem;
  renderTabContent?: PortalLayoutProps['renderTabContent'];
  iframeTimeoutMs: number;
  onRefreshTab: (key?: string) => void;
  onCloseTab: (key: string) => void;
  onIframeLoad?: PortalLayoutProps['onIframeLoad'];
}> = ({ tab, renderTabContent, iframeTimeoutMs, onRefreshTab, onCloseTab, onIframeLoad }) => {
  const customRendered = renderTabContent?.(tab, {
    refresh: () => onRefreshTab(tab.key),
    close: () => onCloseTab(tab.key),
  });
  if (customRendered !== undefined) {
    return <>{customRendered}</>;
  }
  if (tab.content !== undefined) {
    return <React.Fragment key={tab.refreshVersion ?? 0}>{tab.content}</React.Fragment>;
  }
  return (
    <IframeContainer
      title={tab.titleText || (typeof tab.label === 'string' ? tab.label : tab.key)}
      src={tab.url}
      timeoutMs={iframeTimeoutMs}
      reloadToken={tab.refreshVersion ? tab.refreshVersion : undefined}
      onLoad={(iframe) => onIframeLoad?.(iframe, tab)}
    />
  );
};

/** PortalLayout 内层渲染属性（已解算完整主题上下文） */
interface PortalLayoutInnerProps extends PortalLayoutProps {
  /** 合并受控、非受控与外部 Token 后的完整主题配置 */
  resolvedThemeConfig: Required<PortalThemeConfig>;
  /** 全局外观实际是否为暗黑态 */
  resolvedDark: boolean;
  /** 当前实际生效的侧边栏明暗风格 */
  effectiveSiderTheme: PortalTheme;
  /** 当前是否存在受控主题属性 */
  hasControlledTheme: boolean;
  /** 当前是否存在已持久化的用户主题偏好 */
  hasPersistedTheme: boolean;
  /** 更新侧边栏明暗风格（兼容旧版 setTheme） */
  onUpdateSiderTheme: (nextTheme: PortalTheme) => void;
  /** 局部更新全功能主题配置 */
  onUpdateThemeConfig: (patch: Partial<PortalThemeConfig>) => void;
  /** 获取最新生效的完整主题配置 */
  onGetThemeConfig: () => Required<PortalThemeConfig>;
  /** 恢复默认全功能主题配置 */
  onResetThemeConfig: () => void;
}

/**
 * 门户多页签布局内层渲染体（置于可选内部 Antd ConfigProvider 内，确保样式与反馈始终读取最新主题）
 */
const PortalLayoutInner = forwardRef<PortalLayoutRef, PortalLayoutInnerProps>((props, ref) => {
  const {
    menus = [],
    appName = PORTAL_LAYOUT_CONSTANTS.DEFAULT_APP_NAME,
    appIcon,
    onLogoClick,
    enableSystemSwitch = true,
    activeSystemId,
    defaultActiveSystemId,
    onSystemChange,
    siderExtra,
    siderFooter,
    headerLeftExtra,
    headerRightRender,
    showThemeSwitch = true,
    themeColorPresets = DEFAULT_PORTAL_THEME_COLORS,
    themeRadiusOptions = DEFAULT_PORTAL_BORDER_RADIUS_OPTIONS,
    allowCustomPrimaryColor = true,
    themeSwitchTitle = '外观与主题',
    persistTheme = true,
    syncThemeToIframe = true,
    themeStorageKey = EZ_THEME_SYNC_STORAGE_KEY,
    resolvedThemeConfig,
    resolvedDark,
    effectiveSiderTheme,
    hasControlledTheme,
    hasPersistedTheme,
    onUpdateSiderTheme,
    onUpdateThemeConfig,
    onGetThemeConfig,
    onResetThemeConfig,
    collapsed: controlledCollapsed,
    defaultCollapsed,
    onCollapsedChange,
    breakpointWidth = PORTAL_LAYOUT_CONSTANTS.BREAKPOINT_WIDTH,
    mobileBreakpointWidth = PORTAL_LAYOUT_CONSTANTS.MOBILE_BREAKPOINT_WIDTH,
    ready = true,
    homeTab,
    renderHome,
    showHomeTab = true,
    initialMenuId,
    initialMenuParam,
    initialTab,
    persistTabs = false,
    persistenceKey = PORTAL_LAYOUT_CONSTANTS.DEFAULT_PERSISTENCE_KEY,
    restorePersistedTabs = true,
    showTopTabBar = true,
    tabActionPlacement,
    showTabActionFloat = true,
    extraTabActions,
    iframeTimeoutMs = PORTAL_LAYOUT_CONSTANTS.DEFAULT_IFRAME_TIMEOUT_MS,
    appendTimestamp = true,
    resolveMenuUrl,
    renderTabContent,
    getTabShareLink,
    checkMenuPermission,
    onMenuClick,
    onTabChange,
    onTabOpen,
    onTabClose,
    onTabRefresh,
    onTabsChange,
    onIframeLoad,
    onCopyLink,
    className,
    style,
    userInfo,
    fileDownloadUrl,
    userMenuItems,
    onUserMenuClick,
    onLogout,
    showLogout,
    logoutText,
    userGreeting,
    headerExtra,
  } = props;

  const { hasPermission, hasRole } = useConfig();
  const responsive = useResponsive();
  const { hashId, cx } = usePortalLayoutStyle();
  const feedback = useEzAppFeedback();

  const permissionChecker = useMemo(
    () =>
      createPortalPermissionChecker({
        checkMenuPermission,
        hasPermission,
        hasRole,
      }),
    [checkMenuPermission, hasPermission, hasRole]
  );

  const menuIndex = useMemo(() => buildMenuIndex(menus), [menus]);

  const businessOptions = useMemo<SelectOptionType>(() => {
    if (!enableSystemSwitch) {
      return [];
    }
    return menus
      .filter((menu) => hasAccessibleNavigationMenu(menu, permissionChecker, true))
      .map((menu) => ({
        label: menu.title,
        value: menu.id,
      }));
  }, [enableSystemSwitch, menus, permissionChecker]);

  const currentTheme: PortalTheme = effectiveSiderTheme;

  const viewportWidth = responsive.width;
  const isBroken = viewportWidth < mobileBreakpointWidth;
  const isCompact = isBroken || viewportWidth < breakpointWidth;
  const collapsedWidth = isBroken
    ? PORTAL_LAYOUT_CONSTANTS.COLLAPSED_WIDTH_MOBILE
    : PORTAL_LAYOUT_CONSTANTS.COLLAPSED_WIDTH_PC;

  const [internalCollapsed, setInternalCollapsed] = useState<boolean>(
    () => defaultCollapsed ?? isCompact
  );
  const [prevIsBroken, setPrevIsBroken] = useState(isBroken);
  const [prevIsCompact, setPrevIsCompact] = useState(isCompact);

  if (prevIsBroken !== isBroken || prevIsCompact !== isCompact) {
    setPrevIsBroken(isBroken);
    setPrevIsCompact(isCompact);
    if (controlledCollapsed === undefined) {
      setInternalCollapsed(isCompact);
    }
  }

  const currentCollapsed = controlledCollapsed ?? internalCollapsed;

  const prevResponsiveCompactRef = useRef(isCompact);

  useEffect(() => {
    if (prevResponsiveCompactRef.current === isCompact) {
      return;
    }
    prevResponsiveCompactRef.current = isCompact;
    if (controlledCollapsed === undefined || controlledCollapsed !== isCompact) {
      onCollapsedChange?.(isCompact);
    }
  }, [controlledCollapsed, isCompact, onCollapsedChange]);

  const updateCollapsed = useCallback(
    (nextCollapsed: boolean) => {
      if (controlledCollapsed === undefined) {
        setInternalCollapsed(nextCollapsed);
      }
      onCollapsedChange?.(nextCollapsed);
    },
    [controlledCollapsed, onCollapsedChange]
  );

  const homeTabKey = homeTab?.key ?? PORTAL_LAYOUT_CONSTANTS.DEFAULT_HOME_TAB_KEY;
  const homeTabLabel = homeTab?.label ?? PORTAL_LAYOUT_CONSTANTS.DEFAULT_HOME_TAB_LABEL;
  const homeTabClosable = homeTab?.closable ?? false;

  const createHomeTab = useCallback((): PortalTabItem => {
    const iconNode = renderPortalIcon(homeTab?.icon);
    return {
      key: homeTabKey,
      label: homeTabLabel,
      titleText: typeof homeTabLabel === 'string' ? homeTabLabel : homeTabKey,
      icon: iconNode,
      closable: homeTabClosable,
      isHome: true,
      content: homeTab?.content,
    };
  }, [homeTab?.content, homeTab?.icon, homeTabClosable, homeTabKey, homeTabLabel]);

  const buildTabFromMenu = useCallback(
    (
      menu: PortalMenuItem,
      menuParam?: string,
      options?: {
        closable?: boolean;
        useTimestamp?: boolean;
        refreshVersion?: number;
      }
    ): PortalTabItem => {
      const finalParam = menuParam ?? menu.menuParam;
      const trimmedPath = menu.path?.trim() || '';
      const url = trimmedPath
        ? resolveMenuUrl
          ? resolveMenuUrl(menu, finalParam)
          : buildMenuPath(trimmedPath, finalParam, {
              appendTimestamp: Boolean(options?.useTimestamp && appendTimestamp),
            })
        : undefined;

      return {
        key: menu.id,
        label: menu.title,
        titleText: menu.title,
        icon: renderPortalIcon(menu.icon),
        menu: { ...menu, menuParam: finalParam },
        menuParam: finalParam,
        url,
        closable: options?.closable ?? menu.closable !== false,
        refreshVersion: options?.refreshVersion ?? 0,
      };
    },
    [appendTimestamp, resolveMenuUrl]
  );

  const buildTabFromOptions = useCallback(
    (
      options: PortalOpenTabOptions,
      useTimestamp: boolean,
      refreshVersion: number = 0
    ): PortalTabItem => {
      const key = options.key || options.menu?.id || options.path || '';
      const finalParam = options.menuParam ?? options.menu?.menuParam;
      const rawPath = options.path ?? options.menu?.path;
      const trimmedPath = rawPath?.trim() || '';

      let url: string | undefined;
      if (trimmedPath) {
        if (options.menu && resolveMenuUrl) {
          url = resolveMenuUrl({ ...options.menu, path: trimmedPath }, finalParam);
        } else {
          url = buildMenuPath(trimmedPath, finalParam, {
            appendTimestamp: Boolean(useTimestamp && appendTimestamp),
          });
        }
      }

      const resolvedLabel = options.label ?? options.menu?.title ?? key;
      const titleText =
        options.titleText
        ?? (typeof resolvedLabel === 'string' ? resolvedLabel : key);

      return {
        key,
        label: resolvedLabel,
        titleText,
        icon: renderPortalIcon(options.icon ?? options.menu?.icon),
        menu: options.menu,
        menuParam: finalParam,
        url,
        closable: options.closable ?? options.menu?.closable ?? true,
        content: options.content,
        refreshVersion,
      };
    },
    [appendTimestamp, resolveMenuUrl]
  );

  const computeInitialState = useCallback((): {
    tabs: PortalTabItem[];
    activeTabKey: string;
    systemId?: string;
  } => {
    if (!ready) {
      return {
        tabs: [],
        activeTabKey: '',
        systemId: defaultActiveSystemId,
      };
    }

    const persisted =
      persistTabs && restorePersistedTabs
        ? readPersistedTabs(persistenceKey, homeTabKey)
        : null;
    const restorableTabs = persisted
      ? filterRestorableTabs(persisted.tabs, menus, permissionChecker)
      : [];
    const restoredTabItems = restorableTabs.map((item) =>
      buildTabFromMenu(item.menu, item.menuParam, { useTimestamp: false })
    );

    const mergeIntoRestored = (targetTab: PortalTabItem): PortalTabItem[] => {
      const existingIndex = restoredTabItems.findIndex((item) => item.key === targetTab.key);
      if (existingIndex >= 0) {
        return restoredTabItems.map((item, idx) => (idx === existingIndex ? targetTab : item));
      }
      return [...restoredTabItems, targetTab];
    };

    let nextTabs: PortalTabItem[] = [];
    let nextActiveKey = '';

    const initialMenu = initialMenuId ? menuIndex.menuMap.get(initialMenuId) : undefined;
    if (initialMenu && isTabOpenableMenu(initialMenu, permissionChecker)) {
      const targetTab = buildTabFromMenu(
        initialMenu,
        initialMenuParam ?? initialMenu.menuParam,
        { useTimestamp: false }
      );
      nextTabs = mergeIntoRestored(targetTab);
      nextActiveKey = initialMenu.id;
    } else if (initialTab) {
      const targetTab = buildTabFromOptions(initialTab, false);
      if (targetTab.key) {
        nextTabs = mergeIntoRestored(targetTab);
        nextActiveKey = targetTab.key;
      }
    }

    if (!nextActiveKey) {
      if (restorableTabs.length > 0) {
        nextTabs = restoredTabItems;
        nextActiveKey = resolveRestoredActiveKey(
          restorableTabs,
          persisted?.activeTabKey,
          undefined,
          homeTabKey
        );
      } else if (showHomeTab) {
        nextTabs = [createHomeTab()];
        nextActiveKey = homeTabKey;
      }
    }

    const fallbackSystemId =
      (businessOptions[0]?.value !== undefined ? String(businessOptions[0].value) : undefined)
      ?? menus[0]?.id;
    const derivedSystemId =
      defaultActiveSystemId
      ?? (nextActiveKey ? findTopMenu(nextActiveKey, menuIndex)?.id : undefined)
      ?? fallbackSystemId;

    return {
      tabs: nextTabs,
      activeTabKey: nextActiveKey,
      systemId: derivedSystemId,
    };
  }, [
    buildTabFromMenu,
    buildTabFromOptions,
    businessOptions,
    createHomeTab,
    defaultActiveSystemId,
    homeTabKey,
    initialMenuId,
    initialMenuParam,
    initialTab,
    menuIndex,
    menus,
    permissionChecker,
    persistTabs,
    persistenceKey,
    ready,
    restorePersistedTabs,
    showHomeTab,
  ]);

  const [initialState] = useState(() => computeInitialState());
  const [hasInitialized, setHasInitialized] = useState<boolean>(() => Boolean(ready));
  const [tabs, setTabs] = useState<PortalTabItem[]>(initialState.tabs);
  const [activeTabKey, setActiveTabKey] = useState<string>(initialState.activeTabKey);
  const [internalSystemId, setInternalSystemId] = useState<string | undefined>(
    initialState.systemId
  );

  // 当 ready 由 false 转为 true 时，在渲染阶段完成一次性初始化水合
  if (!hasInitialized && ready) {
    const hydrated = computeInitialState();
    setHasInitialized(true);
    setTabs(hydrated.tabs);
    setActiveTabKey(hydrated.activeTabKey);
    if (activeSystemId === undefined && hydrated.systemId) {
      setInternalSystemId(hydrated.systemId);
    }
  }

  const validInternalSystemId = useMemo(() => {
    if (!enableSystemSwitch || activeSystemId !== undefined || !internalSystemId) {
      return undefined;
    }
    if (businessOptions.length > 0) {
      return businessOptions.some((opt) => String(opt.value) === internalSystemId)
        ? internalSystemId
        : undefined;
    }
    return menuIndex.menuMap.has(internalSystemId) ? internalSystemId : undefined;
  }, [activeSystemId, businessOptions, enableSystemSwitch, internalSystemId, menuIndex.menuMap]);

  const currentSystemId = enableSystemSwitch
    ? (activeSystemId
        ?? validInternalSystemId
        ?? (businessOptions[0]?.value !== undefined ? String(businessOptions[0].value) : undefined)
        ?? menus[0]?.id)
    : undefined;
  const currentSystem = currentSystemId ? menuIndex.menuMap.get(currentSystemId) : undefined;
  const siderMenus = enableSystemSwitch ? (currentSystem?.children || []) : menus;

  const tabsRef = useRef<PortalTabItem[]>(tabs);
  const activeTabKeyRef = useRef<string>(activeTabKey);
  const currentSystemIdRef = useRef<string | undefined>(currentSystemId);

  useLayoutEffect(() => {
    tabsRef.current = tabs;
    activeTabKeyRef.current = activeTabKey;
    currentSystemIdRef.current = currentSystemId;
  }, [tabs, activeTabKey, currentSystemId]);

  const { registerIframe, pruneIframes } = useLayoutThemeBroadcaster({
    enabled: syncThemeToIframe,
    storageKey: themeStorageKey,
    resolvedThemeConfig,
    resolvedDark,
    persistRecord: persistTheme && hasPersistedTheme && !hasControlledTheme,
  });

  // 清理已关闭页签对应的 iframe 与子窗口引用，避免内存泄漏
  useEffect(() => {
    pruneIframes(new Set(tabs.map((item) => item.key)));
  }, [pruneIframes, tabs]);

  const handleInternalIframeLoad = useCallback(
    (iframe: HTMLIFrameElement, tab: PortalTabItem) => {
      registerIframe(tab.key, iframe);
      onIframeLoad?.(iframe, tab);
    },
    [onIframeLoad, registerIframe]
  );

  useEffect(() => {
    if (!persistTabs || !hasInitialized || menus.length === 0) {
      return;
    }
    const persisted = serializeTabs(tabs, activeTabKey, homeTabKey);
    if (persisted.tabs.length === 0) {
      removePersistedTabs(persistenceKey);
      return;
    }
    writePersistedTabs(persistenceKey, persisted);
  }, [activeTabKey, hasInitialized, homeTabKey, menus.length, persistTabs, persistenceKey, tabs]);

  const syncSystemForKey = useCallback(
    (key: string) => {
      if (!enableSystemSwitch) {
        return;
      }
      const topMenu = findTopMenu(key, menuIndex);
      if (topMenu && topMenu.id !== currentSystemIdRef.current) {
        if (activeSystemId === undefined) {
          currentSystemIdRef.current = topMenu.id;
          setInternalSystemId(topMenu.id);
        }
        onSystemChange?.(topMenu.id, topMenu);
      }
    },
    [activeSystemId, enableSystemSwitch, menuIndex, onSystemChange]
  );

  const handleSystemChange = useCallback(
    (systemId: string) => {
      if (systemId === currentSystemIdRef.current) {
        return;
      }
      if (activeSystemId === undefined) {
        currentSystemIdRef.current = systemId;
        setInternalSystemId(systemId);
      }
      const system = menuIndex.menuMap.get(systemId);
      onSystemChange?.(systemId, system);
    },
    [activeSystemId, menuIndex.menuMap, onSystemChange]
  );

  const openMenu = useCallback(
    (menuOrId: string | PortalMenuItem, menuParam?: string): boolean => {
      const menu =
        typeof menuOrId === 'string' ? menuIndex.menuMap.get(menuOrId) : menuOrId;
      if (!isMenuOpenable(menu, permissionChecker)) {
        return false;
      }

      if (isBroken) {
        updateCollapsed(true);
      }

      const finalParam = menuParam ?? menu.menuParam;
      if (normalizeOpenType(menu.openType) === 'window') {
        const targetUrl = resolveMenuUrl
          ? resolveMenuUrl(menu, finalParam)
          : appendMenuParamToPath(menu.path || '', finalParam);
        if (!targetUrl.trim()) {
          return false;
        }
        if (typeof window !== 'undefined') {
          window.open(targetUrl, '_blank', 'noopener,noreferrer');
        }
        onMenuClick?.(menu, finalParam);
        return true;
      }

      const currentTabs = tabsRef.current;
      const previousActiveKey = activeTabKeyRef.current;
      const existingIndex = currentTabs.findIndex((tab) => tab.key === menu.id);
      let nextTabs: PortalTabItem[];
      let targetTab: PortalTabItem;
      let isNewTab = false;
      let tabsChanged = false;

      if (existingIndex >= 0) {
        const existing = currentTabs[existingIndex];
        if (existing.menuParam !== finalParam) {
          targetTab = buildTabFromMenu(menu, finalParam, {
            closable: existing.closable,
            useTimestamp: true,
            refreshVersion: (existing.refreshVersion ?? 0) + 1,
          });
          nextTabs = currentTabs.map((item, idx) => (idx === existingIndex ? targetTab : item));
          tabsChanged = true;
        } else {
          targetTab = existing;
          nextTabs = currentTabs;
        }
      } else {
        isNewTab = true;
        tabsChanged = true;
        targetTab = buildTabFromMenu(menu, finalParam, { useTimestamp: true });
        nextTabs = [...currentTabs, targetTab];
      }

      const activeChanged = previousActiveKey !== menu.id;
      if (tabsChanged) {
        tabsRef.current = nextTabs;
        setTabs(nextTabs);
      }
      if (activeChanged) {
        activeTabKeyRef.current = menu.id;
        setActiveTabKey(menu.id);
      }
      syncSystemForKey(menu.id);

      onMenuClick?.(menu, finalParam);
      if (isNewTab) {
        onTabOpen?.(targetTab);
      }
      if (activeChanged) {
        onTabChange?.(menu.id, targetTab);
      }
      if (tabsChanged) {
        onTabsChange?.(nextTabs, menu.id);
      }
      return true;
    },
    [
      buildTabFromMenu,
      isBroken,
      menuIndex.menuMap,
      onMenuClick,
      onTabChange,
      onTabOpen,
      onTabsChange,
      permissionChecker,
      resolveMenuUrl,
      syncSystemForKey,
      updateCollapsed,
    ]
  );

  const openTab = useCallback(
    (options: PortalOpenTabOptions) => {
      const key = options.key || options.menu?.id || options.path || '';
      if (!key) {
        return;
      }

      const currentTabs = tabsRef.current;
      const previousActiveKey = activeTabKeyRef.current;
      const existingIndex = currentTabs.findIndex((tab) => tab.key === key);
      let nextTabs: PortalTabItem[];
      let targetTab: PortalTabItem;
      let isNewTab = false;

      if (existingIndex >= 0) {
        const existing = currentTabs[existingIndex];
        targetTab = {
          ...buildTabFromOptions(
            { ...options, key },
            true,
            (existing.refreshVersion ?? 0) + 1
          ),
          isHome: existing.isHome,
        };
        nextTabs = currentTabs.map((item, idx) => (idx === existingIndex ? targetTab : item));
      } else {
        isNewTab = true;
        targetTab = buildTabFromOptions({ ...options, key }, true, 0);
        nextTabs = [...currentTabs, targetTab];
      }

      const activeChanged = previousActiveKey !== key;
      tabsRef.current = nextTabs;
      activeTabKeyRef.current = key;
      setTabs(nextTabs);
      setActiveTabKey(key);
      syncSystemForKey(key);

      if (isNewTab) {
        onTabOpen?.(targetTab);
      }
      if (activeChanged) {
        onTabChange?.(key, targetTab);
      }
      onTabsChange?.(nextTabs, key);
    },
    [buildTabFromOptions, onTabChange, onTabOpen, onTabsChange, syncSystemForKey]
  );

  const activateTab = useCallback(
    (key: string) => {
      if (key === activeTabKeyRef.current) {
        return;
      }
      const targetTab = tabsRef.current.find((tab) => tab.key === key);
      if (!targetTab) {
        return;
      }
      activeTabKeyRef.current = key;
      setActiveTabKey(key);
      syncSystemForKey(key);
      onTabChange?.(key, targetTab);
    },
    [onTabChange, syncSystemForKey]
  );

  const closeTab = useCallback(
    (targetKey: string) => {
      const currentTabs = tabsRef.current;
      const currentActiveKey = activeTabKeyRef.current;
      const targetIndex = currentTabs.findIndex((tab) => tab.key === targetKey);
      if (targetIndex === -1) {
        return;
      }
      const targetTab = currentTabs[targetIndex];
      if (!checkTabClosable(targetTab)) {
        return;
      }

      const filtered = currentTabs.filter((tab) => tab.key !== targetKey);
      let nextTabs: PortalTabItem[];
      let nextActiveKey: string;

      if (filtered.length === 0) {
        if (!targetTab.isHome && showHomeTab) {
          nextTabs = [createHomeTab()];
          nextActiveKey = homeTabKey;
        } else {
          nextTabs = [];
          nextActiveKey = '';
        }
      } else {
        nextTabs = filtered;
        if (targetKey === currentActiveKey) {
          const nextIndex = targetIndex >= filtered.length ? filtered.length - 1 : targetIndex;
          nextActiveKey = filtered[nextIndex].key;
        } else {
          nextActiveKey = currentActiveKey;
        }
      }

      const activeChanged = nextActiveKey !== currentActiveKey;
      tabsRef.current = nextTabs;
      activeTabKeyRef.current = nextActiveKey;
      setTabs(nextTabs);
      setActiveTabKey(nextActiveKey);

      if (nextActiveKey) {
        syncSystemForKey(nextActiveKey);
      }

      const nextActiveTab = nextTabs.find((tab) => tab.key === nextActiveKey);
      onTabClose?.(targetKey, nextActiveKey, nextTabs);
      if (activeChanged) {
        onTabChange?.(nextActiveKey, nextActiveTab);
      }
      onTabsChange?.(nextTabs, nextActiveKey);
    },
    [
      createHomeTab,
      homeTabKey,
      onTabChange,
      onTabClose,
      onTabsChange,
      showHomeTab,
      syncSystemForKey,
    ]
  );

  const closeOtherTabs = useCallback(
    (keepKey?: string) => {
      const currentTabs = tabsRef.current;
      const currentActiveKey = activeTabKeyRef.current;
      const targetKey = keepKey ?? currentActiveKey;
      if (!currentTabs.some((tab) => tab.key === targetKey)) {
        return;
      }

      const filtered = currentTabs.filter(
        (tab) => tab.key === targetKey || !checkTabClosable(tab)
      );
      const nextTabs = filtered.length > 0 ? filtered : showHomeTab ? [createHomeTab()] : [];
      const hasTarget = nextTabs.some((tab) => tab.key === targetKey);
      const nextActiveKey = hasTarget ? targetKey : (nextTabs[0]?.key ?? '');

      if (nextTabs.length === currentTabs.length && nextActiveKey === currentActiveKey) {
        return;
      }

      const activeChanged = nextActiveKey !== currentActiveKey;
      tabsRef.current = nextTabs;
      activeTabKeyRef.current = nextActiveKey;
      setTabs(nextTabs);
      setActiveTabKey(nextActiveKey);

      if (nextActiveKey && activeChanged) {
        syncSystemForKey(nextActiveKey);
      }
      const nextActiveTab = nextTabs.find((tab) => tab.key === nextActiveKey);
      if (activeChanged) {
        onTabChange?.(nextActiveKey, nextActiveTab);
      }
      onTabsChange?.(nextTabs, nextActiveKey);
    },
    [createHomeTab, onTabChange, onTabsChange, showHomeTab, syncSystemForKey]
  );

  const closeAllTabs = useCallback(() => {
    const currentTabs = tabsRef.current;
    const currentActiveKey = activeTabKeyRef.current;
    const remaining = currentTabs.filter((tab) => !checkTabClosable(tab));
    const nextTabs = remaining.length > 0 ? remaining : showHomeTab ? [createHomeTab()] : [];
    const nextActiveKey = nextTabs.some((tab) => tab.key === currentActiveKey)
      ? currentActiveKey
      : (nextTabs[0]?.key ?? '');

    if (nextTabs.length === currentTabs.length && nextActiveKey === currentActiveKey) {
      return;
    }

    const activeChanged = nextActiveKey !== currentActiveKey;
    tabsRef.current = nextTabs;
    activeTabKeyRef.current = nextActiveKey;
    setTabs(nextTabs);
    setActiveTabKey(nextActiveKey);

    if (nextActiveKey) {
      syncSystemForKey(nextActiveKey);
    }
    const nextActiveTab = nextTabs.find((tab) => tab.key === nextActiveKey);
    if (activeChanged) {
      onTabChange?.(nextActiveKey, nextActiveTab);
    }
    onTabsChange?.(nextTabs, nextActiveKey);
  }, [createHomeTab, onTabChange, onTabsChange, showHomeTab, syncSystemForKey]);

  const refreshTab = useCallback(
    (targetKey?: string) => {
      const key = targetKey ?? activeTabKeyRef.current;
      const currentTabs = tabsRef.current;
      const targetIndex = currentTabs.findIndex((tab) => tab.key === key);
      if (targetIndex === -1) {
        return;
      }

      const targetTab = currentTabs[targetIndex];
      const nextVersion = (targetTab.refreshVersion ?? 0) + 1;

      const refreshedTab: PortalTabItem = targetTab.menu
        ? {
            ...buildTabFromMenu(targetTab.menu, targetTab.menuParam, {
              closable: targetTab.closable,
              useTimestamp: true,
              refreshVersion: nextVersion,
            }),
            isHome: targetTab.isHome,
            content: targetTab.content,
          }
        : {
            ...targetTab,
            refreshVersion: nextVersion,
          };

      const nextTabs = currentTabs.map((item, idx) => (idx === targetIndex ? refreshedTab : item));
      tabsRef.current = nextTabs;
      setTabs(nextTabs);

      onTabRefresh?.(refreshedTab);
      onTabsChange?.(nextTabs, activeTabKeyRef.current);
    },
    [buildTabFromMenu, onTabRefresh, onTabsChange]
  );

  const copyTabLink = useCallback(
    async (targetKey?: string) => {
      const currentKey = targetKey ?? activeTabKeyRef.current;
      const targetTab = tabsRef.current.find((tab) => tab.key === currentKey);
      if (!targetTab || targetTab.isHome) {
        return;
      }

      const link = getTabShareLink
        ? getTabShareLink(targetTab)
        : buildDefaultShareLink(targetTab);
      const copied = await copyTextToClipboard(link);
      if (onCopyLink) {
        onCopyLink(link, copied, targetTab);
        return;
      }
      if (copied) {
        feedback.message.success('链接已复制');
      } else {
        feedback.message.error('复制失败，请手动复制浏览器地址');
      }
    },
    [feedback.message, getTabShareLink, onCopyLink]
  );

  useImperativeHandle(
    ref,
    () => ({
      openMenu,
      openTab,
      activateTab,
      closeTab,
      closeOtherTabs,
      closeAllTabs,
      refreshTab,
      setActiveSystem: handleSystemChange,
      setCollapsed: updateCollapsed,
      setTheme: onUpdateSiderTheme,
      setThemeConfig: onUpdateThemeConfig,
      getThemeConfig: onGetThemeConfig,
      getTabs: () => tabsRef.current,
      getActiveTabKey: () => activeTabKeyRef.current,
    }),
    [
      activateTab,
      closeAllTabs,
      closeOtherTabs,
      closeTab,
      handleSystemChange,
      onGetThemeConfig,
      onUpdateSiderTheme,
      onUpdateThemeConfig,
      openMenu,
      openTab,
      refreshTab,
      updateCollapsed,
    ]
  );

  const handleSiderMenuClick = useCallback(
    (menu: PortalMenuItem, menuParam?: string) => {
      openMenu(menu, menuParam);
    },
    [openMenu]
  );

  const tabPaneItems = useMemo(
    () =>
      tabs.map((tab) => {
        const children: React.ReactNode = tab.isHome ? (
          <PortalHomeSlot
            key={tab.refreshVersion ?? 0}
            renderHome={renderHome}
            fallbackContent={homeTab?.content}
            openMenu={openMenu}
            openTab={openTab}
            activeSystemId={currentSystemId}
            menus={menus}
          />
        ) : (
          <PortalTabContentSlot
            tab={tab}
            renderTabContent={renderTabContent}
            iframeTimeoutMs={iframeTimeoutMs}
            onRefreshTab={refreshTab}
            onCloseTab={closeTab}
            onIframeLoad={handleInternalIframeLoad}
          />
        );

        return {
          key: tab.key,
          label: tab.label,
          closable: checkTabClosable(tab),
          children,
        };
      }),
    [
      closeTab,
      currentSystemId,
      handleInternalIframeLoad,
      homeTab?.content,
      iframeTimeoutMs,
      menus,
      openMenu,
      openTab,
      refreshTab,
      renderHome,
      renderTabContent,
      tabs,
    ]
  );

  const siderClassName = useMemo(() => {
    if (!currentCollapsed && isBroken) {
      return 'portal_layout_sider_normal portal_layout_sider_open_broken';
    }
    if (currentCollapsed && isBroken) {
      return 'portal_layout_sider_normal portal_layout_sider_collapsed_broken';
    }
    if (!currentCollapsed) {
      return 'portal_layout_sider_normal portal_layout_sider_open';
    }
    return 'portal_layout_sider_normal';
  }, [currentCollapsed, isBroken]);

  const headerClassName = useMemo(() => {
    if (isBroken) {
      return 'portal_layout_container_header_normal portal_layout_container_header_broken';
    }
    if (currentCollapsed) {
      return 'portal_layout_container_header_normal portal_layout_container_header_close';
    }
    return 'portal_layout_container_header_normal portal_layout_container_header_open';
  }, [currentCollapsed, isBroken]);

  const contentContainerClassName =
    collapsedWidth === PORTAL_LAYOUT_CONSTANTS.COLLAPSED_WIDTH_MOBILE && !currentCollapsed
      ? 'portal_layout_container portal_layout_container_drawer_open'
      : 'portal_layout_container';

  const renderedAppIcon = useMemo(() => {
    const altText = typeof appName === 'string' ? appName : 'Portal';
    if (appIcon === null) {
      return null;
    }
    if (appIcon === undefined) {
      return <img src={defaultAppIcon} alt={altText} />;
    }
    if (typeof appIcon === 'string') {
      const trimmed = appIcon.trim();
      return trimmed ? <img src={trimmed} alt={altText} /> : null;
    }
    return appIcon;
  }, [appIcon, appName]);

  const activeTab = useMemo(
    () => tabs.find((tab) => tab.key === activeTabKey),
    [activeTabKey, tabs]
  );
  const canRefreshCurrent = Boolean(activeTab && !activeTab.isHome);
  const canCloseCurrent = checkTabClosable(activeTab);
  const canCloseOthers = tabs.some((tab) => tab.key !== activeTabKey && checkTabClosable(tab));
  const canCloseAll = tabs.some((tab) => checkTabClosable(tab));
  const canCopyLink = Boolean(activeTab && !activeTab.isHome);
  const resolvedTabActionPlacement =
    tabActionPlacement ?? (showTabActionFloat ? 'header' : 'none');

  const currentSystemTitle =
    currentSystem?.title
    || (typeof appName === 'string' ? appName : '')
    || 'Current System';

  const defaultHeaderRight = (
    <HeaderMenu
      userInfo={userInfo}
      fileDownloadUrl={fileDownloadUrl}
      userMenuItems={userMenuItems}
      onUserMenuClick={onUserMenuClick}
      onLogout={onLogout}
      showLogout={showLogout}
      logoutText={logoutText}
      userGreeting={userGreeting}
      headerExtra={headerExtra}
    />
  );

  const rootClassName = cx(
    hashId,
    'portal_layout_box',
    currentTheme === 'light' ? 'portal_layout_theme_light' : 'portal_layout_theme_dark',
    className
  );

  return (
    <div className={rootClassName} style={style}>
      <Layout>
        <Sider
          trigger={null}
          collapsible
          collapsed={currentCollapsed}
          className={siderClassName}
          theme={currentTheme}
          collapsedWidth={collapsedWidth}
        >
          {/* Brand */}
          <div className="portal_layout_logo">
            <div
              className={`portal_layout_brand${onLogoClick ? ' portal_layout_brand_clickable' : ''}`}
              onClick={onLogoClick}
            >
              {renderedAppIcon !== null && (
                <div className="portal_layout_brand_icon">{renderedAppIcon}</div>
              )}
              {!currentCollapsed && appName !== null && appName !== undefined && (
                <div className="portal_layout_logo_txt">{appName}</div>
              )}
            </div>
          </div>

          {/* 顶级业务系统切换器 */}
          {enableSystemSwitch && (
            <div className="portal_layout_system_container">
              <div
                className={`portal_layout_system${
                  currentCollapsed ? ' portal_layout_system_collapsed' : ''
                }`}
              >
                {!currentCollapsed ? (
                  <div className="portal_layout_system_row">
                    {businessOptions.length > 1 ? (
                      <Select
                        variant="borderless"
                        prefix={<span className="portal_layout_system_dot" aria-hidden="true" />}
                        listItemHeight={44}
                        className={
                          currentTheme === 'dark'
                            ? 'portal_layout_system_select portal_layout_system_select_dark'
                            : 'portal_layout_system_select'
                        }
                        classNames={{
                          popup: {
                            root: cx(
                              hashId,
                              'portal_layout_select_dropdown',
                              currentTheme === PORTAL_THEME.DARK
                                && 'portal_layout_select_dropdown_dark'
                            ),
                          },
                        }}
                        value={currentSystemId}
                        size="middle"
                        onChange={handleSystemChange}
                        options={businessOptions}
                      />
                    ) : (
                      <div className="portal_layout_system_static">
                        <span className="portal_layout_system_dot" aria-hidden="true" />
                        <div className="portal_layout_system_title">{currentSystemTitle}</div>
                      </div>
                    )}
                  </div>
                ) : (
                  <Tooltip title={currentSystemTitle} placement="right">
                    <div className="portal_layout_system_dot" />
                  </Tooltip>
                )}
              </div>
            </div>
          )}

          {/* 侧边栏上方自定义插槽 */}
          {siderExtra !== undefined && siderExtra !== null && !currentCollapsed && (
            <div className="portal_layout_sider_extra">{siderExtra}</div>
          )}

          {/* 导航菜单树 */}
          <div className="portal_layout_menu_container">
            <div className="portal_layout_scrollbar_container">
              <SiderMenu
                theme={currentTheme}
                currentMenuId={activeTabKey}
                menus={siderMenus}
                onClickMenu={handleSiderMenuClick}
                collapsed={currentCollapsed}
                checkMenuPermission={permissionChecker}
              />
            </div>
          </div>

          {/* 侧边栏底部插槽 */}
          {siderFooter !== undefined && siderFooter !== null && (
            <div className="portal_layout_sider_footer">{siderFooter}</div>
          )}

          {/* 方案 C 全功能主题切换器 */}
          {showThemeSwitch && (
            <ThemeSwitcher
              value={resolvedThemeConfig}
              resolvedDark={resolvedDark}
              collapsed={currentCollapsed}
              colorPresets={themeColorPresets}
              radiusOptions={themeRadiusOptions}
              allowCustomColor={allowCustomPrimaryColor}
              title={themeSwitchTitle}
              onChange={onUpdateThemeConfig}
              onReset={onResetThemeConfig}
            />
          )}
        </Sider>

        <div className={contentContainerClassName}>
          {/* 顶部栏 */}
          <Header className={headerClassName} style={{ padding: 0 }}>
            <div className="portal_layout_header_row">
              <div className="portal_layout_header_left">
                <div
                  className="portal_layout_sider_switch_button"
                  onClick={() => updateCollapsed(!currentCollapsed)}
                >
                  {currentCollapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
                </div>
                {headerLeftExtra !== undefined && headerLeftExtra !== null && (
                  <div className="portal_layout_header_left_extra">{headerLeftExtra}</div>
                )}
                {showTopTabBar && (
                  <TopTabBar
                    tabs={tabs}
                    activeKey={activeTabKey}
                    onClick={activateTab}
                    onClose={closeTab}
                    onRefreshTab={refreshTab}
                    onCloseOthers={closeOtherTabs}
                    onCloseAll={closeAllTabs}
                    onCopyTabLink={copyTabLink}
                    extraTabActions={extraTabActions}
                  />
                )}
                {resolvedTabActionPlacement === 'header' && (
                  <TabActionFloat
                    placement="header"
                    hasActiveTab={tabs.length > 0 && Boolean(activeTab)}
                    canRefreshCurrent={canRefreshCurrent}
                    canCloseCurrent={canCloseCurrent}
                    canCloseOthers={canCloseOthers}
                    canCloseAll={canCloseAll}
                    canCopyLink={canCopyLink}
                    onRefresh={() => refreshTab()}
                    onCloseCurrent={() => closeTab(activeTabKey)}
                    onCloseOthers={() => closeOtherTabs()}
                    onCloseAll={closeAllTabs}
                    onCopyLink={() => copyTabLink()}
                    extraActions={extraTabActions}
                  />
                )}
              </div>
              {headerRightRender ? headerRightRender(defaultHeaderRight) : defaultHeaderRight}
            </div>
          </Header>

          {/* 主内容区域 */}
          <Content
            onClick={() => {
              if (isBroken && !currentCollapsed) {
                updateCollapsed(true);
              }
            }}
          >
            {isBroken && !currentCollapsed && (
              <div
                className={cx(hashId, 'portal_layout_mobile_mask')}
                onClick={(event) => {
                  event.stopPropagation();
                  updateCollapsed(true);
                }}
              />
            )}

            <div className="portal_layout_content_children">
              <Tabs
                className="portal_layout_tabs"
                activeKey={activeTabKey}
                destroyOnHidden={false}
                renderTabBar={() => <></>}
                items={tabPaneItems}
                onChange={activateTab}
              />
              {resolvedTabActionPlacement === 'float' && (
                <TabActionFloat
                  placement="float"
                  hasActiveTab={tabs.length > 0 && Boolean(activeTab)}
                  canRefreshCurrent={canRefreshCurrent}
                  canCloseCurrent={canCloseCurrent}
                  canCloseOthers={canCloseOthers}
                  canCloseAll={canCloseAll}
                  canCopyLink={canCopyLink}
                  onRefresh={() => refreshTab()}
                  onCloseCurrent={() => closeTab(activeTabKey)}
                  onCloseOthers={() => closeOtherTabs()}
                  onCloseAll={closeAllTabs}
                  onCopyLink={() => copyTabLink()}
                  extraActions={extraTabActions}
                />
              )}
            </div>
          </Content>
        </div>
      </Layout>
    </div>
  );
});

PortalLayoutInner.displayName = 'PortalLayoutInner';

/**
 * 门户多页签布局组件
 *
 * 集成了业务系统切换器、方案 C 全功能主题切换器（外观模式 / 全局主色 / 紧凑密度 / 圆角）、
 * 响应式侧边导航树、顶部可拖拽页签栏、iframe 多页签保活与超时重试、悬浮快捷操作栏以及本地页签持久化能力。
 */
const PortalLayout = forwardRef<PortalLayoutRef, PortalLayoutProps>((props, ref) => {
  const {
    theme: controlledTheme,
    defaultTheme,
    onThemeChange,
    themeConfig: controlledThemeConfig,
    defaultThemeConfig,
    onThemeConfigChange,
    applyThemeToProvider = true,
    persistTheme = true,
    themeStorageKey = EZ_THEME_SYNC_STORAGE_KEY,
  } = props;

  const {
    resolvedThemeConfig,
    resolvedDark,
    effectiveSiderTheme,
    hasControlledTheme,
    hasPersistedTheme,
    updateSiderTheme,
    updateThemeConfig,
    resetThemeConfig,
    getThemeConfig,
    wrapWithThemeProvider,
  } = useLayoutTheme({
    theme: controlledTheme,
    defaultTheme,
    onThemeChange,
    themeConfig: controlledThemeConfig,
    defaultThemeConfig,
    onThemeConfigChange,
    applyThemeToProvider,
    persistTheme,
    themeStorageKey,
  });

  return wrapWithThemeProvider(
    <PortalLayoutInner
      ref={ref}
      {...props}
      resolvedThemeConfig={resolvedThemeConfig}
      resolvedDark={resolvedDark}
      effectiveSiderTheme={effectiveSiderTheme}
      hasControlledTheme={hasControlledTheme}
      hasPersistedTheme={hasPersistedTheme}
      onUpdateSiderTheme={updateSiderTheme}
      onUpdateThemeConfig={updateThemeConfig}
      onGetThemeConfig={getThemeConfig}
      onResetThemeConfig={resetThemeConfig}
    />
  );
});

PortalLayout.displayName = 'PortalLayout';

export default PortalLayout;
