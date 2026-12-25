import { theme as antdTheme } from 'antd';
import type { ThemeConfig } from 'antd';
import { parseColorToRgba } from '../theme';
import { DEFAULT_LAYOUT_THEME_CONFIG, LAYOUT_THEME, LAYOUT_THEME_MODE } from './constants';
import type { LayoutTheme, LayoutThemeConfig, LayoutThemeMode } from './types';

/** 同域门户与子应用主题同步默认 localStorage key */
export const EZ_THEME_SYNC_STORAGE_KEY = 'ez-react-antd:portal-theme';

/** 同域门户向 iframe 广播主题的标准 postMessage 类型 */
export const EZ_THEME_SYNC_MESSAGE_TYPE = 'ez-react-antd:theme-sync';

/** 同域子 iframe 挂载时向父门户主动拉取当前主题的握手 postMessage 类型 */
export const EZ_THEME_SYNC_REQUEST_TYPE = 'ez-react-antd:theme-request';

/**
 * 同域主题同步标准载荷（同时面向 React / ez-react-antd 与非 React 异构子系统）
 */
export interface LayoutThemeSyncPayload {
  /** 外观模式：浅色 / 暗黑 / 跟随系统 */
  mode: LayoutThemeMode;
  /** 侧边栏主题风格（与实际明暗一致） */
  siderTheme: LayoutTheme;
  /** 解算后的最终暗黑状态（含 mode='system' 解算结果，方便非 React 子系统直接消费） */
  resolvedDark: boolean;
  /** 全局主色（同步作用于 colorPrimary / colorInfo / colorLink） */
  colorPrimary: string;
  /** 是否开启紧凑模式（compactAlgorithm） */
  compact: boolean;
  /** 基础圆角（px） */
  borderRadius: number;
}

/**
 * 父门户向同源 iframe 广播主题的 postMessage 消息体
 */
export interface LayoutThemeSyncMessage {
  /** 固定消息类型标识 */
  type: typeof EZ_THEME_SYNC_MESSAGE_TYPE;
  /** 同步通道键名（默认 EZ_THEME_SYNC_STORAGE_KEY） */
  storageKey: string;
  /** 完整主题同步载荷 */
  payload: LayoutThemeSyncPayload;
  /** 广播时间戳（毫秒） */
  timestamp: number;
}

/**
 * 同源子 iframe 向父门户请求同步当前主题的握手消息体
 */
export interface LayoutThemeSyncRequestMessage {
  /** 固定请求类型标识 */
  type: typeof EZ_THEME_SYNC_REQUEST_TYPE;
  /** 同步通道键名（默认 EZ_THEME_SYNC_STORAGE_KEY） */
  storageKey: string;
}

/**
 * 判断操作系统当前是否处于暗色配色模式
 */
export function detectSystemDarkMode(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

/**
 * 归一化颜色字符串以便做等价比较（支持 #rgb / #rrggbb / rgb() / rgba()）
 */
export function normalizeSyncComparableColor(color: string): string {
  const rgba = parseColorToRgba(color);
  if (!rgba) {
    return color.trim().toLowerCase();
  }
  const toHex = (value: number) => value.toString(16).padStart(2, '0');
  return `#${toHex(rgba[0])}${toHex(rgba[1])}${toHex(rgba[2])}`;
}

const SAFE_HEX_COLOR_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const SAFE_RGB_COLOR_RE =
  /^rgba?\(\s*\d{1,3}(?:\.\d+)?%?\s*(?:,\s*\d{1,3}(?:\.\d+)?%?\s*,\s*\d{1,3}(?:\.\d+)?%?(?:\s*,\s*(?:0|1|0?\.\d+|\d{1,3}%))?|\s+\d{1,3}(?:\.\d+)?%?\s+\d{1,3}(?:\.\d+)?%?(?:\s*\/\s*(?:0|1|0?\.\d+|\d{1,3}%))?)\s*\)$/i;
const SAFE_HSL_COLOR_RE =
  /^hsla?\(\s*\d{1,3}(?:\.\d+)?(?:deg|rad|grad|turn)?\s*(?:,\s*\d{1,3}(?:\.\d+)?%\s*,\s*\d{1,3}(?:\.\d+)?%(?:\s*,\s*(?:0|1|0?\.\d+|\d{1,3}%))?|\s+\d{1,3}(?:\.\d+)?%\s+\d{1,3}(?:\.\d+)?%(?:\s*\/\s*(?:0|1|0?\.\d+|\d{1,3}%))?)\s*\)$/i;

/**
 * 严格白名单校验 CSS 颜色语法（仅允许标准 HEX / RGB(A) / HSL(A)，防止 CSS 注入及非法色值导致 Antd 退化为纯黑）
 */
export function isSafeCssColor(color: unknown): color is string {
  if (typeof color !== 'string') {
    return false;
  }
  const trimmed = color.trim();
  if (!trimmed || trimmed.length > 64) {
    return false;
  }
  return (
    SAFE_HEX_COLOR_RE.test(trimmed)
    || SAFE_RGB_COLOR_RE.test(trimmed)
    || SAFE_HSL_COLOR_RE.test(trimmed)
  );
}

/**
 * 解析并校验未知来源的主题同步载荷，防止损坏的缓存或恶意消息污染主题状态
 *
 * @param raw 待校验的原始数据
 * @param systemDark 当前系统是否为暗色模式（用于 mode='system' 解算）
 * @returns 合法的 LayoutThemeSyncPayload，非法时返回 null
 */
export function parseLayoutThemeSyncPayload(
  raw: unknown,
  systemDark: boolean = detectSystemDarkMode(),
): LayoutThemeSyncPayload | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const candidate = raw as Record<string, unknown>;
  const mode = candidate.mode;
  if (
    mode !== LAYOUT_THEME_MODE.LIGHT
    && mode !== LAYOUT_THEME_MODE.DARK
    && mode !== LAYOUT_THEME_MODE.SYSTEM
  ) {
    return null;
  }

  const colorPrimary = isSafeCssColor(candidate.colorPrimary)
    ? candidate.colorPrimary.trim()
    : DEFAULT_LAYOUT_THEME_CONFIG.colorPrimary;

  const compact =
    typeof candidate.compact === 'boolean'
      ? candidate.compact
      : DEFAULT_LAYOUT_THEME_CONFIG.compact;

  const borderRadius =
    typeof candidate.borderRadius === 'number'
    && Number.isFinite(candidate.borderRadius)
    && candidate.borderRadius >= 0
    && candidate.borderRadius <= 32
      ? candidate.borderRadius
      : DEFAULT_LAYOUT_THEME_CONFIG.borderRadius;

  const resolvedDark =
    mode === LAYOUT_THEME_MODE.DARK
    || (mode === LAYOUT_THEME_MODE.SYSTEM
      ? typeof candidate.resolvedDark === 'boolean'
        ? candidate.resolvedDark
        : systemDark
      : false);

  const siderTheme: LayoutTheme = resolvedDark ? LAYOUT_THEME.DARK : LAYOUT_THEME.LIGHT;

  return {
    mode,
    siderTheme,
    resolvedDark,
    colorPrimary,
    compact,
    borderRadius,
  };
}

/**
 * 依据完整布局主题配置构造标准同步载荷
 *
 * @param config 布局主题配置
 * @param resolvedDark 当前解析后的最终暗黑状态
 * @returns 标准同步载荷
 */
export function createLayoutThemeSyncPayload(
  config: Required<LayoutThemeConfig>,
  resolvedDark: boolean,
): LayoutThemeSyncPayload {
  return {
    mode: config.mode,
    siderTheme: resolvedDark ? LAYOUT_THEME.DARK : LAYOUT_THEME.LIGHT,
    resolvedDark,
    colorPrimary: config.colorPrimary,
    compact: config.compact,
    borderRadius: config.borderRadius,
  };
}

/**
 * 判断两份同域同步主题载荷是否等价
 */
export function isSameLayoutThemeSyncPayload(
  a: LayoutThemeSyncPayload | null,
  b: LayoutThemeSyncPayload | null,
): boolean {
  if (a === b) {
    return true;
  }
  if (!a || !b) {
    return false;
  }
  return (
    a.mode === b.mode
    && a.siderTheme === b.siderTheme
    && a.resolvedDark === b.resolvedDark
    && normalizeSyncComparableColor(a.colorPrimary) === normalizeSyncComparableColor(b.colorPrimary)
    && a.compact === b.compact
    && a.borderRadius === b.borderRadius
  );
}

/**
 * 从同域 localStorage 读取最近一次同步的主题载荷（包含未交互门户写入的瞬时镜像，供 iframe 冷启动与同步使用）
 *
 * @param storageKey 共享存储 key，默认 EZ_THEME_SYNC_STORAGE_KEY
 * @returns 合法的同步载荷，无记录或读取失败时返回 null
 */
export function readSyncedLayoutTheme(
  storageKey: string = EZ_THEME_SYNC_STORAGE_KEY,
): LayoutThemeSyncPayload | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) {
      return null;
    }
    return parseLayoutThemeSyncPayload(JSON.parse(raw));
  } catch {
    return null;
  }
}

/**
 * 从 localStorage 读取用户主动持久化的主题偏好（忽略未交互宿主仅用于 iframe 冷启动的 `persisted: false` 瞬时镜像）
 *
 * 当持久化模式为 `mode='system'` 时，会按当前操作系统的实时深浅色偏好对齐 `resolvedDark` 与 `siderTheme`。
 *
 * @param storageKey 共享存储 key，默认 EZ_THEME_SYNC_STORAGE_KEY
 * @returns 合法的持久化主题载荷，无持久化记录或读取失败时返回 null
 */
export function readPersistedLayoutTheme(
  storageKey: string = EZ_THEME_SYNC_STORAGE_KEY,
): LayoutThemeSyncPayload | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as unknown;
    if (
      parsed
      && typeof parsed === 'object'
      && (parsed as Record<string, unknown>).persisted === false
    ) {
      return null;
    }
    const payload = parseLayoutThemeSyncPayload(parsed);
    if (!payload) {
      return null;
    }
    if (payload.mode === LAYOUT_THEME_MODE.SYSTEM) {
      const currentSystemDark = detectSystemDarkMode();
      return {
        ...payload,
        resolvedDark: currentSystemDark,
        siderTheme: currentSystemDark ? LAYOUT_THEME.DARK : LAYOUT_THEME.LIGHT,
      };
    }
    return payload;
  } catch {
    return null;
  }
}

/** 判断两份载荷的用户核心偏好维度是否等价（mode='system' 时忽略派生 resolvedDark / siderTheme 差异） */
function isSamePersistedThemePreference(
  a: LayoutThemeSyncPayload,
  b: LayoutThemeSyncPayload,
): boolean {
  if (a.mode !== b.mode) {
    return false;
  }
  const sameCoreTokens =
    normalizeSyncComparableColor(a.colorPrimary) === normalizeSyncComparableColor(b.colorPrimary)
    && a.compact === b.compact
    && a.borderRadius === b.borderRadius;
  if (!sameCoreTokens) {
    return false;
  }
  if (a.mode === LAYOUT_THEME_MODE.SYSTEM) {
    return true;
  }
  return a.resolvedDark === b.resolvedDark && a.siderTheme === b.siderTheme;
}

/**
 * 将主题同步载荷写入同域 localStorage（自动触发同域其它窗口/iframe 的 storage 事件）
 *
 * 当 `options.persisted === false`（瞬时 iframe 冷启动镜像）且目标 `storageKey` 已存在合法的用户持久化记录时，
 * 为防止沙箱预览、受控实例或未交互挂载误销毁用户偏好，不会覆写已有持久化记录。
 *
 * @param payload 标准主题同步载荷
 * @param storageKey 共享存储 key，默认 EZ_THEME_SYNC_STORAGE_KEY
 * @param options 写入选项（`persisted: false` 表示仅用于 iframe 冷启动的瞬时镜像，不作为刷新后的用户持久化偏好）
 * @returns 是否写入成功（若因保护已有不同持久化记录而跳过瞬时覆写，返回 false）
 */
export function writeSyncedLayoutTheme(
  payload: LayoutThemeSyncPayload,
  storageKey: string = EZ_THEME_SYNC_STORAGE_KEY,
  options?: { persisted?: boolean },
): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  try {
    // 始终按标准 6 字段清洗载荷，防止调用方误带 persisted 等多余属性污染存储语义
    const cleanPayload: LayoutThemeSyncPayload = {
      mode: payload.mode,
      siderTheme: payload.siderTheme,
      resolvedDark: payload.resolvedDark,
      colorPrimary: payload.colorPrimary,
      compact: payload.compact,
      borderRadius: payload.borderRadius,
    };
    const isTransient = options?.persisted === false;
    const existingRaw = window.localStorage.getItem(storageKey);
    if (isTransient && existingRaw) {
      try {
        const existingParsed = JSON.parse(existingRaw) as unknown;
        if (
          existingParsed
          && typeof existingParsed === 'object'
          && (existingParsed as Record<string, unknown>).persisted !== false
        ) {
          const existingPayload = parseLayoutThemeSyncPayload(existingParsed);
          if (existingPayload) {
            return isSamePersistedThemePreference(existingPayload, cleanPayload);
          }
        }
      } catch {
        // 损坏的旧记录直接用当前载荷覆写
      }
    }
    const record = isTransient ? { ...cleanPayload, persisted: false } : cleanPayload;
    const serialized = JSON.stringify(record);
    if (existingRaw === serialized) {
      return true;
    }
    window.localStorage.setItem(storageKey, serialized);
    return true;
  } catch {
    return false;
  }
}

/**
 * 构造同源 postMessage 主题同步消息体
 */
export function createThemeSyncMessage(
  payload: LayoutThemeSyncPayload,
  storageKey: string = EZ_THEME_SYNC_STORAGE_KEY,
): LayoutThemeSyncMessage {
  return {
    type: EZ_THEME_SYNC_MESSAGE_TYPE,
    storageKey,
    payload,
    timestamp: Date.now(),
  };
}

/**
 * 构造同源子 iframe 向父门户请求主题同步的握手消息体
 */
export function createThemeSyncRequestMessage(
  storageKey: string = EZ_THEME_SYNC_STORAGE_KEY,
): LayoutThemeSyncRequestMessage {
  return {
    type: EZ_THEME_SYNC_REQUEST_TYPE,
    storageKey,
  };
}

/**
 * 校验并识别父门户广播的主题同步 postMessage
 */
export function isThemeSyncMessage(
  data: unknown,
  expectedStorageKey?: string,
): data is LayoutThemeSyncMessage {
  if (!data || typeof data !== 'object') {
    return false;
  }
  const msg = data as Record<string, unknown>;
  if (msg.type !== EZ_THEME_SYNC_MESSAGE_TYPE || typeof msg.storageKey !== 'string') {
    return false;
  }
  if (expectedStorageKey !== undefined && msg.storageKey !== expectedStorageKey) {
    return false;
  }
  return parseLayoutThemeSyncPayload(msg.payload) !== null;
}

/**
 * 校验并识别同源子 iframe 发出的主题握手请求消息
 */
export function isThemeSyncRequestMessage(
  data: unknown,
  expectedStorageKey?: string,
): data is LayoutThemeSyncRequestMessage {
  if (!data || typeof data !== 'object') {
    return false;
  }
  const msg = data as Record<string, unknown>;
  if (msg.type !== EZ_THEME_SYNC_REQUEST_TYPE || typeof msg.storageKey !== 'string') {
    return false;
  }
  if (expectedStorageKey !== undefined && msg.storageKey !== expectedStorageKey) {
    return false;
  }
  return true;
}

/**
 * 获取当前窗口合法的同源 targetOrigin（排除 file:// / sandbox opaque origin）
 */
export function getSafeSameOrigin(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const origin = window.location?.origin;
  if (!origin || origin === 'null') {
    return null;
  }
  return origin;
}

/**
 * 向指定的同源 iframe 定向发送主题同步 postMessage（严格限定 targetOrigin 为当前窗口同源，绝不向跨域页面泄漏）
 *
 * @param iframe 目标 iframe 元素
 * @param payload 标准主题同步载荷
 * @param storageKey 同步通道 key，默认 EZ_THEME_SYNC_STORAGE_KEY
 */
export function broadcastThemeToIframe(
  iframe: HTMLIFrameElement | null | undefined,
  payload: LayoutThemeSyncPayload,
  storageKey: string = EZ_THEME_SYNC_STORAGE_KEY,
): void {
  const targetOrigin = getSafeSameOrigin();
  if (!targetOrigin || !iframe?.contentWindow) {
    return;
  }
  try {
    iframe.contentWindow.postMessage(createThemeSyncMessage(payload, storageKey), targetOrigin);
  } catch {
    // 忽略跨域、已卸载或沙箱受限 iframe 抛出的异常
  }
}

/**
 * 根据布局主题配置构造 Ant Design v6 `ThemeConfig`（供方案 B 业务根 `AntdConfigProvider` 与内置桥接共用）
 *
 * @param config 布局主题配置与最终暗黑状态
 * @returns 可直接传入 Ant Design `<ConfigProvider theme={...} />` 的 ThemeConfig
 */
export function buildAntdThemeFromLayoutConfig(
  config: Pick<LayoutThemeConfig, 'colorPrimary' | 'compact' | 'borderRadius'> & {
    /** 最终解析后的暗黑状态 */
    resolvedDark: boolean;
  },
): ThemeConfig {
  const colorPrimary = config.colorPrimary ?? DEFAULT_LAYOUT_THEME_CONFIG.colorPrimary;
  const compact = config.compact ?? DEFAULT_LAYOUT_THEME_CONFIG.compact;
  const borderRadius = config.borderRadius ?? DEFAULT_LAYOUT_THEME_CONFIG.borderRadius;

  const algorithms = [
    config.resolvedDark ? antdTheme?.darkAlgorithm : antdTheme?.defaultAlgorithm,
  ].filter(Boolean) as NonNullable<ThemeConfig['algorithm']>[];
  if (compact && antdTheme?.compactAlgorithm) {
    algorithms.push(antdTheme.compactAlgorithm);
  }

  return {
    ...(algorithms.length > 0 ? { algorithm: algorithms as ThemeConfig['algorithm'] } : {}),
    token: {
      colorPrimary,
      colorInfo: colorPrimary,
      colorLink: colorPrimary,
      borderRadius,
    },
  };
}
