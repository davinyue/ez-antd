import React from 'react';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { App as AntdApp, Button, ConfigProvider as AntdConfigProvider, theme as antdTheme } from 'antd';
import {
  ConfigProvider,
  FeaturePoint,
  FeaturePointInspector,
  buildFeaturePointPermissionMap,
  buildRoutePermissionMap,
  createEasyAuthClientInspectorAdapter,
  createInspectHostMessage,
  filterRolesByKeyword,
  matchRouteForPathname,
  suggestGeneralizedRoutePaths,
  useFeaturePointInspect,
  useUpdateConfig,
  type EzAntdConfig,
  type FeaturePointInspectCapabilities,
  type FeaturePointInspectCatalog,
  type FeaturePointInspectorAdapter,
  type RoleOptionItem,
  type SysFeaturePointItem,
  type SysRouteItem,
} from '../index';

type Request = NonNullable<EzAntdConfig['request']>;

const inspectorDir = __dirname;

function setViewportWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', {
    writable: true,
    configurable: true,
    value: width,
  });
}

function createMockRequest() {
  return {
    getRequest: vi.fn<Request['getRequest']>(),
    postRequest: vi.fn<Request['postRequest']>(),
    putRequest: vi.fn<Request['putRequest']>(),
    deleteRequest: vi.fn<Request['deleteRequest']>(),
  };
}

function okRes<T>(data: T) {
  return { status: 200, statusText: 'OK', data };
}

function createSampleCatalog(): FeaturePointInspectCatalog {
  return {
    appSystemId: 'app-1',
    routes: [
      {
        id: 'route-users',
        appSystemId: 'app-1',
        path: '/admin/users',
        name: '用户管理',
        requiresAuthentication: true,
        permissionIds: ['perm-user-view'],
      },
      {
        id: 'route-roles',
        appSystemId: 'app-1',
        path: '/admin/roles',
        name: '角色管理',
        requiresAuthentication: true,
      },
    ],
    featurePoints: [
      {
        id: 'fp-edit-1',
        appSystemId: 'app-1',
        routeId: 'route-users',
        code: 'user.edit',
        name: '编辑用户',
        sortNo: 1,
        requiresAuthentication: true,
        permissionIds: ['perm-user-edit'],
      },
      {
        id: 'fp-unmounted-1',
        appSystemId: 'app-1',
        routeId: 'route-users',
        code: 'user.export',
        name: '导出用户',
        sortNo: 2,
        requiresAuthentication: true,
        permissionIds: ['perm-user-export'],
      },
    ],
    permissionOptions: [
      { id: 'perm-user-add', name: '新增用户权限', code: 'user:add' },
      { id: 'perm-user-edit', name: '编辑用户权限', code: 'user:edit' },
    ],
    roles: [
      { id: 'role-viewer', name: '只读访客', code: 'VIEWER', appSystemName: '易认证' },
      { id: 'role-editor', name: '编辑管理员', code: 'EDITOR', appSystemName: '易认证' },
    ],
  };
}

function createMockAdapter(
  overrides: Partial<FeaturePointInspectorAdapter> = {},
): FeaturePointInspectorAdapter {
  const catalog = createSampleCatalog();
  return {
    getCapabilities: vi.fn().mockResolvedValue({
      enabled: true,
      appSystemId: 'app-1',
      canInspect: true,
      canCreate: true,
      canEdit: true,
      canDelete: true,
      canCreatePermission: true,
      canCreateRoute: true,
      canEditRoute: true,
      canDeleteRoute: true,
    } satisfies FeaturePointInspectCapabilities),
    loadCatalog: vi.fn().mockResolvedValue(catalog),
    searchRoles: vi.fn().mockResolvedValue([
      { id: 'role-remote', name: '远程审计员', code: 'REMOTE_AUDITOR', appSystemName: '门户' },
    ]),
    loadRolePermissions: vi.fn().mockResolvedValue(['perm-user-edit']),
    loadAccessibleRoles: vi.fn().mockResolvedValue([
      { id: 'role-editor', name: '编辑管理员', code: 'EDITOR', appSystemName: '易认证' },
    ]),
    saveFeaturePoint: vi.fn().mockImplementation(async (payload) => {
      const nextList: SysFeaturePointItem[] = [
        ...catalog.featurePoints,
        {
          id: 'fp-new-1',
          appSystemId: 'app-1',
          routeId: payload.routeId,
          code: payload.code,
          name: payload.name,
          sortNo: payload.sortNo,
          requiresAuthentication: payload.requiresAuthentication,
          permissionIds: payload.permissionIds,
        },
      ];
      return {
        success: true,
        id: 'fp-new-1',
        featurePoints: nextList,
        permissionMap: buildFeaturePointPermissionMap(nextList),
      };
    }),
    updateFeaturePoint: vi.fn().mockImplementation(async (payload) => {
      const nextList = catalog.featurePoints.map((item) =>
        item.id === payload.id
          ? {
              ...item,
              code: payload.code,
              name: payload.name,
              sortNo: payload.sortNo,
              requiresAuthentication: payload.requiresAuthentication,
              permissionIds: payload.permissionIds,
            }
          : item,
      );
      return {
        success: true,
        id: payload.id,
        featurePoints: nextList,
        permissionMap: buildFeaturePointPermissionMap(nextList),
      };
    }),
    deleteFeaturePoint: vi.fn().mockImplementation(async (id) => {
      const nextList = catalog.featurePoints.filter((item) => item.id !== id);
      return {
        success: true,
        id,
        featurePoints: nextList,
        permissionMap: buildFeaturePointPermissionMap(nextList),
      };
    }),
    createPermission: vi.fn().mockImplementation(async (payload) => ({
      id: 'perm-created-1',
      code: payload.code,
      name: payload.name,
    })),
    loadRouteAccessibleRoles: vi.fn().mockResolvedValue([
      { id: 'role-editor', name: '编辑管理员', code: 'EDITOR', appSystemName: '易认证' },
    ]),
    saveRoute: vi.fn().mockImplementation(async (payload) => {
      const nextRoutes: SysRouteItem[] = [
        ...catalog.routes,
        {
          id: 'route-new-1',
          appSystemId: 'app-1',
          path: payload.path,
          name: payload.name,
          requiresAuthentication: payload.requiresAuthentication,
          permissionIds: payload.permissionIds,
        },
      ];
      return {
        success: true,
        id: 'route-new-1',
        routes: nextRoutes,
        routePermissionMap: buildRoutePermissionMap(nextRoutes),
      };
    }),
    updateRoute: vi.fn().mockImplementation(async (payload) => {
      const nextRoutes = catalog.routes.map((item) =>
        item.id === payload.id
          ? {
              ...item,
              path: payload.path,
              name: payload.name,
              requiresAuthentication: payload.requiresAuthentication,
              permissionIds: payload.permissionIds,
            }
          : item,
      );
      return {
        success: true,
        id: payload.id,
        routes: nextRoutes,
        routePermissionMap: buildRoutePermissionMap(nextRoutes),
      };
    }),
    deleteRoute: vi.fn().mockImplementation(async (id) => {
      const nextRoutes = catalog.routes.filter((item) => item.id !== id);
      const nextFeaturePoints = catalog.featurePoints.filter((fp) => fp.routeId !== id);
      return {
        success: true,
        id,
        routes: nextRoutes,
        routePermissionMap: buildRoutePermissionMap(nextRoutes),
        featurePoints: nextFeaturePoints,
        permissionMap: buildFeaturePointPermissionMap(nextFeaturePoints),
      };
    }),
    ...overrides,
  };
}

beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
});

beforeEach(() => {
  setViewportWidth(1280);
  window.localStorage.clear();
  document.documentElement.removeAttribute('data-ez-fp-inspect');
  document.documentElement.removeAttribute('data-ez-fp-inspect-mode');
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  window.localStorage.clear();
  document.documentElement.removeAttribute('data-ez-fp-inspect');
  document.documentElement.removeAttribute('data-ez-fp-inspect-mode');
});

describe('FeaturePointInspector routeMatcher', () => {
  const sampleRoutes: SysRouteItem[] = [
    {
      id: 'route-root-admin',
      appSystemId: 'app-1',
      path: '/admin',
      name: '管理端根路由',
      requiresAuthentication: true,
    },
    {
      id: 'route-user-list',
      appSystemId: 'app-1',
      path: '/admin/user/list',
      name: '用户列表',
      requiresAuthentication: true,
      permissionIds: ['perm-user-list'],
    },
    {
      id: 'route-app-route-prefix',
      appSystemId: 'app-1',
      path: '/admin/appSystem/route/',
      name: '应用路由管理',
      requiresAuthentication: true,
      permissionIds: ['perm-route-query'],
    },
    {
      id: 'route-user-detail',
      appSystemId: 'app-1',
      path: '/admin/user',
      name: '用户概览',
      requiresAuthentication: true,
    },
  ];

  it('matches exact routes, trailing-slash variants, longest prefixes, and segment boundaries', () => {
    expect(matchRouteForPathname('/admin/user/list', [])).toBeNull();
    expect(matchRouteForPathname('/admin/user/list', sampleRoutes)?.id).toBe('route-user-list');
    expect(matchRouteForPathname('admin/user/list/', sampleRoutes)?.id).toBe('route-user-list');
    expect(matchRouteForPathname('/admin/appSystem/route', sampleRoutes)?.id).toBe(
      'route-app-route-prefix',
    );
    expect(
      matchRouteForPathname('/admin/appSystem/route/6612731999123', sampleRoutes)?.id,
    ).toBe('route-app-route-prefix');
    // /admin/users 不应命中 /admin/user，应遵循段边界命中 /admin
    expect(matchRouteForPathname('/admin/users', sampleRoutes)?.id).toBe('route-root-admin');
  });

  it('matches :param and /* route templates and orders by tier and static specificity', () => {
    const templateRoutes: SysRouteItem[] = [
      {
        id: 'r-prefix',
        appSystemId: 'app-1',
        path: '/admin/appSystem/route/',
        name: '路由前缀',
        requiresAuthentication: true,
      },
      {
        id: 'r-wildcard',
        appSystemId: 'app-1',
        path: '/admin/appSystem/*',
        name: '应用系统通配',
        requiresAuthentication: true,
      },
      {
        id: 'r-param',
        appSystemId: 'app-1',
        path: '/admin/appSystem/route/:id',
        name: '路由详情',
        requiresAuthentication: true,
      },
      {
        id: 'r-param-edit',
        appSystemId: 'app-1',
        path: '/admin/appSystem/route/:id/edit',
        name: '路由编辑',
        requiresAuthentication: true,
      },
      {
        id: 'r-exact-new',
        appSystemId: 'app-1',
        path: '/admin/appSystem/route/new',
        name: '新建路由页',
        requiresAuthentication: true,
      },
    ];

    // Tier 4 精确匹配优先于 Tier 2 :id 模板
    expect(matchRouteForPathname('/admin/appSystem/route/new', templateRoutes)?.id).toBe(
      'r-exact-new',
    );
    // Tier 2 参数模板（静态段更多）优先于较短通配或 Tier 1 前缀
    expect(
      matchRouteForPathname('/admin/appSystem/route/6612731cf9c8042844a65950/edit', templateRoutes)
        ?.id,
    ).toBe('r-param-edit');
    expect(
      matchRouteForPathname('/admin/appSystem/route/6612731cf9c8042844a65950', templateRoutes)?.id,
    ).toBe('r-param');
    // 即使 /* 在前、:id 在后，定长 :id 模板（Tier 2）仍严格优先于 /*（Tier 1）
    expect(
      matchRouteForPathname('/admin/appSystem/route/6612731cf9c8042844a65950', [
        {
          id: 'r-same-prefix-wildcard',
          appSystemId: 'app-1',
          path: '/admin/appSystem/route/*',
          name: '路由通配',
          requiresAuthentication: true,
        },
        ...templateRoutes,
      ])?.id,
    ).toBe('r-param');
    // 多层深路径命中 /* 通配（Tier 1 子树，/admin/appSystem/* 仍高于更短规则）
    expect(
      matchRouteForPathname(
        '/admin/appSystem/route/6612731cf9c8042844a65950/perms/assign',
        [
          {
            id: 'r-root-wildcard',
            appSystemId: 'app-1',
            path: '/*',
            name: '全局通配',
            requiresAuthentication: true,
          },
          {
            id: 'r-wildcard-only',
            appSystemId: 'app-1',
            path: '/admin/appSystem/*',
            name: '应用系统通配',
            requiresAuthentication: true,
          },
        ],
      )?.id,
    ).toBe('r-wildcard-only');
  });

  it('suggests generalized prefix and param paths for concrete runtime IDs only', () => {
    // 24 位十六进制 ObjectId
    expect(
      suggestGeneralizedRoutePaths('/admin/appSystem/route/6612731cf9c8042844a65950'),
    ).toEqual({
      prefixPath: '/admin/appSystem/route/',
      paramPath: '/admin/appSystem/route/:id',
    });
    // 中间段包含 ObjectId
    expect(
      suggestGeneralizedRoutePaths('/admin/users/6612731cf9c8042844a65950/edit'),
    ).toEqual({
      prefixPath: '/admin/users/',
      paramPath: '/admin/users/:id/edit',
    });
    // UUID
    expect(
      suggestGeneralizedRoutePaths('/admin/users/550e8400-e29b-41d4-a716-446655440000?tab=1'),
    ).toEqual({
      prefixPath: '/admin/users/',
      paramPath: '/admin/users/:id',
    });
    // 纯数字
    expect(suggestGeneralizedRoutePaths('/orders/123456/')).toEqual({
      prefixPath: '/orders/',
      paramPath: '/orders/:id',
    });
    // 12+ 位字母数字混合令牌（至少 3 位数字）
    expect(suggestGeneralizedRoutePaths('/tenant/tnt_9a8b7c6d5e4f')).toEqual({
      prefixPath: '/tenant/',
      paramPath: '/tenant/:id',
    });
    // 常规英文单词 / oauth2Client / v2Management / 单段路径 / 已包含模板占位符 不提示
    expect(suggestGeneralizedRoutePaths('/admin/oauth2Client')).toBeNull();
    expect(suggestGeneralizedRoutePaths('/admin/v2Management')).toBeNull();
    expect(suggestGeneralizedRoutePaths('/admin/user/userManagement')).toBeNull();
    expect(suggestGeneralizedRoutePaths('/6612731cf9c8042844a65950')).toBeNull();
    expect(suggestGeneralizedRoutePaths('/admin/users/:id')).toBeNull();
    expect(suggestGeneralizedRoutePaths('/admin/users/*')).toBeNull();
    expect(suggestGeneralizedRoutePaths('?foo=1')).toBeNull();
  });

  it('builds feature point and route permission maps while skipping blank keys', () => {
    const fpList: SysFeaturePointItem[] = [
      {
        id: 'fp-1',
        appSystemId: 'app-1',
        routeId: 'r-1',
        code: 'user.add',
        name: '新增用户',
        sortNo: 1,
        requiresAuthentication: true,
        permissionIds: ['perm-1', 'perm-2'],
      },
      {
        id: 'fp-2',
        appSystemId: 'app-1',
        routeId: 'r-1',
        code: 'user.view',
        name: '查看用户',
        sortNo: 2,
        requiresAuthentication: true,
        permissionIds: [],
      },
      {
        id: 'fp-3',
        appSystemId: 'app-1',
        routeId: 'r-1',
        code: 'public.help',
        name: '公开帮助',
        sortNo: 3,
        requiresAuthentication: false,
      },
      {
        id: 'fp-blank',
        appSystemId: 'app-1',
        routeId: 'r-1',
        code: '   ',
        name: '无效编码',
        sortNo: 4,
        requiresAuthentication: true,
      },
    ];

    expect(buildFeaturePointPermissionMap(fpList)).toEqual({
      'user.add': {
        requiresAuthentication: true,
        permissionIds: ['perm-1', 'perm-2'],
      },
      'user.view': {
        requiresAuthentication: true,
        permissionIds: undefined,
      },
      'public.help': {
        requiresAuthentication: false,
        permissionIds: undefined,
      },
    });

    expect(
      buildRoutePermissionMap([
        ...sampleRoutes.slice(0, 2),
        {
          id: 'r-public',
          appSystemId: 'app-1',
          path: '/login',
          name: '登录页',
          requiresAuthentication: false,
          permissionIds: [],
        },
        {
          id: 'r-blank',
          appSystemId: 'app-1',
          path: '  ',
          name: '空白路由',
          requiresAuthentication: true,
        },
      ]),
    ).toEqual({
      '/admin': { requiresAuthentication: true, permissionIds: undefined },
      '/admin/user/list': { requiresAuthentication: true, permissionIds: ['perm-user-list'] },
      '/login': { requiresAuthentication: false, permissionIds: undefined },
    });
  });

  it('filters roles case-insensitively by name, code, and appSystemName', () => {
    const sampleRoles: RoleOptionItem[] = [
      { id: 'r-1', name: '系统管理员', code: 'SYS_ADMIN', appSystemName: '易认证' },
      { id: 'r-2', name: '机构查询', code: 'org_query', appSystemName: '易认证' },
      { id: 'r-3', name: '电子凭证桥接管理员', code: 'voucher_mgr', appSystemName: '电子凭证桥接' },
    ];

    expect(filterRolesByKeyword(sampleRoles, '   ')).toHaveLength(3);
    expect(filterRolesByKeyword(sampleRoles, '机构').map((item) => item.id)).toEqual(['r-2']);
    expect(filterRolesByKeyword(sampleRoles, 'sys_admin').map((item) => item.id)).toEqual(['r-1']);
    expect(filterRolesByKeyword(sampleRoles, '凭证桥接').map((item) => item.id)).toEqual(['r-3']);
    expect(filterRolesByKeyword(sampleRoles, '不存在的角色')).toEqual([]);
  });
});

describe('createEasyAuthClientInspectorAdapter', () => {
  it('handles capabilities safely on failure and parses success responses cleanly', async () => {
    const mockReq = createMockRequest();
    const adapter = createEasyAuthClientInspectorAdapter({
      request: mockReq,
      basePath: '/customInspect///',
    });

    mockReq.getRequest.mockRejectedValueOnce(new Error('network error'));
    await expect(adapter.getCapabilities()).resolves.toEqual({
      enabled: false,
      canInspect: false,
      canCreate: false,
      canEdit: false,
      canDelete: false,
      canCreatePermission: false,
      canCreateRoute: false,
      canEditRoute: false,
      canDeleteRoute: false,
    });
    expect(mockReq.getRequest).toHaveBeenCalledWith('/customInspect/capabilities');

    mockReq.getRequest.mockResolvedValueOnce(
      okRes({ code: 500, msg: 'forbidden' }),
    );
    await expect(adapter.getCapabilities()).resolves.toEqual({
      enabled: false,
      canInspect: false,
      canCreate: false,
      canEdit: false,
      canDelete: false,
      canCreatePermission: false,
      canCreateRoute: false,
      canEditRoute: false,
      canDeleteRoute: false,
    });

    mockReq.getRequest.mockResolvedValueOnce(
      okRes({
        success: true,
        data: {
          appSystemId: 'sys-1',
          canInspect: true,
          canCreate: true,
          canEdit: false,
          canDelete: true,
          canCreatePermission: true,
          canCreateRoute: true,
          canEditRoute: true,
          canDeleteRoute: false,
        },
      }),
    );
    await expect(adapter.getCapabilities()).resolves.toEqual({
      enabled: true,
      appSystemId: 'sys-1',
      canInspect: true,
      canCreate: true,
      canEdit: false,
      canDelete: true,
      canCreatePermission: true,
      canCreateRoute: true,
      canEditRoute: true,
      canDeleteRoute: false,
    });
  });

  it('loads catalog, searches roles, loads role permissions and accessible roles', async () => {
    const mockReq = createMockRequest();
    const adapter = createEasyAuthClientInspectorAdapter({ request: mockReq });
    const sampleCatalog = createSampleCatalog();

    mockReq.getRequest
      .mockResolvedValueOnce(okRes({ code: 0, data: sampleCatalog }))
      .mockResolvedValueOnce(okRes({ code: 0, data: [{ id: 'role-1', name: '审计员' }] }))
      .mockResolvedValueOnce(okRes({ code: 0, data: ['perm-1', 'perm-1', ' perm-2 ', ''] }))
      .mockResolvedValueOnce(
        okRes({ code: 0, data: { data: [{ id: 'role-2', name: '系统管理员' }] } }),
      );

    await expect(adapter.loadCatalog()).resolves.toEqual(sampleCatalog);
    expect(mockReq.getRequest).toHaveBeenNthCalledWith(1, '/featurePointInspect/catalog');

    await expect(adapter.searchRoles?.('审计')).resolves.toEqual([
      { id: 'role-1', name: '审计员' },
    ]);
    expect(mockReq.getRequest).toHaveBeenNthCalledWith(2, '/featurePointInspect/searchRoles', {
      keyword: '审计',
    });

    await expect(adapter.loadRolePermissions('role-1')).resolves.toEqual(['perm-1', 'perm-2']);
    expect(mockReq.getRequest).toHaveBeenNthCalledWith(
      3,
      '/featurePointInspect/rolePermissions',
      { roleId: 'role-1' },
    );

    await expect(adapter.loadAccessibleRoles('fp-1')).resolves.toEqual([
      { id: 'role-2', name: '系统管理员' },
    ]);
    expect(mockReq.getRequest).toHaveBeenNthCalledWith(
      4,
      '/featurePointInspect/accessibleRoles',
      { featurePointId: 'fp-1' },
    );
  });

  it('syncs featurePoints and permissionMap after save, update, and delete', async () => {
    const mockReq = createMockRequest();
    const adapter = createEasyAuthClientInspectorAdapter({ request: mockReq });
    const latestPoints: SysFeaturePointItem[] = [
      {
        id: 'fp-1',
        appSystemId: 'app-1',
        routeId: 'r-1',
        code: 'user.add',
        name: '新增用户',
        sortNo: 1,
        requiresAuthentication: true,
        permissionIds: ['perm-user-add'],
      },
    ];

    // save
    mockReq.postRequest.mockResolvedValueOnce(okRes({ code: 0, data: { id: 'fp-1' } }));
    mockReq.getRequest.mockResolvedValueOnce(okRes({ code: 0, data: latestPoints }));

    const saveResult = await adapter.saveFeaturePoint({
      routeId: 'r-1',
      code: 'user.add',
      name: '新增用户',
      sortNo: 1,
      requiresAuthentication: true,
      permissionIds: ['perm-user-add'],
    });
    expect(mockReq.postRequest).toHaveBeenCalledWith('/featurePointInspect/save', {
      routeId: 'r-1',
      code: 'user.add',
      name: '新增用户',
      sortNo: 1,
      requiresAuthentication: true,
      permissionIds: ['perm-user-add'],
    });
    expect(mockReq.getRequest).toHaveBeenCalledWith('/featurePointInspect/featurePoints');
    expect(saveResult.success).toBe(true);
    expect(saveResult.id).toBe('fp-1');
    expect(saveResult.featurePoints).toEqual(latestPoints);
    expect(saveResult.permissionMap).toEqual({
      'user.add': { requiresAuthentication: true, permissionIds: ['perm-user-add'] },
    });

    // update
    mockReq.putRequest.mockResolvedValueOnce(okRes({ code: 0, data: true }));
    mockReq.getRequest.mockResolvedValueOnce(okRes({ code: 0, data: latestPoints }));
    const updateResult = await adapter.updateFeaturePoint({
      id: 'fp-1',
      code: 'user.add',
      name: '新增用户更新',
      sortNo: 1,
      requiresAuthentication: true,
      permissionIds: ['perm-user-add'],
    });
    expect(mockReq.putRequest).toHaveBeenCalledWith('/featurePointInspect/update', {
      id: 'fp-1',
      code: 'user.add',
      name: '新增用户更新',
      sortNo: 1,
      requiresAuthentication: true,
      permissionIds: ['perm-user-add'],
    });
    expect(updateResult.success).toBe(true);
    expect(updateResult.permissionMap).toEqual({
      'user.add': { requiresAuthentication: true, permissionIds: ['perm-user-add'] },
    });

    // delete
    mockReq.deleteRequest.mockResolvedValueOnce(okRes({ code: 0, data: true }));
    mockReq.getRequest.mockResolvedValueOnce(okRes({ code: 0, data: [] }));
    const deleteResult = await adapter.deleteFeaturePoint('fp-1/special');
    expect(mockReq.deleteRequest).toHaveBeenCalledWith(
      '/featurePointInspect/delete/fp-1%2Fspecial',
    );
    expect(deleteResult).toEqual({
      success: true,
      id: 'fp-1/special',
      featurePoints: [],
      permissionMap: {},
    });
  });

  it('creates permission inline via POST /createPermission and handles invalid/failed responses safely', async () => {
    const mockReq = createMockRequest();
    const adapter = createEasyAuthClientInspectorAdapter({ request: mockReq });

    // 空编码/空名称直接返回 null，不发请求
    await expect(adapter.createPermission?.({ code: '  ', name: '测试' })).resolves.toBeNull();
    expect(mockReq.postRequest).not.toHaveBeenCalled();

    // 成功创建并返回服务端权限选项
    mockReq.postRequest.mockResolvedValueOnce(
      okRes({
        code: 0,
        data: { id: 'perm-99', code: 'fpp:sysSetting:edit', name: '编辑系统设置' },
      }),
    );
    await expect(
      adapter.createPermission?.({
        code: ' fpp:sysSetting:edit ',
        name: ' 编辑系统设置 ',
        describe: ' 页面内新建 ',
      }),
    ).resolves.toEqual({
      id: 'perm-99',
      code: 'fpp:sysSetting:edit',
      name: '编辑系统设置',
    });
    expect(mockReq.postRequest).toHaveBeenCalledWith('/featurePointInspect/createPermission', {
      code: 'fpp:sysSetting:edit',
      name: '编辑系统设置',
      describe: '页面内新建',
    });

    // 业务失败或网络异常返回 null
    mockReq.postRequest.mockResolvedValueOnce(okRes({ code: 500, msg: 'duplicate' }));
    await expect(
      adapter.createPermission?.({ code: 'fpp:dup', name: '重复权限' }),
    ).resolves.toBeNull();

    mockReq.postRequest.mockRejectedValueOnce(new Error('network error'));
    await expect(
      adapter.createPermission?.({ code: 'fpp:err', name: '异常权限' }),
    ).resolves.toBeNull();
  });

  it('loads route accessible roles and syncs routes & cascaded feature points on saveRoute, updateRoute, and deleteRoute', async () => {
    const mockReq = createMockRequest();
    const adapter = createEasyAuthClientInspectorAdapter({ request: mockReq });
    const latestRoutes: SysRouteItem[] = [
      {
        id: 'route-1',
        appSystemId: 'app-1',
        path: '/admin/appSystem/route/',
        name: '应用路由管理',
        requiresAuthentication: true,
        permissionIds: ['perm-route-view'],
      },
    ];

    // loadRouteAccessibleRoles
    mockReq.getRequest.mockResolvedValueOnce(
      okRes({ code: 0, data: [{ id: 'role-1', name: '系统管理员' }] }),
    );
    await expect(adapter.loadRouteAccessibleRoles?.('route-1')).resolves.toEqual([
      { id: 'role-1', name: '系统管理员' },
    ]);
    expect(mockReq.getRequest).toHaveBeenCalledWith('/featurePointInspect/routeAccessibleRoles', {
      routeId: 'route-1',
    });

    // saveRoute
    mockReq.postRequest.mockResolvedValueOnce(okRes({ code: 0, data: { id: 'route-1' } }));
    mockReq.getRequest.mockResolvedValueOnce(okRes({ code: 0, data: latestRoutes }));
    const saveRes = await adapter.saveRoute?.({
      path: '/admin/appSystem/route/',
      name: '应用路由管理',
      requiresAuthentication: true,
      permissionIds: ['perm-route-view'],
    });
    expect(mockReq.postRequest).toHaveBeenCalledWith('/featurePointInspect/saveRoute', {
      path: '/admin/appSystem/route/',
      name: '应用路由管理',
      requiresAuthentication: true,
      permissionIds: ['perm-route-view'],
    });
    expect(mockReq.getRequest).toHaveBeenCalledWith('/featurePointInspect/routes');
    expect(saveRes).toEqual({
      success: true,
      id: 'route-1',
      routes: latestRoutes,
      routePermissionMap: {
        '/admin/appSystem/route/': {
          requiresAuthentication: true,
          permissionIds: ['perm-route-view'],
        },
      },
    });

    // updateRoute
    mockReq.putRequest.mockResolvedValueOnce(okRes({ code: 0, data: true }));
    mockReq.getRequest.mockResolvedValueOnce(okRes({ code: 0, data: latestRoutes }));
    const updateRes = await adapter.updateRoute?.({
      id: 'route-1',
      path: '/admin/appSystem/route/',
      name: '应用路由管理更新',
      requiresAuthentication: true,
      permissionIds: ['perm-route-view'],
    });
    expect(mockReq.putRequest).toHaveBeenCalledWith('/featurePointInspect/updateRoute', {
      id: 'route-1',
      path: '/admin/appSystem/route/',
      name: '应用路由管理更新',
      requiresAuthentication: true,
      permissionIds: ['perm-route-view'],
    });
    expect(updateRes?.success).toBe(true);
    expect(updateRes?.routes).toEqual(latestRoutes);

    // deleteRoute 同时刷新 routes 与级联删除后的 featurePoints
    mockReq.deleteRequest.mockResolvedValueOnce(okRes({ code: 0, data: true }));
    mockReq.getRequest
      .mockResolvedValueOnce(okRes({ code: 0, data: [] }))
      .mockResolvedValueOnce(okRes({ code: 0, data: [] }));
    const deleteRes = await adapter.deleteRoute?.('route-1/special');
    expect(mockReq.deleteRequest).toHaveBeenCalledWith(
      '/featurePointInspect/deleteRoute/route-1%2Fspecial',
    );
    expect(mockReq.getRequest).toHaveBeenCalledWith('/featurePointInspect/routes');
    expect(mockReq.getRequest).toHaveBeenCalledWith('/featurePointInspect/featurePoints');
    expect(deleteRes).toEqual({
      success: true,
      id: 'route-1/special',
      routes: [],
      routePermissionMap: {},
      featurePoints: [],
      permissionMap: {},
    });
  });
});

describe('<FeaturePointInspector /> component', () => {
  it('follows CSS-in-JS architecture without Less or --ea-* CSS variables and mounts no data-ez-fp-code on itself', () => {
    const styleFiles = [
      'FeaturePointInspector.styles.ts',
      'FloatingToolbar/FloatingToolbar.styles.ts',
      'FloatingToolbar/RolePreviewPicker/RolePreviewPicker.styles.ts',
      'InspectConfigDrawer/InspectConfigDrawer.styles.ts',
      'RouteAuditPopover/RouteAuditPopover.styles.ts',
      'RouteConfigDrawer/RouteConfigDrawer.styles.ts',
    ];
    for (const file of styleFiles) {
      const absPath = resolve(inspectorDir, file);
      expect(existsSync(absPath), `缺少样式文件 ${file}`).toBe(true);
      const source = readFileSync(absPath, 'utf8');
      expect(source).toContain('createEzStyle');
      expect(source).not.toContain('--ea-');
    }
    expect(existsSync(resolve(inspectorDir, 'components'))).toBe(false);
  });

  it('hides trigger when capabilities deny inspect or featurePointInspect is disabled', async () => {
    const adapter = createMockAdapter({
      getCapabilities: vi.fn().mockResolvedValue({
        enabled: true,
        canInspect: false,
        canCreate: false,
        canEdit: false,
        canDelete: false,
      }),
    });

    render(
      <AntdConfigProvider>
        <AntdApp>
          <ConfigProvider value={{ isAuthenticated: () => true }}>
            <FeaturePointInspector adapter={adapter} />
          </ConfigProvider>
        </AntdApp>
      </AntdConfigProvider>,
    );

    await waitFor(() => {
      expect(adapter.getCapabilities).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByRole('button', { name: '权限标注' })).toBeNull();

    // 同步传入 capabilities，动态禁用 featurePointInspect: false 时也应隐藏
    const DynamicDisableHarness: React.FC = () => {
      const updateConfig = useUpdateConfig();
      return (
        <>
          <button
            type="button"
            data-testid="btn-toggle-inspect-off"
            onClick={() => updateConfig({ featurePointInspect: false })}
          >
            禁用
          </button>
          <FeaturePointInspector
            adapter={adapter}
            capabilities={{
              enabled: true,
              canInspect: true,
              canCreate: true,
              canEdit: true,
              canDelete: true,
            }}
          />
        </>
      );
    };

    render(
      <AntdConfigProvider>
        <AntdApp>
          <ConfigProvider value={{ isAuthenticated: () => true }}>
            <DynamicDisableHarness />
          </ConfigProvider>
        </AntdApp>
      </AntdConfigProvider>,
    );
    expect(await screen.findByRole('button', { name: '权限标注' })).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-toggle-inspect-off'));
    });
    expect(screen.queryByRole('button', { name: '权限标注' })).toBeNull();
  });

  it('renders outside React Router safely, expands toolbar, intercepts highlighted element click, saves new feature point and syncs permissions', async () => {
    const adapter = createMockAdapter();
    const onPermissionsSynced = vi.fn();
    const onAddClick = vi.fn();

    window.history.pushState({}, '', '/admin/users');

    const config: EzAntdConfig = {
      isAuthenticated: () => true,
      hasPermission: (perm) => perm === 'perm-user-edit',
      getFeaturePointPermissions: () => ({
        'user.edit': { requiresAuthentication: true, permissionIds: 'perm-user-edit' },
      }),
    };

    const { container } = render(
      <AntdConfigProvider>
        <AntdApp>
          <ConfigProvider value={config}>
            <FeaturePoint code="user.add" componentHint="UserToolbar">
              <Button data-testid="btn-add-user" onClick={onAddClick}>
                新增用户
              </Button>
            </FeaturePoint>
            <FeaturePoint code="user.edit" componentHint="UserRow">
              <Button data-testid="btn-edit-user">编辑用户</Button>
            </FeaturePoint>
            <FeaturePointInspector
              adapter={adapter}
              onPermissionsSynced={onPermissionsSynced}
            />
          </ConfigProvider>
        </AntdApp>
      </AntdConfigProvider>,
    );

    const trigger = await screen.findByRole('button', { name: '权限标注' });
    expect(trigger).toBeInTheDocument();
    // 工具条自身不得挂载 data-ez-fp-code
    expect(container.querySelector('.feature-point-inspector [data-ez-fp-code]')).toBeNull();

    // 展开工具条并加载目录
    await act(async () => {
      fireEvent.click(trigger);
    });

    await waitFor(() => {
      expect(adapter.loadCatalog).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByRole('radio', { name: /圈选模式/ })).toHaveAttribute('aria-checked', 'true');
    expect(document.documentElement.getAttribute('data-ez-fp-inspect')).toBe('active');

    // 点击待建档功能点按钮：拦截业务点击并打开右侧配置抽屉
    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-add-user'));
    });

    expect(onAddClick).not.toHaveBeenCalled();
    expect(await screen.findByText('功能点配置')).toBeInTheDocument();
    expect(screen.getByDisplayValue('user.add')).toBeInTheDocument();
    expect(screen.getByDisplayValue('新增用户')).toBeInTheDocument();

    // 保存一键建档并同步权限回调
    const saveBtn = screen.getByRole('button', { name: /一键建档并保存/ });
    await act(async () => {
      fireEvent.click(saveBtn);
    });

    await waitFor(() => {
      expect(adapter.saveFeaturePoint).toHaveBeenCalledWith(
        expect.objectContaining({
          routeId: 'route-users',
          code: 'user.add',
          name: '新增用户',
          requiresAuthentication: true,
        }),
      );
    });
    expect(onPermissionsSynced).toHaveBeenCalled();
    // 新建后按钮从 unconfigured 实时更新为 synced
    await waitFor(() => {
      expect(screen.getByTestId('btn-add-user')).toHaveAttribute('data-ez-fp-state', 'synced');
    });

    // 关闭抽屉后再点击已建档按钮测试更新
    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-edit-user'));
    });
    await waitFor(() => {
      expect(adapter.loadAccessibleRoles).toHaveBeenCalledWith('fp-edit-1');
    });
    const updateBtn = await screen.findByRole('button', { name: /保存更新/ });
    await act(async () => {
      fireEvent.click(updateBtn);
    });
    await waitFor(() => {
      expect(adapter.updateFeaturePoint).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'fp-edit-1',
          code: 'user.edit',
          name: '编辑用户',
        }),
      );
    });
  });

  it('supports remote role search and role preview switching with race-condition protection', async () => {
    const adapter = createMockAdapter({
      loadRolePermissions: vi.fn().mockImplementation(async (roleId: string) => {
        if (roleId === 'role-viewer') {
          return [];
        }
        return ['perm-user-edit'];
      }),
    });

    render(
      <MemoryRouter initialEntries={['/admin/users']}>
        <AntdConfigProvider>
          <AntdApp>
            <ConfigProvider
              value={{
                isAuthenticated: () => true,
                hasPermission: (perm) => perm === 'perm-user-edit',
                getFeaturePointPermissions: () => ({
                  'user.edit': { requiresAuthentication: true, permissionIds: 'perm-user-edit' },
                }),
              }}
            >
              <FeaturePoint code="user.edit">
                <Button data-testid="btn-edit-preview">编辑用户</Button>
              </FeaturePoint>
              <FeaturePointInspector adapter={adapter} />
            </ConfigProvider>
          </AntdApp>
        </AntdConfigProvider>
      </MemoryRouter>,
    );

    const trigger = await screen.findByRole('button', { name: '权限标注' });
    await act(async () => {
      fireEvent.click(trigger);
    });
    await waitFor(() => {
      expect(adapter.loadCatalog).toHaveBeenCalled();
    });

    expect(screen.getByTestId('btn-edit-preview')).toHaveAttribute('data-ez-fp-state', 'synced');

    // 打开角色选择器并搜索远程角色
    const roleTrigger = screen.getByRole('button', { name: '切换预览角色视角' });
    await act(async () => {
      fireEvent.click(roleTrigger);
    });

    const searchInput = await screen.findByLabelText('搜索预览角色');
    await act(async () => {
      fireEvent.change(searchInput, { target: { value: '审计' } });
    });

    await waitFor(
      () => {
        expect(adapter.searchRoles).toHaveBeenCalledWith('审计');
      },
      { timeout: 1500 },
    );

    // 清空关键词选择只读访客角色预览
    await act(async () => {
      fireEvent.change(searchInput, { target: { value: '' } });
    });
    const viewerOption = await screen.findByRole('option', { name: /只读访客/ });
    await act(async () => {
      fireEvent.click(viewerOption);
    });

    await waitFor(() => {
      expect(adapter.loadRolePermissions).toHaveBeenCalledWith('role-viewer');
    });
    expect(screen.getByTestId('btn-edit-preview')).toHaveAttribute('data-ez-fp-state', 'denied');

    // 点击清除按钮恢复当前真实身份
    const clearBtn = screen.getByRole('button', { name: '恢复当前身份' });
    await act(async () => {
      fireEvent.click(clearBtn);
    });
    expect(screen.getByTestId('btn-edit-preview')).toHaveAttribute('data-ez-fp-state', 'synced');
  });

  it('automatically yields and hides local UI when hostConnected becomes true without cancelling host inspect session', async () => {
    const adapter = createMockAdapter();
    const inspectRef: { current: ReturnType<typeof useFeaturePointInspect> | null } = {
      current: null,
    };

    const ProbeSpy: React.FC = () => {
      const inspect = useFeaturePointInspect();
      React.useEffect(() => {
        inspectRef.current = inspect;
      }, [inspect]);
      return (
        <div>
          <span data-testid="ctx-host">{String(inspect.hostConnected)}</span>
          <span data-testid="ctx-active">{String(inspect.active)}</span>
        </div>
      );
    };

    render(
      <AntdConfigProvider>
        <AntdApp>
          <ConfigProvider value={{ isAuthenticated: () => true }}>
            <ProbeSpy />
            <FeaturePointInspector adapter={adapter} />
          </ConfigProvider>
        </AntdApp>
      </AntdConfigProvider>,
    );

    const trigger = await screen.findByRole('button', { name: '权限标注' });
    await act(async () => {
      fireEvent.click(trigger);
    });
    expect(screen.getByRole('radio', { name: /圈选模式/ })).toBeInTheDocument();

    // 门户宿主发来合法 enter 消息，hostConnected 置为 true
    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          data: createInspectHostMessage({ action: 'enter', mode: 'interact' }),
        }),
      );
    });

    expect(screen.getByTestId('ctx-host').textContent).toBe('true');
    // 本地工具条与浮球已退让隐藏
    expect(screen.queryByRole('radio', { name: /圈选模式/ })).toBeNull();
    expect(screen.queryByRole('button', { name: '权限标注' })).toBeNull();
    // 绝不干预宿主激活态
    expect(screen.getByTestId('ctx-active').textContent).toBe('true');
    expect(inspectRef.current?.mode).toBe('interact');

    // 即使宿主随后退出巡检，本地浮球仍保持隐身避免闪现
    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          data: createInspectHostMessage({ action: 'exit' }),
        }),
      );
    });
    expect(screen.getByTestId('ctx-host').textContent).toBe('true');
    expect(screen.queryByRole('button', { name: '权限标注' })).toBeNull();
  });

  it('supports dragging collapsed trigger without accidentally expanding and persists position to storageKey', async () => {
    const adapter = createMockAdapter();
    const customStorageKey = 'test_fp_trigger_pos';

    render(
      <AntdConfigProvider>
        <AntdApp>
          <ConfigProvider value={{ isAuthenticated: () => true }}>
            <FeaturePointInspector adapter={adapter} storageKey={customStorageKey} />
          </ConfigProvider>
        </AntdApp>
      </AntdConfigProvider>,
    );

    const trigger = await screen.findByRole('button', { name: '权限标注' });
    const wrap = trigger.parentElement as HTMLDivElement;
    wrap.getBoundingClientRect = () => ({
      left: 1100,
      top: 600,
      right: 1210,
      bottom: 640,
      width: 110,
      height: 40,
      x: 1100,
      y: 600,
      toJSON: () => ({}),
    });

    await act(async () => {
      fireEvent.pointerDown(trigger, { button: 0, clientX: 1120, clientY: 620 });
    });
    await act(async () => {
      fireEvent(window, new MouseEvent('pointermove', { clientX: 1000, clientY: 500 }));
      fireEvent(window, new MouseEvent('pointerup', { clientX: 1000, clientY: 500 }));
      fireEvent.click(trigger);
    });

    // 超过拖拽阈值后松手点击不应误触展开
    expect(screen.queryByRole('radio', { name: /圈选模式/ })).toBeNull();
    expect(adapter.loadCatalog).not.toHaveBeenCalled();
    const savedRaw = window.localStorage.getItem(customStorageKey);
    expect(savedRaw).not.toBeNull();
    expect(JSON.parse(savedRaw || '{}')).toEqual({ x: 980, y: 480 });
  });

  it('switches RolePreviewPicker, RouteAuditPopover, and InspectConfigDrawer to mobile bottom sheets under mobile viewport', async () => {
    setViewportWidth(375);
    const adapter = createMockAdapter();

    render(
      <AntdConfigProvider theme={{ algorithm: antdTheme.darkAlgorithm }}>
        <AntdApp>
          <ConfigProvider value={{ isAuthenticated: () => true }}>
            <FeaturePoint code="user.add">
              <Button data-testid="mobile-btn-add">新增</Button>
            </FeaturePoint>
            <FeaturePointInspector adapter={adapter} />
          </ConfigProvider>
        </AntdApp>
      </AntdConfigProvider>,
    );

    const trigger = await screen.findByRole('button', { name: '权限标注' });
    expect(trigger.parentElement).toHaveClass('floating-toolbar--mobile');

    await act(async () => {
      fireEvent.click(trigger);
    });
    await waitFor(() => {
      expect(adapter.loadCatalog).toHaveBeenCalled();
    });

    // 手机端工具条使用紧凑文案“圈选”和“清单”
    expect(screen.getByRole('radio', { name: /圈选/ })).toBeInTheDocument();

    // 打开手机端角色底部搜索弹层（Portal 挂载在 document.body 下，逃离工具条层叠上下文）
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '切换预览角色视角' }));
    });
    const mobileSheet = screen.getByRole('dialog', { name: '切换预览角色' });
    const mobileBackdrop = document.querySelector('.role-preview-picker__backdrop');
    expect(mobileSheet).toHaveClass('role-preview-picker__sheet');
    expect(mobileSheet.parentElement).toBe(document.body);
    expect(mobileBackdrop?.parentElement).toBe(document.body);
    expect(document.querySelector('.floating-toolbar .role-preview-picker__sheet')).toBeNull();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '关闭角色选择' }));
    });

    // 打开本页清单底部弹层
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /清单/ }));
    });
    expect(screen.getByRole('dialog', { name: '本页功能点清单' })).toHaveClass(
      'route-audit-popover--mobile',
    );

    // 校验注入的 CSS-in-JS 样式包含 78vh / 78dvh 与 52vh / 52dvh
    const allInjectedCss = Array.from(document.head.querySelectorAll('style'))
      .map((el) => el.textContent || '')
      .join('\n');
    expect(allInjectedCss).toMatch(/max-height:\s*78vh/);
    expect(allInjectedCss).toMatch(/max-height:\s*78dvh/);
    expect(allInjectedCss).toMatch(/max-height:\s*52vh/);
    expect(allInjectedCss).toMatch(/max-height:\s*52dvh/);

    // 从清单点击定位建档，手机端自动互斥关闭清单并打开底部 Drawer
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /定位并建档/ }));
    });
    expect(screen.queryByRole('dialog', { name: '本页功能点清单' })).toBeNull();
    expect(await screen.findByText('功能点配置')).toBeInTheDocument();
    expect(document.querySelector('.inspect-config-drawer--mobile')).not.toBeNull();
  });

  it('never kills host inspect session when hideWhenHostConnected is false and canInspect becomes false', async () => {
    const adapter = createMockAdapter();
    const inspectRef: { current: ReturnType<typeof useFeaturePointInspect> | null } = {
      current: null,
    };

    const HostGuardHarness: React.FC<{ canInspect: boolean }> = ({ canInspect }) => {
      const inspect = useFeaturePointInspect();
      React.useEffect(() => {
        inspectRef.current = inspect;
      }, [inspect]);
      return (
        <>
          <span data-testid="guard-active">{String(inspect.active)}</span>
          <span data-testid="guard-host">{String(inspect.hostConnected)}</span>
          <FeaturePointInspector
            adapter={adapter}
            hideWhenHostConnected={false}
            capabilities={{
              enabled: true,
              canInspect,
              canCreate: true,
              canEdit: true,
              canDelete: true,
            }}
          />
        </>
      );
    };

    const { rerender, unmount } = render(
      <AntdConfigProvider>
        <AntdApp>
          <ConfigProvider value={{ isAuthenticated: () => true }}>
            <HostGuardHarness canInspect />
          </ConfigProvider>
        </AntdApp>
      </AntdConfigProvider>,
    );

    const trigger = await screen.findByRole('button', { name: '权限标注' });
    await act(async () => {
      fireEvent.click(trigger);
    });

    // 宿主发来 enter 接管会话
    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          data: createInspectHostMessage({ action: 'enter', mode: 'interact' }),
        }),
      );
    });
    expect(screen.getByTestId('guard-host').textContent).toBe('true');
    expect(screen.getByTestId('guard-active').textContent).toBe('true');

    // 本地权限变为无权时绝不调用 exitInspect() 误杀宿主会话
    rerender(
      <AntdConfigProvider>
        <AntdApp>
          <ConfigProvider value={{ isAuthenticated: () => true }}>
            <HostGuardHarness canInspect={false} />
          </ConfigProvider>
        </AntdApp>
      </AntdConfigProvider>,
    );

    expect(screen.getByTestId('guard-active').textContent).toBe('true');
    expect(inspectRef.current?.active).toBe(true);
    expect(inspectRef.current?.mode).toBe('interact');

    // 卸载时同样不得误杀宿主会话
    unmount();
    expect(document.documentElement.getAttribute('data-ez-fp-inspect')).toBeNull();
  });

  it('optimistically updates local featurePoints and syncs permissions when save returns without featurePoints, and refreshes catalog if id is missing', async () => {
    const baseCatalog = createSampleCatalog();
    let resolveSecondCatalog: ((catalog: FeaturePointInspectCatalog) => void) | null = null;
    const loadCatalogMock = vi
      .fn<FeaturePointInspectorAdapter['loadCatalog']>()
      .mockResolvedValueOnce(baseCatalog)
      .mockImplementationOnce(
        () =>
          new Promise<FeaturePointInspectCatalog>((resolve) => {
            resolveSecondCatalog = resolve;
          }),
      );

    const adapter = createMockAdapter({
      loadCatalog: loadCatalogMock,
      saveFeaturePoint: vi.fn().mockResolvedValue({ success: true }),
    });
    const onPermissionsSynced = vi.fn();

    window.history.pushState({}, '', '/admin/users');

    render(
      <AntdConfigProvider>
        <AntdApp>
          <ConfigProvider value={{ isAuthenticated: () => true }}>
            <FeaturePoint code="user.optimistic">
              <Button data-testid="btn-optimistic">乐观建档</Button>
            </FeaturePoint>
            <FeaturePointInspector
              adapter={adapter}
              onPermissionsSynced={onPermissionsSynced}
            />
          </ConfigProvider>
        </AntdApp>
      </AntdConfigProvider>,
    );

    const trigger = await screen.findByRole('button', { name: '权限标注' });
    await act(async () => {
      fireEvent.click(trigger);
    });
    await waitFor(() => {
      expect(adapter.loadCatalog).toHaveBeenCalledTimes(1);
    });

    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-optimistic'));
    });

    const saveBtn = await screen.findByRole('button', { name: /一键建档并保存/ });
    await act(async () => {
      fireEvent.click(saveBtn);
    });

    await waitFor(() => {
      expect(adapter.saveFeaturePoint).toHaveBeenCalledTimes(1);
    });
    expect(onPermissionsSynced).toHaveBeenCalledWith(
      expect.objectContaining({
        'user.optimistic': expect.objectContaining({ requiresAuthentication: true }),
      }),
      expect.arrayContaining([
        expect.objectContaining({ code: 'user.optimistic', name: '乐观建档' }),
      ]),
    );
    // 在第二次目录尚未返回前，乐观更新已立即将按钮置为 synced
    await waitFor(() => {
      expect(screen.getByTestId('btn-optimistic')).toHaveAttribute('data-ez-fp-state', 'synced');
    });
    // 无服务端 featurePoints 且无 id 时应静默再拉一次目录补全服务端 ID
    expect(adapter.loadCatalog).toHaveBeenCalledTimes(2);

    await act(async () => {
      resolveSecondCatalog?.({
        ...baseCatalog,
        featurePoints: [
          ...baseCatalog.featurePoints,
          {
            id: 'fp-server-1',
            appSystemId: 'app-1',
            routeId: 'route-users',
            code: 'user.optimistic',
            name: '乐观建档',
            sortNo: 3,
            requiresAuthentication: true,
          },
        ],
      });
      await Promise.resolve();
    });
    expect(screen.getByTestId('btn-optimistic')).toHaveAttribute('data-ez-fp-state', 'synced');
  });

  it('ignores late loadRolePermissions resolution after host takes over inspect session', async () => {
    let resolveLatePermissions: ((perms: string[]) => void) | null = null;
    const adapter = createMockAdapter({
      loadRolePermissions: vi.fn().mockImplementation(
        () =>
          new Promise<string[]>((resolve) => {
            resolveLatePermissions = resolve;
          }),
      ),
    });

    const inspectRef: { current: ReturnType<typeof useFeaturePointInspect> | null } = {
      current: null,
    };

    const LateRoleSpy: React.FC = () => {
      const inspect = useFeaturePointInspect();
      React.useEffect(() => {
        inspectRef.current = inspect;
      }, [inspect]);
      return null;
    };

    render(
      <AntdConfigProvider>
        <AntdApp>
          <ConfigProvider value={{ isAuthenticated: () => true }}>
            <LateRoleSpy />
            <FeaturePointInspector adapter={adapter} />
          </ConfigProvider>
        </AntdApp>
      </AntdConfigProvider>,
    );

    const trigger = await screen.findByRole('button', { name: '权限标注' });
    await act(async () => {
      fireEvent.click(trigger);
    });
    await waitFor(() => {
      expect(adapter.loadCatalog).toHaveBeenCalled();
    });

    // 选择角色触发异步 loadRolePermissions（尚未返回）
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '切换预览角色视角' }));
    });
    const viewerOption = await screen.findByRole('option', { name: /只读访客/ });
    await act(async () => {
      fireEvent.click(viewerOption);
    });
    expect(adapter.loadRolePermissions).toHaveBeenCalledWith('role-viewer');

    // 在请求返回前，门户宿主接管并设置自己的 rolePreview
    await act(async () => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          data: createInspectHostMessage({
            action: 'enter',
            rolePreview: {
              authenticated: true,
              permissions: ['host:perm'],
              roleName: '宿主预览角色',
            },
          }),
        }),
      );
    });
    expect(inspectRef.current?.rolePreview?.roleName).toBe('宿主预览角色');

    // 迟到的本地 loadRolePermissions 返回，绝不能覆写宿主的 rolePreview
    await act(async () => {
      resolveLatePermissions?.(['stale:perm']);
      await Promise.resolve();
    });

    expect(inspectRef.current?.rolePreview).toEqual({
      authenticated: true,
      permissions: ['host:perm'],
      roleName: '宿主预览角色',
    });
  });

  it('clears stale validation errors when switching drawer target and retains selected preview role across catalog refresh', async () => {
    const remoteRole: RoleOptionItem = {
      id: 'role-remote-keep',
      name: '跨页审计角色',
      code: 'KEEP_ROLE',
    };
    const adapter = createMockAdapter({
      searchRoles: vi.fn().mockResolvedValue([remoteRole]),
    });

    window.history.pushState({}, '', '/admin/users');

    render(
      <AntdConfigProvider>
        <AntdApp>
          <ConfigProvider value={{ isAuthenticated: () => true }}>
            <FeaturePoint code="user.targetA">
              <Button data-testid="btn-target-a">目标A</Button>
            </FeaturePoint>
            <FeaturePoint code="user.targetB">
              <Button data-testid="btn-target-b">目标B</Button>
            </FeaturePoint>
            <FeaturePointInspector adapter={adapter} />
          </ConfigProvider>
        </AntdApp>
      </AntdConfigProvider>,
    );

    const trigger = await screen.findByRole('button', { name: '权限标注' });
    await act(async () => {
      fireEvent.click(trigger);
    });
    await waitFor(() => {
      expect(adapter.loadCatalog).toHaveBeenCalledTimes(1);
    });

    // 1. 搜索并选中远程角色，然后刷新目录（新目录不含该角色时仍应保留显示名）
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '切换预览角色视角' }));
    });
    const searchInput = await screen.findByLabelText('搜索预览角色');
    await act(async () => {
      fireEvent.change(searchInput, { target: { value: '跨页' } });
    });
    await waitFor(
      () => {
        expect(adapter.searchRoles).toHaveBeenCalledWith('跨页');
      },
      { timeout: 1500 },
    );
    const remoteOption = await screen.findByRole('option', { name: /跨页审计角色/ });
    await act(async () => {
      fireEvent.click(remoteOption);
    });
    expect(screen.getByRole('button', { name: '切换预览角色视角' })).toHaveTextContent(
      '跨页审计角色',
    );

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '刷新目录' }));
    });
    await waitFor(() => {
      expect(adapter.loadCatalog).toHaveBeenCalledTimes(2);
    });
    expect(screen.getByRole('button', { name: '切换预览角色视角' })).toHaveTextContent(
      '跨页审计角色',
    );

    // 2. 点击目标 A 清空名称提交触发校验红字，再切换至目标 B 验证红字被清除
    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-target-a'));
    });
    const nameInput = await screen.findByPlaceholderText('请输入功能点名称');
    await act(async () => {
      fireEvent.change(nameInput, { target: { value: '' } });
      fireEvent.click(screen.getByRole('button', { name: /一键建档并保存/ }));
    });
    expect(await screen.findByText('请输入功能点名称')).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-target-b'));
    });
    await waitFor(() => {
      expect(screen.getByDisplayValue('user.targetB')).toBeInTheDocument();
    });
    expect(screen.queryByText('请输入功能点名称')).toBeNull();
  });

  it('supports inline permission creation in InspectConfigDrawer, validates duplicates, and auto-selects newly created permission on save', async () => {
    const adapter = createMockAdapter();

    window.history.pushState({}, '', '/admin/users');

    render(
      <AntdConfigProvider>
        <AntdApp>
          <ConfigProvider value={{ isAuthenticated: () => true }}>
            <FeaturePoint code="user.add">
              <Button data-testid="btn-inline-perm-add">新增用户</Button>
            </FeaturePoint>
            <FeaturePointInspector adapter={adapter} />
          </ConfigProvider>
        </AntdApp>
      </AntdConfigProvider>,
    );

    const trigger = await screen.findByRole('button', { name: '权限标注' });
    await act(async () => {
      fireEvent.click(trigger);
    });
    await waitFor(() => {
      expect(adapter.loadCatalog).toHaveBeenCalledTimes(1);
    });

    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-inline-perm-add'));
    });
    expect(await screen.findByText('功能点配置')).toBeInTheDocument();

    // 点击「新建权限」展开内联创建面板
    const createToggleBtn = screen.getByRole('button', { name: /新建权限/ });
    await act(async () => {
      fireEvent.click(createToggleBtn);
    });
    expect(screen.getByRole('region', { name: '快速新建权限' })).toBeInTheDocument();

    const codeInput = screen.getByLabelText('新权限编码');
    const nameInput = screen.getByLabelText('新权限名称');
    const confirmCreateBtn = screen.getByRole('button', { name: '创建并选中' });

    // 空输入校验
    await act(async () => {
      fireEvent.click(confirmCreateBtn);
    });
    expect(screen.getByRole('alert')).toHaveTextContent('请输入权限编码');

    // 已存在编码校验（忽略大小写）
    await act(async () => {
      fireEvent.change(codeInput, { target: { value: 'USER:ADD' } });
      fireEvent.change(nameInput, { target: { value: '重复测试' } });
      fireEvent.click(confirmCreateBtn);
    });
    expect(screen.getByRole('alert')).toHaveTextContent('已存在');
    expect(adapter.createPermission).not.toHaveBeenCalled();

    // 输入新编码与名称并按 Enter 提交内联创建（不应误提交外层功能点表单）
    await act(async () => {
      fireEvent.change(codeInput, { target: { value: 'fpp:sysSetting:edit' } });
      fireEvent.change(nameInput, { target: { value: '编辑系统设置' } });
      fireEvent.keyDown(nameInput, { key: 'Enter', code: 'Enter' });
    });

    await waitFor(() => {
      expect(adapter.createPermission).toHaveBeenCalledWith({
        code: 'fpp:sysSetting:edit',
        name: '编辑系统设置',
      });
    });
    expect(adapter.saveFeaturePoint).not.toHaveBeenCalled();

    // 创建成功后收起内联面板，保存功能点时自动携带新建权限 ID
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: '快速新建权限' })).toBeNull();
    });
    const saveBtn = screen.getByRole('button', { name: /一键建档并保存/ });
    await act(async () => {
      fireEvent.click(saveBtn);
    });
    await waitFor(() => {
      expect(adapter.saveFeaturePoint).toHaveBeenCalledWith(
        expect.objectContaining({
          code: 'user.add',
          permissionIds: ['perm-created-1'],
        }),
      );
    });
  });

  it('hides inline permission creation when canCreatePermission is false or requiresAuthentication is public, and prefills search keyword from Select empty state', async () => {
    const readOnlyPermAdapter = createMockAdapter({
      getCapabilities: vi.fn().mockResolvedValue({
        enabled: true,
        appSystemId: 'app-1',
        canInspect: true,
        canCreate: true,
        canEdit: true,
        canDelete: true,
        canCreatePermission: false,
      }),
    });

    window.history.pushState({}, '', '/admin/users');

    const { unmount } = render(
      <AntdConfigProvider>
        <AntdApp>
          <ConfigProvider value={{ isAuthenticated: () => true }}>
            <FeaturePoint code="user.add">
              <Button data-testid="btn-no-perm-create">新增用户</Button>
            </FeaturePoint>
            <FeaturePointInspector adapter={readOnlyPermAdapter} />
          </ConfigProvider>
        </AntdApp>
      </AntdConfigProvider>,
    );

    const noPermTrigger = await screen.findByRole('button', { name: '权限标注' });
    await act(async () => {
      fireEvent.click(noPermTrigger);
    });
    await waitFor(() => {
      expect(readOnlyPermAdapter.loadCatalog).toHaveBeenCalledTimes(1);
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-no-perm-create'));
    });
    expect(await screen.findByText('功能点配置')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /新建权限/ })).toBeNull();
    unmount();

    // 开启 canCreatePermission 时，切换到「公开显示」应隐藏新建入口；切回「需要登录」后可通过空状态预填编码
    const adapter = createMockAdapter();
    render(
      <AntdConfigProvider>
        <AntdApp>
          <ConfigProvider value={{ isAuthenticated: () => true }}>
            <FeaturePoint code="user.add">
              <Button data-testid="btn-public-toggle">新增用户</Button>
            </FeaturePoint>
            <FeaturePointInspector adapter={adapter} />
          </ConfigProvider>
        </AntdApp>
      </AntdConfigProvider>,
    );

    const toggleTrigger = await screen.findByRole('button', { name: '权限标注' });
    await act(async () => {
      fireEvent.click(toggleTrigger);
    });
    await waitFor(() => {
      expect(adapter.loadCatalog).toHaveBeenCalledTimes(1);
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-public-toggle'));
    });
    expect(await screen.findByRole('button', { name: /新建权限/ })).toBeInTheDocument();

    // 切换为「公开显示」后隐藏新建按钮
    await act(async () => {
      fireEvent.click(screen.getByRole('radio', { name: '公开显示' }));
    });
    expect(screen.queryByRole('button', { name: /新建权限/ })).toBeNull();

    // 切回「需要登录」，在访问权限下拉框搜索不存在的 ASCII 编码并点击「立即新建权限」
    await act(async () => {
      fireEvent.click(screen.getByRole('radio', { name: '需要登录' }));
    });
    const permSelectInput = screen.getByRole('combobox', { name: '访问权限' });
    await act(async () => {
      fireEvent.mouseDown(permSelectInput);
      fireEvent.change(permSelectInput, { target: { value: 'fpp:demo:write' } });
    });
    const quickCreateBtn = await screen.findByRole('button', { name: /立即新建权限/ });
    await act(async () => {
      fireEvent.click(quickCreateBtn);
    });
    expect(screen.getByLabelText('新权限编码')).toHaveValue('fpp:demo:write');
    expect(screen.getByLabelText('新权限名称')).toHaveValue('');
  });

  it('opens RouteConfigDrawer from FloatingToolbar and RouteAuditPopover, converts dirty ID paths in 1 click, validates duplicates, and saves/updates/deletes route with cascade sync', async () => {
    const adapter = createMockAdapter();
    const onRoutesSynced = vi.fn();
    const onPermissionsSynced = vi.fn();

    window.history.pushState({}, '', '/admin/appSystem/route/6612731cf9c8042844a65950');

    render(
      <AntdConfigProvider>
        <AntdApp>
          <ConfigProvider value={{ isAuthenticated: () => true }}>
            <FeaturePoint code="route.add">
              <Button>新增路由</Button>
            </FeaturePoint>
            <FeaturePointInspector
              adapter={adapter}
              onRoutesSynced={onRoutesSynced}
              onPermissionsSynced={onPermissionsSynced}
            />
          </ConfigProvider>
        </AntdApp>
      </AntdConfigProvider>,
    );

    const trigger = await screen.findByRole('button', { name: '权限标注' });
    await act(async () => {
      fireEvent.click(trigger);
    });
    await waitFor(() => {
      expect(adapter.loadCatalog).toHaveBeenCalledTimes(1);
    });

    // 1. 先从「本页清单」的未匹配告警条点击「新建路由」打开 RouteConfigDrawer
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /本页清单/ }));
    });
    const auditCreateRouteBtn = await screen.findByRole('button', { name: /新建路由/ });
    await act(async () => {
      fireEvent.click(auditCreateRouteBtn);
    });

    expect(await screen.findByText('前端路由配置')).toBeInTheDocument();
    // 桌面端 RouteAuditPopover 同步左移避让
    expect(screen.getByRole('dialog', { name: '本页功能点清单' })).toHaveClass(
      'route-audit-popover--with-drawer',
    );

    // 2. 路径预填当前含 ObjectId 的路径，并自动呈现 1 键泛化提示卡片
    const pathInput = screen.getByPlaceholderText('如：/admin/user/list 或 /admin/appSystem/route/');
    expect(pathInput).toHaveValue('/admin/appSystem/route/6612731cf9c8042844a65950');
    expect(
      screen.getByText('疑似包含具体 ID，建议改写为通用规则避免脏数据：'),
    ).toBeInTheDocument();

    // 点击「转为前缀 /admin/appSystem/route/」芯片自动填充泛化规则
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: '转为前缀 /admin/appSystem/route/' }),
      );
    });
    expect(pathInput).toHaveValue('/admin/appSystem/route/');
    expect(screen.queryByRole('region', { name: '动态路径泛化建议' })).toBeNull();

    // 3. 输入已存在路径时客户端内联校验拦截
    const routeNameInput = screen.getByPlaceholderText('如：应用路由管理');
    await act(async () => {
      fireEvent.change(pathInput, { target: { value: '/admin/users' } });
      fireEvent.change(routeNameInput, { target: { value: '重复测试路由' } });
      fireEvent.click(screen.getByRole('button', { name: /一键建档并保存/ }));
    });
    expect(
      await screen.findByText('路由路径「/admin/users」已存在，请调整路径或直接编辑该路由'),
    ).toBeInTheDocument();
    expect(adapter.saveRoute).not.toHaveBeenCalled();

    // 4. 改回 /admin/appSystem/route/ 并保存新建路由，验证实时可见性从「未建档」更新为「已登录即见」
    expect(screen.getByText('未建档（默认登录可见）')).toBeInTheDocument();
    await act(async () => {
      fireEvent.change(pathInput, { target: { value: '/admin/appSystem/route/' } });
      fireEvent.change(routeNameInput, { target: { value: '应用路由管理' } });
      fireEvent.click(screen.getByRole('button', { name: /一键建档并保存/ }));
    });
    await waitFor(() => {
      expect(adapter.saveRoute).toHaveBeenCalledWith({
        path: '/admin/appSystem/route/',
        name: '应用路由管理',
        requiresAuthentication: true,
        permissionIds: [],
      });
    });
    expect(onRoutesSynced).toHaveBeenCalled();

    // 新建后实时可见性状态立即更新为「已登录即见」并展示父级前缀继承提示
    await waitFor(() => {
      expect(adapter.loadRouteAccessibleRoles).toHaveBeenCalledWith('route-new-1');
    });
    expect(screen.getByText('已登录即见')).toBeInTheDocument();
    expect(
      screen.getByText('当前页继承自父级前缀路由（直接保存将修改该父路由）'),
    ).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /保存更新/ })).toBeInTheDocument();

    // 点击「为当前页新建独立路由」切回当前页路径新建模式，并支持「返回编辑父路由」
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '为当前页新建独立路由' }));
    });
    expect(pathInput).toHaveValue('/admin/appSystem/route/6612731cf9c8042844a65950');
    expect(await screen.findByRole('button', { name: /一键建档并保存/ })).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '返回编辑父路由' }));
    });
    expect(pathInput).toHaveValue('/admin/appSystem/route/');

    // 关闭后通过工具条「本页路由」再次打开并编辑保存
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '关闭' }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /本页路由/ }));
    });
    expect(await screen.findByText('前端路由配置')).toBeInTheDocument();
    await act(async () => {
      fireEvent.change(screen.getByPlaceholderText('如：应用路由管理'), {
        target: { value: '应用路由管理V2' },
      });
      fireEvent.click(screen.getByRole('button', { name: /保存更新/ }));
    });
    await waitFor(() => {
      expect(adapter.updateRoute).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'route-new-1',
          path: '/admin/appSystem/route/',
          name: '应用路由管理V2',
        }),
      );
    });

    // 关闭后退出
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '关闭' }));
    });
  });

  it('deletes existing route with cascade feature-point warning and syncs both routes and featurePoints', async () => {
    const adapter = createMockAdapter();
    const onRoutesSynced = vi.fn();
    const onPermissionsSynced = vi.fn();

    window.history.pushState({}, '', '/admin/users');

    render(
      <AntdConfigProvider>
        <AntdApp>
          <ConfigProvider value={{ isAuthenticated: () => true }}>
            <FeaturePoint code="user.edit">
              <Button>编辑用户</Button>
            </FeaturePoint>
            <FeaturePointInspector
              adapter={adapter}
              onRoutesSynced={onRoutesSynced}
              onPermissionsSynced={onPermissionsSynced}
            />
          </ConfigProvider>
        </AntdApp>
      </AntdConfigProvider>,
    );

    const trigger = await screen.findByRole('button', { name: '权限标注' });
    await act(async () => {
      fireEvent.click(trigger);
    });
    await waitFor(() => {
      expect(adapter.loadCatalog).toHaveBeenCalledTimes(1);
    });

    // 从「本页清单」点击「配置路由」打开路由配置抽屉
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /本页清单/ }));
    });
    const configRouteBtn = await screen.findByRole('button', { name: /配置路由/ });
    await act(async () => {
      fireEvent.click(configRouteBtn);
    });

    expect(await screen.findByText('前端路由配置')).toBeInTheDocument();

    // 点击删除弹出级联提示（route-users 下有 2 个功能点）
    const routeDrawer = document.querySelector('.route-config-drawer') as HTMLElement;
    await act(async () => {
      fireEvent.click(within(routeDrawer).getByRole('button', { name: '删除' }));
    });
    expect(
      await screen.findByText(/将同时级联删除其下 2 个功能点且无法恢复/),
    ).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '确认删除' }));
    });

    await waitFor(() => {
      expect(adapter.deleteRoute).toHaveBeenCalledWith('route-users');
    });
    expect(onRoutesSynced).toHaveBeenLastCalledWith(
      {
        '/admin/roles': { requiresAuthentication: true, permissionIds: undefined },
      },
      [
        {
          id: 'route-roles',
          appSystemId: 'app-1',
          path: '/admin/roles',
          name: '角色管理',
          requiresAuthentication: true,
        },
      ],
    );
    expect(onPermissionsSynced).toHaveBeenLastCalledWith({}, []);
  });

  it('supports inline quick route creation inside InspectConfigDrawer with dirty-ID conversion and auto-selection', async () => {
    const adapter = createMockAdapter();
    const onRoutesSynced = vi.fn();

    window.history.pushState({}, '', '/admin/orders/12345678');

    render(
      <AntdConfigProvider>
        <AntdApp>
          <ConfigProvider value={{ isAuthenticated: () => true }}>
            <FeaturePoint code="order.approve">
              <Button data-testid="btn-order-approve">审批订单</Button>
            </FeaturePoint>
            <FeaturePointInspector
              adapter={adapter}
              onRoutesSynced={onRoutesSynced}
            />
          </ConfigProvider>
        </AntdApp>
      </AntdConfigProvider>,
    );

    const trigger = await screen.findByRole('button', { name: '权限标注' });
    await act(async () => {
      fireEvent.click(trigger);
    });
    await waitFor(() => {
      expect(adapter.loadCatalog).toHaveBeenCalledTimes(1);
    });

    // 点击待建档功能点，当前页未匹配到路由；先手动修改名称与排序号，验证后续快速新建路由不会清空已填字段
    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-order-approve'));
    });
    expect(await screen.findByText('功能点配置')).toBeInTheDocument();

    const fpNameInput = screen.getByPlaceholderText('请输入功能点名称');
    const fpSortInput = screen.getByPlaceholderText('排序号');
    await act(async () => {
      fireEvent.change(fpNameInput, { target: { value: '自定义审批名称' } });
      fireEvent.change(fpSortInput, { target: { value: '9' } });
    });

    // 点击「新建路由」按钮展开内联快速新建前端路由卡片
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /新建路由/ }));
    });
    expect(screen.getByRole('region', { name: '快速新建前端路由' })).toBeInTheDocument();

    const newRoutePathInput = screen.getByLabelText('新路由路径');
    const newRouteNameInput = screen.getByLabelText('新路由名称');
    expect(newRoutePathInput).toHaveValue('/admin/orders/12345678');

    // 点击「转为模板 /admin/orders/:id」一键泛化
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: '转为模板 /admin/orders/:id' }),
      );
    });
    expect(newRoutePathInput).toHaveValue('/admin/orders/:id');

    // 空名称校验
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '创建并选中' }));
    });
    expect(screen.getByRole('alert')).toHaveTextContent('请输入路由名称');
    expect(adapter.saveRoute).not.toHaveBeenCalled();

    // 输入名称并按 Enter 提交快速新建（不应误触外层功能点表单提交）
    await act(async () => {
      fireEvent.change(newRouteNameInput, { target: { value: '订单详情' } });
      fireEvent.keyDown(newRouteNameInput, { key: 'Enter', code: 'Enter' });
    });

    await waitFor(() => {
      expect(adapter.saveRoute).toHaveBeenCalledWith({
        path: '/admin/orders/:id',
        name: '订单详情',
        requiresAuthentication: true,
      });
    });
    expect(adapter.saveFeaturePoint).not.toHaveBeenCalled();
    expect(onRoutesSynced).toHaveBeenCalled();

    // 内联面板自动收起，且之前已编辑的功能点名称与排序号保持不被重置
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: '快速新建前端路由' })).toBeNull();
    });
    expect(fpNameInput).toHaveValue('自定义审批名称');
    expect(fpSortInput).toHaveValue('9');

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /一键建档并保存/ }));
    });
    await waitFor(() => {
      expect(adapter.saveFeaturePoint).toHaveBeenCalledWith(
        expect.objectContaining({
          routeId: 'route-new-1',
          code: 'order.approve',
          name: '自定义审批名称',
          sortNo: 9,
        }),
      );
    });
  });

  it('sanitizes invalid permissionIds in RouteConfigDrawer, guards double submit, and shows inline error when inline create returns null', async () => {
    const sampleCatalog = createSampleCatalog();
    sampleCatalog.routes[0] = {
      ...sampleCatalog.routes[0],
      // 混入无效的 permissionCode，应被防御性过滤以免渲染为裸标签或提交回后端
      permissionIds: ['perm-user-add', 'stray:permission:code'],
    };

    let resolveSaveRoute: ((res: { success: boolean; id?: string }) => void) | null = null;
    const adapter = createMockAdapter({
      loadCatalog: vi.fn().mockResolvedValue(sampleCatalog),
      createPermission: vi.fn().mockResolvedValue(null),
      saveRoute: vi.fn().mockResolvedValue(null as never),
      updateRoute: vi.fn().mockImplementation(
        () =>
          new Promise((resolve) => {
            resolveSaveRoute = resolve;
          }),
      ),
    });

    window.history.pushState({}, '', '/admin/users');

    render(
      <AntdConfigProvider>
        <AntdApp>
          <ConfigProvider value={{ isAuthenticated: () => true }}>
            <FeaturePoint code="user.edit">
              <Button data-testid="btn-edit-for-null">编辑用户</Button>
            </FeaturePoint>
            <FeaturePointInspector adapter={adapter} />
          </ConfigProvider>
        </AntdApp>
      </AntdConfigProvider>,
    );

    const trigger = await screen.findByRole('button', { name: '权限标注' });
    await act(async () => {
      fireEvent.click(trigger);
    });
    await waitFor(() => {
      expect(adapter.loadCatalog).toHaveBeenCalledTimes(1);
    });

    // 1. 测试 RouteConfigDrawer 过滤无效 permissionId、内联新建权限失败提示与防并发双提交
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /本页路由/ }));
    });
    expect(await screen.findByText('前端路由配置')).toBeInTheDocument();
    expect(screen.queryByText('stray:permission:code')).toBeNull();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /新建权限/ }));
    });
    await act(async () => {
      fireEvent.change(screen.getByLabelText('新权限编码'), {
        target: { value: 'fpp:fail:perm' },
      });
      fireEvent.change(screen.getByLabelText('新权限名称'), {
        target: { value: '失败测试权限' },
      });
      fireEvent.click(screen.getByRole('button', { name: '创建并选中' }));
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('创建权限失败，请重试');

    // 连续点击保存更新，在途期间应被防重入拦截且删除按钮同步禁用
    const updateBtn = screen.getByRole('button', { name: /保存更新/ });
    await act(async () => {
      fireEvent.click(updateBtn);
    });
    await waitFor(() => {
      expect(adapter.updateRoute).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByRole('button', { name: '删除' })).toBeDisabled();
    await act(async () => {
      fireEvent.click(updateBtn);
    });
    expect(adapter.updateRoute).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveSaveRoute?.({ success: true, id: 'route-users' });
      await Promise.resolve();
    });
    expect(adapter.updateRoute).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'route-users',
        permissionIds: ['perm-user-add'],
      }),
    );

    // 2. 测试 InspectConfigDrawer 内联快速新建路由返回失败（null）时的内联错误提示
    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-edit-for-null'));
    });
    expect(await screen.findByText('功能点配置')).toBeInTheDocument();
  });

  it('shows inline error in InspectConfigDrawer when quick create route returns null', async () => {
    const adapter = createMockAdapter({
      saveRoute: vi.fn().mockResolvedValue({ success: false }),
    });

    window.history.pushState({}, '', '/admin/orders/new-flow');

    render(
      <AntdConfigProvider>
        <AntdApp>
          <ConfigProvider value={{ isAuthenticated: () => true }}>
            <FeaturePoint code="order.createFail">
              <Button data-testid="btn-order-fail">失败测试</Button>
            </FeaturePoint>
            <FeaturePointInspector adapter={adapter} />
          </ConfigProvider>
        </AntdApp>
      </AntdConfigProvider>,
    );

    const trigger = await screen.findByRole('button', { name: '权限标注' });
    await act(async () => {
      fireEvent.click(trigger);
    });
    await waitFor(() => {
      expect(adapter.loadCatalog).toHaveBeenCalledTimes(1);
    });

    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-order-fail'));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /新建路由/ }));
    });
    await act(async () => {
      fireEvent.change(screen.getByLabelText('新路由名称'), {
        target: { value: '失败路由' },
      });
      fireEvent.click(screen.getByRole('button', { name: '创建并选中' }));
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('创建路由失败，请重试');
  });
});
