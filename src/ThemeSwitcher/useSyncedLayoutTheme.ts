import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { theme as antdTheme } from 'antd';
import type { ThemeConfig } from 'antd';
import { DEFAULT_LAYOUT_THEME_CONFIG, LAYOUT_THEME, LAYOUT_THEME_MODE } from './constants';
import {
  EZ_THEME_SYNC_STORAGE_KEY,
  buildAntdThemeFromLayoutConfig,
  createLayoutThemeSyncPayload,
  createThemeSyncRequestMessage,
  detectSystemDarkMode,
  getSafeSameOrigin,
  isSameLayoutThemeSyncPayload,
  isThemeSyncMessage,
  parseLayoutThemeSyncPayload,
  readSyncedLayoutTheme,
  writeSyncedLayoutTheme,
  type LayoutThemeSyncPayload,
} from './themeSync';
import type { LayoutThemeConfig } from './types';

/**
 * `useSyncedLayoutTheme` 入参配置（供方案 B 业务根 `AntdConfigProvider` 与 `AppLayout` iframe 桥接共用）
 */
export interface UseSyncedLayoutThemeOptions {
  /** 是否启用同域主题同步监听，默认 true */
  enabled?: boolean;
  /** 共享存储与消息通道 key，默认 EZ_THEME_SYNC_STORAGE_KEY */
  storageKey?: string;
  /** 尚未收到同步主题时的默认回退配置 */
  fallbackConfig?: LayoutThemeConfig;
  /** 是否监听同域 localStorage `storage` 事件，默认 true */
  listenStorage?: boolean;
  /** 是否监听同源 `postMessage` 广播消息，默认 true */
  listenMessage?: boolean;
  /** 当处于 iframe 中时，挂载后是否主动向同源父门户发送握手请求拉取最新主题，默认 true */
  requestFromParentOnMount?: boolean;
  /** 是否在同步生效时自动将 `document.body` 背景色与文字色同步至当前主题（卸载时自动还原），默认 false */
  syncBodyBackground?: boolean;
}

/**
 * `useSyncedLayoutTheme` 返回值
 */
export interface UseSyncedLayoutThemeResult {
  /** 从同域存储或父门户接收到的最新同步主题载荷（尚未收到时为 null） */
  syncedTheme: LayoutThemeSyncPayload | null;
  /** 是否已接收到有效的同域同步主题 */
  hasSyncedTheme: boolean;
  /** 合并同步载荷与 fallbackConfig 后的完整布局主题配置 */
  themeConfig: Required<LayoutThemeConfig>;
  /** 最终解算后的暗黑状态（已处理 mode='system' 动态监听） */
  resolvedDark: boolean;
  /** 操作系统当前是否处于暗黑模式 */
  systemDark: boolean;
  /** 可直接传给 Ant Design `<ConfigProvider theme={...} />` 的 ThemeConfig */
  antdThemeConfig: ThemeConfig;
  /** 业务侧更新主题并可选写入同域存储（供方案 B 门户/宿主根组件复用） */
  updateSyncedTheme: (
    patch: Partial<LayoutThemeConfig>,
    options?: { persist?: boolean },
  ) => Required<LayoutThemeConfig>;
  /** 业务侧重置主题为默认配置并可选写入同域存储 */
  resetSyncedTheme: (options?: { persist?: boolean }) => Required<LayoutThemeConfig>;
}

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/**
 * 监听操作系统明暗配色偏好
 */
function useSystemDarkPreference(): boolean {
  const [systemDark, setSystemDark] = useState<boolean>(() => detectSystemDarkMode());

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event: MediaQueryListEvent) => {
      setSystemDark(event.matches);
    };
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- 兼容不支持 addEventListener 的旧版 Safari (< 14)
    mediaQuery.addListener(handleChange);
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- 兼容不支持 removeEventListener 的旧版 Safari (< 14)
    return () => mediaQuery.removeListener(handleChange);
  }, []);

  return systemDark;
}

/**
 * 同域主题同步 Hook（方案 B 根级接入标准入口，同时被 `AppLayout` iframe 自动接管复用）
 *
 * 能力涵盖：
 * 1. 首屏同步读取同域 `localStorage`（无白屏闪烁）；
 * 2. 监听同域 `storage` 事件与严格同源校验的 `postMessage` 广播；
 * 3. 在 `iframe` 环境中挂载时自动向同源父门户发起握手拉取（兼容禁用存储 / 无痕模式）；
 * 4. 动态跟踪 `mode='system'` 系统明暗变化并生成可直接传入 `<AntdConfigProvider theme={antdThemeConfig}>` 的配置。
 *
 * @param options 同步配置项
 * @returns 同步后的主题状态、Ant Design ThemeConfig 与更新方法
 */
export function useSyncedLayoutTheme(
  options: UseSyncedLayoutThemeOptions = {},
): UseSyncedLayoutThemeResult {
  const {
    enabled = true,
    storageKey = EZ_THEME_SYNC_STORAGE_KEY,
    fallbackConfig,
    listenStorage = true,
    listenMessage = true,
    requestFromParentOnMount = true,
    syncBodyBackground = false,
  } = options;

  const systemDark = useSystemDarkPreference();
  const [syncedTheme, setSyncedTheme] = useState<LayoutThemeSyncPayload | null>(() =>
    enabled ? readSyncedLayoutTheme(storageKey) : null,
  );
  const [prevEnabled, setPrevEnabled] = useState(enabled);
  const [prevStorageKey, setPrevStorageKey] = useState(storageKey);

  // enabled 或 storageKey 变化时在渲染阶段同步重置为新通道最新缓存
  if (prevEnabled !== enabled || prevStorageKey !== storageKey) {
    setPrevEnabled(enabled);
    setPrevStorageKey(storageKey);
    setSyncedTheme(enabled ? readSyncedLayoutTheme(storageKey) : null);
  }

  const commitSyncedPayload = useCallback((nextPayload: LayoutThemeSyncPayload | null) => {
    setSyncedTheme((prev) => (isSameLayoutThemeSyncPayload(prev, nextPayload) ? prev : nextPayload));
  }, []);

  // 监听同域 localStorage 变化（跨窗口 / 同源 iframe），过滤 sessionStorage 事件避免误清空
  useEffect(() => {
    if (!enabled || !listenStorage || typeof window === 'undefined') {
      return undefined;
    }
    const handleStorage = (event: StorageEvent) => {
      if (event.storageArea) {
        try {
          if (event.storageArea !== window.localStorage) {
            return;
          }
        } catch {
          return;
        }
      }
      if (event.key !== null && event.key !== storageKey) {
        return;
      }
      const nextPayload =
        event.key === storageKey && typeof event.newValue === 'string'
          ? (() => {
              try {
                return parseLayoutThemeSyncPayload(JSON.parse(event.newValue));
              } catch {
                return null;
              }
            })()
          : readSyncedLayoutTheme(storageKey);
      commitSyncedPayload(nextPayload);
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [commitSyncedPayload, enabled, listenStorage, storageKey]);

  // 监听同源父门户 postMessage 广播，并在 iframe 挂载时主动发送握手请求
  useEffect(() => {
    if (!enabled || !listenMessage || typeof window === 'undefined') {
      return undefined;
    }
    const safeOrigin = getSafeSameOrigin();
    if (!safeOrigin) {
      return undefined;
    }

    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== safeOrigin) {
        return;
      }
      if (!isThemeSyncMessage(event.data, storageKey)) {
        return;
      }
      const parsed = parseLayoutThemeSyncPayload(event.data.payload);
      if (parsed) {
        commitSyncedPayload(parsed);
      }
    };

    window.addEventListener('message', handleMessage);

    if (requestFromParentOnMount && window.parent && window.parent !== window) {
      try {
        window.parent.postMessage(createThemeSyncRequestMessage(storageKey), safeOrigin);
      } catch {
        // 忽略受限嵌入环境异常
      }
    }

    return () => window.removeEventListener('message', handleMessage);
  }, [commitSyncedPayload, enabled, listenMessage, requestFromParentOnMount, storageKey]);

  const resolvedFallback = useMemo<Required<LayoutThemeConfig>>(() => {
    const mode =
      fallbackConfig?.mode
      ?? (fallbackConfig?.siderTheme === LAYOUT_THEME.DARK
        ? LAYOUT_THEME_MODE.DARK
        : fallbackConfig?.siderTheme === LAYOUT_THEME.LIGHT
          ? LAYOUT_THEME_MODE.LIGHT
          : DEFAULT_LAYOUT_THEME_CONFIG.mode);
    const fallbackDark =
      mode === LAYOUT_THEME_MODE.DARK || (mode === LAYOUT_THEME_MODE.SYSTEM && systemDark);
    return {
      mode,
      siderTheme: fallbackDark ? LAYOUT_THEME.DARK : LAYOUT_THEME.LIGHT,
      colorPrimary: fallbackConfig?.colorPrimary ?? DEFAULT_LAYOUT_THEME_CONFIG.colorPrimary,
      compact: fallbackConfig?.compact ?? DEFAULT_LAYOUT_THEME_CONFIG.compact,
      borderRadius: fallbackConfig?.borderRadius ?? DEFAULT_LAYOUT_THEME_CONFIG.borderRadius,
    };
  }, [fallbackConfig, systemDark]);

  const activeSource = syncedTheme ?? resolvedFallback;
  const resolvedDark =
    activeSource.mode === LAYOUT_THEME_MODE.DARK
    || (activeSource.mode === LAYOUT_THEME_MODE.SYSTEM && systemDark);

  // 对齐对外暴露的 syncedTheme.resolvedDark / siderTheme（避免 mode='system' 下系统切换明暗后停留在旧快照）
  const liveSyncedTheme = useMemo<LayoutThemeSyncPayload | null>(() => {
    if (!syncedTheme) {
      return null;
    }
    const nextSiderTheme = resolvedDark ? LAYOUT_THEME.DARK : LAYOUT_THEME.LIGHT;
    if (syncedTheme.resolvedDark === resolvedDark && syncedTheme.siderTheme === nextSiderTheme) {
      return syncedTheme;
    }
    return {
      ...syncedTheme,
      resolvedDark,
      siderTheme: nextSiderTheme,
    };
  }, [resolvedDark, syncedTheme]);

  const themeConfig = useMemo<Required<LayoutThemeConfig>>(
    () => ({
      mode: activeSource.mode,
      siderTheme: resolvedDark ? LAYOUT_THEME.DARK : LAYOUT_THEME.LIGHT,
      colorPrimary: activeSource.colorPrimary,
      compact: activeSource.compact,
      borderRadius: activeSource.borderRadius,
    }),
    [
      activeSource.borderRadius,
      activeSource.colorPrimary,
      activeSource.compact,
      activeSource.mode,
      resolvedDark,
    ],
  );

  const antdThemeConfig = useMemo<ThemeConfig>(
    () =>
      buildAntdThemeFromLayoutConfig({
        resolvedDark,
        colorPrimary: themeConfig.colorPrimary,
        compact: themeConfig.compact,
        borderRadius: themeConfig.borderRadius,
      }),
    [resolvedDark, themeConfig.borderRadius, themeConfig.colorPrimary, themeConfig.compact],
  );

  const themeConfigRef = useRef(themeConfig);
  useLayoutEffect(() => {
    themeConfigRef.current = themeConfig;
  }, [themeConfig]);

  // 可选同步 document.documentElement 与 document.body 背景色及文字色（绘制前同步，卸载或停用时自动还原原始内联样式）
  const originalBodyStyleRef = useRef<{
    captured: boolean;
    htmlBackgroundColor: string;
    backgroundColor: string;
    color: string;
  }>({ captured: false, htmlBackgroundColor: '', backgroundColor: '', color: '' });

  useIsomorphicLayoutEffect(() => {
    if (typeof document === 'undefined' || !document.body) {
      return undefined;
    }
    const rootEl = document.documentElement;
    const shouldSyncBody = enabled && syncBodyBackground && syncedTheme !== null;
    if (!shouldSyncBody) {
      if (originalBodyStyleRef.current.captured) {
        if (rootEl) {
          rootEl.style.backgroundColor = originalBodyStyleRef.current.htmlBackgroundColor;
        }
        document.body.style.backgroundColor = originalBodyStyleRef.current.backgroundColor;
        document.body.style.color = originalBodyStyleRef.current.color;
        originalBodyStyleRef.current.captured = false;
      }
      return undefined;
    }

    if (!originalBodyStyleRef.current.captured) {
      originalBodyStyleRef.current = {
        captured: true,
        htmlBackgroundColor: rootEl ? rootEl.style.backgroundColor : '',
        backgroundColor: document.body.style.backgroundColor,
        color: document.body.style.color,
      };
    }

    if (typeof antdTheme?.getDesignToken === 'function') {
      const designToken = antdTheme.getDesignToken(antdThemeConfig);
      if (rootEl) {
        rootEl.style.backgroundColor = designToken.colorBgLayout;
      }
      document.body.style.backgroundColor = designToken.colorBgLayout;
      document.body.style.color = designToken.colorText;
    }

    return undefined;
  }, [antdThemeConfig, enabled, syncBodyBackground, syncedTheme]);

  useIsomorphicLayoutEffect(
    () => () => {
      if (typeof document !== 'undefined' && document.body && originalBodyStyleRef.current.captured) {
        if (document.documentElement) {
          document.documentElement.style.backgroundColor =
            originalBodyStyleRef.current.htmlBackgroundColor;
        }
        document.body.style.backgroundColor = originalBodyStyleRef.current.backgroundColor;
        document.body.style.color = originalBodyStyleRef.current.color;
        originalBodyStyleRef.current.captured = false;
      }
    },
    [],
  );

  const updateSyncedTheme = useCallback(
    (
      patch: Partial<LayoutThemeConfig>,
      updateOptions?: { persist?: boolean },
    ): Required<LayoutThemeConfig> => {
      const current = themeConfigRef.current;
      let nextMode = patch.mode ?? current.mode;
      if (patch.mode === undefined && patch.siderTheme !== undefined) {
        nextMode =
          patch.siderTheme === LAYOUT_THEME.DARK
            ? LAYOUT_THEME_MODE.DARK
            : LAYOUT_THEME_MODE.LIGHT;
      }
      const nextDark =
        nextMode === LAYOUT_THEME_MODE.DARK
        || (nextMode === LAYOUT_THEME_MODE.SYSTEM && systemDark);
      const nextConfig: Required<LayoutThemeConfig> = {
        mode: nextMode,
        siderTheme: nextDark ? LAYOUT_THEME.DARK : LAYOUT_THEME.LIGHT,
        colorPrimary: patch.colorPrimary ?? current.colorPrimary,
        compact: patch.compact ?? current.compact,
        borderRadius: patch.borderRadius ?? current.borderRadius,
      };
      const payload = createLayoutThemeSyncPayload(nextConfig, nextDark);
      themeConfigRef.current = nextConfig;
      commitSyncedPayload(payload);
      if (updateOptions?.persist !== false) {
        writeSyncedLayoutTheme(payload, storageKey);
      }
      return nextConfig;
    },
    [commitSyncedPayload, storageKey, systemDark],
  );

  const resetSyncedTheme = useCallback(
    (resetOptions?: { persist?: boolean }) =>
      updateSyncedTheme({ ...DEFAULT_LAYOUT_THEME_CONFIG }, resetOptions),
    [updateSyncedTheme],
  );

  return {
    syncedTheme: liveSyncedTheme,
    hasSyncedTheme: liveSyncedTheme !== null,
    themeConfig,
    resolvedDark,
    systemDark,
    antdThemeConfig,
    updateSyncedTheme,
    resetSyncedTheme,
  };
}
