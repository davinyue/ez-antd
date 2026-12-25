import {
  buildFeaturePointPermissionMap,
  buildRoutePermissionMap,
} from './routeMatcher';
import type {
  CreatePermissionPayload,
  EasyAuthClientInspectorAdapterOptions,
  FeaturePointInspectCapabilities,
  FeaturePointInspectCatalog,
  FeaturePointInspectMutationResult,
  FeaturePointInspectorAdapter,
  PermissionOptionItem,
  RoleOptionItem,
  RouteInspectMutationResult,
  SaveFeaturePointPayload,
  SaveRoutePayload,
  SysFeaturePointItem,
  SysRouteItem,
  UpdateFeaturePointPayload,
  UpdateRoutePayload,
} from './types';

const DEFAULT_BASE_PATH = '/featurePointInspect';

const DISABLED_CAPABILITIES: FeaturePointInspectCapabilities = {
  enabled: false,
  canInspect: false,
  canCreate: false,
  canEdit: false,
  canDelete: false,
  canCreatePermission: false,
  canCreateRoute: false,
  canEditRoute: false,
  canDeleteRoute: false,
};

const EMPTY_CATALOG: FeaturePointInspectCatalog = {
  routes: [],
  featurePoints: [],
  permissionOptions: [],
  roles: [],
};

/**
 * 默认 HTTP 响应成功判断：HTTP 2xx 且业务体满足 `code === 0` 或 `success === true`
 */
function defaultResponseIsSuccess(res: any): boolean {
  if (!res || typeof res !== 'object') {
    return false;
  }
  const status = typeof res.status === 'number' ? res.status : 200;
  if (status < 200 || status >= 300) {
    return false;
  }
  const body = res.data;
  if (!body || typeof body !== 'object') {
    return false;
  }
  return body.code === 0 || body.success === true;
}

/**
 * 安全解包业务响应体的 data 字段
 */
function unwrapResponseData<T = any>(res: any): T | undefined {
  return res?.data?.data as T | undefined;
}

/**
 * 规范化基础接口路径（去除末尾多余斜杠）
 */
function normalizeBasePath(rawBasePath?: string): string {
  const trimmed = typeof rawBasePath === 'string' ? rawBasePath.trim() : '';
  if (!trimmed) {
    return DEFAULT_BASE_PATH;
  }
  return trimmed.replace(/\/+$/, '');
}

/**
 * 创建对接 `easy-auth-client-spring-boot-starter` 的标准功能点巡检适配器
 *
 * @param options 适配器配置项（包含全局 request、响应校验及接口前缀）
 * @returns 功能点巡检后台通信适配器实例
 */
export function createEasyAuthClientInspectorAdapter(
  options: EasyAuthClientInspectorAdapterOptions,
): FeaturePointInspectorAdapter {
  const { request } = options;
  const isSuccess = options.responseIsSuccess ?? defaultResponseIsSuccess;
  const basePath = normalizeBasePath(options.basePath);

  const fetchLatestFeaturePoints = async (): Promise<{
    featurePoints?: SysFeaturePointItem[];
    permissionMap?: ReturnType<typeof buildFeaturePointPermissionMap>;
  }> => {
    try {
      const fpRes = await request.getRequest(`${basePath}/featurePoints`);
      if (!isSuccess(fpRes)) {
        return {};
      }
      const rawList = unwrapResponseData<SysFeaturePointItem[]>(fpRes);
      const featurePoints = Array.isArray(rawList) ? rawList : [];
      return {
        featurePoints,
        permissionMap: buildFeaturePointPermissionMap(featurePoints),
      };
    } catch {
      return {};
    }
  };

  const fetchLatestRoutes = async (): Promise<{
    routes?: SysRouteItem[];
    routePermissionMap?: ReturnType<typeof buildRoutePermissionMap>;
  }> => {
    try {
      const routeRes = await request.getRequest(`${basePath}/routes`);
      if (!isSuccess(routeRes)) {
        return {};
      }
      const rawList = unwrapResponseData<SysRouteItem[]>(routeRes);
      const routes = Array.isArray(rawList) ? rawList : [];
      return {
        routes,
        routePermissionMap: buildRoutePermissionMap(routes),
      };
    } catch {
      return {};
    }
  };

  return {
    async getCapabilities(): Promise<FeaturePointInspectCapabilities> {
      try {
        const res = await request.getRequest(`${basePath}/capabilities`);
        if (!isSuccess(res)) {
          return { ...DISABLED_CAPABILITIES };
        }
        const data = unwrapResponseData<Partial<FeaturePointInspectCapabilities>>(res);
        if (!data || typeof data !== 'object') {
          return { ...DISABLED_CAPABILITIES };
        }
        return {
          enabled: data.enabled !== false,
          appSystemId: typeof data.appSystemId === 'string' ? data.appSystemId : undefined,
          canInspect: Boolean(data.canInspect),
          canCreate: Boolean(data.canCreate),
          canEdit: Boolean(data.canEdit),
          canDelete: Boolean(data.canDelete),
          canCreatePermission: Boolean(data.canCreatePermission),
          canCreateRoute: Boolean(data.canCreateRoute),
          canEditRoute: Boolean(data.canEditRoute),
          canDeleteRoute: Boolean(data.canDeleteRoute),
        };
      } catch {
        return { ...DISABLED_CAPABILITIES };
      }
    },

    async loadCatalog(): Promise<FeaturePointInspectCatalog> {
      try {
        const res = await request.getRequest(`${basePath}/catalog`);
        if (!isSuccess(res)) {
          return { ...EMPTY_CATALOG };
        }
        const data = unwrapResponseData<Partial<FeaturePointInspectCatalog>>(res);
        if (!data || typeof data !== 'object') {
          return { ...EMPTY_CATALOG };
        }
        const routes: SysRouteItem[] = Array.isArray(data.routes) ? data.routes : [];
        const featurePoints: SysFeaturePointItem[] = Array.isArray(data.featurePoints)
          ? data.featurePoints
          : [];
        const permissionOptions: PermissionOptionItem[] = Array.isArray(data.permissionOptions)
          ? data.permissionOptions
          : [];
        const roles: RoleOptionItem[] = Array.isArray(data.roles) ? data.roles : [];

        return {
          appSystemId: typeof data.appSystemId === 'string' ? data.appSystemId : undefined,
          routes,
          featurePoints,
          permissionOptions,
          roles,
        };
      } catch {
        return { ...EMPTY_CATALOG };
      }
    },

    async searchRoles(keyword: string): Promise<RoleOptionItem[]> {
      try {
        const res = await request.getRequest(`${basePath}/searchRoles`, { keyword });
        if (!isSuccess(res)) {
          return [];
        }
        const data = unwrapResponseData<RoleOptionItem[] | { data?: RoleOptionItem[] }>(res);
        if (Array.isArray(data)) {
          return data;
        }
        if (data && Array.isArray(data.data)) {
          return data.data;
        }
        return [];
      } catch {
        return [];
      }
    },

    async loadRolePermissions(roleId: string): Promise<string[]> {
      try {
        const res = await request.getRequest(`${basePath}/rolePermissions`, { roleId });
        if (!isSuccess(res)) {
          return [];
        }
        const data = unwrapResponseData<Array<string | { permissionId?: string; code?: string; id?: string }>>(res);
        if (!Array.isArray(data)) {
          return [];
        }
        const permissionSet = new Set<string>();
        for (const item of data) {
          const val =
            typeof item === 'string'
              ? item
              : item?.permissionId || item?.code || item?.id || '';
          const trimmed = typeof val === 'string' ? val.trim() : '';
          if (trimmed) {
            permissionSet.add(trimmed);
          }
        }
        return Array.from(permissionSet);
      } catch {
        return [];
      }
    },

    async loadAccessibleRoles(featurePointId: string): Promise<RoleOptionItem[]> {
      try {
        const res = await request.getRequest(`${basePath}/accessibleRoles`, {
          featurePointId,
        });
        if (!isSuccess(res)) {
          return [];
        }
        const data = unwrapResponseData<RoleOptionItem[] | { data?: RoleOptionItem[] }>(res);
        if (Array.isArray(data)) {
          return data;
        }
        if (data && Array.isArray(data.data)) {
          return data.data;
        }
        return [];
      } catch {
        return [];
      }
    },

    async saveFeaturePoint(
      payload: SaveFeaturePointPayload,
    ): Promise<FeaturePointInspectMutationResult> {
      try {
        const res = await request.postRequest(`${basePath}/save`, payload);
        if (!isSuccess(res)) {
          return { success: false };
        }
        const rawData = unwrapResponseData<string | { id?: string }>(res);
        const savedId =
          typeof rawData === 'string'
            ? rawData
            : typeof rawData?.id === 'string'
              ? rawData.id
              : undefined;
        const latest = await fetchLatestFeaturePoints();
        return {
          success: true,
          id: savedId,
          ...latest,
        };
      } catch {
        return { success: false };
      }
    },

    async updateFeaturePoint(
      payload: UpdateFeaturePointPayload,
    ): Promise<FeaturePointInspectMutationResult> {
      try {
        const res = await request.putRequest(`${basePath}/update`, payload);
        if (!isSuccess(res)) {
          return { success: false };
        }
        const latest = await fetchLatestFeaturePoints();
        return {
          success: true,
          id: payload.id,
          ...latest,
        };
      } catch {
        return { success: false };
      }
    },

    async deleteFeaturePoint(id: string): Promise<FeaturePointInspectMutationResult> {
      try {
        const res = await request.deleteRequest(
          `${basePath}/delete/${encodeURIComponent(id)}`,
        );
        if (!isSuccess(res)) {
          return { success: false };
        }
        const latest = await fetchLatestFeaturePoints();
        return {
          success: true,
          id,
          ...latest,
        };
      } catch {
        return { success: false };
      }
    },

    async createPermission(
      payload: CreatePermissionPayload,
    ): Promise<PermissionOptionItem | null> {
      const code = typeof payload?.code === 'string' ? payload.code.trim() : '';
      const name = typeof payload?.name === 'string' ? payload.name.trim() : '';
      const describe =
        typeof payload?.describe === 'string' && payload.describe.trim()
          ? payload.describe.trim()
          : undefined;
      if (!code || !name) {
        return null;
      }
      try {
        const res = await request.postRequest(`${basePath}/createPermission`, {
          code,
          name,
          ...(describe ? { describe } : {}),
        });
        if (!isSuccess(res)) {
          return null;
        }
        const data = unwrapResponseData<Partial<PermissionOptionItem>>(res);
        const id = typeof data?.id === 'string' ? data.id.trim() : '';
        if (!id) {
          return null;
        }
        return {
          id,
          name: typeof data?.name === 'string' && data.name.trim() ? data.name.trim() : name,
          code: typeof data?.code === 'string' && data.code.trim() ? data.code.trim() : code,
        };
      } catch {
        return null;
      }
    },

    async loadRouteAccessibleRoles(routeId: string): Promise<RoleOptionItem[]> {
      try {
        const res = await request.getRequest(`${basePath}/routeAccessibleRoles`, {
          routeId,
        });
        if (!isSuccess(res)) {
          return [];
        }
        const data = unwrapResponseData<RoleOptionItem[] | { data?: RoleOptionItem[] }>(res);
        if (Array.isArray(data)) {
          return data;
        }
        if (data && Array.isArray(data.data)) {
          return data.data;
        }
        return [];
      } catch {
        return [];
      }
    },

    async saveRoute(payload: SaveRoutePayload): Promise<RouteInspectMutationResult> {
      try {
        const res = await request.postRequest(`${basePath}/saveRoute`, payload);
        if (!isSuccess(res)) {
          return { success: false };
        }
        const rawData = unwrapResponseData<string | { id?: string }>(res);
        const savedId =
          typeof rawData === 'string'
            ? rawData
            : typeof rawData?.id === 'string'
              ? rawData.id
              : undefined;
        const latest = await fetchLatestRoutes();
        return {
          success: true,
          id: savedId,
          ...latest,
        };
      } catch {
        return { success: false };
      }
    },

    async updateRoute(payload: UpdateRoutePayload): Promise<RouteInspectMutationResult> {
      try {
        const res = await request.putRequest(`${basePath}/updateRoute`, payload);
        if (!isSuccess(res)) {
          return { success: false };
        }
        const latest = await fetchLatestRoutes();
        return {
          success: true,
          id: payload.id,
          ...latest,
        };
      } catch {
        return { success: false };
      }
    },

    async deleteRoute(id: string): Promise<RouteInspectMutationResult> {
      try {
        const res = await request.deleteRequest(
          `${basePath}/deleteRoute/${encodeURIComponent(id)}`,
        );
        if (!isSuccess(res)) {
          return { success: false };
        }
        const [latestRoutes, latestFeaturePoints] = await Promise.all([
          fetchLatestRoutes(),
          fetchLatestFeaturePoints(),
        ]);
        return {
          success: true,
          id,
          ...latestRoutes,
          ...latestFeaturePoints,
        };
      } catch {
        return { success: false };
      }
    },
  };
}
