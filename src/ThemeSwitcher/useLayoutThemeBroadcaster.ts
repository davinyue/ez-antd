import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import {
  EZ_THEME_SYNC_STORAGE_KEY,
  broadcastThemeToIframe,
  createLayoutThemeSyncPayload,
  createThemeSyncMessage,
  getSafeSameOrigin,
  isSameLayoutThemeSyncPayload,
  isThemeSyncRequestMessage,
  writeSyncedLayoutTheme,
  type LayoutThemeSyncPayload,
} from './themeSync';
import type { LayoutThemeConfig } from './types';

/**
 * 同域主题广播 Hook 入参（供 PortalLayout 与 AppLayout 作为宿主壳集成同域 iframe 时共用）
 */
export interface UseLayoutThemeBroadcasterOptions {
  /** 是否开启向同域 iframe 同步主题，默认 true */
  enabled?: boolean;
  /** 共享存储与消息通道 key，默认 EZ_THEME_SYNC_STORAGE_KEY */
  storageKey?: string;
  /** 当前生效的完整布局主题配置 */
  resolvedThemeConfig: Required<LayoutThemeConfig>;
  /** 当前最终解算的暗黑状态 */
  resolvedDark: boolean;
  /** 首次挂载且尚无变更时是否立即写入 localStorage，默认 true；AppLayout 在未显式配置/交互前设为 false，避免独立新开页签误覆盖同域门户缓存 */
  writeStorageOnMount?: boolean;
  /** 写入 localStorage 时是否标记为用户持久化偏好，默认 true；未交互的默认挂载可传 false 仅作 iframe 冷启动镜像 */
  persistRecord?: boolean;
}

/**
 * 同域主题广播 Hook 返回值
 */
export interface UseLayoutThemeBroadcasterResult {
  /** 注册一个已加载的同源 iframe 元素并立即推送当前主题 */
  registerIframe: (key: string, iframe: HTMLIFrameElement) => void;
  /** 根据活跃页签 key 集合清理已关闭/已卸载的 iframe 与子窗口引用 */
  pruneIframes: (activeKeys: ReadonlySet<string>) => void;
}

/**
 * 布局同域主题广播 Hook（内部共用）
 *
 * 供 PortalLayout 与 AppLayout（非 iframe 顶层宿主态）共同复用：
 * - 主题变更时写入同域 localStorage 并向全部已登记 iframe 及握手子窗口定向 postMessage 广播；
 * - 监听同源子 iframe 挂载时的 `EZ_THEME_SYNC_REQUEST_TYPE` 握手请求并即时回推最新主题；
 * - 按原始值字段构造载荷依赖，避免父组件内联对象重渲染引发冗余广播风暴；
 * - 通道切换、停用或卸载时自动清理旧子窗口引用，防止内存泄漏与跨通道污染。
 */
export function useLayoutThemeBroadcaster(
  options: UseLayoutThemeBroadcasterOptions,
): UseLayoutThemeBroadcasterResult {
  const {
    enabled = true,
    storageKey = EZ_THEME_SYNC_STORAGE_KEY,
    resolvedThemeConfig,
    resolvedDark,
    writeStorageOnMount = true,
    persistRecord = true,
  } = options;

  const iframeElementsRef = useRef<Map<string, HTMLIFrameElement>>(new Map());
  const syncedChildWindowsRef = useRef<Set<Window>>(new Set());
  const lastObservedBroadcastRef = useRef<{
    storageKey: string;
    payload: LayoutThemeSyncPayload;
  } | null>(null);

  const currentSyncPayload = useMemo(
    () =>
      createLayoutThemeSyncPayload(
        {
          mode: resolvedThemeConfig.mode,
          siderTheme: resolvedThemeConfig.siderTheme,
          colorPrimary: resolvedThemeConfig.colorPrimary,
          compact: resolvedThemeConfig.compact,
          borderRadius: resolvedThemeConfig.borderRadius,
        },
        resolvedDark,
      ),
    [
      resolvedDark,
      resolvedThemeConfig.borderRadius,
      resolvedThemeConfig.colorPrimary,
      resolvedThemeConfig.compact,
      resolvedThemeConfig.mode,
      resolvedThemeConfig.siderTheme,
    ],
  );

  const currentSyncPayloadRef = useRef(currentSyncPayload);
  useLayoutEffect(() => {
    currentSyncPayloadRef.current = currentSyncPayload;
  }, [currentSyncPayload]);

  // 主题变化时写入 localStorage 并向全部已加载同源 iframe 与已握手子窗口广播（兼容 StrictMode 幂等重入与通道切换）
  useEffect(() => {
    if (!enabled) {
      lastObservedBroadcastRef.current = null;
      return;
    }

    const prevObserved = lastObservedBroadcastRef.current;
    const isSameChannel = prevObserved !== null && prevObserved.storageKey === storageKey;
    const hasPayloadChanged =
      isSameChannel && !isSameLayoutThemeSyncPayload(prevObserved.payload, currentSyncPayload);

    lastObservedBroadcastRef.current = {
      storageKey,
      payload: currentSyncPayload,
    };

    if (writeStorageOnMount || hasPayloadChanged) {
      writeSyncedLayoutTheme(currentSyncPayload, storageKey, { persisted: persistRecord });
    }

    const safeOrigin = getSafeSameOrigin();
    const sentWindows = new Set<Window>();

    iframeElementsRef.current.forEach((iframe, key) => {
      if (!iframe.isConnected) {
        iframeElementsRef.current.delete(key);
        return;
      }
      if (iframe.contentWindow) {
        sentWindows.add(iframe.contentWindow);
      }
      broadcastThemeToIframe(iframe, currentSyncPayload, storageKey);
    });

    if (safeOrigin && syncedChildWindowsRef.current.size > 0) {
      const message = createThemeSyncMessage(currentSyncPayload, storageKey);
      syncedChildWindowsRef.current.forEach((childWindow) => {
        try {
          if (childWindow.closed) {
            syncedChildWindowsRef.current.delete(childWindow);
            return;
          }
          if (!sentWindows.has(childWindow)) {
            childWindow.postMessage(message, safeOrigin);
          }
        } catch {
          syncedChildWindowsRef.current.delete(childWindow);
        }
      });
    }
  }, [currentSyncPayload, enabled, persistRecord, storageKey, writeStorageOnMount]);

  // 监听同源子 iframe 挂载时的主题拉取握手请求（兼容无痕/禁用 localStorage 及任意业务内嵌 iframe）
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') {
      return undefined;
    }
    const safeOrigin = getSafeSameOrigin();
    if (!safeOrigin) {
      return undefined;
    }

    const handleThemeRequest = (event: MessageEvent) => {
      if (event.origin !== safeOrigin || !event.source || event.source === window) {
        return;
      }
      if (!isThemeSyncRequestMessage(event.data, storageKey)) {
        return;
      }
      const sourceWindow = event.source as Window;
      syncedChildWindowsRef.current.add(sourceWindow);
      try {
        sourceWindow.postMessage(
          createThemeSyncMessage(currentSyncPayloadRef.current, storageKey),
          safeOrigin,
        );
      } catch {
        syncedChildWindowsRef.current.delete(sourceWindow);
      }
    };

    window.addEventListener('message', handleThemeRequest);
    const childWindows = syncedChildWindowsRef.current;
    return () => {
      window.removeEventListener('message', handleThemeRequest);
      childWindows.clear();
    };
  }, [enabled, storageKey]);

  useEffect(() => {
    const iframes = iframeElementsRef.current;
    const childWindows = syncedChildWindowsRef.current;
    return () => {
      iframes.clear();
      childWindows.clear();
    };
  }, []);

  const registerIframe = useCallback(
    (key: string, iframe: HTMLIFrameElement) => {
      iframeElementsRef.current.set(key, iframe);
      if (enabled) {
        broadcastThemeToIframe(iframe, currentSyncPayloadRef.current, storageKey);
      }
    },
    [enabled, storageKey],
  );

  const pruneIframes = useCallback((activeKeys: ReadonlySet<string>) => {
    iframeElementsRef.current.forEach((iframe, key) => {
      if (!activeKeys.has(key) || !iframe.isConnected) {
        iframeElementsRef.current.delete(key);
      }
    });
    syncedChildWindowsRef.current.forEach((childWindow) => {
      try {
        if (childWindow.closed) {
          syncedChildWindowsRef.current.delete(childWindow);
        }
      } catch {
        syncedChildWindowsRef.current.delete(childWindow);
      }
    });
  }, []);

  return {
    registerIframe,
    pruneIframes,
  };
}
