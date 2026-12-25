import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useInRouterContext, useLocation } from 'react-router';
import { useConfig } from '../ConfigProvider';
import { getConfigInspectHook } from '../ConfigProvider/inspectHook';
import { normalizeRoutePath } from '../ConfigProvider/routePathMatch';
import {
  normalizeInspectPathname,
  useFeaturePointInspect,
  type FeaturePointInspectMode,
} from '../FeaturePointInspect';
import { useResponsive } from '../Grid';
import { useEzAppFeedback } from '../theme';
import { createEasyAuthClientInspectorAdapter } from './adapters';
import { useFeaturePointInspectorStyle } from './FeaturePointInspector.styles';
import FloatingToolbar, {
  DEFAULT_TRIGGER_STORAGE_KEY,
  SELF_ROLE_ID,
} from './FloatingToolbar';
import InspectConfigDrawer, {
  type InspectConfigFormValues,
  type InspectConfigTarget,
} from './InspectConfigDrawer';
import RouteAuditPopover from './RouteAuditPopover';
import RouteConfigDrawer, { type RouteConfigFormValues } from './RouteConfigDrawer';
import {
  buildFeaturePointPermissionMap,
  buildRoutePermissionMap,
  matchRouteForPathname,
} from './routeMatcher';
import type {
  CreatePermissionPayload,
  FeaturePointInspectCapabilities,
  FeaturePointInspectorAdapter,
  FeaturePointInspectorProps,
  PermissionOptionItem,
  RoleOptionItem,
  SaveRoutePayload,
  SysFeaturePointItem,
  SysRouteItem,
} from './types';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const DEFAULT_API_BASE_PATH = '/featurePointInspect';

const DISABLED_CAPABILITIES: FeaturePointInspectCapabilities = {
  enabled: false,
  canInspect: false,
  canCreate: false,
  canEdit: false,
  canDelete: false,
  canCreatePermission: false,
  canCreateRoute: false,
  canEditRoute: false,
  canDeleteRoute: false,
};

/**
 * 根据编码从功能点目录中查找已建档记录（优先匹配当前路由下的记录）
 *
 * @param code 功能点编码
 * @param featurePoints 全系统功能点列表
 * @param matchedRoute 当前匹配的前端路由
 * @returns 匹配到的功能点记录，未建档时返回 null
 */
function findFeaturePointByCode(
  code: string,
  featurePoints: SysFeaturePointItem[],
  matchedRoute: SysRouteItem | null,
): SysFeaturePointItem | null {
  if (!code || !Array.isArray(featurePoints) || featurePoints.length === 0) {
    return null;
  }
  if (matchedRoute) {
    const routeScoped = featurePoints.find(
      (item) => item.code === code && item.routeId === matchedRoute.id,
    );
    if (routeScoped) {
      return routeScoped;
    }
  }
  return featurePoints.find((item) => item.code === code) || null;
}

interface FeaturePointInspectorInnerProps extends FeaturePointInspectorProps {
  /** 处于 React Router 内时注入的标准化路由路径，脱离 Router 时为 null */
  routerPathname: string | null;
}

/**
 * 功能点巡检配置器核心实现
 */
const FeaturePointInspectorInner: React.FC<FeaturePointInspectorInnerProps> = ({
  adapter: customAdapter,
  apiBasePath = DEFAULT_API_BASE_PATH,
  capabilities: capabilitiesProp,
  hideWhenHostConnected = true,
  storageKey = DEFAULT_TRIGGER_STORAGE_KEY,
  onPermissionsSynced,
  onRoutesSynced,
  routerPathname,
}) => {
  const { hashId, cx } = useFeaturePointInspectorStyle();
  const config = useConfig();
  const inspect = useFeaturePointInspect();
  const feedback = useEzAppFeedback();
  const { isMobile, isTablet } = useResponsive();
  const isCompactViewport = isMobile || isTablet;

  const rawConfig = getConfigInspectHook(config)?.rawConfig ?? config;
  const isAuthenticated = rawConfig.isAuthenticated ? Boolean(rawConfig.isAuthenticated()) : true;

  const effectiveAdapter = useMemo<FeaturePointInspectorAdapter | null>(() => {
    if (customAdapter) {
      return customAdapter;
    }
    if (!config.request) {
      return null;
    }
    return createEasyAuthClientInspectorAdapter({
      request: config.request,
      responseIsSuccess: config.responseIsSuccess,
      basePath: apiBasePath,
    });
  }, [customAdapter, config.request, config.responseIsSuccess, apiBasePath]);

  const [fetchedCapabilities, setFetchedCapabilities] =
    useState<FeaturePointInspectCapabilities | null>(null);
  const [routes, setRoutes] = useState<SysRouteItem[]>([]);
  const [featurePoints, setFeaturePoints] = useState<SysFeaturePointItem[]>([]);
  const [permissionOptions, setPermissionOptions] = useState<PermissionOptionItem[]>([]);
  const [roles, setRoles] = useState<RoleOptionItem[]>([]);
  const [accessibleRolesRefreshTick, setAccessibleRolesRefreshTick] = useState(0);
  const [accessibleRolesResult, setAccessibleRolesResult] = useState<{
    key: string;
    roles: RoleOptionItem[];
  } | null>(null);
  const [routeAccessibleRolesRefreshTick, setRouteAccessibleRolesRefreshTick] = useState(0);
  const [routeAccessibleRolesResult, setRouteAccessibleRolesResult] = useState<{
    key: string;
    roles: RoleOptionItem[];
  } | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [rolesSearching, setRolesSearching] = useState(false);
  const [rolePermissionsLoading, setRolePermissionsLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [creatingPermission, setCreatingPermission] = useState(false);
  const [routeSaving, setRouteSaving] = useState(false);
  const [routeDeleting, setRouteDeleting] = useState(false);
  const [creatingRoute, setCreatingRoute] = useState(false);

  const [expanded, setExpanded] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [routeDrawerOpen, setRouteDrawerOpen] = useState(false);
  const [drawerTarget, setDrawerTarget] = useState<InspectConfigTarget | null>(null);
  const [selectedRoleId, setSelectedRoleId] = useState<string>(SELF_ROLE_ID);

  const unmountedRef = useRef(false);
  const ownedInspectRef = useRef(false);
  const roleRequestSeqRef = useRef(0);
  const searchRolesSeqRef = useRef(0);
  const catalogSeqRef = useRef(0);

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
    };
  }, []);

  const [prevAuthForCaps, setPrevAuthForCaps] = useState(isAuthenticated);
  const [prevAdapterForCaps, setPrevAdapterForCaps] = useState(effectiveAdapter);
  if (prevAuthForCaps !== isAuthenticated || prevAdapterForCaps !== effectiveAdapter) {
    setPrevAuthForCaps(isAuthenticated);
    setPrevAdapterForCaps(effectiveAdapter);
    if (fetchedCapabilities !== null) {
      setFetchedCapabilities(null);
    }
  }

  const hiddenByHost = hideWhenHostConnected && inspect.hostConnected;

  // 未显式传入 capabilities 时，挂载及登录态/适配器变更后自动拉取能力配置
  useEffect(() => {
    if (
      capabilitiesProp !== undefined
      || !effectiveAdapter
      || !isAuthenticated
      || !inspect.enabled
      || hiddenByHost
    ) {
      return undefined;
    }

    let cancelled = false;
    effectiveAdapter
      .getCapabilities()
      .then((caps) => {
        if (!cancelled && !unmountedRef.current) {
          setFetchedCapabilities(caps);
        }
      })
      .catch(() => {
        if (!cancelled && !unmountedRef.current) {
          setFetchedCapabilities(DISABLED_CAPABILITIES);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    capabilitiesProp,
    effectiveAdapter,
    isAuthenticated,
    inspect.enabled,
    hiddenByHost,
  ]);

  const resolvedCapabilities = useMemo<FeaturePointInspectCapabilities>(() => {
    if (capabilitiesProp !== undefined) {
      return capabilitiesProp || DISABLED_CAPABILITIES;
    }
    if (!effectiveAdapter || !isAuthenticated || !inspect.enabled) {
      return DISABLED_CAPABILITIES;
    }
    return fetchedCapabilities || DISABLED_CAPABILITIES;
  }, [capabilitiesProp, effectiveAdapter, isAuthenticated, inspect.enabled, fetchedCapabilities]);

  const canInspect = resolvedCapabilities.enabled !== false && resolvedCapabilities.canInspect;
  const canCreate = Boolean(resolvedCapabilities.canCreate);
  const canEdit = Boolean(resolvedCapabilities.canEdit);
  const canDelete = Boolean(resolvedCapabilities.canDelete);
  const canCreatePermission = Boolean(
    resolvedCapabilities.canCreatePermission && effectiveAdapter?.createPermission,
  );
  const canCreateRoute = Boolean(
    resolvedCapabilities.canCreateRoute && effectiveAdapter?.saveRoute,
  );
  const canEditRoute = Boolean(
    resolvedCapabilities.canEditRoute && effectiveAdapter?.updateRoute,
  );
  const canDeleteRoute = Boolean(
    resolvedCapabilities.canDeleteRoute && effectiveAdapter?.deleteRoute,
  );
  const shouldHide = hiddenByHost || !canInspect || !inspect.enabled;

  const currentPathname = useMemo(() => {
    const snapshotPathname = inspect.snapshot?.pathname;
    if (snapshotPathname) {
      return snapshotPathname;
    }
    if (routerPathname) {
      return routerPathname;
    }
    const rawPathname =
      typeof window !== 'undefined' && window.location ? window.location.pathname || '/' : '/';
    return normalizeInspectPathname(rawPathname);
  }, [inspect.snapshot, routerPathname]);

  const matchedRoute = useMemo(
    () => matchRouteForPathname(currentPathname, routes),
    [currentPathname, routes],
  );

  const snapshotItems = useMemo(
    () => inspect.snapshot?.items || [],
    [inspect.snapshot],
  );

  const { syncedCount, unconfiguredCount } = useMemo(() => {
    const configuredCodes = new Set(featurePoints.map((item) => item.code).filter(Boolean));
    let synced = 0;
    let unconfigured = 0;
    for (const item of snapshotItems) {
      if (configuredCodes.has(item.code)) {
        synced += 1;
      } else {
        unconfigured += 1;
      }
    }
    return { syncedCount: synced, unconfiguredCount: unconfigured };
  }, [featurePoints, snapshotItems]);

  const existingRecord = useMemo(() => {
    if (!drawerTarget) {
      return null;
    }
    return findFeaturePointByCode(drawerTarget.code, featurePoints, matchedRoute);
  }, [drawerTarget, featurePoints, matchedRoute]);

  const [prevLastSelection, setPrevLastSelection] = useState(inspect.lastSelection);
  const [prevShouldHide, setPrevShouldHide] = useState(shouldHide);

  if (prevShouldHide !== shouldHide) {
    setPrevShouldHide(shouldHide);
    if (shouldHide) {
      setExpanded(false);
      setAuditOpen(false);
      setDrawerOpen(false);
      setRouteDrawerOpen(false);
      setDrawerTarget(null);
      setSelectedRoleId(SELF_ROLE_ID);
      setPrevLastSelection(null);
      setRolePermissionsLoading(false);
      setRolesSearching(false);
      setCatalogLoading(false);
    }
  }

  if (!shouldHide && expanded && inspect.lastSelection !== prevLastSelection) {
    setPrevLastSelection(inspect.lastSelection);
    if (inspect.lastSelection) {
      setRouteDrawerOpen(false);
      setDrawerTarget({
        code: inspect.lastSelection.code,
        labelHint: inspect.lastSelection.labelHint,
        componentHint: inspect.lastSelection.componentHint,
      });
      setDrawerOpen(true);
      if (isCompactViewport) {
        setAuditOpen(false);
      }
    }
  }

  const expandedRef = useRef(expanded);
  const hostConnectedRef = useRef(inspect.hostConnected);
  const selectedRoleIdRef = useRef(selectedRoleId);
  const exitInspectRef = useRef(inspect.exitInspect);
  const drawerTargetRef = useRef(drawerTarget);
  const existingRecordRef = useRef(existingRecord);
  const matchedRouteRef = useRef(matchedRoute);
  const routesRef = useRef(routes);
  const featurePointsRef = useRef(featurePoints);

  useIsomorphicLayoutEffect(() => {
    expandedRef.current = expanded;
    hostConnectedRef.current = inspect.hostConnected;
    selectedRoleIdRef.current = selectedRoleId;
    exitInspectRef.current = inspect.exitInspect;
    drawerTargetRef.current = drawerTarget;
    existingRecordRef.current = existingRecord;
    matchedRouteRef.current = matchedRoute;
    routesRef.current = routes;
    featurePointsRef.current = featurePoints;
    if (inspect.hostConnected) {
      ownedInspectRef.current = false;
    }
  }, [
    expanded,
    inspect.hostConnected,
    selectedRoleId,
    inspect.exitInspect,
    drawerTarget,
    existingRecord,
    matchedRoute,
    routes,
    featurePoints,
  ]);

  // 宿主接管或隐藏收起时作废在途异步请求，防止迟到响应回写覆盖宿主上下文
  useEffect(() => {
    if (shouldHide) {
      roleRequestSeqRef.current += 1;
      searchRolesSeqRef.current += 1;
      catalogSeqRef.current += 1;
      expandedRef.current = false;
      if (inspect.hostConnected) {
        ownedInspectRef.current = false;
      }
    }
  }, [shouldHide, inspect.hostConnected]);

  const handleCollapse = useCallback(() => {
    roleRequestSeqRef.current += 1;
    searchRolesSeqRef.current += 1;
    catalogSeqRef.current += 1;
    ownedInspectRef.current = false;
    expandedRef.current = false;
    inspect.exitInspect();
    setExpanded(false);
    setAuditOpen(false);
    setDrawerOpen(false);
    setRouteDrawerOpen(false);
    setDrawerTarget(null);
    setSelectedRoleId(SELF_ROLE_ID);
    setPrevLastSelection(null);
    setRolePermissionsLoading(false);
    setRolesSearching(false);
    setCatalogLoading(false);
  }, [inspect]);

  // 仅当由本地工具条独占开启且非宿主接管时，权限失效或探针禁用才释放巡检态
  useEffect(() => {
    if (ownedInspectRef.current && !inspect.hostConnected && (!canInspect || !inspect.enabled)) {
      ownedInspectRef.current = false;
      inspect.exitInspect();
    }
  }, [canInspect, inspect]);

  // 仅当由本组件 expanded 激活了巡检态且非 hostConnected 时，才在卸载时自动退出巡检
  useEffect(() => {
    return () => {
      if (ownedInspectRef.current && !hostConnectedRef.current) {
        ownedInspectRef.current = false;
        exitInspectRef.current();
      }
    };
  }, []);

  const loadCatalogData = useCallback(
    async (notifySuccess: boolean) => {
      if (!effectiveAdapter) {
        return;
      }
      const seq = catalogSeqRef.current + 1;
      catalogSeqRef.current = seq;
      setCatalogLoading(true);

      try {
        const catalog = await effectiveAdapter.loadCatalog();
        if (unmountedRef.current || catalogSeqRef.current !== seq) {
          return;
        }
        const nextRoutes = Array.isArray(catalog.routes) ? catalog.routes : [];
        const nextFeaturePoints = Array.isArray(catalog.featurePoints)
          ? catalog.featurePoints
          : [];
        const nextPermissionOptions = Array.isArray(catalog.permissionOptions)
          ? catalog.permissionOptions
          : [];
        const nextRoles = Array.isArray(catalog.roles) ? catalog.roles : [];

        setRoutes(nextRoutes);
        setFeaturePoints(nextFeaturePoints);
        setPermissionOptions(nextPermissionOptions);

        const activeRoleId = selectedRoleIdRef.current;
        setRoles((prevRoles) => {
          if (
            activeRoleId !== SELF_ROLE_ID
            && !nextRoles.some((item) => item.id === activeRoleId)
          ) {
            const preserved = prevRoles.find((item) => item.id === activeRoleId);
            if (preserved) {
              return [preserved, ...nextRoles];
            }
          }
          return nextRoles;
        });

        const permissionMap = buildFeaturePointPermissionMap(nextFeaturePoints);
        const routePermissionMap = buildRoutePermissionMap(nextRoutes);

        if (!hostConnectedRef.current && expandedRef.current) {
          inspect.syncPermissions(permissionMap);
          inspect.requestSnapshot();
        }
        onPermissionsSynced?.(permissionMap, nextFeaturePoints);
        onRoutesSynced?.(routePermissionMap, nextRoutes);

        if (notifySuccess) {
          feedback.message.success('目录已刷新');
        }
      } catch {
        // 保留已有目录状态，避免网络抖动清空当前数据
      } finally {
        if (!unmountedRef.current && catalogSeqRef.current === seq) {
          setCatalogLoading(false);
        }
      }
    },
    [effectiveAdapter, feedback.message, inspect, onPermissionsSynced, onRoutesSynced],
  );

  // 抽屉开启且匹配到已建档功能点时自动加载可访问角色列表
  const existingRecordId = existingRecord?.id;
  const currentAccessibleKey =
    expanded && drawerOpen && existingRecordId
      ? `${existingRecordId}:${accessibleRolesRefreshTick}`
      : null;

  useEffect(() => {
    if (!currentAccessibleKey || !existingRecordId || !effectiveAdapter) {
      return undefined;
    }

    let cancelled = false;
    effectiveAdapter
      .loadAccessibleRoles(existingRecordId)
      .then((list) => {
        if (!cancelled && !unmountedRef.current) {
          setAccessibleRolesResult({
            key: currentAccessibleKey,
            roles: Array.isArray(list) ? list : [],
          });
        }
      })
      .catch(() => {
        if (!cancelled && !unmountedRef.current) {
          setAccessibleRolesResult({
            key: currentAccessibleKey,
            roles: [],
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [currentAccessibleKey, existingRecordId, effectiveAdapter]);

  const resolvedAccessibleRoles =
    currentAccessibleKey && accessibleRolesResult?.key === currentAccessibleKey
      ? accessibleRolesResult.roles
      : [];
  const accessibleRolesLoading = Boolean(
    currentAccessibleKey && effectiveAdapter && accessibleRolesResult?.key !== currentAccessibleKey,
  );

  // 前端路由配置抽屉开启且匹配到已建档路由时自动加载可访问角色列表
  const matchedRouteId = matchedRoute?.id;
  const currentRouteAccessibleKey =
    expanded && routeDrawerOpen && matchedRouteId
      ? `${matchedRouteId}:${routeAccessibleRolesRefreshTick}`
      : null;

  useEffect(() => {
    if (
      !currentRouteAccessibleKey
      || !matchedRouteId
      || !effectiveAdapter?.loadRouteAccessibleRoles
    ) {
      return undefined;
    }

    let cancelled = false;
    effectiveAdapter
      .loadRouteAccessibleRoles(matchedRouteId)
      .then((list) => {
        if (!cancelled && !unmountedRef.current) {
          setRouteAccessibleRolesResult({
            key: currentRouteAccessibleKey,
            roles: Array.isArray(list) ? list : [],
          });
        }
      })
      .catch(() => {
        if (!cancelled && !unmountedRef.current) {
          setRouteAccessibleRolesResult({
            key: currentRouteAccessibleKey,
            roles: [],
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [currentRouteAccessibleKey, matchedRouteId, effectiveAdapter]);

  const resolvedRouteAccessibleRoles =
    currentRouteAccessibleKey && routeAccessibleRolesResult?.key === currentRouteAccessibleKey
      ? routeAccessibleRolesResult.roles
      : [];
  const routeAccessibleRolesLoading = Boolean(
    currentRouteAccessibleKey
      && effectiveAdapter?.loadRouteAccessibleRoles
      && routeAccessibleRolesResult?.key !== currentRouteAccessibleKey,
  );

  /**
   * 展开工具条并启动页面巡检模式
   */
  const handleExpand = useCallback(() => {
    if (!hostConnectedRef.current) {
      ownedInspectRef.current = true;
    }
    expandedRef.current = true;
    inspect.enterInspect({ mode: 'inspect' });
    setExpanded(true);
    void loadCatalogData(false);
  }, [inspect, loadCatalogData]);

  /**
   * 刷新路由、功能点、权限与角色目录
   */
  const handleRefreshCatalog = useCallback(async () => {
    await loadCatalogData(true);
  }, [loadCatalogData]);

  /**
   * 切换巡检/交互模式
   *
   * @param nextMode 目标模式
   */
  const handleModeChange = useCallback(
    (nextMode: FeaturePointInspectMode) => {
      inspect.setInspectMode(nextMode);
    },
    [inspect],
  );

  /**
   * 按关键词远程检索角色目录（按 id 合并去重至本地列表以覆盖超首屏分页的角色）
   *
   * @param keyword 搜索关键词
   */
  const handleSearchRoles = useCallback(
    async (keyword: string) => {
      if (!effectiveAdapter?.searchRoles) {
        return;
      }
      const seq = searchRolesSeqRef.current + 1;
      searchRolesSeqRef.current = seq;
      setRolesSearching(true);

      try {
        const fetchedRoles = await effectiveAdapter.searchRoles(keyword);
        if (unmountedRef.current || searchRolesSeqRef.current !== seq) {
          return;
        }
        setRoles((prevRoles) => {
          const mergedMap = new Map<string, RoleOptionItem>();
          for (const item of prevRoles) {
            if (item?.id) {
              mergedMap.set(item.id, item);
            }
          }
          for (const item of fetchedRoles || []) {
            if (item?.id) {
              mergedMap.set(item.id, item);
            }
          }
          return Array.from(mergedMap.values());
        });
      } catch {
        // 保留已有角色列表
      } finally {
        if (!unmountedRef.current && searchRolesSeqRef.current === seq) {
          setRolesSearching(false);
        }
      }
    },
    [effectiveAdapter],
  );

  /**
   * 切换预览角色视角（seq ref 防异步竞态，宿主接管或已收起时不写回）
   *
   * @param roleId 角色 ID 或 `'__self__'`
   */
  const handleRoleChange = useCallback(
    async (roleId: string) => {
      setSelectedRoleId(roleId);
      const seq = roleRequestSeqRef.current + 1;
      roleRequestSeqRef.current = seq;

      if (roleId === SELF_ROLE_ID) {
        setRolePermissionsLoading(false);
        if (!hostConnectedRef.current && expandedRef.current) {
          inspect.setRolePreview(null);
        }
        return;
      }

      const role = roles.find((item) => item.id === roleId);
      if (!effectiveAdapter) {
        if (!hostConnectedRef.current && expandedRef.current) {
          inspect.setRolePreview({
            authenticated: true,
            permissions: [],
            roleName: role?.name,
          });
        }
        return;
      }

      setRolePermissionsLoading(true);
      try {
        const permissions = await effectiveAdapter.loadRolePermissions(roleId);
        if (
          unmountedRef.current
          || roleRequestSeqRef.current !== seq
          || hostConnectedRef.current
          || !expandedRef.current
        ) {
          return;
        }
        inspect.setRolePreview({
          authenticated: true,
          permissions: Array.isArray(permissions) ? permissions : [],
          roleName: role?.name,
        });
      } catch {
        if (
          unmountedRef.current
          || roleRequestSeqRef.current !== seq
          || hostConnectedRef.current
          || !expandedRef.current
        ) {
          return;
        }
        inspect.setRolePreview({
          authenticated: true,
          permissions: [],
          roleName: role?.name,
        });
      } finally {
        if (!unmountedRef.current && roleRequestSeqRef.current === seq) {
          setRolePermissionsLoading(false);
        }
      }
    },
    [effectiveAdapter, inspect, roles],
  );

  /**
   * 关闭配置抽屉并清除当前元素高亮选中态
   */
  const handleCloseDrawer = useCallback(() => {
    setPrevLastSelection(null);
    setDrawerOpen(false);
    setDrawerTarget(null);
    inspect.clearSelection();
  }, [inspect]);

  /**
   * 打开前端路由配置抽屉（与功能点配置抽屉保持互斥）
   */
  const handleOpenRouteDrawer = useCallback(() => {
    setPrevLastSelection(null);
    setDrawerOpen(false);
    setDrawerTarget(null);
    inspect.clearSelection();
    setRouteDrawerOpen(true);
    if (isCompactViewport) {
      setAuditOpen(false);
    }
  }, [inspect, isCompactViewport]);

  /**
   * 关闭前端路由配置抽屉
   */
  const handleCloseRouteDrawer = useCallback(() => {
    setRouteDrawerOpen(false);
  }, []);

  /**
   * 切换本页功能点清单弹层；手机与平板端打开清单时自动收起配置抽屉避免双层叠加
   */
  const handleToggleAudit = useCallback(() => {
    setAuditOpen((prev) => {
      const next = !prev;
      if (next && isCompactViewport && (drawerOpen || routeDrawerOpen)) {
        setPrevLastSelection(null);
        setDrawerOpen(false);
        setRouteDrawerOpen(false);
        setDrawerTarget(null);
        inspect.clearSelection();
      }
      return next;
    });
  }, [drawerOpen, routeDrawerOpen, inspect, isCompactViewport]);

  /**
   * 从清单面板定位并配置页面中已挂载的功能点
   *
   * @param code 功能点编码
   * @param componentHint 来源组件提示
   */
  const handleLocateAndConfigure = useCallback(
    (code: string, componentHint?: string) => {
      setRouteDrawerOpen(false);
      inspect.highlightCode(code, true);
      setDrawerTarget({ code, componentHint });
      setDrawerOpen(true);
      if (isCompactViewport) {
        setAuditOpen(false);
      }
    },
    [inspect, isCompactViewport],
  );

  /**
   * 打开未挂载功能点的编辑抽屉
   *
   * @param record 功能点记录
   */
  const handleEditUnmounted = useCallback(
    (record: SysFeaturePointItem) => {
      setRouteDrawerOpen(false);
      inspect.highlightCode(record.code, false);
      setDrawerTarget({
        code: record.code,
        labelHint: record.name,
      });
      setDrawerOpen(true);
      if (isCompactViewport) {
        setAuditOpen(false);
      }
    },
    [inspect, isCompactViewport],
  );

  /**
   * 执行删除功能点并同步刷新探针权限与快照
   *
   * @param record 待删除功能点记录
   */
  const handleDeleteFeaturePoint = useCallback(
    async (record: SysFeaturePointItem) => {
      if (!effectiveAdapter) {
        return;
      }
      setDeleting(true);
      try {
        const result = await effectiveAdapter.deleteFeaturePoint(record.id);
        if (unmountedRef.current || !result?.success) {
          return;
        }

        const nextFeaturePoints = Array.isArray(result.featurePoints)
          ? result.featurePoints
          : featurePointsRef.current.filter((item) => item.id !== record.id);
        featurePointsRef.current = nextFeaturePoints;
        setFeaturePoints(nextFeaturePoints);

        const nextPermissionMap =
          result.permissionMap || buildFeaturePointPermissionMap(nextFeaturePoints);
        if (!hostConnectedRef.current && expandedRef.current) {
          inspect.syncPermissions(nextPermissionMap);
          inspect.requestSnapshot();
        }
        onPermissionsSynced?.(nextPermissionMap, nextFeaturePoints);
        feedback.message.success('功能点已删除');

        if (drawerTargetRef.current?.code === record.code) {
          handleCloseDrawer();
        }
      } finally {
        if (!unmountedRef.current) {
          setDeleting(false);
        }
      }
    },
    [
      effectiveAdapter,
      feedback.message,
      handleCloseDrawer,
      inspect,
      onPermissionsSynced,
    ],
  );

  /**
   * 清单面板触发删除未挂载功能点前弹窗确认
   *
   * @param record 待删除功能点记录
   */
  const handleConfirmDeleteUnmounted = useCallback(
    (record: SysFeaturePointItem) => {
      feedback.modal.confirm({
        title: '确定要删除这个功能点吗？',
        content: `删除后「${record.name} (${record.code})」将从系统权限目录中移除且无法恢复。`,
        okText: '确认删除',
        okType: 'danger',
        cancelText: '取消',
        zIndex: 1060,
        onOk: () => handleDeleteFeaturePoint(record),
      });
    },
    [feedback.modal, handleDeleteFeaturePoint],
  );

  /**
   * 提交保存新建或更新后的功能点规则并实时同步页面高亮状态
   *
   * @param values 表单字段值
   * @param currentExisting 当前已建档记录
   */
  const handleSubmitDrawer = useCallback(
    async (values: InspectConfigFormValues, currentExisting: SysFeaturePointItem | null) => {
      if (!effectiveAdapter) {
        return;
      }
      setSaving(true);
      try {
        const result = currentExisting
          ? await effectiveAdapter.updateFeaturePoint({
              id: currentExisting.id,
              code: values.code,
              name: values.name,
              sortNo: values.sortNo,
              requiresAuthentication: values.requiresAuthentication,
              permissionIds: values.permissionIds,
            })
          : await effectiveAdapter.saveFeaturePoint({
              routeId: values.routeId,
              code: values.code,
              name: values.name,
              sortNo: values.sortNo,
              requiresAuthentication: values.requiresAuthentication,
              permissionIds: values.permissionIds,
            });

        if (unmountedRef.current || !result?.success) {
          return;
        }

        const submittedCode = currentExisting?.code || values.code;
        const hasServerFeaturePoints = Array.isArray(result.featurePoints);
        const currentFeaturePoints = featurePointsRef.current;
        let nextFeaturePoints: SysFeaturePointItem[];
        if (hasServerFeaturePoints) {
          nextFeaturePoints = result.featurePoints as SysFeaturePointItem[];
        } else if (currentExisting) {
          const updatedItem: SysFeaturePointItem = {
            ...currentExisting,
            code: values.code,
            name: values.name,
            sortNo: values.sortNo,
            requiresAuthentication: values.requiresAuthentication,
            permissionIds: values.permissionIds,
          };
          nextFeaturePoints = currentFeaturePoints.map((item) =>
            item.id === currentExisting.id ? updatedItem : item,
          );
        } else {
          const targetRoute = routesRef.current.find((route) => route.id === values.routeId);
          const optimisticItem: SysFeaturePointItem = {
            id: result.id || `temp-${values.routeId}-${values.code}`,
            appSystemId: targetRoute?.appSystemId || resolvedCapabilities.appSystemId || '',
            routeId: values.routeId,
            code: values.code,
            name: values.name,
            sortNo: values.sortNo,
            requiresAuthentication: values.requiresAuthentication,
            permissionIds: values.permissionIds,
          };
          nextFeaturePoints = [...currentFeaturePoints, optimisticItem];
        }

        featurePointsRef.current = nextFeaturePoints;
        setFeaturePoints(nextFeaturePoints);

        const nextPermissionMap =
          result.permissionMap || buildFeaturePointPermissionMap(nextFeaturePoints);

        if (!hostConnectedRef.current && expandedRef.current) {
          inspect.syncPermissions(nextPermissionMap);
          inspect.requestSnapshot();
        }
        onPermissionsSynced?.(nextPermissionMap, nextFeaturePoints);

        setDrawerTarget((prev) =>
          prev && (prev.code === submittedCode || prev.code === values.code)
            ? { ...prev, code: values.code, labelHint: values.name }
            : prev,
        );

        if (!hasServerFeaturePoints && !currentExisting && !result.id) {
          void loadCatalogData(false);
        }

        if (currentExisting) {
          setAccessibleRolesRefreshTick((prev) => prev + 1);
          feedback.message.success('功能点配置已更新');
        } else {
          feedback.message.success('功能点已建档并保存');
        }
      } finally {
        if (!unmountedRef.current) {
          setSaving(false);
        }
      }
    },
    [
      effectiveAdapter,
      feedback.message,
      inspect,
      loadCatalogData,
      onPermissionsSynced,
      resolvedCapabilities.appSystemId,
    ],
  );

  /**
   * 内联新建当前应用权限并将其合并至下拉选项列表
   *
   * @param payload 新建权限载荷（编码、名称及可选说明）
   * @returns 创建成功后的权限选项，失败时返回 null
   */
  const handleCreatePermission = useCallback(
    async (payload: CreatePermissionPayload): Promise<PermissionOptionItem | null> => {
      if (!effectiveAdapter?.createPermission) {
        return null;
      }
      setCreatingPermission(true);
      try {
        const created = await effectiveAdapter.createPermission(payload);
        if (unmountedRef.current || !created?.id) {
          return null;
        }
        setPermissionOptions((prev) => {
          const exists = prev.some((item) => item.id === created.id);
          if (exists) {
            return prev.map((item) => (item.id === created.id ? created : item));
          }
          return [...prev, created];
        });
        feedback.message.success(`权限「${created.name}」已创建并选中`);
        return created;
      } catch {
        return null;
      } finally {
        if (!unmountedRef.current) {
          setCreatingPermission(false);
        }
      }
    },
    [effectiveAdapter, feedback.message],
  );

  /**
   * 提交保存新建或更新后的前端路由规则并同步路由权限映射
   *
   * @param values 路由表单字段值
   * @param currentExistingRoute 当前已建档路由记录
   */
  const handleSubmitRouteDrawer = useCallback(
    async (values: RouteConfigFormValues, currentExistingRoute: SysRouteItem | null) => {
      if (!effectiveAdapter) {
        return;
      }
      const submitMutation = currentExistingRoute
        ? effectiveAdapter.updateRoute
        : effectiveAdapter.saveRoute;
      if (!submitMutation) {
        return;
      }

      setRouteSaving(true);
      try {
        const result = currentExistingRoute
          ? await effectiveAdapter.updateRoute!({
              id: currentExistingRoute.id,
              path: values.path,
              name: values.name,
              requiresAuthentication: values.requiresAuthentication,
              permissionIds: values.permissionIds,
            })
          : await effectiveAdapter.saveRoute!({
              path: values.path,
              name: values.name,
              requiresAuthentication: values.requiresAuthentication,
              permissionIds: values.permissionIds,
            });

        if (unmountedRef.current || !result?.success) {
          return;
        }

        const hasServerRoutes = Array.isArray(result.routes);
        const currentRoutes = routesRef.current;
        let nextRoutes: SysRouteItem[];
        if (hasServerRoutes) {
          nextRoutes = result.routes as SysRouteItem[];
        } else if (currentExistingRoute) {
          const updatedRoute: SysRouteItem = {
            ...currentExistingRoute,
            path: values.path,
            name: values.name,
            requiresAuthentication: values.requiresAuthentication,
            permissionIds: values.permissionIds,
          };
          nextRoutes = currentRoutes.map((item) =>
            item.id === currentExistingRoute.id ? updatedRoute : item,
          );
        } else {
          const optimisticRoute: SysRouteItem = {
            id: result.id || `temp-route-${values.path}`,
            appSystemId: resolvedCapabilities.appSystemId || '',
            path: values.path,
            name: values.name,
            requiresAuthentication: values.requiresAuthentication,
            permissionIds: values.permissionIds,
          };
          nextRoutes = [...currentRoutes, optimisticRoute];
        }

        routesRef.current = nextRoutes;
        setRoutes(nextRoutes);
        const nextRoutePermissionMap =
          result.routePermissionMap || buildRoutePermissionMap(nextRoutes);
        onRoutesSynced?.(nextRoutePermissionMap, nextRoutes);

        if (!hasServerRoutes && !currentExistingRoute && !result.id) {
          void loadCatalogData(false);
        }

        if (currentExistingRoute) {
          setRouteAccessibleRolesRefreshTick((prev) => prev + 1);
          feedback.message.success('前端路由配置已更新');
        } else {
          feedback.message.success('前端路由已建档并保存');
        }
      } finally {
        if (!unmountedRef.current) {
          setRouteSaving(false);
        }
      }
    },
    [
      effectiveAdapter,
      feedback.message,
      loadCatalogData,
      onRoutesSynced,
      resolvedCapabilities.appSystemId,
    ],
  );

  /**
   * 删除前端路由并同步清理级联功能点及权限映射
   *
   * @param record 待删除前端路由记录
   */
  const handleDeleteRoute = useCallback(
    async (record: SysRouteItem) => {
      if (!effectiveAdapter?.deleteRoute) {
        return;
      }
      setRouteDeleting(true);
      try {
        const result = await effectiveAdapter.deleteRoute(record.id);
        if (unmountedRef.current || !result?.success) {
          return;
        }

        const nextRoutes = Array.isArray(result.routes)
          ? result.routes
          : routesRef.current.filter((item) => item.id !== record.id);
        routesRef.current = nextRoutes;
        setRoutes(nextRoutes);

        const nextRoutePermissionMap =
          result.routePermissionMap || buildRoutePermissionMap(nextRoutes);
        onRoutesSynced?.(nextRoutePermissionMap, nextRoutes);

        const nextFeaturePoints = Array.isArray(result.featurePoints)
          ? result.featurePoints
          : featurePointsRef.current.filter((fp) => fp.routeId !== record.id);
        featurePointsRef.current = nextFeaturePoints;
        setFeaturePoints(nextFeaturePoints);

        const nextPermissionMap =
          result.permissionMap || buildFeaturePointPermissionMap(nextFeaturePoints);
        if (!hostConnectedRef.current && expandedRef.current) {
          inspect.syncPermissions(nextPermissionMap);
          inspect.requestSnapshot();
        }
        onPermissionsSynced?.(nextPermissionMap, nextFeaturePoints);

        feedback.message.success('前端路由已删除');
        if (!matchedRouteRef.current || matchedRouteRef.current.id === record.id) {
          setRouteDrawerOpen(false);
        }
        if (existingRecordRef.current?.routeId === record.id) {
          handleCloseDrawer();
        }
      } finally {
        if (!unmountedRef.current) {
          setRouteDeleting(false);
        }
      }
    },
    [
      effectiveAdapter,
      feedback.message,
      handleCloseDrawer,
      inspect,
      onPermissionsSynced,
      onRoutesSynced,
    ],
  );

  /**
   * 在功能点配置抽屉内联快速新建前端路由并同步路由权限映射
   *
   * @param payload 新建前端路由载荷
   * @returns 创建成功后的前端路由记录，失败时返回 null
   */
  const handleQuickCreateRoute = useCallback(
    async (payload: SaveRoutePayload): Promise<SysRouteItem | null> => {
      if (!effectiveAdapter?.saveRoute) {
        return null;
      }
      setCreatingRoute(true);
      try {
        const result = await effectiveAdapter.saveRoute(payload);
        if (unmountedRef.current || !result?.success) {
          return null;
        }

        const currentRoutes = routesRef.current;
        let nextRoutes: SysRouteItem[];
        let createdRoute: SysRouteItem | null = null;
        const normalizedTargetPath = normalizeRoutePath(payload.path);

        if (Array.isArray(result.routes)) {
          nextRoutes = result.routes;
          createdRoute =
            (result.id ? nextRoutes.find((item) => item.id === result.id) : undefined)
            || nextRoutes.find(
              (item) => normalizeRoutePath(item.path) === normalizedTargetPath,
            )
            || null;
        } else if (result.id) {
          createdRoute = {
            id: result.id,
            appSystemId: resolvedCapabilities.appSystemId || '',
            path: payload.path,
            name: payload.name,
            requiresAuthentication: payload.requiresAuthentication,
            permissionIds: payload.permissionIds,
          };
          nextRoutes = [...currentRoutes, createdRoute];
        } else {
          const catalog = await effectiveAdapter.loadCatalog();
          if (unmountedRef.current) {
            return null;
          }
          nextRoutes = Array.isArray(catalog.routes) ? catalog.routes : currentRoutes;
          createdRoute =
            nextRoutes.find(
              (item) => normalizeRoutePath(item.path) === normalizedTargetPath,
            ) || null;
        }

        routesRef.current = nextRoutes;
        setRoutes(nextRoutes);
        const nextRoutePermissionMap =
          result.routePermissionMap || buildRoutePermissionMap(nextRoutes);
        onRoutesSynced?.(nextRoutePermissionMap, nextRoutes);

        if (createdRoute) {
          feedback.message.success(`路由「${createdRoute.name}」已创建并选中`);
        }
        return createdRoute;
      } catch {
        return null;
      } finally {
        if (!unmountedRef.current) {
          setCreatingRoute(false);
        }
      }
    },
    [
      effectiveAdapter,
      feedback.message,
      onRoutesSynced,
      resolvedCapabilities.appSystemId,
    ],
  );

  if (shouldHide) {
    return null;
  }

  return (
    <div className={cx(hashId, 'feature-point-inspector')}>
      <FloatingToolbar
        expanded={expanded}
        isMobile={isMobile}
        isTablet={isTablet}
        storageKey={storageKey}
        mode={inspect.mode}
        selectedRoleId={selectedRoleId}
        roles={roles}
        catalogLoading={catalogLoading}
        rolesSearching={rolesSearching}
        rolePermissionsLoading={rolePermissionsLoading}
        auditOpen={auditOpen}
        matchedRoute={matchedRoute}
        routeDrawerOpen={expanded && routeDrawerOpen}
        canCreateRoute={canCreateRoute}
        canEditRoute={canEditRoute}
        syncedCount={syncedCount}
        unconfiguredCount={unconfiguredCount}
        onExpand={handleExpand}
        onCollapse={handleCollapse}
        onModeChange={handleModeChange}
        onRoleChange={handleRoleChange}
        onSearchRoles={handleSearchRoles}
        onToggleAudit={handleToggleAudit}
        onOpenRouteDrawer={handleOpenRouteDrawer}
        onRefreshCatalog={handleRefreshCatalog}
      />

      <RouteAuditPopover
        open={expanded && auditOpen}
        drawerOpen={expanded && (drawerOpen || routeDrawerOpen)}
        isMobile={isMobile}
        isTablet={isTablet}
        pathname={currentPathname}
        matchedRoute={matchedRoute}
        snapshotItems={snapshotItems}
        featurePoints={featurePoints}
        canEdit={canEdit}
        canDelete={canDelete}
        canEditRoute={canEditRoute}
        canCreateRoute={canCreateRoute}
        deleting={deleting}
        onClose={() => setAuditOpen(false)}
        onOpenRouteDrawer={handleOpenRouteDrawer}
        onLocateAndConfigure={handleLocateAndConfigure}
        onEditUnmounted={handleEditUnmounted}
        onDeleteUnmounted={handleConfirmDeleteUnmounted}
      />

      <InspectConfigDrawer
        open={expanded && drawerOpen}
        isMobile={isMobile}
        isTablet={isTablet}
        target={drawerTarget}
        existingRecord={existingRecord}
        matchedRoute={matchedRoute}
        routes={routes}
        featurePoints={featurePoints}
        permissionOptions={permissionOptions}
        accessibleRoles={resolvedAccessibleRoles}
        accessibleRolesLoading={accessibleRolesLoading}
        rolePreview={inspect.rolePreview}
        canCreate={canCreate}
        canEdit={canEdit}
        canDelete={canDelete}
        canCreatePermission={canCreatePermission}
        currentPathname={currentPathname}
        canCreateRoute={canCreateRoute}
        creatingRoute={creatingRoute}
        saving={saving}
        deleting={deleting}
        creatingPermission={creatingPermission}
        onClose={handleCloseDrawer}
        onSubmit={handleSubmitDrawer}
        onDelete={handleDeleteFeaturePoint}
        onCreatePermission={handleCreatePermission}
        onCreateRoute={handleQuickCreateRoute}
      />

      <RouteConfigDrawer
        open={expanded && routeDrawerOpen}
        isMobile={isMobile}
        isTablet={isTablet}
        currentPathname={currentPathname}
        existingRoute={matchedRoute}
        routes={routes}
        featurePoints={featurePoints}
        permissionOptions={permissionOptions}
        accessibleRoles={resolvedRouteAccessibleRoles}
        accessibleRolesLoading={routeAccessibleRolesLoading}
        rolePreview={inspect.rolePreview}
        canCreateRoute={canCreateRoute}
        canEditRoute={canEditRoute}
        canDeleteRoute={canDeleteRoute}
        canCreatePermission={canCreatePermission}
        saving={routeSaving}
        deleting={routeDeleting}
        creatingPermission={creatingPermission}
        onClose={handleCloseRouteDrawer}
        onSubmit={handleSubmitRouteDrawer}
        onDelete={handleDeleteRoute}
        onCreatePermission={handleCreatePermission}
      />
    </div>
  );
};

/**
 * 处于 React Router 上下文内时的路径读取桥接组件
 */
const RouterAwareFeaturePointInspector: React.FC<FeaturePointInspectorProps> = (props) => {
  const location = useLocation();
  const routerPathname = normalizeInspectPathname(location.pathname || '/');
  return <FeaturePointInspectorInner {...props} routerPathname={routerPathname} />;
};

/**
 * 通用应用内功能点巡检与实时配置组件
 * - 通过 `useFeaturePointInspect()` 在本窗口直接完成圈选、角色视角预览、本页清单审计及一键建档更新；
 * - 未传 `adapter` 时自动复用 `ConfigProvider` 中的 `request` / `responseIsSuccess` 对接 `easy-auth-client` 接口；
 * - 当外层门户宿主（postMessage）建立控制连接时默认自动隐身退让，避免双工具条冲突。
 *
 * @param props 组件属性
 * @returns 功能点巡检配置器组件
 */
const FeaturePointInspector: React.FC<FeaturePointInspectorProps> = (props) => {
  const inRouter = useInRouterContext();
  if (inRouter) {
    return <RouterAwareFeaturePointInspector {...props} />;
  }
  return <FeaturePointInspectorInner {...props} routerPathname={null} />;
};

export default FeaturePointInspector;
