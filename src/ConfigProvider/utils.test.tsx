import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import Auth from '../Auth';
import withAuth from '../hoc/withAuth';
import withRouteAuth from '../hoc/withRouteAuth';
import {
  ConfigProvider,
  checkAccess,
  evaluateAccess,
  getRoutePermission,
  hasFeaturePointPermission,
  hasRoutePermission,
  hasAuthPermission,
  isExactOrParamRouteMatch,
  matchRoutePathScore,
  normalizeAuthValues,
  normalizeRoutePath,
  stripTrailingSlash,
  suggestGeneralizedRoutePaths,
  useAccess,
  validateRoutePathInput,
  type EzAntdConfig,
} from './index';

describe('ConfigProvider unified permission core', () => {
  describe('normalizeAuthValues', () => {
    it('normalizes empty, whitespace-only, nullish, and array inputs cleanly', () => {
      expect(normalizeAuthValues(undefined)).toEqual([]);
      expect(normalizeAuthValues(null)).toEqual([]);
      expect(normalizeAuthValues('')).toEqual([]);
      expect(normalizeAuthValues('   ')).toEqual([]);
      expect(normalizeAuthValues([])).toEqual([]);
      expect(normalizeAuthValues(['  ', ''])).toEqual([]);
      expect(normalizeAuthValues(' user:edit ')).toEqual(['user:edit']);
      expect(normalizeAuthValues([' user:view ', '', '  ', 'user:edit'])).toEqual([
        'user:view',
        'user:edit',
      ]);
    });
  });

  describe('evaluateAccess & checkAccess', () => {
    const baseConfig: EzAntdConfig = {
      isAuthenticated: () => true,
      hasPermission: (p) => p === 'user:create' || p === 'admin:view',
      hasRole: (r) => r === 'admin',
      getFeaturePointPermissions: () => ({
        'public.notice': { requiresAuthentication: false },
        'user.export': { requiresAuthentication: true },
        'user.emptyArr': { requiresAuthentication: true, permissionIds: [] },
        'user.create': { requiresAuthentication: true, permissionIds: 'user:create' },
        'user.delete': {
          requiresAuthentication: true,
          permissionIds: ['user:delete', 'user:manage'],
        },
      }),
      getRoutePermissions: () => ({
        '/public': { requiresAuthentication: false },
        '/dashboard': { requiresAuthentication: true, permissionIds: [] },
        '/admin': { requiresAuthentication: true, permissionIds: 'admin:view' },
        '/admin/secret': { requiresAuthentication: true, permissionIds: 'admin:secret' },
      }),
    };

    it('evaluates featurePoint targets with structured reasons including [] equivalent to undefined', () => {
      expect(evaluateAccess({ type: 'featurePoint', code: 'public.notice' }, baseConfig)).toEqual({
        allowed: true,
        source: 'featurePoint',
        reason: 'public',
        configured: true,
      });

      expect(evaluateAccess({ type: 'featurePoint', code: 'user.export' }, baseConfig)).toEqual({
        allowed: true,
        source: 'featurePoint',
        reason: 'no_permission_required',
        configured: true,
      });

      expect(evaluateAccess({ type: 'featurePoint', code: 'user.emptyArr' }, baseConfig)).toEqual({
        allowed: true,
        source: 'featurePoint',
        reason: 'no_permission_required',
        configured: true,
      });

      expect(evaluateAccess({ type: 'featurePoint', code: 'user.create' }, baseConfig)).toEqual({
        allowed: true,
        source: 'featurePoint',
        reason: 'granted',
        configured: true,
        requiredPermissions: ['user:create'],
      });

      expect(evaluateAccess({ type: 'featurePoint', code: 'user.delete' }, baseConfig)).toEqual({
        allowed: false,
        source: 'featurePoint',
        reason: 'denied',
        configured: true,
        requiredPermissions: ['user:delete', 'user:manage'],
      });

      expect(evaluateAccess({ type: 'featurePoint', code: 'unknown.code' }, baseConfig)).toEqual({
        allowed: true,
        source: 'featurePoint',
        reason: 'unconfigured',
        configured: false,
      });

      const unauthConfig: EzAntdConfig = {
        ...baseConfig,
        isAuthenticated: () => false,
      };
      expect(evaluateAccess({ type: 'featurePoint', code: 'user.create' }, unauthConfig)).toEqual({
        allowed: false,
        source: 'featurePoint',
        reason: 'unauthenticated',
        configured: true,
        requiredPermissions: ['user:create'],
      });
      expect(evaluateAccess({ type: 'featurePoint', code: 'unknown.code' }, unauthConfig)).toEqual({
        allowed: false,
        source: 'featurePoint',
        reason: 'unauthenticated',
        configured: false,
      });
    });

    it('evaluates route targets across all 6 reasons with longest prefix match and [] equivalent to undefined', () => {
      const routeConfig: EzAntdConfig = {
        ...baseConfig,
        getRoutePermissions: () => ({
          '/public': { requiresAuthentication: false },
          '/dashboard': { requiresAuthentication: true, permissionIds: [] },
          '/profile': { requiresAuthentication: true },
          '/admin': { requiresAuthentication: true, permissionIds: 'admin:view' },
          '/admin/secret': { requiresAuthentication: true, permissionIds: 'admin:secret' },
        }),
      };

      expect(evaluateAccess({ type: 'route', path: '/public' }, routeConfig)).toEqual({
        allowed: true,
        source: 'route',
        reason: 'public',
        configured: true,
      });
      expect(evaluateAccess({ type: 'route', path: '/dashboard' }, routeConfig)).toEqual({
        allowed: true,
        source: 'route',
        reason: 'no_permission_required',
        configured: true,
      });
      expect(evaluateAccess({ type: 'route', path: '/profile' }, routeConfig)).toEqual({
        allowed: true,
        source: 'route',
        reason: 'no_permission_required',
        configured: true,
      });
      expect(evaluateAccess({ type: 'route', path: '/admin/users' }, routeConfig)).toEqual({
        allowed: true,
        source: 'route',
        reason: 'granted',
        configured: true,
        requiredPermissions: ['admin:view'],
      });
      expect(evaluateAccess({ type: 'route', path: '/admin/secret' }, routeConfig)).toEqual({
        allowed: false,
        source: 'route',
        reason: 'denied',
        configured: true,
        requiredPermissions: ['admin:secret'],
      });
      expect(evaluateAccess({ type: 'route', path: '/unconfigured/page' }, routeConfig)).toEqual({
        allowed: true,
        source: 'route',
        reason: 'unconfigured',
        configured: false,
      });

      const unauthRouteConfig: EzAntdConfig = {
        ...routeConfig,
        isAuthenticated: () => false,
      };
      expect(evaluateAccess({ type: 'route', path: '/public' }, unauthRouteConfig)).toEqual({
        allowed: true,
        source: 'route',
        reason: 'public',
        configured: true,
      });
      expect(evaluateAccess({ type: 'route', path: '/dashboard' }, unauthRouteConfig)).toEqual({
        allowed: false,
        source: 'route',
        reason: 'unauthenticated',
        configured: true,
      });
      expect(evaluateAccess({ type: 'route', path: '/admin/users' }, unauthRouteConfig)).toEqual({
        allowed: false,
        source: 'route',
        reason: 'unauthenticated',
        configured: true,
        requiredPermissions: ['admin:view'],
      });
      expect(evaluateAccess({ type: 'route', path: '/unconfigured/page' }, unauthRouteConfig)).toEqual({
        allowed: false,
        source: 'route',
        reason: 'unauthenticated',
        configured: false,
      });

      expect(checkAccess({ type: 'route', path: '/admin/secret' }, routeConfig)).toBe(false);
      expect(checkAccess({ type: 'route', path: '/admin/users' }, routeConfig)).toBe(true);
      expect(hasRoutePermission('/admin/users', routeConfig)).toBe(true);
      expect(hasFeaturePointPermission('user.create', routeConfig)).toBe(true);
      expect(
        evaluateAccess({ type: 'featurePoint', code: 'constructor' }, routeConfig),
      ).toEqual({
        allowed: true,
        source: 'featurePoint',
        reason: 'unconfigured',
        configured: false,
      });
      expect(
        evaluateAccess({ type: 'route', path: 'toString' }, routeConfig),
      ).toEqual({
        allowed: true,
        source: 'route',
        reason: 'unconfigured',
        configured: false,
      });
    });

    it('matches :param, /* wildcard, trailing-slash normalization, segment boundaries, specificity ordering, and prototype key safety in getRoutePermission', () => {
      expect(normalizeRoutePath('')).toBe('/');
      expect(normalizeRoutePath('admin//users///?tab=1#top')).toBe('/admin/users/');
      expect(stripTrailingSlash('/')).toBe('/');
      expect(stripTrailingSlash('/admin/users/')).toBe('/admin/users');

      const dynamicRoutes = {
        '/': { requiresAuthentication: true, permissionIds: 'root:view' },
        '/admin': { requiresAuthentication: true, permissionIds: 'admin:view' },
        '/admin/user': { requiresAuthentication: true, permissionIds: 'user:overview' },
        '/admin/appSystem/route/': { requiresAuthentication: true, permissionIds: 'route:prefix' },
        '/admin/users/:id': { requiresAuthentication: true, permissionIds: 'user:detail' },
        '/admin/users/:id/roles': { requiresAuthentication: true, permissionIds: 'user:roles' },
        '/admin/users/new': { requiresAuthentication: true, permissionIds: 'user:create' },
        '/admin/appSystem/route/*': { requiresAuthentication: true, permissionIds: 'route:wildcard' },
        '/other/:module/*': { requiresAuthentication: true, permissionIds: 'module:wildcard' },
      };

      // Tier 4 精确匹配优先于 Tier 2 参数模板
      expect(getRoutePermission('/admin/users/new', dynamicRoutes)).toEqual({
        requiresAuthentication: true,
        permissionIds: 'user:create',
      });

      // 连续斜杠折叠后匹配
      expect(getRoutePermission('/admin//users/new', dynamicRoutes)).toEqual({
        requiresAuthentication: true,
        permissionIds: 'user:create',
      });

      // Tier 3 去尾斜杠精确匹配：/admin/appSystem/route 命中 /admin/appSystem/route/
      expect(getRoutePermission('/admin/appSystem/route', dynamicRoutes)).toEqual({
        requiresAuthentication: true,
        permissionIds: 'route:prefix',
      });

      // Tier 2 定长 :param 模板在任意定义顺序下严格优先于 Tier 1 /* 通配符
      expect(
        getRoutePermission('/a/123', {
          '/a/*': { requiresAuthentication: true, permissionIds: 'a:wildcard' },
          '/a/:id': { requiresAuthentication: true, permissionIds: 'a:param' },
        }),
      ).toEqual({ requiresAuthentication: true, permissionIds: 'a:param' });
      expect(
        getRoutePermission('/a/123', {
          '/a/:id': { requiresAuthentication: true, permissionIds: 'a:param' },
          '/a/*': { requiresAuthentication: true, permissionIds: 'a:wildcard' },
        }),
      ).toEqual({ requiresAuthentication: true, permissionIds: 'a:param' });

      // Tier 2 定长模板内 :param 优先于单段 *
      expect(
        getRoutePermission('/a/123/edit', {
          '/a/*/edit': { requiresAuthentication: true, permissionIds: 'a:star' },
          '/a/:id/edit': { requiresAuthentication: true, permissionIds: 'a:paramEdit' },
        }),
      ).toEqual({ requiresAuthentication: true, permissionIds: 'a:paramEdit' });

      // Tier 2 单段 :param 匹配
      expect(getRoutePermission('/admin/users/6612731cf9c8042844a65950', dynamicRoutes)).toEqual({
        requiresAuthentication: true,
        permissionIds: 'user:detail',
      });
      expect(getRoutePermission('/admin/users/42/roles', dynamicRoutes)).toEqual({
        requiresAuthentication: true,
        permissionIds: 'user:roles',
      });

      // Tier 1 子树匹配：更深静态前缀 /admin/appSystem/route/ 胜过 /admin/* 与 /*
      expect(
        getRoutePermission('/admin/appSystem/route/6612731cf9c8042844a65950/edit', {
          '/*': { requiresAuthentication: true, permissionIds: 'root:wildcard' },
          '/admin/*': { requiresAuthentication: true, permissionIds: 'admin:wildcard' },
          '/admin/appSystem/route/': { requiresAuthentication: true, permissionIds: 'route:prefix' },
        }),
      ).toEqual({
        requiresAuthentication: true,
        permissionIds: 'route:prefix',
      });

      // 同级前缀 /admin/appSystem/route/ 严格优先于同级通配 /admin/appSystem/route/*
      expect(
        getRoutePermission('/admin/appSystem/route/123', {
          '/admin/appSystem/route/*': { requiresAuthentication: true, permissionIds: 'route:wildcard' },
          '/admin/appSystem/route/': { requiresAuthentication: true, permissionIds: 'route:prefix' },
        }),
      ).toEqual({
        requiresAuthentication: true,
        permissionIds: 'route:prefix',
      });

      // Tier 1 /* 通配符匹配：更长静态段前缀胜出（/admin/appSystem/route/* 胜过 /admin/:module/*）
      expect(
        getRoutePermission('/admin/appSystem/route/6612731cf9c8042844a65950/edit', {
          '/admin/:module/*': { requiresAuthentication: true, permissionIds: 'module:wildcard' },
          '/admin/appSystem/route/*': { requiresAuthentication: true, permissionIds: 'route:wildcard' },
        }),
      ).toEqual({
        requiresAuthentication: true,
        permissionIds: 'route:wildcard',
      });
      expect(
        getRoutePermission('/admin/appSystem/route', {
          '/admin/appSystem/route/*': { requiresAuthentication: true, permissionIds: 'route:wildcard' },
        }),
      ).toEqual({
        requiresAuthentication: true,
        permissionIds: 'route:wildcard',
      });

      // Tier 1 段边界保护：/admin/users 不得前缀误命中 /admin/user，应命中 /admin
      expect(getRoutePermission('/admin/users', dynamicRoutes)).toEqual({
        requiresAuthentication: true,
        permissionIds: 'admin:view',
      });

      // 含有 : 或 * 的定长规则未匹配时不得退化为前缀匹配
      expect(matchRoutePathScore('/admin/users/:id', '/admin/users/123/extra')).toBeNull();

      // 空/仅含 ?/# 的路径或规则不得退化为 '/'
      expect(matchRoutePathScore('?foo=1', '/')).toBeNull();
      expect(matchRoutePathScore('#bar', '/admin')).toBeNull();
      expect(matchRoutePathScore('/', '?foo=1')).toBeNull();
      expect(getRoutePermission('?foo=1', dynamicRoutes)).toBeUndefined();

      // isExactOrParamRouteMatch 区分 Tier >= 2 精确/模板匹配 与 Tier 1 父级继承匹配
      expect(isExactOrParamRouteMatch('/admin/users/:id', '/admin/users/123')).toBe(true);
      expect(isExactOrParamRouteMatch('/admin/appSystem/route/', '/admin/appSystem/route')).toBe(true);
      expect(isExactOrParamRouteMatch('/admin/appSystem/route/', '/admin/appSystem/route/123')).toBe(
        false,
      );
      expect(isExactOrParamRouteMatch('/admin/*', '/admin/users')).toBe(false);

      // 原型链键与非 / 开头路径安全：绝不命中 '/'
      expect(getRoutePermission('toString', dynamicRoutes)).toBeUndefined();
      expect(getRoutePermission('constructor', dynamicRoutes)).toBeUndefined();
      expect(getRoutePermission('admin/users', dynamicRoutes)).toBeUndefined();

      // validateRoutePathInput 校验脏字符、长度和前缀
      expect(validateRoutePathInput('')).toBe('请输入路由路径');
      expect(validateRoutePathInput('admin/users')).toBe('路由路径必须以 / 开头');
      expect(validateRoutePathInput('/admin/users?a=1')).toBe('路由路径不能包含 ? 或 # 参数');
      expect(validateRoutePathInput('/admin/users#top')).toBe('路由路径不能包含 ? 或 # 参数');
      expect(validateRoutePathInput('/admin//users')).toBe('路由路径不能包含连续斜杠 //');
      expect(validateRoutePathInput('/admin/my users')).toBe('路由路径不能包含空格或控制字符');
      expect(validateRoutePathInput(`/${'a'.repeat(255)}`)).toBe('路由路径长度不能超过 255 个字符');
      expect(validateRoutePathInput('/admin/users/:id')).toBeNull();

      // 泛化建议辅助函数校验：含中间段 ID 与常规词不误报
      expect(suggestGeneralizedRoutePaths('/admin/users/12345')).toEqual({
        prefixPath: '/admin/users/',
        paramPath: '/admin/users/:id',
      });
      expect(suggestGeneralizedRoutePaths('/admin/users/6612731cf9c8042844a65950/edit')).toEqual({
        prefixPath: '/admin/users/',
        paramPath: '/admin/users/:id/edit',
      });
      expect(suggestGeneralizedRoutePaths('/admin/oauth2Client')).toBeNull();
      expect(suggestGeneralizedRoutePaths('/admin/oauth2Config')).toBeNull();
      expect(suggestGeneralizedRoutePaths('/admin/v2Management')).toBeNull();
      expect(suggestGeneralizedRoutePaths('/admin/users/userList')).toBeNull();
    });

    it('fails closed for auth target when isAuthenticated is omitted and requireAuth is true', () => {
      expect(evaluateAccess({ type: 'auth', permission: 'user:create' }, {})).toEqual({
        allowed: false,
        source: 'auth',
        reason: 'unauthenticated',
        requiredPermissions: ['user:create'],
      });
    });

    it('evaluates auth targets across all applicable reasons and preserves deprecated hasAuthPermission parity', () => {
      const hasPermissionSpy = vi.fn((p: string | string[] | undefined | null) => p === 'user:create');
      const authConfig: EzAntdConfig = {
        isAuthenticated: () => true,
        hasPermission: hasPermissionSpy,
        hasRole: (r) => r === 'admin',
      };

      expect(
        evaluateAccess({ type: 'auth', permission: ['  ', ''], role: [], requireAuth: false }, authConfig),
      ).toEqual({
        allowed: true,
        source: 'auth',
        reason: 'public',
      });
      expect(hasPermissionSpy).not.toHaveBeenCalled();

      expect(evaluateAccess({ type: 'auth' }, authConfig)).toEqual({
        allowed: true,
        source: 'auth',
        reason: 'no_permission_required',
      });
      expect(hasPermissionSpy).not.toHaveBeenCalled();

      expect(
        evaluateAccess({ type: 'auth', permission: ['missing', 'user:create'] }, authConfig),
      ).toEqual({
        allowed: true,
        source: 'auth',
        reason: 'granted',
        requiredPermissions: ['missing', 'user:create'],
      });

      expect(
        evaluateAccess({ type: 'auth', permission: 'user:delete' }, authConfig),
      ).toEqual({
        allowed: false,
        source: 'auth',
        reason: 'denied',
        requiredPermissions: ['user:delete'],
      });

      expect(
        evaluateAccess({ type: 'auth', permission: 'user:create', role: 'guest' }, authConfig),
      ).toEqual({
        allowed: false,
        source: 'auth',
        reason: 'denied',
        requiredPermissions: ['user:create'],
        requiredRoles: ['guest'],
      });

      const unauthConfig: EzAntdConfig = {
        ...authConfig,
        isAuthenticated: () => false,
      };
      expect(evaluateAccess({ type: 'auth', permission: 'user:create' }, unauthConfig)).toEqual({
        allowed: false,
        source: 'auth',
        reason: 'unauthenticated',
        requiredPermissions: ['user:create'],
      });

      // eslint-disable-next-line @typescript-eslint/no-deprecated -- 验证旧版 hasAuthPermission 委托结果
      expect(hasAuthPermission({ permission: 'user:create', role: 'guest' }, authConfig)).toBe(
        false,
      );
      expect(checkAccess({ type: 'auth', permission: 'user:create', role: 'admin' }, authConfig)).toBe(
        true,
      );
    });
  });

  describe('useAccess hook', () => {
    it('reads mutable external permission state dynamically across evaluate, check, canFeaturePoint, canRoute, and canAuth', () => {
      let allowExport = false;
      const stableConfig: EzAntdConfig = {
        isAuthenticated: () => true,
        hasPermission: (p) => (p === 'report:export' ? allowExport : false),
        getFeaturePointPermissions: () => ({
          'report.export': { requiresAuthentication: true, permissionIds: 'report:export' },
        }),
        getRoutePermissions: () => ({
          '/reports': { requiresAuthentication: true, permissionIds: 'report:export' },
        }),
      };

      const renderedRefs: unknown[] = [];
      const AccessProbe: React.FC = () => {
        const access = useAccess();
        renderedRefs.push(access);
        // eslint-disable-next-line @typescript-eslint/no-deprecated -- 测试 useAccess.canAuth 兼容方法
        const legacyAllowed = access.canAuth({ permission: 'report:export' });
        const fpEval = access.evaluate({ type: 'featurePoint', code: 'report.export' });
        return (
          <div>
            <span data-testid="fp">{String(access.canFeaturePoint('report.export'))}</span>
            <span data-testid="route">{String(access.canRoute('/reports'))}</span>
            <span data-testid="check">{String(access.check({ type: 'route', path: '/reports' }))}</span>
            <span data-testid="reason">{fpEval.reason}</span>
            <span data-testid="legacy">{String(legacyAllowed)}</span>
          </div>
        );
      };

      const { rerender } = render(
        <ConfigProvider value={stableConfig}>
          <AccessProbe />
        </ConfigProvider>,
      );

      expect(screen.getByTestId('fp').textContent).toBe('false');
      expect(screen.getByTestId('route').textContent).toBe('false');
      expect(screen.getByTestId('check').textContent).toBe('false');
      expect(screen.getByTestId('reason').textContent).toBe('denied');
      expect(screen.getByTestId('legacy').textContent).toBe('false');

      allowExport = true;
      rerender(
        <ConfigProvider value={stableConfig}>
          <AccessProbe />
        </ConfigProvider>,
      );

      expect(screen.getByTestId('fp').textContent).toBe('true');
      expect(screen.getByTestId('route').textContent).toBe('true');
      expect(screen.getByTestId('check').textContent).toBe('true');
      expect(screen.getByTestId('reason').textContent).toBe('granted');
      expect(screen.getByTestId('legacy').textContent).toBe('true');
      expect(renderedRefs[0]).toBe(renderedRefs[1]);
    });
  });

  describe('withAuth & withRouteAuth & Auth', () => {
    const LocationDisplay: React.FC<{ testId: string }> = ({ testId }) => {
      const location = useLocation();
      return <div data-testid={testId}>{`${location.pathname}${location.search}`}</div>;
    };

    it('does not pass undefined to hasPermission in withAuth and routes unauthenticated, denied, and allowed states properly', () => {
      const hasPermissionSpy = vi.fn((p: string | string[] | undefined | null) => p === 'secret:view');
      // eslint-disable-next-line @typescript-eslint/no-deprecated -- 测试旧版 withAuth 行为
      const ProtectedPage = withAuth(() => <div data-testid="protected-ok">ok</div>);

      // 1. 未登录重定向至 loginPath，并携带 req_url，不调用 hasPermission
      const first = render(
        <ConfigProvider
          value={{
            isAuthenticated: () => false,
            hasPermission: hasPermissionSpy,
            loginPath: '/login',
            forbiddenPath: '/403',
          }}
        >
          <MemoryRouter initialEntries={['/secret?tab=1']}>
            <Routes>
              <Route path="/secret" element={<ProtectedPage />} />
              <Route path="/login" element={<LocationDisplay testId="login-page" />} />
              <Route path="/403" element={<div data-testid="forbidden-page">403</div>} />
            </Routes>
          </MemoryRouter>
        </ConfigProvider>,
      );

      expect(screen.getByTestId('login-page').textContent).toBe('/login?req_url=%2Fsecret%3Ftab%3D1');
      expect(hasPermissionSpy).not.toHaveBeenCalled();
      first.unmount();

      // 2. 已登录且无 permission/role 时放行，且不以 undefined 调用 hasPermission
      const second = render(
        <ConfigProvider
          value={{
            isAuthenticated: () => true,
            hasPermission: hasPermissionSpy,
            loginPath: '/login',
            forbiddenPath: '/403',
          }}
        >
          <MemoryRouter initialEntries={['/secret']}>
            <Routes>
              <Route path="/secret" element={<ProtectedPage />} />
              <Route path="/login" element={<div data-testid="login-page">login</div>} />
              <Route path="/403" element={<div data-testid="forbidden-page">403</div>} />
            </Routes>
          </MemoryRouter>
        </ConfigProvider>,
      );

      expect(screen.getByTestId('protected-ok')).toBeInTheDocument();
      expect(hasPermissionSpy).not.toHaveBeenCalled();
      second.unmount();

      // 3. 已登录但缺少 permission 或 role 时重定向至 forbiddenPath
      const third = render(
        <ConfigProvider
          value={{
            isAuthenticated: () => true,
            hasPermission: hasPermissionSpy,
            hasRole: () => false,
            loginPath: '/login',
            forbiddenPath: '/403',
          }}
        >
          <MemoryRouter initialEntries={['/secret']}>
            <Routes>
              <Route path="/secret" element={<ProtectedPage permission="secret:delete" />} />
              <Route path="/login" element={<div data-testid="login-page">login</div>} />
              <Route path="/403" element={<div data-testid="forbidden-page">403</div>} />
            </Routes>
          </MemoryRouter>
        </ConfigProvider>,
      );

      expect(screen.getByTestId('forbidden-page')).toBeInTheDocument();
      third.unmount();

      // 4. 已登录且满足 permission/role 时正常渲染目标组件
      render(
        <ConfigProvider
          value={{
            isAuthenticated: () => true,
            hasPermission: hasPermissionSpy,
            hasRole: (r) => r === 'admin',
            loginPath: '/login',
            forbiddenPath: '/403',
          }}
        >
          <MemoryRouter initialEntries={['/secret']}>
            <Routes>
              <Route path="/secret" element={<ProtectedPage permission="secret:view" role="admin" />} />
              <Route path="/403" element={<div data-testid="forbidden-page">403</div>} />
            </Routes>
          </MemoryRouter>
        </ConfigProvider>,
      );

      expect(screen.getByTestId('protected-ok')).toBeInTheDocument();
    });

    it('routes public, unauthenticated, denied, and granted states properly via withRouteAuth and renders deprecated Auth component', () => {
      const PublicRoute = withRouteAuth(() => <div data-testid="route-public">public</div>);
      const AdminRoute = withRouteAuth(() => <div data-testid="route-admin">admin</div>);

      const routePermissions = {
        '/public': { requiresAuthentication: false },
        '/admin': { requiresAuthentication: true, permissionIds: 'admin:view' },
      };

      // 1. 公开路由即使未登录也直接放行
      const publicRender = render(
        <ConfigProvider
          value={{
            isAuthenticated: () => false,
            hasPermission: () => false,
            getRoutePermissions: () => routePermissions,
            loginPath: '/login',
            forbiddenPath: '/403',
          }}
        >
          <MemoryRouter initialEntries={['/public']}>
            <Routes>
              <Route path="/public" element={<PublicRoute />} />
              <Route path="/login" element={<div data-testid="route-login">login</div>} />
            </Routes>
          </MemoryRouter>
        </ConfigProvider>,
      );
      expect(screen.getByTestId('route-public')).toBeInTheDocument();
      publicRender.unmount();

      // 2. 未登录访问受保护路由重定向至 loginPath
      const unauthRender = render(
        <ConfigProvider
          value={{
            isAuthenticated: () => false,
            hasPermission: () => false,
            getRoutePermissions: () => routePermissions,
            loginPath: '/login',
            forbiddenPath: '/403',
          }}
        >
          <MemoryRouter initialEntries={['/admin?from=menu']}>
            <Routes>
              <Route path="/admin" element={<AdminRoute />} />
              <Route path="/login" element={<LocationDisplay testId="route-login" />} />
            </Routes>
          </MemoryRouter>
        </ConfigProvider>,
      );
      expect(screen.getByTestId('route-login').textContent).toBe('/login?req_url=%2Fadmin%3Ffrom%3Dmenu');
      unauthRender.unmount();

      // 3. 已登录但无权限重定向至 forbiddenPath，同时验证 Auth 兼容组件
      const deniedRender = render(
        <ConfigProvider
          value={{
            isAuthenticated: () => true,
            hasPermission: () => false,
            getRoutePermissions: () => routePermissions,
            loginPath: '/login',
            forbiddenPath: '/403',
          }}
        >
          <MemoryRouter initialEntries={['/admin']}>
            <Routes>
              <Route path="/admin" element={<AdminRoute />} />
              <Route path="/403" element={<div data-testid="route-403">403</div>} />
            </Routes>
          </MemoryRouter>
          {/* eslint-disable-next-line @typescript-eslint/no-deprecated -- 测试旧版 Auth 组件渲染 */}
          <Auth requireAuth={false}>
            <span data-testid="auth-public">public</span>
          </Auth>
        </ConfigProvider>,
      );

      expect(screen.getByTestId('route-403')).toBeInTheDocument();
      expect(screen.getByTestId('auth-public')).toBeInTheDocument();
      deniedRender.unmount();

      // 4. 已登录且具备权限时正常渲染受保护路由
      render(
        <ConfigProvider
          value={{
            isAuthenticated: () => true,
            hasPermission: (p) => p === 'admin:view',
            getRoutePermissions: () => routePermissions,
            loginPath: '/login',
            forbiddenPath: '/403',
          }}
        >
          <MemoryRouter initialEntries={['/admin']}>
            <Routes>
              <Route path="/admin" element={<AdminRoute />} />
              <Route path="/403" element={<div data-testid="route-403">403</div>} />
            </Routes>
          </MemoryRouter>
        </ConfigProvider>,
      );

      expect(screen.getByTestId('route-admin')).toBeInTheDocument();
    });
  });
});
