import type {
  FeaturePointPermissionMap,
  RoutePermissionMap,
} from '../ConfigProvider/types';
import type {
  CreateEzSessionManagerOptions,
  EzSessionChangeEvent,
  EzSessionChangeReason,
  EzSessionManager,
  EzSessionUserInfo,
  EzSharedUserProfile,
  RemoveEzUserInfoOptions,
} from './types';

/** 跨同域系统共享的用户基础档案 localStorage 存储键 */
export const EZ_SHARED_USER_PROFILE_KEY = 'ez-react-antd:shared-user-profile';

/** 默认令牌 Cookie 名称 */
export const DEFAULT_TOKEN_COOKIE_NAME = 'x-auth-token';

/** 默认会话及授权缓存有效期（5 分钟） */
export const DEFAULT_SESSION_CACHE_EXPIRES_MS = 5 * 60 * 1000;

const SHARED_PROFILE_KEYS = new Set<string>([
  'userId',
  'userName',
  'nick',
  'avatar',
  'email',
  'phone',
  'sex',
  'sexName',
  'isTourist',
  'loginType',
  'hasPassword',
  'thirdPlatformBinds',
]);

const APP_KNOWN_KEYS = new Set<string>([
  'openId',
  'unionId',
  'permissions',
  'roles',
  'userToken',
  'userTokenExpiresIn',
  'appSystemName',
  'appSystemIcon',
  'oauth2Tips',
]);

const INTERNAL_META_KEYS = new Set<string>([
  'userInfoUpdateTime',
  'permissionAndRoleUpdateTime',
  'tokenFingerprint',
  'updateTime',
]);

interface StoredSharedProfile {
  profile: EzSharedUserProfile;
  tokenFingerprint?: string;
  updateTime: number;
}

interface StoredAppSession {
  userId?: string;
  tokenFingerprint?: string;
  fallbackToken?: string;
  userTokenExpiresIn?: number;
  openId?: string;
  unionId?: string;
  appSystemName?: string;
  appSystemIcon?: string;
  oauth2Tips?: string[];
  permissions?: string[];
  roles?: string[];
  sessionUpdateTime?: number;
  permissionAndRoleUpdateTime?: number;
  extra?: Record<string, unknown>;
}

interface StoredTimedCache<T> {
  value: T;
  updateTime: number;
  tokenFingerprint?: string;
}

/**
 * 计算令牌的轻量同步指纹，避免在共享存储中明文冗余保存原始 JWT，同时实时感知 Cookie 换号或失效
 *
 * @param token 原始令牌字符串
 * @returns 确定性短指纹；空令牌返回空字符串
 */
export function computeTokenFingerprint(token: string | null | undefined): string {
  if (typeof token !== 'string' || token.length === 0) {
    return '';
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < token.length; i += 1) {
    const code = token.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= code + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(36)}-${(h2 >>> 0).toString(36)}-${token.length.toString(36)}`;
}

function getLocalStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function getSessionStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function readJson<T>(storage: Storage | null, key: string): T | null {
  if (!storage) {
    return null;
  }
  try {
    const raw = storage.getItem(key);
    if (!raw) {
      return null;
    }
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJson(storage: Storage | null, key: string, value: unknown): void {
  if (!storage) {
    return;
  }
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // 忽略隐私模式或配额超限错误
  }
}

function removeKey(storage: Storage | null, key: string): void {
  if (!storage) {
    return;
  }
  try {
    storage.removeItem(key);
  } catch {
    // 忽略存储异常
  }
}

function clearPrefixedStorage(storage: Storage | null, prefix: string): void {
  if (!storage || !prefix || typeof storage.length !== 'number' || typeof storage.key !== 'function') {
    return;
  }
  const keysToRemove: string[] = [];
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    if (key && key.startsWith(prefix)) {
      keysToRemove.push(key);
    }
  }
  keysToRemove.forEach((key) => {
    removeKey(storage, key);
  });
}

function readCookieRaw(cookieName: string): string | null {
  if (typeof document === 'undefined' || !cookieName) {
    return null;
  }
  let rawCookie: string;
  try {
    rawCookie = document.cookie || '';
  } catch {
    return null;
  }
  if (!rawCookie) {
    return null;
  }
  const parts = rawCookie.split(';');
  for (const part of parts) {
    const eqIndex = part.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const key = part.slice(0, eqIndex).trim();
    if (key !== cookieName) {
      continue;
    }
    const rawValue = part.slice(eqIndex + 1).trim();
    if (!rawValue) {
      return null;
    }
    let decoded: string;
    try {
      decoded = decodeURIComponent(rawValue);
    } catch {
      decoded = rawValue;
    }
    if (decoded.length >= 2 && decoded.startsWith('"') && decoded.endsWith('"')) {
      try {
        const parsed = JSON.parse(decoded);
        return typeof parsed === 'string' && parsed.length > 0 ? parsed : null;
      } catch {
        // 回退原始解码值
      }
    }
    return decoded.length > 0 ? decoded : null;
  }
  return null;
}

function writeCookieRaw(
  cookieName: string,
  value: string,
  maxAgeSeconds: number | null,
  cookiePath: string,
  cookieDomain: string,
): void {
  if (typeof document === 'undefined' || !cookieName) {
    return;
  }
  const segments = [`${cookieName}=${encodeURIComponent(value)}`];
  if (maxAgeSeconds !== null) {
    if (maxAgeSeconds <= 0) {
      segments.push('max-age=0');
      segments.push('expires=Thu, 01 Jan 1970 00:00:00 GMT');
    } else {
      const expiresDate = new Date(Date.now() + maxAgeSeconds * 1000);
      segments.push(`max-age=${maxAgeSeconds}`);
      segments.push(`expires=${expiresDate.toUTCString()}`);
    }
  }
  segments.push(`path=${cookiePath || '/'}`);
  if (cookieDomain) {
    segments.push(`domain=${cookieDomain}`);
  }
  segments.push('SameSite=Lax');
  try {
    document.cookie = segments.join(';');
  } catch {
    // 忽略只读环境异常
  }
}

function extractSharedProfile(userInfo: Record<string, unknown>): EzSharedUserProfile {
  const profile: Record<string, unknown> = {};
  for (const key of SHARED_PROFILE_KEYS) {
    if (userInfo[key] !== undefined) {
      profile[key] = userInfo[key];
    }
  }
  return profile as EzSharedUserProfile;
}

function extractExtraFields(userInfo: Record<string, unknown>): Record<string, unknown> | undefined {
  const extra: Record<string, unknown> = {};
  let hasExtra = false;
  for (const [key, value] of Object.entries(userInfo)) {
    if (
      value === undefined
      || SHARED_PROFILE_KEYS.has(key)
      || APP_KNOWN_KEYS.has(key)
      || INTERNAL_META_KEYS.has(key)
    ) {
      continue;
    }
    extra[key] = value;
    hasExtra = true;
  }
  return hasExtra ? extra : undefined;
}

/**
 * 创建统一的前端会话管理器
 *
 * - 全局共享层（`sharedProfileKey`）：同域多应用共享自然人基础档案（姓名、头像、邮箱、手机等）；
 * - 应用隔离层（`${storagePrefix}*`）：各应用独立缓存本应用的 `permissions`、`roles`、`routePermissions`、`featurePointPermissions` 与应用级上下文；
 * - 令牌唯一真相源：优先读取 `x-auth-token` Cookie，并用 `tokenFingerprint` 在读取时实时校验，杜绝同域换号时的旧 Header 覆盖与权限串台。
 *
 * @param options 会话管理器配置项
 * @returns 会话管理器实例
 */
export function createEzSessionManager<TUser extends EzSessionUserInfo = EzSessionUserInfo>(
  options: CreateEzSessionManagerOptions,
): EzSessionManager<TUser> {
  const sharedProfileKey = options.sharedProfileKey || EZ_SHARED_USER_PROFILE_KEY;
  const tokenCookieName = options.tokenCookieName || DEFAULT_TOKEN_COOKIE_NAME;
  const cookiePath = options.cookiePath || '/';
  const cookieDomain = options.cookieDomain || '';
  const cacheExpiresMs =
    typeof options.cacheExpiresMs === 'number' && options.cacheExpiresMs > 0
      ? options.cacheExpiresMs
      : DEFAULT_SESSION_CACHE_EXPIRES_MS;

  const resolvePrefix = (): string => {
    const raw =
      typeof options.storagePrefix === 'function'
        ? options.storagePrefix()
        : options.storagePrefix;
    return typeof raw === 'string' ? raw : '';
  };

  const getAppSessionKey = (): string => `${resolvePrefix()}session`;
  const getRoutePermissionsKey = (): string => `${resolvePrefix()}routePermissions`;
  const getFeaturePointPermissionsKey = (): string => `${resolvePrefix()}featurePointPermissions`;

  const listeners = new Set<(event: EzSessionChangeEvent<TUser>) => void>();
  let storageEventBound = false;

  const isTimeValid = (updateTime: number | undefined): boolean =>
    typeof updateTime === 'number' && Date.now() - updateTime <= cacheExpiresMs;

  const readTokenCookie = (): string | null => readCookieRaw(tokenCookieName);

  const readStoredSharedProfile = (): StoredSharedProfile | null => {
    const stored = readJson<StoredSharedProfile>(getLocalStorage(), sharedProfileKey);
    if (!stored || typeof stored !== 'object' || !stored.profile || typeof stored.profile !== 'object') {
      return null;
    }
    return stored;
  };

  const readStoredAppSession = (): StoredAppSession | null => {
    const stored = readJson<StoredAppSession>(getLocalStorage(), getAppSessionKey());
    if (!stored || typeof stored !== 'object') {
      return null;
    }
    return stored;
  };

  const clearAppScopedCaches = (): void => {
    const local = getLocalStorage();
    const prefix = resolvePrefix();
    removeKey(local, getAppSessionKey());
    removeKey(local, getRoutePermissionsKey());
    removeKey(local, getFeaturePointPermissionsKey());
    // 兼容清理旧版 `${prefix}userInfo` 遗留键
    if (prefix) {
      removeKey(local, `${prefix}userInfo`);
    }
  };

  const resolveActiveRecords = (): {
    cookieToken: string | null;
    cookieFingerprint: string;
    shared: StoredSharedProfile | null;
    app: StoredAppSession | null;
    effectiveToken: string | null;
    effectiveFingerprint: string;
  } => {
    const cookieToken = readTokenCookie();
    const cookieFingerprint = computeTokenFingerprint(cookieToken);
    let shared = readStoredSharedProfile();
    let app = readStoredAppSession();

    // 1. Cookie 存在时，Cookie 为令牌唯一真相源；指纹不匹配说明已换号，立刻作废旧缓存
    if (cookieToken) {
      if (shared && shared.tokenFingerprint && shared.tokenFingerprint !== cookieFingerprint) {
        shared = null;
      }
      if (app && app.tokenFingerprint && app.tokenFingerprint !== cookieFingerprint) {
        clearAppScopedCaches();
        app = null;
      }
    }

    // 2. 共享档案为空（例如同域其他标签页已退出登录），同步清理本应用孤立会话缓存
    if (!shared) {
      if (app) {
        clearAppScopedCaches();
      }
      return {
        cookieToken,
        cookieFingerprint,
        shared: null,
        app: null,
        effectiveToken: cookieToken,
        effectiveFingerprint: cookieFingerprint,
      };
    }

    // 3. 校验应用隔离层与共享档案的 userId / tokenFingerprint 一致性，防止换号权限串台
    if (app) {
      const userIdMismatch =
        Boolean(shared.profile.userId)
        && Boolean(app.userId)
        && shared.profile.userId !== app.userId;
      const fpMismatch =
        Boolean(shared.tokenFingerprint)
        && Boolean(app.tokenFingerprint)
        && shared.tokenFingerprint !== app.tokenFingerprint;
      if (userIdMismatch || fpMismatch) {
        clearAppScopedCaches();
        app = null;
      }
    }

    const effectiveToken = cookieToken || app?.fallbackToken || null;
    const effectiveFingerprint =
      cookieFingerprint
      || computeTokenFingerprint(effectiveToken)
      || shared.tokenFingerprint
      || app?.tokenFingerprint
      || '';

    return {
      cookieToken,
      cookieFingerprint,
      shared,
      app,
      effectiveToken,
      effectiveFingerprint,
    };
  };

  const buildMergedUserInfo = (): TUser | null => {
    const { shared, app, effectiveToken } = resolveActiveRecords();
    if (!shared) {
      return null;
    }
    const merged: Record<string, unknown> = {
      ...(app?.extra || {}),
      ...shared.profile,
    };
    if (app) {
      if (app.openId !== undefined) merged.openId = app.openId;
      if (app.unionId !== undefined) merged.unionId = app.unionId;
      if (app.appSystemName !== undefined) merged.appSystemName = app.appSystemName;
      if (app.appSystemIcon !== undefined) merged.appSystemIcon = app.appSystemIcon;
      if (app.oauth2Tips !== undefined) merged.oauth2Tips = app.oauth2Tips;
      if (app.userTokenExpiresIn !== undefined) merged.userTokenExpiresIn = app.userTokenExpiresIn;
      if (app.permissions !== undefined) merged.permissions = app.permissions;
      if (app.roles !== undefined) merged.roles = app.roles;
    }
    if (effectiveToken) {
      merged.userToken = effectiveToken;
    }
    return merged as TUser;
  };

  const notifyListeners = (reason: EzSessionChangeReason, external: boolean): void => {
    if (listeners.size === 0) {
      return;
    }
    const snapshot = buildMergedUserInfo();
    const event: EzSessionChangeEvent<TUser> = {
      reason,
      external,
      userInfo: snapshot,
    };
    listeners.forEach((listener) => {
      try {
        listener(event);
      } catch {
        // 隔离单个订阅方异常，避免阻断其他订阅方
      }
    });
  };

  const handleWindowStorage = (event: StorageEvent): void => {
    const key = event.key;
    const appSessionKey = getAppSessionKey();
    if (key === null) {
      notifyListeners('logout', true);
      return;
    }
    if (key === sharedProfileKey) {
      if (event.newValue === null) {
        clearAppScopedCaches();
        notifyListeners('logout', true);
      } else {
        // 共享档案更新或换号时同步触发读取校验与视图刷新
        resolveActiveRecords();
        notifyListeners('external-sync', true);
      }
      return;
    }
    if (key === appSessionKey) {
      notifyListeners('external-sync', true);
    }
  };

  const ensureStorageEventListener = (): void => {
    if (storageEventBound || typeof window === 'undefined' || typeof window.addEventListener !== 'function') {
      return;
    }
    window.addEventListener('storage', handleWindowStorage);
    storageEventBound = true;
  };

  const cleanupStorageEventListenerIfUnused = (): void => {
    if (
      !storageEventBound
      || listeners.size > 0
      || typeof window === 'undefined'
      || typeof window.removeEventListener !== 'function'
    ) {
      return;
    }
    window.removeEventListener('storage', handleWindowStorage);
    storageEventBound = false;
  };

  const getUserToken = (): string | null => {
    const { effectiveToken } = resolveActiveRecords();
    return effectiveToken;
  };

  const setTokenCookie = (token: string, expiresAtMs?: number | null): void => {
    if (!token || typeof token !== 'string') {
      return;
    }
    let maxAgeSeconds: number | null = null;
    if (typeof expiresAtMs === 'number' && Number.isFinite(expiresAtMs) && expiresAtMs > 0) {
      const remainingSeconds = Math.floor((expiresAtMs - Date.now()) / 1000);
      if (remainingSeconds > 0) {
        maxAgeSeconds = remainingSeconds;
      }
    }
    writeCookieRaw(tokenCookieName, token, maxAgeSeconds, cookiePath, cookieDomain);
  };

  const removeTokenCookie = (): void => {
    writeCookieRaw(tokenCookieName, '', 0, cookiePath, cookieDomain);
  };

  const getUserInfo = (): TUser | null => buildMergedUserInfo();

  const getSharedUserProfile = (): EzSharedUserProfile | null => {
    const { shared } = resolveActiveRecords();
    return shared ? { ...shared.profile } : null;
  };

  const setUserInfo = (userInfo: TUser): void => {
    if (!userInfo || typeof userInfo !== 'object') {
      return;
    }
    const now = Date.now();
    const record = userInfo as unknown as Record<string, unknown>;
    const cookieToken = readTokenCookie();
    const incomingToken =
      typeof userInfo.userToken === 'string' && userInfo.userToken.length > 0
        ? userInfo.userToken
        : null;
    const effectiveToken = cookieToken || incomingToken;
    const tokenFingerprint = computeTokenFingerprint(effectiveToken);

    const existingShared = readStoredSharedProfile();
    const existingApp = readStoredAppSession();

    const sameAccountAsExistingApp =
      Boolean(existingApp)
      && (!tokenFingerprint || !existingApp?.tokenFingerprint || existingApp.tokenFingerprint === tokenFingerprint)
      && (!userInfo.userId || !existingApp?.userId || existingApp.userId === userInfo.userId);

    const nextSharedProfile: EzSharedUserProfile = {
      ...(sameAccountAsExistingApp && existingShared ? existingShared.profile : {}),
      ...extractSharedProfile(record),
    };

    const incomingPermissions = Array.isArray(userInfo.permissions)
      ? userInfo.permissions
      : undefined;
    const incomingRoles = Array.isArray(userInfo.roles) ? userInfo.roles : undefined;
    const explicitPermUpdateTime =
      typeof record.permissionAndRoleUpdateTime === 'number'
        ? record.permissionAndRoleUpdateTime
        : undefined;

    const nextAppSession: StoredAppSession = {
      userId: nextSharedProfile.userId,
      tokenFingerprint: tokenFingerprint || undefined,
      fallbackToken: incomingToken || (sameAccountAsExistingApp ? existingApp?.fallbackToken : undefined),
      userTokenExpiresIn:
        typeof userInfo.userTokenExpiresIn === 'number'
          ? userInfo.userTokenExpiresIn
          : sameAccountAsExistingApp
            ? existingApp?.userTokenExpiresIn
            : undefined,
      openId:
        userInfo.openId !== undefined
          ? userInfo.openId
          : sameAccountAsExistingApp
            ? existingApp?.openId
            : undefined,
      unionId:
        userInfo.unionId !== undefined
          ? userInfo.unionId
          : sameAccountAsExistingApp
            ? existingApp?.unionId
            : undefined,
      appSystemName:
        userInfo.appSystemName !== undefined
          ? userInfo.appSystemName
          : sameAccountAsExistingApp
            ? existingApp?.appSystemName
            : undefined,
      appSystemIcon:
        userInfo.appSystemIcon !== undefined
          ? userInfo.appSystemIcon
          : sameAccountAsExistingApp
            ? existingApp?.appSystemIcon
            : undefined,
      oauth2Tips:
        userInfo.oauth2Tips !== undefined
          ? userInfo.oauth2Tips
          : sameAccountAsExistingApp
            ? existingApp?.oauth2Tips
            : undefined,
      permissions:
        incomingPermissions !== undefined
          ? incomingPermissions
          : sameAccountAsExistingApp
            ? existingApp?.permissions
            : undefined,
      roles:
        incomingRoles !== undefined
          ? incomingRoles
          : sameAccountAsExistingApp
            ? existingApp?.roles
            : undefined,
      sessionUpdateTime: now,
      permissionAndRoleUpdateTime:
        explicitPermUpdateTime !== undefined
          ? explicitPermUpdateTime
          : sameAccountAsExistingApp
            ? existingApp?.permissionAndRoleUpdateTime
            : undefined,
      extra: {
        ...(sameAccountAsExistingApp ? existingApp?.extra : undefined),
        ...extractExtraFields(record),
      },
    };
    if (nextAppSession.extra && Object.keys(nextAppSession.extra).length === 0) {
      delete nextAppSession.extra;
    }

    const local = getLocalStorage();
    writeJson(local, sharedProfileKey, {
      profile: nextSharedProfile,
      tokenFingerprint: tokenFingerprint || undefined,
      updateTime: now,
    } as StoredSharedProfile);
    writeJson(local, getAppSessionKey(), nextAppSession);

    notifyListeners('profile-updated', false);
  };

  const removeRoutePermissions = (): void => {
    removeKey(getLocalStorage(), getRoutePermissionsKey());
  };

  const removeFeaturePointPermissions = (): void => {
    removeKey(getLocalStorage(), getFeaturePointPermissionsKey());
  };

  const removeUserInfo = (removeOptions?: RemoveEzUserInfoOptions): void => {
    const clearShared = removeOptions?.clearShared !== false;
    const expectedToken = removeOptions?.expectedToken;
    const prefix = resolvePrefix();
    const local = getLocalStorage();

    // 1. 清理本应用前缀下的全部存储，绝不调用 localStorage.clear() 误伤主题或其他同域系统
    clearAppScopedCaches();
    clearPrefixedStorage(local, prefix);
    clearPrefixedStorage(getSessionStorage(), prefix);

    // 2. 清理共享档案与 Cookie（带 expectedToken 竞态保护，防止过期请求的 1203 误删新登录态）
    if (clearShared) {
      const currentCookieToken = readTokenCookie();
      const hasNewerCookieToken =
        typeof expectedToken === 'string'
        && expectedToken.length > 0
        && Boolean(currentCookieToken)
        && currentCookieToken !== expectedToken;

      if (!hasNewerCookieToken) {
        removeKey(local, sharedProfileKey);
        removeTokenCookie();
      }
    }

    notifyListeners('logout', false);
  };

  const isAuthenticated = (): boolean => buildMergedUserInfo() !== null;

  const hasValidUserInfoCache = (): boolean => {
    const { shared, effectiveToken } = resolveActiveRecords();
    if (!shared) {
      return false;
    }
    return Boolean(shared.profile.userId && effectiveToken) && isTimeValid(shared.updateTime);
  };

  const hasValidPermissionAndRoleCache = (): boolean => {
    const { shared, app } = resolveActiveRecords();
    if (!shared || !app) {
      return false;
    }
    return (
      Array.isArray(app.permissions)
      && Array.isArray(app.roles)
      && isTimeValid(app.permissionAndRoleUpdateTime)
    );
  };

  const setPermissionAndRoleCache = (permissions: string[], roles: string[]): void => {
    const { shared, app, effectiveToken, effectiveFingerprint } = resolveActiveRecords();
    if (!shared) {
      return;
    }
    const now = Date.now();
    const nextAppSession: StoredAppSession = {
      ...(app || {}),
      userId: shared.profile.userId,
      tokenFingerprint: effectiveFingerprint || undefined,
      fallbackToken: app?.fallbackToken || effectiveToken || undefined,
      permissions,
      roles,
      sessionUpdateTime: app?.sessionUpdateTime || now,
      permissionAndRoleUpdateTime: now,
    };
    writeJson(getLocalStorage(), getAppSessionKey(), nextAppSession);
    notifyListeners('authz-updated', false);
  };

  const hasPermission = (permission: string | string[] | undefined | null): boolean => {
    if (!permission) {
      return true;
    }
    const userInfo = buildMergedUserInfo();
    if (!Array.isArray(userInfo?.permissions)) {
      return false;
    }
    const permissionSet = new Set(userInfo.permissions);
    if (Array.isArray(permission)) {
      return permission.every((item) => permissionSet.has(item));
    }
    return permissionSet.has(permission);
  };

  const hasRole = (role: string | string[] | undefined | null): boolean => {
    if (!role) {
      return true;
    }
    const userInfo = buildMergedUserInfo();
    if (!Array.isArray(userInfo?.roles)) {
      return false;
    }
    const roleSet = new Set(userInfo.roles);
    if (Array.isArray(role)) {
      return role.every((item) => roleSet.has(item));
    }
    return roleSet.has(role);
  };

  const readTimedCache = <T,>(key: string, defaultValue: T): T => {
    const cache = readJson<StoredTimedCache<T>>(getLocalStorage(), key);
    if (!cache || typeof cache.updateTime !== 'number') {
      return defaultValue;
    }
    const { cookieToken, cookieFingerprint } = resolveActiveRecords();
    if (
      cookieToken
      && cache.tokenFingerprint
      && cache.tokenFingerprint !== cookieFingerprint
    ) {
      removeKey(getLocalStorage(), key);
      return defaultValue;
    }
    if (!isTimeValid(cache.updateTime)) {
      removeKey(getLocalStorage(), key);
      return defaultValue;
    }
    return cache.value == null ? defaultValue : cache.value;
  };

  const hasValidTimedCache = (key: string): boolean => {
    const cache = readJson<StoredTimedCache<unknown>>(getLocalStorage(), key);
    if (!cache || typeof cache.updateTime !== 'number') {
      return false;
    }
    const { cookieToken, cookieFingerprint } = resolveActiveRecords();
    if (
      cookieToken
      && cache.tokenFingerprint
      && cache.tokenFingerprint !== cookieFingerprint
    ) {
      removeKey(getLocalStorage(), key);
      return false;
    }
    if (!isTimeValid(cache.updateTime)) {
      removeKey(getLocalStorage(), key);
      return false;
    }
    return true;
  };

  const writeTimedCache = <T,>(key: string, value: T): void => {
    const { effectiveFingerprint } = resolveActiveRecords();
    writeJson(getLocalStorage(), key, {
      value,
      updateTime: Date.now(),
      tokenFingerprint: effectiveFingerprint || undefined,
    } as StoredTimedCache<T>);
  };

  const getRoutePermissions = (): RoutePermissionMap =>
    readTimedCache<RoutePermissionMap>(getRoutePermissionsKey(), {});

  const setRoutePermissions = (routePermissions: RoutePermissionMap): void => {
    writeTimedCache<RoutePermissionMap>(getRoutePermissionsKey(), routePermissions);
  };

  const hasValidRoutePermissionsCache = (): boolean =>
    hasValidTimedCache(getRoutePermissionsKey());

  const getFeaturePointPermissions = (): FeaturePointPermissionMap =>
    readTimedCache<FeaturePointPermissionMap>(getFeaturePointPermissionsKey(), {});

  const setFeaturePointPermissions = (
    featurePointPermissions: FeaturePointPermissionMap,
  ): void => {
    writeTimedCache<FeaturePointPermissionMap>(
      getFeaturePointPermissionsKey(),
      featurePointPermissions,
    );
  };

  const hasValidFeaturePointPermissionsCache = (): boolean =>
    hasValidTimedCache(getFeaturePointPermissionsKey());

  const hasAnyPermission = (permission: string | string[] | undefined | null): boolean => {
    if (!permission) {
      return true;
    }
    if (Array.isArray(permission)) {
      return permission.length === 0 || permission.some((item) => hasPermission(item));
    }
    return hasPermission(permission);
  };

  const hasFeaturePointPermission = (featurePointCode: string): boolean => {
    const permissionConfig = getFeaturePointPermissions()[featurePointCode];
    if (permissionConfig === undefined) {
      return true;
    }
    if (permissionConfig.requiresAuthentication === false) {
      return true;
    }
    if (permissionConfig.permissionIds === undefined) {
      return true;
    }
    return hasAnyPermission(permissionConfig.permissionIds);
  };

  const subscribe = (
    listener: (event: EzSessionChangeEvent<TUser>) => void,
  ): (() => void) => {
    listeners.add(listener);
    ensureStorageEventListener();
    return () => {
      listeners.delete(listener);
      cleanupStorageEventListenerIfUnused();
    };
  };

  return {
    getUserInfo,
    getSharedUserProfile,
    getUserToken,
    setTokenCookie,
    removeTokenCookie,
    setUserInfo,
    removeUserInfo,
    isAuthenticated,
    hasValidUserInfoCache,
    hasValidPermissionAndRoleCache,
    setPermissionAndRoleCache,
    hasPermission,
    hasRole,
    getRoutePermissions,
    setRoutePermissions,
    hasValidRoutePermissionsCache,
    removeRoutePermissions,
    getFeaturePointPermissions,
    hasFeaturePointPermission,
    setFeaturePointPermissions,
    hasValidFeaturePointPermissionsCache,
    removeFeaturePointPermissions,
    subscribe,
  };
}
