import React, {
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ConfigProvider as AntdConfigProvider, theme as antdTheme } from 'antd';
import type { ThemeConfig } from 'antd';
import { parseColorToRgba, useEzToken } from '../theme';
import { DEFAULT_LAYOUT_THEME_CONFIG, LAYOUT_THEME, LAYOUT_THEME_MODE } from './constants';
import {
  EZ_THEME_SYNC_STORAGE_KEY,
  createLayoutThemeSyncPayload,
  readPersistedLayoutTheme,
  writeSyncedLayoutTheme,
  type LayoutThemeSyncPayload,
} from './themeSync';
import type {
  LayoutTheme,
  LayoutThemeConfig,
  UseLayoutThemeOptions,
  UseLayoutThemeResult,
} from './types';

const FallbackAntdConfigContext = React.createContext<{
  theme?: ThemeConfig;
}>({});

const SafeOuterAntdConfigContext: React.Context<any> =
  AntdConfigProvider?.ConfigContext ?? FallbackAntdConfigContext;

/** 仅继承外部主题的稳定占位对象（保持 AntdConfigProvider 内部节点树层级恒定，切换主题时绝不卸载重建子组件） */
const INHERIT_ONLY_THEME: ThemeConfig = { inherit: true };

/**
 * 监听操作系统明暗配色偏好（用于 mode='system' 模式）
 */
function useSystemDarkMode(): boolean {
  const [isSystemDark, setIsSystemDark] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event: MediaQueryListEvent) => {
      setIsSystemDark(event.matches);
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

  return isSystemDark;
}

/** 将侧栏主题风格映射为全局外观模式 */
function siderThemeToMode(siderTheme?: LayoutTheme): 'light' | 'dark' | undefined {
  if (siderTheme === undefined) {
    return undefined;
  }
  return siderTheme === LAYOUT_THEME.DARK ? LAYOUT_THEME_MODE.DARK : LAYOUT_THEME_MODE.LIGHT;
}

/** 归一化颜色以便等价比较 */
function normalizeComparableColor(color: string): string {
  const rgba = parseColorToRgba(color);
  if (!rgba) {
    return color.trim().toLowerCase();
  }
  const toHex = (v: number) => v.toString(16).padStart(2, '0');
  return `#${toHex(rgba[0])}${toHex(rgba[1])}${toHex(rgba[2])}`;
}

/** 判断两份完整布局主题配置是否等价 */
function isSameLayoutThemeConfig(
  a: Required<LayoutThemeConfig>,
  b: Required<LayoutThemeConfig>,
): boolean {
  return (
    a.mode === b.mode
    && a.siderTheme === b.siderTheme
    && normalizeComparableColor(a.colorPrimary) === normalizeComparableColor(b.colorPrimary)
    && a.compact === b.compact
    && a.borderRadius === b.borderRadius
  );
}

/** 判断 Ant Design algorithm 配置中是否包含指定算法 */
function includesAntdAlgorithm(
  algorithm: ThemeConfig['algorithm'],
  target: typeof antdTheme.compactAlgorithm,
): boolean {
  if (!algorithm || !target) {
    return false;
  }
  return Array.isArray(algorithm) ? algorithm.includes(target) : algorithm === target;
}

/** 判断一组 theme / themeConfig 是否显式配置了任意主题维度 */
function hasExplicitThemeConfig(
  theme?: LayoutTheme,
  themeConfig?: LayoutThemeConfig,
): boolean {
  return Boolean(
    theme !== undefined
    || (themeConfig
      && (themeConfig.mode !== undefined
        || themeConfig.siderTheme !== undefined
        || themeConfig.colorPrimary !== undefined
        || themeConfig.compact !== undefined
        || themeConfig.borderRadius !== undefined)),
  );
}

/** 结合本地持久化记录与非受控默认配置构造初始覆盖态 */
function computeInitialThemeOverrides(
  persistedTheme: LayoutThemeSyncPayload | null,
  defaultThemeConfig?: LayoutThemeConfig,
  defaultTheme?: LayoutTheme,
): LayoutThemeConfig {
  if (persistedTheme) {
    return {
      mode: persistedTheme.mode,
      siderTheme: persistedTheme.siderTheme,
      colorPrimary: persistedTheme.colorPrimary,
      compact: persistedTheme.compact,
      borderRadius: persistedTheme.borderRadius,
    };
  }
  const initialDefaultMode =
    defaultThemeConfig?.mode
    ?? siderThemeToMode(defaultThemeConfig?.siderTheme)
    ?? siderThemeToMode(defaultTheme);
  return {
    ...(defaultThemeConfig ?? {}),
    ...(initialDefaultMode !== undefined
      ? {
          mode: initialDefaultMode,
          siderTheme:
            initialDefaultMode === LAYOUT_THEME_MODE.DARK
              ? LAYOUT_THEME.DARK
              : LAYOUT_THEME.LIGHT,
        }
      : {}),
  };
}

/** 布局内部非受控主题与持久化追踪状态 */
interface InternalLayoutThemeState {
  overrides: LayoutThemeConfig;
  hasActivatedInternalProvider: boolean;
  hasPersistedTheme: boolean;
  hasCustomPrimaryOverride: boolean;
}

/** 结合本地持久化记录与非受控默认配置构造初始内部主题状态 */
function createInternalThemeState(
  persistedTheme: LayoutThemeSyncPayload | null,
  defaultThemeConfig: LayoutThemeConfig | undefined,
  defaultTheme: LayoutTheme | undefined,
  outerPrimary: string,
): InternalLayoutThemeState {
  return {
    overrides: computeInitialThemeOverrides(persistedTheme, defaultThemeConfig, defaultTheme),
    hasActivatedInternalProvider: Boolean(
      persistedTheme !== null || hasExplicitThemeConfig(defaultTheme, defaultThemeConfig),
    ),
    hasPersistedTheme: Boolean(persistedTheme !== null),
    hasCustomPrimaryOverride: Boolean(
      defaultThemeConfig?.colorPrimary !== undefined
      || (persistedTheme !== null
        && normalizeComparableColor(persistedTheme.colorPrimary)
          !== normalizeComparableColor(outerPrimary)),
    ),
  };
}

/**
 * 布局通用主题状态与 Ant Design ConfigProvider 联动 Hook
 *
 * 供 AppLayout 与 PortalLayout 共用，统一处理：
 * - 受控 / 非受控 `themeConfig` 与旧版 `theme` / `defaultTheme` / `onThemeChange` 双向兼容；
 * - 浅色外观与浅色左侧菜单栏强一致联动、暗黑外观与暗色左侧菜单栏强一致联动、`mode='system'` 监听系统配色；
 * - 外层 `ConfigProvider` 透明继承与原始 `SeedToken` 回显（避免 `darkAlgorithm` 二次暗化色漂移）；
 * - 同一 tick 连续更新不丢失状态、无实质变更提前 no-op、受控被拦截时不副作用激活内部 Provider；
 * - 通过 `{ inherit: true }` 保持树结构恒定，切换主题时绝不卸载重建业务页签、页面状态与 iframe。
 *
 * @param options 布局主题配置选项
 * @returns 解算后的主题状态、更新器与 ConfigProvider 包裹方法
 */
export function useLayoutTheme(options: UseLayoutThemeOptions = {}): UseLayoutThemeResult {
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
  } = options;

  const { token: outerToken, isDark: outerIsDark } = useEzToken();
  const outerAntdConfig = useContext(SafeOuterAntdConfigContext);
  const outerThemeConfig: ThemeConfig | undefined = outerAntdConfig?.theme;
  const outerSeedToken = outerThemeConfig?.token;
  const systemDark = useSystemDarkMode();

  const outerHasCompactAlgorithm = includesAntdAlgorithm(
    outerThemeConfig?.algorithm,
    antdTheme?.compactAlgorithm,
  );
  const outerHasExplicitAlgorithm = Boolean(
    outerThemeConfig?.algorithm
    && (!Array.isArray(outerThemeConfig.algorithm) || outerThemeConfig.algorithm.length > 0),
  );
  const defaultSeedPrimary =
    antdTheme?.defaultSeed?.colorPrimary || DEFAULT_LAYOUT_THEME_CONFIG.colorPrimary;

  const outerDerivedConfig = useMemo<Required<LayoutThemeConfig>>(
    () => ({
      mode: outerIsDark ? LAYOUT_THEME_MODE.DARK : LAYOUT_THEME_MODE.LIGHT,
      siderTheme: outerIsDark ? LAYOUT_THEME.DARK : LAYOUT_THEME.LIGHT,
      colorPrimary:
        (typeof outerSeedToken?.colorPrimary === 'string' && outerSeedToken.colorPrimary)
        || (outerIsDark || outerHasExplicitAlgorithm
          ? defaultSeedPrimary
          : outerToken.colorPrimary)
        || DEFAULT_LAYOUT_THEME_CONFIG.colorPrimary,
      compact: outerHasCompactAlgorithm || outerToken.controlHeight <= 28,
      borderRadius:
        typeof outerSeedToken?.borderRadius === 'number'
          ? outerSeedToken.borderRadius
          : typeof outerToken.borderRadius === 'number'
            ? outerToken.borderRadius
            : DEFAULT_LAYOUT_THEME_CONFIG.borderRadius,
    }),
    [
      defaultSeedPrimary,
      outerHasCompactAlgorithm,
      outerHasExplicitAlgorithm,
      outerIsDark,
      outerSeedToken?.borderRadius,
      outerSeedToken?.colorPrimary,
      outerToken.borderRadius,
      outerToken.colorPrimary,
      outerToken.controlHeight,
    ],
  );

  const [internalState, setInternalState] = useState<InternalLayoutThemeState>(() =>
    createInternalThemeState(
      persistTheme ? readPersistedLayoutTheme(themeStorageKey) : null,
      defaultThemeConfig,
      defaultTheme,
      outerDerivedConfig.colorPrimary,
    ),
  );

  // 监听运行期 themeStorageKey / persistTheme 切换，防止旧通道状态跨通道污染或未加载新通道缓存
  const [trackedPersistScope, setTrackedPersistScope] = useState<{
    persistTheme: boolean;
    themeStorageKey: string;
  }>({ persistTheme, themeStorageKey });

  if (
    trackedPersistScope.persistTheme !== persistTheme
    || trackedPersistScope.themeStorageKey !== themeStorageKey
  ) {
    const keyChanged = trackedPersistScope.themeStorageKey !== themeStorageKey;
    const persistTurnedOn = !trackedPersistScope.persistTheme && persistTheme;
    const persistTurnedOff = trackedPersistScope.persistTheme && !persistTheme;

    setTrackedPersistScope({ persistTheme, themeStorageKey });

    if (keyChanged) {
      setInternalState(
        createInternalThemeState(
          persistTheme ? readPersistedLayoutTheme(themeStorageKey) : null,
          defaultThemeConfig,
          defaultTheme,
          outerDerivedConfig.colorPrimary,
        ),
      );
    } else if (persistTurnedOff) {
      setInternalState((prev) =>
        prev.hasPersistedTheme ? { ...prev, hasPersistedTheme: false } : prev,
      );
    } else if (persistTurnedOn && !internalState.hasActivatedInternalProvider) {
      const nextPersisted = readPersistedLayoutTheme(themeStorageKey);
      if (nextPersisted) {
        setInternalState(
          createInternalThemeState(
            nextPersisted,
            defaultThemeConfig,
            defaultTheme,
            outerDerivedConfig.colorPrimary,
          ),
        );
      }
    }
  }

  const {
    overrides: internalThemeOverrides,
    hasActivatedInternalProvider,
    hasPersistedTheme,
    hasCustomPrimaryOverride,
  } = internalState;

  const commitInternalThemePatch = useCallback(
    (
      nextOverridesPatch: Partial<LayoutThemeConfig>,
      options: {
        customPrimaryOverride: boolean;
        persisted: boolean;
      },
    ) => {
      setInternalState((prev) => ({
        overrides: {
          ...prev.overrides,
          ...nextOverridesPatch,
        },
        hasActivatedInternalProvider: true,
        hasPersistedTheme: options.persisted ? true : prev.hasPersistedTheme,
        hasCustomPrimaryOverride: options.customPrimaryOverride
          ? true
          : prev.hasCustomPrimaryOverride,
      }));
    },
    [],
  );

  const hasControlledGlobalTheme = hasExplicitThemeConfig(controlledTheme, controlledThemeConfig);

  const resolvedMode =
    controlledThemeConfig?.mode
    ?? siderThemeToMode(controlledThemeConfig?.siderTheme)
    ?? siderThemeToMode(controlledTheme)
    ?? internalThemeOverrides.mode
    ?? siderThemeToMode(internalThemeOverrides.siderTheme)
    ?? outerDerivedConfig.mode;

  const resolvedDark =
    resolvedMode === LAYOUT_THEME_MODE.DARK
    || (resolvedMode === LAYOUT_THEME_MODE.SYSTEM && systemDark);

  // 浅色外观下左侧菜单栏同步切换为浅色，暗黑外观下同步切换为暗色
  const effectiveSiderTheme: LayoutTheme = resolvedDark
    ? LAYOUT_THEME.DARK
    : LAYOUT_THEME.LIGHT;

  const resolvedThemeConfig = useMemo<Required<LayoutThemeConfig>>(
    () => ({
      mode: resolvedMode,
      siderTheme: effectiveSiderTheme,
      colorPrimary:
        controlledThemeConfig?.colorPrimary
        ?? internalThemeOverrides.colorPrimary
        ?? outerDerivedConfig.colorPrimary,
      compact:
        controlledThemeConfig?.compact
        ?? internalThemeOverrides.compact
        ?? outerDerivedConfig.compact,
      borderRadius:
        controlledThemeConfig?.borderRadius
        ?? internalThemeOverrides.borderRadius
        ?? outerDerivedConfig.borderRadius,
    }),
    [
      controlledThemeConfig,
      effectiveSiderTheme,
      internalThemeOverrides,
      outerDerivedConfig,
      resolvedMode,
    ],
  );

  const resolvedThemeConfigRef = useRef<Required<LayoutThemeConfig>>(resolvedThemeConfig);
  useLayoutEffect(() => {
    resolvedThemeConfigRef.current = resolvedThemeConfig;
  }, [resolvedThemeConfig]);

  const isModeControlled =
    controlledThemeConfig?.mode !== undefined
    || controlledThemeConfig?.siderTheme !== undefined
    || controlledTheme !== undefined;
  const isPrimaryControlled = controlledThemeConfig?.colorPrimary !== undefined;
  const isCompactControlled = controlledThemeConfig?.compact !== undefined;
  const isRadiusControlled = controlledThemeConfig?.borderRadius !== undefined;

  const updateThemeConfig = useCallback(
    (patch: Partial<LayoutThemeConfig>) => {
      const current = resolvedThemeConfigRef.current;

      // 保持 mode 与 siderTheme 强一致：浅色外观对应浅色侧栏，暗黑外观对应暗色侧栏
      let nextMode = patch.mode ?? current.mode;
      if (patch.mode === undefined && patch.siderTheme !== undefined) {
        nextMode =
          patch.siderTheme === LAYOUT_THEME.DARK
            ? LAYOUT_THEME_MODE.DARK
            : LAYOUT_THEME_MODE.LIGHT;
      }
      const nextResolvedDark =
        nextMode === LAYOUT_THEME_MODE.DARK
        || (nextMode === LAYOUT_THEME_MODE.SYSTEM && systemDark);
      const nextSiderTheme: LayoutTheme = nextResolvedDark
        ? LAYOUT_THEME.DARK
        : LAYOUT_THEME.LIGHT;

      const nextConfig: Required<LayoutThemeConfig> = {
        mode: nextMode,
        siderTheme: nextSiderTheme,
        colorPrimary: patch.colorPrimary ?? current.colorPrimary,
        compact: patch.compact ?? current.compact,
        borderRadius: patch.borderRadius ?? current.borderRadius,
      };

      if (isSameLayoutThemeConfig(current, nextConfig)) {
        return;
      }

      const modeWillMutateUncontrolled =
        !isModeControlled
        && (nextConfig.mode !== current.mode || nextConfig.siderTheme !== current.siderTheme);
      const primaryWillMutateUncontrolled =
        !isPrimaryControlled
        && normalizeComparableColor(nextConfig.colorPrimary)
          !== normalizeComparableColor(current.colorPrimary);
      const compactWillMutateUncontrolled =
        !isCompactControlled && nextConfig.compact !== current.compact;
      const radiusWillMutateUncontrolled =
        !isRadiusControlled && nextConfig.borderRadius !== current.borderRadius;

      const hasUncontrolledMutation =
        modeWillMutateUncontrolled
        || primaryWillMutateUncontrolled
        || compactWillMutateUncontrolled
        || radiusWillMutateUncontrolled;

      if (hasUncontrolledMutation) {
        const nextAppliedSnapshot: Required<LayoutThemeConfig> = {
          mode: isModeControlled ? current.mode : nextConfig.mode,
          siderTheme: isModeControlled ? current.siderTheme : nextConfig.siderTheme,
          colorPrimary: isPrimaryControlled ? current.colorPrimary : nextConfig.colorPrimary,
          compact: isCompactControlled ? current.compact : nextConfig.compact,
          borderRadius: isRadiusControlled ? current.borderRadius : nextConfig.borderRadius,
        };
        resolvedThemeConfigRef.current = nextAppliedSnapshot;

        // 仅落库本次发生变更的非受控字段，未修改的维度继续动态继承外层 ConfigProvider 主题
        commitInternalThemePatch(
          {
            ...(modeWillMutateUncontrolled
              ? { mode: nextAppliedSnapshot.mode, siderTheme: nextAppliedSnapshot.siderTheme }
              : {}),
            ...(primaryWillMutateUncontrolled
              ? { colorPrimary: nextAppliedSnapshot.colorPrimary }
              : {}),
            ...(compactWillMutateUncontrolled ? { compact: nextAppliedSnapshot.compact } : {}),
            ...(radiusWillMutateUncontrolled
              ? { borderRadius: nextAppliedSnapshot.borderRadius }
              : {}),
          },
          {
            customPrimaryOverride: primaryWillMutateUncontrolled,
            persisted: persistTheme,
          },
        );

        if (persistTheme) {
          // 半受控模式下仅落盘非受控维度，受控维度优先保留既有持久化值避免将受控 prop 固化为本地偏好
          const existingPersisted = hasControlledGlobalTheme
            ? readPersistedLayoutTheme(themeStorageKey)
            : null;
          const persistedSnapshot: Required<LayoutThemeConfig> = {
            mode: isModeControlled
              ? (existingPersisted?.mode ?? nextAppliedSnapshot.mode)
              : nextAppliedSnapshot.mode,
            siderTheme: isModeControlled
              ? (existingPersisted?.siderTheme ?? nextAppliedSnapshot.siderTheme)
              : nextAppliedSnapshot.siderTheme,
            colorPrimary: isPrimaryControlled
              ? (existingPersisted?.colorPrimary ?? nextAppliedSnapshot.colorPrimary)
              : nextAppliedSnapshot.colorPrimary,
            compact: isCompactControlled
              ? (existingPersisted?.compact ?? nextAppliedSnapshot.compact)
              : nextAppliedSnapshot.compact,
            borderRadius: isRadiusControlled
              ? (existingPersisted?.borderRadius ?? nextAppliedSnapshot.borderRadius)
              : nextAppliedSnapshot.borderRadius,
          };
          const persistedDark =
            persistedSnapshot.mode === LAYOUT_THEME_MODE.DARK
            || (persistedSnapshot.mode === LAYOUT_THEME_MODE.SYSTEM && systemDark);
          writeSyncedLayoutTheme(
            createLayoutThemeSyncPayload(persistedSnapshot, persistedDark),
            themeStorageKey,
            { persisted: true },
          );
        }
      }

      if (current.siderTheme !== nextConfig.siderTheme) {
        onThemeChange?.(nextConfig.siderTheme);
      }
      onThemeConfigChange?.(nextConfig);
    },
    [
      commitInternalThemePatch,
      hasControlledGlobalTheme,
      isCompactControlled,
      isModeControlled,
      isPrimaryControlled,
      isRadiusControlled,
      onThemeChange,
      onThemeConfigChange,
      persistTheme,
      systemDark,
      themeStorageKey,
    ],
  );

  const updateSiderTheme = useCallback(
    (nextSiderTheme: LayoutTheme) => {
      updateThemeConfig({
        mode:
          nextSiderTheme === LAYOUT_THEME.DARK
            ? LAYOUT_THEME_MODE.DARK
            : LAYOUT_THEME_MODE.LIGHT,
        siderTheme: nextSiderTheme,
      });
    },
    [updateThemeConfig],
  );

  const resetThemeConfig = useCallback(() => {
    updateThemeConfig({ ...DEFAULT_LAYOUT_THEME_CONFIG });
  }, [updateThemeConfig]);

  const shouldApplyInternalTheme = hasControlledGlobalTheme || hasActivatedInternalProvider;
  const shouldSyncInfoAndLinkToPrimary =
    hasCustomPrimaryOverride || controlledThemeConfig?.colorPrimary !== undefined;

  const internalAntdTheme = useMemo<ThemeConfig>(() => {
    const algorithms = [
      resolvedDark ? antdTheme?.darkAlgorithm : antdTheme?.defaultAlgorithm,
    ].filter(Boolean) as NonNullable<ThemeConfig['algorithm']>[];
    if (resolvedThemeConfig.compact && antdTheme?.compactAlgorithm) {
      algorithms.push(antdTheme.compactAlgorithm);
    }

    const tokenConfig: NonNullable<ThemeConfig['token']> = {
      colorPrimary: resolvedThemeConfig.colorPrimary,
      borderRadius: resolvedThemeConfig.borderRadius,
    };

    if (shouldSyncInfoAndLinkToPrimary || outerSeedToken?.colorInfo === undefined) {
      tokenConfig.colorInfo = resolvedThemeConfig.colorPrimary;
    }
    if (shouldSyncInfoAndLinkToPrimary || outerSeedToken?.colorLink === undefined) {
      tokenConfig.colorLink = resolvedThemeConfig.colorPrimary;
    }

    return {
      ...(algorithms.length > 0 ? { algorithm: algorithms as ThemeConfig['algorithm'] } : {}),
      token: tokenConfig,
    };
  }, [
    outerSeedToken?.colorInfo,
    outerSeedToken?.colorLink,
    resolvedDark,
    resolvedThemeConfig.borderRadius,
    resolvedThemeConfig.colorPrimary,
    resolvedThemeConfig.compact,
    shouldSyncInfoAndLinkToPrimary,
  ]);

  const providerTheme = shouldApplyInternalTheme ? internalAntdTheme : INHERIT_ONLY_THEME;
  const getThemeConfig = useCallback(() => resolvedThemeConfigRef.current, []);

  const wrapWithThemeProvider = useCallback(
    (children: React.ReactNode): React.ReactElement => {
      if (applyThemeToProvider && typeof AntdConfigProvider === 'function') {
        return React.createElement(AntdConfigProvider, { theme: providerTheme }, children);
      }
      return React.createElement(React.Fragment, null, children);
    },
    [applyThemeToProvider, providerTheme],
  );

  // 当持久化模式为 mode='system' 且系统明暗变化时，同步刷新 localStorage 中的 resolvedDark / siderTheme
  useEffect(() => {
    if (
      !persistTheme
      || !hasPersistedTheme
      || hasControlledGlobalTheme
      || resolvedThemeConfig.mode !== LAYOUT_THEME_MODE.SYSTEM
    ) {
      return;
    }
    writeSyncedLayoutTheme(
      createLayoutThemeSyncPayload(resolvedThemeConfig, resolvedDark),
      themeStorageKey,
      { persisted: true },
    );
  }, [
    hasControlledGlobalTheme,
    hasPersistedTheme,
    persistTheme,
    resolvedDark,
    resolvedThemeConfig,
    themeStorageKey,
  ]);

  return {
    resolvedThemeConfig,
    resolvedDark,
    effectiveSiderTheme,
    shouldApplyInternalTheme,
    hasControlledTheme: hasControlledGlobalTheme,
    hasPersistedTheme,
    providerTheme,
    applyThemeToProvider,
    updateThemeConfig,
    updateSiderTheme,
    resetThemeConfig,
    getThemeConfig,
    wrapWithThemeProvider,
  };
}
