import {
  compareRouteMatchScore,
  isExactOrParamRouteMatch,
  matchRoutePathScore,
  suggestGeneralizedRoutePaths,
  validateRoutePathInput,
  type RoutePathMatchScore,
} from '../ConfigProvider/routePathMatch';
import type { FeaturePointPermissionMap, RoutePermissionMap } from '../ConfigProvider/types';
import type {
  RoleOptionItem,
  SysFeaturePointItem,
  SysRouteItem,
} from './types';

export {
  isExactOrParamRouteMatch,
  suggestGeneralizedRoutePaths,
  validateRoutePathInput,
};

/**
 * 为当前页面路径匹配对应的系统前端路由配置
 * 复用统一路由匹配评分算法（精确 > 去尾斜杠精确 > 定长模板 > 子树/前缀/尾通配）
 *
 * @param pathname 当前标准化路由路径
 * @param routes 系统前端路由列表
 * @returns 匹配到的路由配置，未命中时返回 null
 */
export function matchRouteForPathname(
  pathname: string,
  routes: SysRouteItem[],
): SysRouteItem | null {
  if (!Array.isArray(routes) || routes.length === 0) {
    return null;
  }

  let bestMatch: SysRouteItem | null = null;
  let bestScore: RoutePathMatchScore | null = null;

  for (const route of routes) {
    if (!route || typeof route.path !== 'string' || !route.path.trim()) {
      continue;
    }
    const candidate = matchRoutePathScore(route.path, pathname);
    if (!candidate) {
      continue;
    }
    if (!bestScore || compareRouteMatchScore(candidate, bestScore) > 0) {
      bestScore = candidate;
      bestMatch = route;
    }
  }

  return bestMatch;
}

/**
 * 将后端功能点列表转换为 `ez-react-antd` 所需的功能点权限映射表
 *
 * @param list 后端功能点配置列表
 * @returns 功能点权限映射对象
 */
export function buildFeaturePointPermissionMap(
  list: SysFeaturePointItem[],
): FeaturePointPermissionMap {
  const permissionMap: FeaturePointPermissionMap = {};
  if (!Array.isArray(list)) {
    return permissionMap;
  }

  for (const item of list) {
    if (!item || typeof item.code !== 'string') {
      continue;
    }
    const code = item.code.trim();
    if (!code) {
      continue;
    }
    permissionMap[code] = {
      requiresAuthentication: item.requiresAuthentication !== false,
      permissionIds:
        Array.isArray(item.permissionIds) && item.permissionIds.length > 0
          ? item.permissionIds
          : undefined,
    };
  }

  return permissionMap;
}

/**
 * 将后端路由列表转换为 `ez-react-antd` 所需的路由权限映射表
 *
 * @param list 后端前端路由列表
 * @returns 路由权限映射对象
 */
export function buildRoutePermissionMap(
  list: SysRouteItem[],
): RoutePermissionMap {
  const permissionMap: RoutePermissionMap = {};
  if (!Array.isArray(list)) {
    return permissionMap;
  }

  for (const route of list) {
    if (!route || typeof route.path !== 'string') {
      continue;
    }
    const path = route.path.trim();
    if (!path) {
      continue;
    }
    permissionMap[path] = {
      requiresAuthentication: route.requiresAuthentication !== false,
      permissionIds:
        Array.isArray(route.permissionIds) && route.permissionIds.length > 0
          ? route.permissionIds
          : undefined,
    };
  }

  return permissionMap;
}

/**
 * 按关键词过滤预览角色列表（不区分大小写匹配角色名称、编码及所属应用名称）
 *
 * @param roles 角色选项列表
 * @param keyword 搜索关键词
 * @returns 匹配的角色选项列表
 */
export function filterRolesByKeyword(
  roles: RoleOptionItem[],
  keyword: string,
): RoleOptionItem[] {
  if (!Array.isArray(roles) || roles.length === 0) {
    return [];
  }
  const normalized = typeof keyword === 'string' ? keyword.trim().toLowerCase() : '';
  if (!normalized) {
    return roles;
  }
  return roles.filter((role) => {
    const name = (role.name || '').toLowerCase();
    const code = (role.code || '').toLowerCase();
    const appName = (role.appSystemName || '').toLowerCase();
    return name.includes(normalized) || code.includes(normalized) || appName.includes(normalized);
  });
}
