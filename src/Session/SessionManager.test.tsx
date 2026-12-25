import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  EZ_SHARED_USER_PROFILE_KEY,
  computeTokenFingerprint,
  createEzSessionManager,
  useSessionUserInfo,
  type EzSessionUserInfo,
} from './index';

function clearCookie(name = 'x-auth-token'): void {
  document.cookie = `${name}=;max-age=0;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/`;
}

describe('createEzSessionManager', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    clearCookie();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-25T10:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    window.localStorage.clear();
    window.sessionStorage.clear();
    clearCookie();
  });

  it('shares base user profile across same-origin apps while strictly isolating app permissions, roles, routes and feature points', () => {
    const portalSession = createEzSessionManager({ storagePrefix: 'efpp_' });
    const authSession = createEzSessionManager({ storagePrefix: 'ez_auth_' });

    portalSession.setTokenCookie('jwt-token-account-1', Date.now() + 3600 * 1000);
    portalSession.setUserInfo({
      userId: 'user-1',
      userName: 'admin',
      nick: '管理员',
      avatar: 'avatar-1',
      email: 'admin@sys.com',
      userToken: 'jwt-token-account-1',
      openId: 'portal-open-1',
    });
    portalSession.setPermissionAndRoleCache(['fpp:menu:query'], ['PORTAL_ADMIN']);
    portalSession.setRoutePermissions({
      '/admin/menu': { requiresAuthentication: true, permissionIds: ['fpp:menu:query'] },
    });
    portalSession.setFeaturePointPermissions({
      fppAddMenu: { requiresAuthentication: true, permissionIds: ['fpp:menu:add'] },
    });

    // 同域打开认证前端：直接复用共享档案，无需重新拉取用户基础信息，且不串入任何门户权限
    expect(authSession.hasValidUserInfoCache()).toBe(true);
    expect(authSession.getUserToken()).toBe('jwt-token-account-1');
    expect(authSession.getUserInfo()).toMatchObject({
      userId: 'user-1',
      userName: 'admin',
      nick: '管理员',
      avatar: 'avatar-1',
      userToken: 'jwt-token-account-1',
    });
    expect(authSession.getUserInfo()?.permissions).toBeUndefined();
    expect(authSession.getUserInfo()?.roles).toBeUndefined();
    expect(authSession.getUserInfo()?.openId).toBeUndefined();
    expect(authSession.hasValidPermissionAndRoleCache()).toBe(false);
    expect(authSession.getRoutePermissions()).toEqual({});
    expect(authSession.getFeaturePointPermissions()).toEqual({});

    // 认证前端写入自身权限后，与门户完全隔离
    authSession.setPermissionAndRoleCache(['auth:user:query', 'auth:user:add'], ['AUTH_ADMIN']);
    expect(authSession.hasPermission(['auth:user:query', 'auth:user:add'])).toBe(true);
    expect(authSession.hasPermission('fpp:menu:query')).toBe(false);
    expect(portalSession.hasPermission('fpp:menu:query')).toBe(true);
    expect(portalSession.hasPermission('auth:user:query')).toBe(false);

    // 共享存储中仅存基础档案与指纹，不存明文 JWT 也不混入应用权限
    const sharedRaw = window.localStorage.getItem(EZ_SHARED_USER_PROFILE_KEY) || '';
    expect(sharedRaw).toContain('"userName":"admin"');
    expect(sharedRaw).toContain(computeTokenFingerprint('jwt-token-account-1'));
    expect(sharedRaw).not.toContain('jwt-token-account-1');
    expect(sharedRaw).not.toContain('fpp:menu:query');
    expect(sharedRaw).not.toContain('auth:user:query');
  });

  it('uses Cookie as token single source of truth and immediately invalidates stale app authz when switching account within 5 minutes', () => {
    const portalSession = createEzSessionManager({ storagePrefix: 'efpp_' });
    const authSession = createEzSessionManager({ storagePrefix: 'ez_auth_' });

    // 账号 1 在门户和认证前端均建立缓存
    portalSession.setTokenCookie('jwt-token-user-1', Date.now() + 3600 * 1000);
    portalSession.setUserInfo({ userId: 'u-1', userName: 'alice', userToken: 'jwt-token-user-1' });
    portalSession.setPermissionAndRoleCache(['fpp:admin'], ['ADMIN']);
    authSession.setUserInfo({ userId: 'u-1', userName: 'alice', userToken: 'jwt-token-user-1' });
    authSession.setPermissionAndRoleCache(['auth:admin'], ['SUPER_ADMIN']);
    authSession.setRoutePermissions({ '/admin/user': { requiresAuthentication: true } });

    // 仅过 1 分钟，用户在门户切换为账号 2（更新 Cookie 与共享档案）
    vi.setSystemTime(new Date('2026-12-25T10:01:00.000Z'));
    portalSession.setTokenCookie('jwt-token-user-2', Date.now() + 3600 * 1000);
    portalSession.setUserInfo({ userId: 'u-2', userName: 'bob', userToken: 'jwt-token-user-2' });

    // 认证前端立刻感知新 Cookie，不会继续拿账号 1 的旧 token 发 Header，也不会复用账号 1 的权限
    expect(authSession.getUserToken()).toBe('jwt-token-user-2');
    expect(authSession.getUserInfo()).toMatchObject({
      userId: 'u-2',
      userName: 'bob',
      userToken: 'jwt-token-user-2',
    });
    expect(authSession.getUserInfo()?.permissions).toBeUndefined();
    expect(authSession.hasValidPermissionAndRoleCache()).toBe(false);
    expect(authSession.hasPermission('auth:admin')).toBe(false);
    expect(authSession.getRoutePermissions()).toEqual({});
  });

  it('preserves theme and other apps localStorage keys on removeUserInfo and guards expectedToken races', () => {
    const portalSession = createEzSessionManager({ storagePrefix: 'efpp_' });
    const themeRecord = JSON.stringify({ mode: 'dark', colorPrimary: '#722ed1' });

    portalSession.setTokenCookie('jwt-token-old', Date.now() + 3600 * 1000);
    portalSession.setUserInfo({ userId: 'u-1', userName: 'alice', userToken: 'jwt-token-old' });
    window.localStorage.setItem('efpp_extra', 'to-be-removed');
    window.sessionStorage.setItem('efpp_temp', 'to-be-removed');
    window.localStorage.setItem('ez-react-antd:portal-theme', themeRecord);
    window.localStorage.setItem('ez_auth_custom', 'keep-me');
    window.sessionStorage.setItem('other_temp', 'keep-me');

    // 模拟竞态：Cookie 已被其他标签页更新为新令牌后，旧请求的 1203 调用 removeUserInfo({ expectedToken: 'jwt-token-old' })
    portalSession.setTokenCookie('jwt-token-new', Date.now() + 3600 * 1000);
    portalSession.removeUserInfo({ expectedToken: 'jwt-token-old' });
    expect(document.cookie).toContain('x-auth-token=jwt-token-new');
    expect(window.localStorage.getItem(EZ_SHARED_USER_PROFILE_KEY)).not.toBeNull();
    expect(window.localStorage.getItem('efpp_extra')).toBeNull();
    expect(window.sessionStorage.getItem('efpp_temp')).toBeNull();
    expect(window.localStorage.getItem('ez-react-antd:portal-theme')).toBe(themeRecord);
    expect(window.localStorage.getItem('ez_auth_custom')).toBe('keep-me');
    expect(window.sessionStorage.getItem('other_temp')).toBe('keep-me');

    // 正常退出清理共享档案与 Cookie，依然保留主题与其他应用缓存
    portalSession.removeUserInfo();
    expect(portalSession.getUserInfo()).toBeNull();
    expect(portalSession.isAuthenticated()).toBe(false);
    expect(window.localStorage.getItem(EZ_SHARED_USER_PROFILE_KEY)).toBeNull();
    expect(document.cookie).not.toContain('jwt-token-new');
    expect(window.localStorage.getItem('ez-react-antd:portal-theme')).toBe(themeRecord);
    expect(window.localStorage.getItem('ez_auth_custom')).toBe('keep-me');
  });

  it('sets cookie max-age accurately in seconds from millisecond timestamp and supports session cookies', () => {
    const session = createEzSessionManager({ storagePrefix: 'efpp_' });
    const cookieSetter = vi.spyOn(document, 'cookie', 'set');

    // 1 小时后过期（毫秒时间戳） -> max-age=3600
    session.setTokenCookie('jwt-1h', Date.now() + 3600 * 1000);
    expect(cookieSetter).toHaveBeenLastCalledWith(
      expect.stringContaining('max-age=3600;'),
    );

    // 未传过期时间 -> 会话级 Cookie（不包含 max-age / expires）
    session.setTokenCookie('jwt-session', 0);
    const lastCookieValue = cookieSetter.mock.calls[cookieSetter.mock.calls.length - 1]?.[0] || '';
    expect(lastCookieValue).toContain('x-auth-token=jwt-session;path=/');
    expect(lastCookieValue).not.toContain('max-age=');
    expect(lastCookieValue).not.toContain('expires=');
  });

  it('enforces 5-minute TTL on profile/authz/routes/featurePoints and keeps hasFeaturePointPermission semantics', () => {
    const session = createEzSessionManager({ storagePrefix: 'app_' });

    session.setUserInfo({ userId: 'u-1', userName: 'alice', userToken: 'tok-1' });
    session.setPermissionAndRoleCache(['p:edit'], ['ROLE_EDITOR']);
    session.setRoutePermissions({ '/admin/list': { requiresAuthentication: true, permissionIds: ['p:view'] } });
    session.setFeaturePointPermissions({
      fpPublic: { requiresAuthentication: false },
      fpAnyLogin: { requiresAuthentication: true },
      fpOrPerm: { requiresAuthentication: true, permissionIds: ['p:add', 'p:edit'] },
      fpDenied: { requiresAuthentication: true, permissionIds: ['p:delete'] },
    });

    expect(session.hasFeaturePointPermission('fpUnconfigured')).toBe(true);
    expect(session.hasFeaturePointPermission('fpPublic')).toBe(true);
    expect(session.hasFeaturePointPermission('fpAnyLogin')).toBe(true);
    expect(session.hasFeaturePointPermission('fpOrPerm')).toBe(true);
    expect(session.hasFeaturePointPermission('fpDenied')).toBe(false);

    vi.setSystemTime(new Date('2026-12-25T10:04:59.000Z'));
    expect(session.hasValidUserInfoCache()).toBe(true);
    expect(session.hasValidPermissionAndRoleCache()).toBe(true);
    expect(session.hasValidRoutePermissionsCache()).toBe(true);
    expect(session.hasValidFeaturePointPermissionsCache()).toBe(true);

    vi.setSystemTime(new Date('2026-12-25T10:05:01.000Z'));
    expect(session.hasValidUserInfoCache()).toBe(false);
    expect(session.hasValidPermissionAndRoleCache()).toBe(false);
    expect(session.hasValidRoutePermissionsCache()).toBe(false);
    expect(session.hasValidFeaturePointPermissionsCache()).toBe(false);
    expect(session.getRoutePermissions()).toEqual({});
    expect(session.getFeaturePointPermissions()).toEqual({});
    // 过期后仍可读取最后一次写入的用户信息对象（向后兼容旧行为）
    expect(session.getUserInfo()?.userToken).toBe('tok-1');
  });

  it('reactively updates useSessionUserInfo on same-tab edits and cross-tab storage events', () => {
    const session = createEzSessionManager<EzSessionUserInfo>({ storagePrefix: 'efpp_' });
    session.setTokenCookie('tok-sync', Date.now() + 3600 * 1000);
    session.setUserInfo({ userId: 'u-1', userName: '初始名', userToken: 'tok-sync' });

    const Viewer: React.FC = () => {
      const userInfo = useSessionUserInfo(session);
      return <div data-testid="user-name">{userInfo?.userName || 'GUEST'}</div>;
    };

    render(<Viewer />);
    expect(screen.getByTestId('user-name')).toHaveTextContent('初始名');

    // 模拟同域另一个标签页（如认证中心）修改了共享档案
    act(() => {
      const updatedShared = JSON.stringify({
        profile: { userId: 'u-1', userName: '新昵称' },
        tokenFingerprint: computeTokenFingerprint('tok-sync'),
        updateTime: Date.now(),
      });
      window.localStorage.setItem(EZ_SHARED_USER_PROFILE_KEY, updatedShared);
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: EZ_SHARED_USER_PROFILE_KEY,
          newValue: updatedShared,
        }),
      );
    });
    expect(screen.getByTestId('user-name')).toHaveTextContent('新昵称');

    // 模拟同域另一个标签页退出登录删除共享档案
    act(() => {
      window.localStorage.removeItem(EZ_SHARED_USER_PROFILE_KEY);
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: EZ_SHARED_USER_PROFILE_KEY,
          newValue: null,
        }),
      );
    });
    expect(screen.getByTestId('user-name')).toHaveTextContent('GUEST');
  });
});
