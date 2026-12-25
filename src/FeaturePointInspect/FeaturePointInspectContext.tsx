import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useInRouterContext, useLocation } from 'react-router';
import { EZ_CONFIG_INSPECT_HOOK, type EzConfigInspectHook } from '../ConfigProvider/inspectHook';
import type { EzAntdConfig, FeaturePointPermissionMap } from '../ConfigProvider/types';
import { evaluateAccess } from '../ConfigProvider/utils';
import compare from '../utils/compare';
import { useFeaturePointInspectStyle } from './FeaturePointInspect.styles';
import {
  EZ_FP_INSPECT_CHANNEL,
  createInspectProbeMessage,
  getSafeInspectOrigin,
  isInspectHostMessage,
  isInspectOriginAllowed,
  normalizeAllowedOrigins,
  normalizeInspectPathname,
  postInspectProbeMessage,
} from './protocol';
import type {
  FeaturePointInspectContextValue,
  FeaturePointInspectItemSnapshot,
  FeaturePointInspectMode,
  FeaturePointInspectProbeMessage,
  FeaturePointInspectSelectPayload,
  FeaturePointInspectSnapshot,
  FeaturePointRolePreview,
} from './types';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const EMPTY_CONFIG: EzAntdConfig = {};
const EMPTY_PERMISSIONS: FeaturePointPermissionMap = {};

interface MountedComponentEntry {
  componentHint?: string;
}

// --- 模块级 history.pushState / replaceState 引用计数订阅 ---
const historySubscribers = new Set<() => void>();
let pushPatched = false;
let replacePatched = false;
let installedPushOrig: History['pushState'] | null = null;
let installedReplaceOrig: History['replaceState'] | null = null;
let installedPushWrapper: History['pushState'] | null = null;
let installedReplaceWrapper: History['replaceState'] | null = null;

function notifyHistorySubscribers(): void {
  historySubscribers.forEach((listener) => {
    listener();
  });
}

function subscribeHistoryChange(listener: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.history === 'undefined') {
    return () => undefined;
  }

  if (!pushPatched) {
    const origPush = window.history.pushState;
    const wrapper: History['pushState'] = function patchedPushState(
      this: History,
      ...args: Parameters<History['pushState']>
    ) {
      const result = origPush.apply(this, args);
      notifyHistorySubscribers();
      return result;
    };
    installedPushOrig = origPush;
    installedPushWrapper = wrapper;
    window.history.pushState = wrapper;
    pushPatched = true;
  }

  if (!replacePatched) {
    const origReplace = window.history.replaceState;
    const wrapper: History['replaceState'] = function patchedReplaceState(
      this: History,
      ...args: Parameters<History['replaceState']>
    ) {
      const result = origReplace.apply(this, args);
      notifyHistorySubscribers();
      return result;
    };
    installedReplaceOrig = origReplace;
    installedReplaceWrapper = wrapper;
    window.history.replaceState = wrapper;
    replacePatched = true;
  }

  historySubscribers.add(listener);

  return () => {
    historySubscribers.delete(listener);
    if (historySubscribers.size === 0) {
      if (
        pushPatched
        && installedPushOrig
        && window.history.pushState === installedPushWrapper
      ) {
        window.history.pushState = installedPushOrig;
        installedPushOrig = null;
        installedPushWrapper = null;
        pushPatched = false;
      }
      if (
        replacePatched
        && installedReplaceOrig
        && window.history.replaceState === installedReplaceWrapper
      ) {
        window.history.replaceState = installedReplaceOrig;
        installedReplaceOrig = null;
        installedReplaceWrapper = null;
        replacePatched = false;
      }
    }
  };
}

// --- 模块级 document.documentElement 巡检状态与 hashId 引用计数 ---
let activeInspectRootCount = 0;
const activeInspectModeStack: FeaturePointInspectMode[] = [];
const hashIdRefCounts = new Map<string, number>();

function acquireDocumentInspectState(mode: FeaturePointInspectMode): () => void {
  if (typeof document === 'undefined') {
    return () => undefined;
  }
  const root = document.documentElement;
  activeInspectRootCount += 1;
  activeInspectModeStack.push(mode);
  root.setAttribute('data-ez-fp-inspect', 'active');
  root.setAttribute('data-ez-fp-inspect-mode', mode);

  return () => {
    activeInspectRootCount = Math.max(0, activeInspectRootCount - 1);
    const idx = activeInspectModeStack.lastIndexOf(mode);
    if (idx >= 0) {
      activeInspectModeStack.splice(idx, 1);
    }
    if (activeInspectRootCount === 0) {
      root.removeAttribute('data-ez-fp-inspect');
      root.removeAttribute('data-ez-fp-inspect-mode');
    } else {
      const remainingMode =
        activeInspectModeStack[activeInspectModeStack.length - 1] ?? 'inspect';
      root.setAttribute('data-ez-fp-inspect', 'active');
      root.setAttribute('data-ez-fp-inspect-mode', remainingMode);
    }
  };
}

function acquireDocumentHashId(hashId: string): () => void {
  if (!hashId || typeof document === 'undefined') {
    return () => undefined;
  }
  const root = document.documentElement;
  const prev = hashIdRefCounts.get(hashId) ?? 0;
  hashIdRefCounts.set(hashId, prev + 1);
  if (prev === 0) {
    root.classList.add(hashId);
  }

  return () => {
    const next = (hashIdRefCounts.get(hashId) ?? 1) - 1;
    if (next <= 0) {
      hashIdRefCounts.delete(hashId);
      root.classList.remove(hashId);
    } else {
      hashIdRefCounts.set(hashId, next);
    }
  };
}

const DEFAULT_INSPECT_CONTEXT: FeaturePointInspectContextValue = {
  enabled: false,
  hostConnected: false,
  active: false,
  mode: 'inspect',
  selectedCode: null,
  rolePreview: null,
  snapshot: null,
  lastSelection: null,
  registerComponent: () => () => undefined,
  selectCode: () => undefined,
  enterInspect: () => undefined,
  exitInspect: () => undefined,
  setInspectMode: () => undefined,
  setRolePreview: () => undefined,
  highlightCode: () => undefined,
  syncPermissions: () => undefined,
  requestSnapshot: () => null,
  clearSelection: () => undefined,
};

/**
 * 对比两份快照的实质内容是否一致（忽略 timestamp），避免状态重复更新引发循环渲染
 */
function isSnapshotContentEqual(
  prev: FeaturePointInspectSnapshot | null,
  next: FeaturePointInspectSnapshot,
): boolean {
  if (!prev) {
    return false;
  }
  return (
    prev.pathname === next.pathname
    && prev.fullPath === next.fullPath
    && prev.title === next.title
    && compare(prev.items, next.items)
  );
}

/**
 * 从目标 DOM 元素提取可读文案提示，便于巡检新建功能点时自动预填名称
 */
function extractElementLabelHint(element: Element): string | undefined {
  const candidates = [
    element.getAttribute('aria-label'),
    element.getAttribute('title'),
    element.textContent,
  ];
  for (const raw of candidates) {
    const normalized = typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim() : '';
    if (normalized) {
      return normalized.slice(0, 40);
    }
  }
  return undefined;
}

/**
 * 功能点巡检运行时上下文
 */
export const FeaturePointInspectContext =
  createContext<FeaturePointInspectContextValue>(DEFAULT_INSPECT_CONTEXT);

/**
 * 读取当前功能点巡检运行时上下文
 *
 * @returns 巡检运行时上下文对象
 */
export function useFeaturePointInspect(): FeaturePointInspectContextValue {
  return useContext(FeaturePointInspectContext);
}

/**
 * 仅在巡检激活态挂载的样式注入器，确保未启用巡检时产生零 CSS-in-JS 开销
 */
const FeaturePointInspectStyleInjector: React.FC = () => {
  const { hashId } = useFeaturePointInspectStyle();

  useEffect(() => {
    return acquireDocumentHashId(hashId);
  }, [hashId]);

  return null;
};

/**
 * 来自 React Router 的真实路由位置快照（已自动剥离 BrowserRouter/HashRouter/MemoryRouter 的 basename）
 */
interface RouterLocationSnapshot {
  /** 标准化且不含 basename 的路径 */
  pathname: string;
  /** 完整路由路径（含 search 与 hash） */
  fullPath: string;
}

/**
 * 获取当前浏览器标准化路径与路由变更唯一键（无 React Router 上下文时的降级方案）
 */
function getWindowRouteInfo(): { pathname: string; routeKey: string } {
  if (typeof window === 'undefined' || !window.location) {
    return { pathname: '/', routeKey: '/' };
  }
  const rawPath = window.location.pathname || '/';
  const rawHash = window.location.hash || '';
  if (rawHash.startsWith('#/')) {
    const hashPath = rawHash.slice(1).split('?')[0] || '/';
    return {
      pathname: normalizeInspectPathname(hashPath),
      routeKey: `${rawPath}#${hashPath}`,
    };
  }
  const normalizedPath = normalizeInspectPathname(rawPath);
  return {
    pathname: normalizedPath,
    routeKey: `${normalizedPath}${rawHash}`,
  };
}

/**
 * 获取当前浏览器完整路径（含 search 与 hash）
 */
function getWindowFullPath(): string {
  if (typeof window === 'undefined' || !window.location) {
    return '/';
  }
  return `${window.location.pathname || '/'}${window.location.search || ''}${window.location.hash || ''}`;
}

/**
 * 功能点巡检探针 Provider 属性接口
 */
export interface FeaturePointInspectProviderProps {
  /** 来自 ConfigProvider 的原始配置对象 */
  config?: EzAntdConfig;
  /** 子节点或接收增强后有效配置的渲染回调 */
  children: React.ReactNode | ((effectiveConfig: EzAntdConfig) => React.ReactNode);
}

/**
 * 功能点巡检探针内部实现组件属性
 */
interface FeaturePointInspectProviderCoreProps extends FeaturePointInspectProviderProps {
  /** 处于 React Router 内时由外层桥接传入的真实路由快照；脱离 Router 时为 null */
  routerLocation: RouterLocationSnapshot | null;
}

/**
 * 功能点巡检探针核心实现
 * 负责维护页面级功能点采集、角色预览与临时覆写、跨窗口安全协议通信及高亮点击拦截
 */
const FeaturePointInspectProviderCore: React.FC<FeaturePointInspectProviderCoreProps> = ({
  config: rawConfig = EMPTY_CONFIG,
  routerLocation,
  children,
}) => {
  const inspectOption = rawConfig.featurePointInspect;
  const enabled =
    inspectOption === false
      ? false
      : typeof inspectOption === 'object'
        ? inspectOption.enabled ?? true
        : true;
  const channel =
    (typeof inspectOption === 'object' && inspectOption.channel) || EZ_FP_INSPECT_CHANNEL;
  const allowedOrigins =
    typeof inspectOption === 'object' ? inspectOption.allowedOrigins : undefined;
  const isRouterManaged = routerLocation !== null;
  const routerPathname = routerLocation?.pathname ?? null;
  const routerFullPath = routerLocation?.fullPath ?? null;

  const [active, setActive] = useState(false);
  const [hostConnected, setHostConnected] = useState(false);
  const [mode, setMode] = useState<FeaturePointInspectMode>('inspect');
  const [rolePreview, setRolePreview] = useState<FeaturePointRolePreview | null>(null);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [permissionOverrides, setPermissionOverrides] =
    useState<FeaturePointPermissionMap>(EMPTY_PERMISSIONS);
  const [snapshot, setSnapshot] = useState<FeaturePointInspectSnapshot | null>(null);
  const [lastSelection, setLastSelection] = useState<FeaturePointInspectSelectPayload | null>(null);

  // 动态禁用 featurePointInspect 时立即清理全部激活态、宿主连接态与临时覆写
  if (
    !enabled
    && (active
      || hostConnected
      || mode !== 'inspect'
      || rolePreview !== null
      || selectedCode !== null
      || snapshot !== null
      || lastSelection !== null
      || Object.keys(permissionOverrides).length > 0)
  ) {
    setActive(false);
    setHostConnected(false);
    setMode('inspect');
    setRolePreview(null);
    setSelectedCode(null);
    setSnapshot(null);
    setLastSelection(null);
    setPermissionOverrides(EMPTY_PERMISSIONS);
  }

  const effectiveActive = enabled && active;

  const mountedMapRef = useRef<Map<string, Map<string, MountedComponentEntry>>>(new Map());
  const imperativeCodesRef = useRef<Set<string>>(new Set());
  const routerLocationRef = useRef<RouterLocationSnapshot | null>(routerLocation);
  const lastRouteKeyRef = useRef<string>(routerPathname ?? getWindowRouteInfo().routeKey);
  const hostWindowRef = useRef<Window | null>(null);
  const hostOriginRef = useRef<string | null>(null);
  const snapshotScheduledRef = useRef(false);
  const unmountedRef = useRef(false);

  const enabledRef = useRef(enabled);
  const activeRef = useRef(effectiveActive);
  const channelRef = useRef(channel);
  const allowedOriginsRef = useRef(allowedOrigins);
  const rawConfigRef = useRef(rawConfig);

  useIsomorphicLayoutEffect(() => {
    enabledRef.current = enabled;
    activeRef.current = effectiveActive;
    channelRef.current = channel;
    allowedOriginsRef.current = allowedOrigins;
    routerLocationRef.current = routerLocation;
    rawConfigRef.current = rawConfig;
  }, [enabled, effectiveActive, channel, allowedOrigins, routerLocation, rawConfig]);

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
    };
  }, []);

  useEffect(() => {
    if (!enabled) {
      hostWindowRef.current = null;
      hostOriginRef.current = null;
    }
  }, [enabled]);

  /**
   * 检测路径或 hash 路由变化并清理上一页遗留的命令式功能点采集记录
   */
  const syncPathnameIfChanged = useCallback(
    (overrideRouterPathname?: string | null): { pathname: string; changed: boolean } => {
      const activeRouterPath =
        overrideRouterPathname !== undefined
          ? overrideRouterPathname
          : routerLocationRef.current?.pathname ?? null;
      const info =
        activeRouterPath !== null
          ? { pathname: activeRouterPath, routeKey: activeRouterPath }
          : getWindowRouteInfo();
      const changed = info.routeKey !== lastRouteKeyRef.current;
      if (changed) {
        lastRouteKeyRef.current = info.routeKey;
        imperativeCodesRef.current.clear();
      }
      return { pathname: info.pathname, changed };
    },
    [],
  );

  /**
   * 向宿主窗口发送探针消息（优先校验并回复已绑定宿主；跨源 iframe 跳过 selfOrigin 避免控制台红字报错）
   */
  const sendProbeMessage = useCallback((message: FeaturePointInspectProbeMessage) => {
    if (typeof window === 'undefined') {
      return;
    }

    if (hostWindowRef.current && hostOriginRef.current) {
      if (isInspectOriginAllowed(hostOriginRef.current, allowedOriginsRef.current)) {
        postInspectProbeMessage(hostWindowRef.current, message, hostOriginRef.current);
      }
      return;
    }

    if (window.parent && window.parent !== window) {
      const safeOrigin = getSafeInspectOrigin();
      const extraAllowed = normalizeAllowedOrigins(allowedOriginsRef.current);
      let parentAccessState: 'same-origin' | 'cross-origin' | 'unknown' = 'unknown';

      try {
        const parentOrigin = window.parent.location?.origin;
        if (parentOrigin) {
          parentAccessState = parentOrigin === safeOrigin ? 'same-origin' : 'cross-origin';
        }
      } catch {
        parentAccessState = 'cross-origin';
      }

      if (parentAccessState === 'same-origin') {
        if (safeOrigin) {
          postInspectProbeMessage(window.parent, message, safeOrigin);
        }
        return;
      }

      if (parentAccessState === 'cross-origin') {
        extraAllowed.forEach((targetOrigin) => {
          if (targetOrigin !== safeOrigin) {
            postInspectProbeMessage(window.parent, message, targetOrigin);
          }
        });
        return;
      }

      // 部分测试环境（如 jsdom）未定义 parent.location 时回退完整安全白名单
      const targets = new Set<string>();
      if (safeOrigin) {
        targets.add(safeOrigin);
      }
      extraAllowed.forEach((targetOrigin) => {
        targets.add(targetOrigin);
      });
      targets.forEach((targetOrigin) => {
        postInspectProbeMessage(window.parent, message, targetOrigin);
      });
    }
  }, []);

  const scheduleSnapshotRef = useRef<() => void>(() => undefined);

  const recordImperative = useCallback(
    (code: string) => {
      if (!enabledRef.current || !code) {
        return;
      }
      const { changed } = syncPathnameIfChanged(routerPathname);
      const isNewCode = !imperativeCodesRef.current.has(code);
      if (isNewCode) {
        imperativeCodesRef.current.add(code);
      }
      if ((isNewCode || changed) && activeRef.current) {
        scheduleSnapshotRef.current();
      }
    },
    [routerPathname, syncPathnameIfChanged],
  );

  const effectiveConfig = useMemo<EzAntdConfig>(() => {
    if (!enabled) {
      return rawConfig;
    }

    const nextConfig: EzAntdConfig & { [EZ_CONFIG_INSPECT_HOOK]?: EzConfigInspectHook } = {
      ...rawConfig,
    };
    const overrideKeys = Object.keys(permissionOverrides);

    if (effectiveActive && rolePreview) {
      const permissionSet = new Set(rolePreview.permissions);
      nextConfig.isAuthenticated = () => rolePreview.authenticated;
      nextConfig.hasPermission = (permission) => {
        if (!permission) {
          return false;
        }
        if (Array.isArray(permission)) {
          return permission.some(
            (item) => typeof item === 'string' && permissionSet.has(item),
          );
        }
        return permissionSet.has(permission);
      };
    }

    if (effectiveActive && overrideKeys.length > 0) {
      nextConfig.getFeaturePointPermissions = () => ({
        ...(rawConfig.getFeaturePointPermissions?.() || {}),
        ...permissionOverrides,
      });
    }

    // eslint-disable-next-line react-hooks/refs -- 仅挂载不可枚举 Symbol 回调供后续命令式评估调用，渲染期不读取 ref
    Object.defineProperty(nextConfig, EZ_CONFIG_INSPECT_HOOK, {
      value: {
        recordImperative,
        rawConfig,
      },
      enumerable: false,
      configurable: true,
      writable: true,
    });
    return nextConfig;
  }, [enabled, rawConfig, effectiveActive, rolePreview, permissionOverrides, recordImperative]);

  const effectiveConfigRef = useRef(effectiveConfig);
  useIsomorphicLayoutEffect(() => {
    effectiveConfigRef.current = effectiveConfig;
  }, [effectiveConfig]);

  /**
   * 构造当前页面功能点快照
   */
  const buildSnapshot = useCallback((): FeaturePointInspectSnapshot => {
    const { pathname } = syncPathnameIfChanged();
    const allCodes = new Set<string>();

    mountedMapRef.current.forEach((instances, code) => {
      if (instances.size > 0) {
        allCodes.add(code);
      }
    });
    imperativeCodesRef.current.forEach((code) => {
      allCodes.add(code);
    });

    const items: FeaturePointInspectItemSnapshot[] = Array.from(allCodes)
      .sort((a, b) => a.localeCompare(b))
      .map((code) => {
        const instances = mountedMapRef.current.get(code);
        const mountCount = instances?.size ?? 0;
        const sources: Array<'component' | 'imperative'> = [];
        if (mountCount > 0) {
          sources.push('component');
        }
        if (imperativeCodesRef.current.has(code)) {
          sources.push('imperative');
        }

        const hintSet = new Set<string>();
        instances?.forEach((entry) => {
          if (entry.componentHint) {
            hintSet.add(entry.componentHint);
          }
        });

        const evaluation = evaluateAccess(
          { type: 'featurePoint', code },
          effectiveConfigRef.current,
          { skipInspectRecord: true },
        );
        const actualAllowed = evaluateAccess(
          { type: 'featurePoint', code },
          rawConfigRef.current,
          { skipInspectRecord: true },
        ).allowed;

        return {
          code,
          sources,
          mountCount,
          componentHints: Array.from(hintSet),
          evaluation,
          actualAllowed,
        };
      });

    return {
      pathname,
      fullPath: routerLocationRef.current
        ? routerLocationRef.current.fullPath
        : getWindowFullPath(),
      title: typeof document !== 'undefined' ? document.title || undefined : undefined,
      items,
      timestamp: Date.now(),
    };
  }, [syncPathnameIfChanged]);

  const emitSnapshotNow = useCallback((): FeaturePointInspectSnapshot | null => {
    if (!enabledRef.current) {
      return null;
    }
    const nextSnapshot = buildSnapshot();
    if (activeRef.current) {
      setSnapshot((prev) => (isSnapshotContentEqual(prev, nextSnapshot) ? prev : nextSnapshot));
    }
    sendProbeMessage(
      createInspectProbeMessage(
        {
          event: 'snapshot',
          snapshot: nextSnapshot,
        },
        channelRef.current,
      ),
    );
    return nextSnapshot;
  }, [buildSnapshot, sendProbeMessage]);

  const scheduleSnapshot = useCallback(() => {
    if (!enabledRef.current || !activeRef.current || snapshotScheduledRef.current) {
      return;
    }
    snapshotScheduledRef.current = true;
    Promise.resolve().then(() => {
      snapshotScheduledRef.current = false;
      if (unmountedRef.current || !enabledRef.current || !activeRef.current) {
        return;
      }
      emitSnapshotNow();
    });
  }, [emitSnapshotNow]);

  useIsomorphicLayoutEffect(() => {
    scheduleSnapshotRef.current = scheduleSnapshot;
  }, [scheduleSnapshot]);

  const registerComponent = useCallback(
    (instanceId: string, code: string, componentHint?: string) => {
      if (!enabledRef.current || !code) {
        return () => undefined;
      }

      let entries = mountedMapRef.current.get(code);
      if (!entries) {
        entries = new Map();
        mountedMapRef.current.set(code, entries);
      }
      entries.set(instanceId, { componentHint });
      scheduleSnapshotRef.current();

      return () => {
        const currentEntries = mountedMapRef.current.get(code);
        if (currentEntries) {
          currentEntries.delete(instanceId);
          if (currentEntries.size === 0) {
            mountedMapRef.current.delete(code);
          }
        }
        scheduleSnapshotRef.current();
      };
    },
    [],
  );

  // 激活态、全局配置、预览或覆写变更时主动同步快照
  useEffect(() => {
    if (!enabled || !effectiveActive) {
      return;
    }
    scheduleSnapshot();
  }, [enabled, effectiveActive, rawConfig, rolePreview, permissionOverrides, scheduleSnapshot]);

  // 基于引用计数同步文档根节点巡检属性，防止未启用或嵌套 Provider 误清除外部激活态
  useEffect(() => {
    if (!effectiveActive) {
      return undefined;
    }
    return acquireDocumentInspectState(mode);
  }, [effectiveActive, mode]);

  const enterInspectLocal = useCallback(
    (options?: {
      mode?: FeaturePointInspectMode;
      rolePreview?: FeaturePointRolePreview | null;
      permissionOverrides?: FeaturePointPermissionMap;
    }) => {
      if (!enabledRef.current) {
        return;
      }
      setActive(true);
      if (options?.mode) {
        setMode(options.mode);
      }
      if (options && options.rolePreview !== undefined) {
        const nextRolePreview = options.rolePreview ?? null;
        setRolePreview((prev) => (compare(prev, nextRolePreview) ? prev : nextRolePreview));
      }
      if (options && options.permissionOverrides !== undefined) {
        const nextOverrides = options.permissionOverrides || EMPTY_PERMISSIONS;
        setPermissionOverrides((prev) => (compare(prev, nextOverrides) ? prev : nextOverrides));
      }
    },
    [],
  );

  const exitInspectLocal = useCallback(() => {
    setActive(false);
    setMode('inspect');
    setRolePreview(null);
    setSelectedCode(null);
    setSnapshot(null);
    setLastSelection(null);
    setPermissionOverrides(EMPTY_PERMISSIONS);
  }, []);

  const setInspectModeLocal = useCallback((nextMode: FeaturePointInspectMode) => {
    setMode(nextMode);
  }, []);

  const setRolePreviewLocal = useCallback((nextPreview: FeaturePointRolePreview | null) => {
    const normalized = nextPreview ?? null;
    setRolePreview((prev) => (compare(prev, normalized) ? prev : normalized));
  }, []);

  const highlightCodeLocal = useCallback((code: string | null, scrollIntoView?: boolean) => {
    setSelectedCode(code);
    if (activeRef.current && scrollIntoView && code && typeof document !== 'undefined') {
      const nodes = document.querySelectorAll('[data-ez-fp-code]');
      for (let i = 0; i < nodes.length; i += 1) {
        const node = nodes[i];
        if (node.getAttribute('data-ez-fp-code') === code) {
          if (typeof (node as HTMLElement).scrollIntoView === 'function') {
            (node as HTMLElement).scrollIntoView({
              behavior: 'smooth',
              block: 'center',
            });
          }
          break;
        }
      }
    }
  }, []);

  const syncPermissionsLocal = useCallback((overrides: FeaturePointPermissionMap) => {
    const nextOverrides = overrides || EMPTY_PERMISSIONS;
    setPermissionOverrides((prev) => (compare(prev, nextOverrides) ? prev : nextOverrides));
  }, []);

  const clearSelectionLocal = useCallback(() => {
    setSelectedCode(null);
    setLastSelection(null);
  }, []);

  // 处于 React Router 上下文内时，随真实路由切换即时同步 pathname 并刷新快照
  useIsomorphicLayoutEffect(() => {
    if (!enabled || !isRouterManaged) {
      return;
    }
    syncPathnameIfChanged(routerPathname);
    if (activeRef.current) {
      scheduleSnapshotRef.current();
    }
  }, [enabled, isRouterManaged, routerPathname, routerFullPath, syncPathnameIfChanged]);

  // 监听宿主控制指令，并在脱离 React Router 时回退监听原生 history/popstate/hashchange
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') {
      return undefined;
    }

    const handleMessage = (event: MessageEvent) => {
      if (!isInspectOriginAllowed(event.origin, allowedOriginsRef.current)) {
        return;
      }
      if (!isInspectHostMessage(event.data, channelRef.current)) {
        return;
      }

      if (
        event.source
        && typeof (event.source as Window).postMessage === 'function'
      ) {
        hostWindowRef.current = event.source as Window;
        hostOriginRef.current = event.origin;
      }

      // 收到合法宿主控制消息即标记已建立门户控制连接（exit 后保持 true 避免本地浮球闪现）
      setHostConnected(true);

      const msg = event.data;
      switch (msg.action) {
        case 'enter':
          enterInspectLocal({
            mode: msg.mode,
            rolePreview: msg.rolePreview,
            permissionOverrides: msg.permissionOverrides,
          });
          break;
        case 'exit':
          exitInspectLocal();
          break;
        case 'set-mode':
          setInspectModeLocal(msg.mode);
          break;
        case 'set-role-preview':
          setRolePreviewLocal(msg.rolePreview ?? null);
          break;
        case 'highlight':
          highlightCodeLocal(msg.code, msg.scrollIntoView);
          break;
        case 'sync-permissions':
          syncPermissionsLocal(msg.permissionOverrides || EMPTY_PERMISSIONS);
          break;
        case 'request-snapshot':
          emitSnapshotNow();
          break;
      }
    };

    const handleRouteChange = () => {
      syncPathnameIfChanged();
      if (activeRef.current) {
        scheduleSnapshot();
      }
    };

    window.addEventListener('message', handleMessage);
    let unsubscribeHistory: (() => void) | undefined;
    if (!isRouterManaged) {
      window.addEventListener('popstate', handleRouteChange);
      window.addEventListener('hashchange', handleRouteChange);
      unsubscribeHistory = subscribeHistoryChange(handleRouteChange);
    }

    // 处于 iframe 内时向父窗口发送初始 ready 握手
    if (window.parent && window.parent !== window) {
      sendProbeMessage(
        createInspectProbeMessage(
          {
            event: 'ready',
            pathname: syncPathnameIfChanged().pathname,
          },
          channelRef.current,
        ),
      );
    }

    return () => {
      window.removeEventListener('message', handleMessage);
      if (!isRouterManaged) {
        window.removeEventListener('popstate', handleRouteChange);
        window.removeEventListener('hashchange', handleRouteChange);
        unsubscribeHistory?.();
      }
    };
  }, [
    enabled,
    isRouterManaged,
    emitSnapshotNow,
    enterInspectLocal,
    exitInspectLocal,
    highlightCodeLocal,
    scheduleSnapshot,
    sendProbeMessage,
    setInspectModeLocal,
    setRolePreviewLocal,
    syncPathnameIfChanged,
    syncPermissionsLocal,
  ]);

  // inspect 模式下在捕获阶段拦截带有 data-ez-fp-code 元素的点击
  useEffect(() => {
    if (!effectiveActive || mode !== 'inspect' || typeof document === 'undefined') {
      return undefined;
    }

    const handleCaptureClick = (event: MouseEvent) => {
      const target = event.target;
      if (!target || typeof (target as Element).closest !== 'function') {
        return;
      }
      const codeEl = (target as Element).closest('[data-ez-fp-code]');
      if (!codeEl) {
        return;
      }
      const code = codeEl.getAttribute('data-ez-fp-code');
      if (!code) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      setSelectedCode(code);

      const rectRaw =
        typeof codeEl.getBoundingClientRect === 'function'
          ? codeEl.getBoundingClientRect()
          : undefined;
      const rect = rectRaw
        ? {
            top: rectRaw.top,
            left: rectRaw.left,
            width: rectRaw.width,
            height: rectRaw.height,
          }
        : undefined;

      const mountedHint = Array.from(mountedMapRef.current.get(code)?.values() || []).find(
        (item) => Boolean(item.componentHint),
      )?.componentHint;
      const componentHint = codeEl.getAttribute('data-ez-fp-hint') || mountedHint || undefined;

      const evaluation = evaluateAccess(
        { type: 'featurePoint', code },
        effectiveConfigRef.current,
        { skipInspectRecord: true },
      );
      const actualAllowed = evaluateAccess(
        { type: 'featurePoint', code },
        rawConfigRef.current,
        { skipInspectRecord: true },
      ).allowed;

      const selectPayload: FeaturePointInspectSelectPayload = {
        code,
        pathname: syncPathnameIfChanged().pathname,
        componentHint,
        labelHint: extractElementLabelHint(codeEl),
        rect,
        evaluation,
        actualAllowed,
      };
      setLastSelection(selectPayload);

      sendProbeMessage(
        createInspectProbeMessage(
          {
            event: 'select',
            payload: selectPayload,
          },
          channelRef.current,
        ),
      );
    };

    document.addEventListener('click', handleCaptureClick, true);
    return () => {
      document.removeEventListener('click', handleCaptureClick, true);
    };
  }, [effectiveActive, mode, sendProbeMessage, syncPathnameIfChanged]);

  const contextValue = useMemo<FeaturePointInspectContextValue>(
    () => ({
      enabled,
      hostConnected: enabled ? hostConnected : false,
      active: effectiveActive,
      mode,
      selectedCode: enabled ? selectedCode : null,
      rolePreview: enabled ? rolePreview : null,
      snapshot: effectiveActive ? snapshot : null,
      lastSelection: effectiveActive ? lastSelection : null,
      registerComponent,
      selectCode: setSelectedCode,
      enterInspect: enterInspectLocal,
      exitInspect: exitInspectLocal,
      setInspectMode: setInspectModeLocal,
      setRolePreview: setRolePreviewLocal,
      highlightCode: highlightCodeLocal,
      syncPermissions: syncPermissionsLocal,
      requestSnapshot: emitSnapshotNow,
      clearSelection: clearSelectionLocal,
    }),
    [
      enabled,
      hostConnected,
      effectiveActive,
      mode,
      selectedCode,
      rolePreview,
      snapshot,
      lastSelection,
      registerComponent,
      enterInspectLocal,
      exitInspectLocal,
      setInspectModeLocal,
      setRolePreviewLocal,
      highlightCodeLocal,
      syncPermissionsLocal,
      emitSnapshotNow,
      clearSelectionLocal,
    ],
  );

  const renderedChildren =
    typeof children === 'function' ? children(effectiveConfig) : children;

  return (
    <FeaturePointInspectContext.Provider value={contextValue}>
      {effectiveActive ? <FeaturePointInspectStyleInjector /> : null}
      {renderedChildren}
    </FeaturePointInspectContext.Provider>
  );
};

/**
 * 处于 React Router 上下文内时的探针桥接壳层：同步读取去除 basename 后的真实路由
 */
const RouterAwareFeaturePointInspectProvider: React.FC<FeaturePointInspectProviderProps> = (
  props,
) => {
  const location = useLocation();
  const pathname = normalizeInspectPathname(location.pathname);
  const fullPath = `${pathname}${location.search || ''}${location.hash || ''}`;
  const routerLocation = useMemo<RouterLocationSnapshot>(
    () => ({ pathname, fullPath }),
    [pathname, fullPath],
  );

  return <FeaturePointInspectProviderCore {...props} routerLocation={routerLocation} />;
};

/**
 * 功能点巡检探针 Provider
 * 在 React Router 内自动读取去掉 basename 的真实路由；脱离 Router 时安全降级到 window.location
 */
export const FeaturePointInspectProvider: React.FC<FeaturePointInspectProviderProps> = (props) => {
  const inRouter = useInRouterContext();
  if (inRouter) {
    return <RouterAwareFeaturePointInspectProvider {...props} />;
  }
  return <FeaturePointInspectProviderCore {...props} routerLocation={null} />;
};
