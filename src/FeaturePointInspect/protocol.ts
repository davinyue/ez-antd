import type {
  FeaturePointInspectHostMessage,
  FeaturePointInspectProbeMessage,
} from './types';

/** 功能点巡检默认 postMessage 通道标识 */
export const EZ_FP_INSPECT_CHANNEL = 'ez-react-antd:feature-point-inspect';

/** 宿主向子应用探针发送控制指令的 postMessage 类型 */
export const EZ_FP_INSPECT_HOST_MESSAGE_TYPE = 'ez-react-antd:fp-inspect-host';

/** 子应用探针向宿主上报事件的 postMessage 类型 */
export const EZ_FP_INSPECT_PROBE_MESSAGE_TYPE = 'ez-react-antd:fp-inspect-probe';

/**
 * 获取当前窗口的安全 Origin（排除空值与 'null' 不透明源）
 *
 * @returns 安全 Origin 字符串或 null
 */
export function getSafeInspectOrigin(): string | null {
  if (typeof window === 'undefined' || !window.location) {
    return null;
  }
  const origin = window.location.origin;
  if (!origin || origin === 'null') {
    return null;
  }
  return origin;
}

/**
 * 归一化并校验允许通信的 Origin 白名单
 * 仅保留合法的 http/https Origin，自动拒绝 '*'、'null' 与重复项
 *
 * @param origins 原始 Origin 白名单列表
 * @returns 归一化且去重后的安全 Origin 列表
 */
export function normalizeAllowedOrigins(origins?: string[]): string[] {
  if (!Array.isArray(origins) || origins.length === 0) {
    return [];
  }

  const normalized = new Set<string>();
  for (const entry of origins) {
    if (typeof entry !== 'string') {
      continue;
    }
    const trimmed = entry.trim();
    if (!trimmed || trimmed === '*' || trimmed === 'null') {
      continue;
    }
    try {
      const parsed = new URL(trimmed);
      if (
        (parsed.protocol === 'http:' || parsed.protocol === 'https:')
        && parsed.origin
        && parsed.origin !== 'null'
      ) {
        normalized.add(parsed.origin);
      }
    } catch {
      // 忽略非法 URL
    }
  }

  return Array.from(normalized);
}

/**
 * 校验消息来源 Origin 是否在允许范围内
 * 未配置白名单时仅允许严格同源
 *
 * @param origin 消息事件的 origin
 * @param allowedOrigins 可选的允许 Origin 白名单
 * @returns 是否允许该 Origin
 */
export function isInspectOriginAllowed(origin: string, allowedOrigins?: string[]): boolean {
  if (typeof origin !== 'string' || !origin || origin === 'null' || origin === '*') {
    return false;
  }

  const selfOrigin = getSafeInspectOrigin();
  const normalizedAllowed = normalizeAllowedOrigins(allowedOrigins);

  if (normalizedAllowed.length > 0) {
    return normalizedAllowed.includes(origin) || (selfOrigin !== null && origin === selfOrigin);
  }

  return selfOrigin !== null && origin === selfOrigin;
}

/**
 * 标准化页面路径并按路径段边界剥离配置的 basename 前缀
 *
 * @param pathname 原始页面路径
 * @param basename 应用路由基础前缀
 * @returns 以 '/' 开头的标准化路径
 */
export function normalizeInspectPathname(pathname: string, basename?: string): string {
  const trimmedPath = typeof pathname === 'string' ? pathname.trim() : '';
  const ensuredPath = trimmedPath
    ? trimmedPath.startsWith('/')
      ? trimmedPath
      : `/${trimmedPath}`
    : '/';

  if (!basename || typeof basename !== 'string') {
    return ensuredPath;
  }

  const trimmedBase = basename.trim().replace(/\/+$/, '');
  if (!trimmedBase || trimmedBase === '/') {
    return ensuredPath;
  }
  const normalizedBase = trimmedBase.startsWith('/') ? trimmedBase : `/${trimmedBase}`;

  if (ensuredPath === normalizedBase) {
    return '/';
  }
  if (ensuredPath.startsWith(`${normalizedBase}/`)) {
    return ensuredPath.slice(normalizedBase.length) || '/';
  }

  return ensuredPath;
}

/**
 * 判断对象是否为非空普通对象
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * 运行时校验功能点权限配置项是否合法
 */
function isValidFeaturePointPermissionConfig(value: unknown): boolean {
  if (value === undefined) {
    return true;
  }
  if (!isRecord(value)) {
    return false;
  }
  if (typeof value.requiresAuthentication !== 'boolean') {
    return false;
  }
  if (value.permissionIds !== undefined) {
    if (typeof value.permissionIds === 'string') {
      return true;
    }
    if (
      Array.isArray(value.permissionIds)
      && value.permissionIds.every((item) => typeof item === 'string')
    ) {
      return true;
    }
    return false;
  }
  return true;
}

/**
 * 运行时校验角色预览载荷是否合法
 */
function isValidRolePreview(value: unknown): boolean {
  if (!isRecord(value)) {
    return false;
  }
  if (typeof value.authenticated !== 'boolean') {
    return false;
  }
  if (
    !Array.isArray(value.permissions)
    || !value.permissions.every((item) => typeof item === 'string')
  ) {
    return false;
  }
  if (value.roleName !== undefined && typeof value.roleName !== 'string') {
    return false;
  }
  return true;
}

/**
 * 运行时校验功能点权限覆写映射表是否合法
 */
function isValidPermissionOverrides(value: unknown): boolean {
  if (!isRecord(value)) {
    return false;
  }
  for (const key of Object.keys(value)) {
    if (!isValidFeaturePointPermissionConfig(value[key])) {
      return false;
    }
  }
  return true;
}

/**
 * 校验宿主控制消息是否合法
 *
 * @param data 待校验的消息载荷
 * @param expectedChannel 期望匹配的通信通道（可选）
 * @returns 是否为合法的 FeaturePointInspectHostMessage
 */
export function isInspectHostMessage(
  data: unknown,
  expectedChannel?: string,
): data is FeaturePointInspectHostMessage {
  if (!isRecord(data)) {
    return false;
  }
  if (data.type !== EZ_FP_INSPECT_HOST_MESSAGE_TYPE) {
    return false;
  }
  if (typeof data.channel !== 'string' || !data.channel) {
    return false;
  }
  if (expectedChannel && data.channel !== expectedChannel) {
    return false;
  }

  switch (data.action) {
    case 'enter':
      if (data.mode !== undefined && data.mode !== 'inspect' && data.mode !== 'interact') {
        return false;
      }
      if (
        data.rolePreview !== undefined
        && data.rolePreview !== null
        && !isValidRolePreview(data.rolePreview)
      ) {
        return false;
      }
      if (
        data.permissionOverrides !== undefined
        && !isValidPermissionOverrides(data.permissionOverrides)
      ) {
        return false;
      }
      return true;
    case 'exit':
    case 'request-snapshot':
      return true;
    case 'set-mode':
      return data.mode === 'inspect' || data.mode === 'interact';
    case 'set-role-preview':
      return data.rolePreview === null || isValidRolePreview(data.rolePreview);
    case 'highlight':
      return data.code === null || typeof data.code === 'string';
    case 'sync-permissions':
      return isValidPermissionOverrides(data.permissionOverrides);
    default:
      return false;
  }
}

/**
 * 校验探针上报消息是否合法
 *
 * @param data 待校验的消息载荷
 * @param expectedChannel 期望匹配的通信通道（可选）
 * @returns 是否为合法的 FeaturePointInspectProbeMessage
 */
export function isInspectProbeMessage(
  data: unknown,
  expectedChannel?: string,
): data is FeaturePointInspectProbeMessage {
  if (!isRecord(data)) {
    return false;
  }
  if (data.type !== EZ_FP_INSPECT_PROBE_MESSAGE_TYPE) {
    return false;
  }
  if (typeof data.channel !== 'string' || !data.channel) {
    return false;
  }
  if (expectedChannel && data.channel !== expectedChannel) {
    return false;
  }

  switch (data.event) {
    case 'ready':
      return typeof data.pathname === 'string';
    case 'snapshot':
      return (
        isRecord(data.snapshot)
        && typeof data.snapshot.pathname === 'string'
        && Array.isArray(data.snapshot.items)
      );
    case 'select':
      return (
        isRecord(data.payload)
        && typeof data.payload.code === 'string'
        && typeof data.payload.pathname === 'string'
        && isRecord(data.payload.evaluation)
      );
    default:
      return false;
  }
}

type HostMessageBody = {
  [K in FeaturePointInspectHostMessage['action']]: Omit<
    Extract<FeaturePointInspectHostMessage, { action: K }>,
    'type' | 'channel'
  >;
}[FeaturePointInspectHostMessage['action']];

type ProbeMessageBody = {
  [K in FeaturePointInspectProbeMessage['event']]: Omit<
    Extract<FeaturePointInspectProbeMessage, { event: K }>,
    'type' | 'channel'
  >;
}[FeaturePointInspectProbeMessage['event']];

/**
 * 构造宿主控制消息
 *
 * @param body 控制消息体
 * @param channel 通信通道标识
 * @returns 完整的宿主控制消息对象
 */
export function createInspectHostMessage(
  body: HostMessageBody,
  channel: string = EZ_FP_INSPECT_CHANNEL,
): FeaturePointInspectHostMessage {
  return {
    type: EZ_FP_INSPECT_HOST_MESSAGE_TYPE,
    channel,
    ...body,
  } as FeaturePointInspectHostMessage;
}

/**
 * 构造探针上报消息
 *
 * @param body 上报消息体
 * @param channel 通信通道标识
 * @returns 完整的探针上报消息对象
 */
export function createInspectProbeMessage(
  body: ProbeMessageBody,
  channel: string = EZ_FP_INSPECT_CHANNEL,
): FeaturePointInspectProbeMessage {
  return {
    type: EZ_FP_INSPECT_PROBE_MESSAGE_TYPE,
    channel,
    ...body,
  } as FeaturePointInspectProbeMessage;
}

/**
 * 安全向目标窗口发送宿主控制消息（严禁使用 '*' 通配 Origin）
 *
 * @param targetWindow 目标窗口对象
 * @param message 控制消息
 * @param targetOrigin 目标安全 Origin
 * @returns 是否发送成功
 */
export function postInspectHostMessage(
  targetWindow: Window | null | undefined,
  message: FeaturePointInspectHostMessage,
  targetOrigin: string | null | undefined,
): boolean {
  if (
    !targetWindow
    || typeof targetWindow.postMessage !== 'function'
    || !targetOrigin
    || targetOrigin === '*'
    || targetOrigin === 'null'
  ) {
    return false;
  }

  try {
    targetWindow.postMessage(message, targetOrigin);
    return true;
  } catch {
    return false;
  }
}

/**
 * 安全向宿主窗口发送探针上报消息（严禁使用 '*' 通配 Origin）
 *
 * @param targetWindow 宿主窗口对象
 * @param message 探针消息
 * @param targetOrigin 宿主安全 Origin
 * @returns 是否发送成功
 */
export function postInspectProbeMessage(
  targetWindow: Window | null | undefined,
  message: FeaturePointInspectProbeMessage,
  targetOrigin: string | null | undefined,
): boolean {
  if (
    !targetWindow
    || typeof targetWindow.postMessage !== 'function'
    || !targetOrigin
    || targetOrigin === '*'
    || targetOrigin === 'null'
  ) {
    return false;
  }

  try {
    targetWindow.postMessage(message, targetOrigin);
    return true;
  } catch {
    return false;
  }
}
