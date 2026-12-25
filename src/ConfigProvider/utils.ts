import type {
  RoutePermissionMap,
  RoutePermissionConfig,
  FeaturePointPermissionMap,
  FeaturePointPermissionConfig,
  EzAntdConfig,
} from './types';
import { getConfigInspectHook } from './inspectHook';
import {
  compareRouteMatchScore,
  matchRoutePathScore,
  type RoutePathMatchScore,
} from './routePathMatch';

/**
 * 统一访问控制评估目标类型
 */
export type AccessTarget =
  | {
      /** 功能点编码校验 */
      type: 'featurePoint';
      /** 功能点编码 */
      code: string;
    }
  | {
      /** 路由路径校验 */
      type: 'route';
      /** 路由路径 */
      path: string;
    }
  | {
      /** 兼容旧版权限与角色校验 */
      type: 'auth';
      /** 所需权限（满足任一即可） */
      permission?: string | string[];
      /** 所需角色（满足任一即可） */
      role?: string | string[];
      /** 是否需要登录态，默认 true */
      requireAuth?: boolean;
    };

/**
 * 统一访问控制评估原因枚举
 */
export type AccessEvaluationReason =
  | 'public'
  | 'unconfigured'
  | 'unauthenticated'
  | 'no_permission_required'
  | 'granted'
  | 'denied';

/**
 * 统一访问控制评估结果接口
 */
export interface AccessEvaluationResult {
  /** 是否允许访问 */
  allowed: boolean;
  /** 评估来源 */
  source: 'featurePoint' | 'route' | 'auth';
  /** 判定原因 */
  reason: AccessEvaluationReason;
  /** 是否已显式配置规则（仅 featurePoint 与 route 来源提供） */
  configured?: boolean;
  /** 所需权限列表（仅存在有效权限要求时提供） */
  requiredPermissions?: string[];
  /** 所需角色列表（仅存在有效角色要求时提供） */
  requiredRoles?: string[];
}

/**
 * 归一化权限/角色参数列表：去除首尾空白、过滤空字符串与纯空白项
 *
 * @param value 单个标识、标识数组、undefined 或 null
 * @returns 归一化后的非空字符串数组
 */
export function normalizeAuthValues(value?: string | string[] | null): string[] {
  if (value === undefined || value === null) {
    return [];
  }
  const items = Array.isArray(value) ? value : [value];
  const normalized: string[] = [];
  for (const item of items) {
    if (typeof item !== 'string') {
      continue;
    }
    const trimmed = item.trim();
    if (trimmed.length > 0) {
      normalized.push(trimmed);
    }
  }
  return normalized;
}

/**
 * 评估功能点或路由资源权限
 */
function evaluateResourceAccess(
  source: 'featurePoint' | 'route',
  resourceConfig: RoutePermissionConfig | FeaturePointPermissionConfig | undefined,
  config: EzAntdConfig,
): AccessEvaluationResult {
  if (!resourceConfig || typeof resourceConfig !== 'object') {
    const authenticated = config.isAuthenticated?.() ?? false;
    return {
      allowed: authenticated,
      source,
      reason: authenticated ? 'unconfigured' : 'unauthenticated',
      configured: false,
    };
  }

  if (resourceConfig.requiresAuthentication === false) {
    return {
      allowed: true,
      source,
      reason: 'public',
      configured: true,
    };
  }

  const requiredPermissions = normalizeAuthValues(resourceConfig.permissionIds);
  const authenticated = config.isAuthenticated?.() ?? false;

  if (!authenticated) {
    return {
      allowed: false,
      source,
      reason: 'unauthenticated',
      configured: true,
      ...(requiredPermissions.length > 0 ? { requiredPermissions } : {}),
    };
  }

  if (requiredPermissions.length === 0) {
    return {
      allowed: true,
      source,
      reason: 'no_permission_required',
      configured: true,
    };
  }

  if (!config.hasPermission) {
    return {
      allowed: false,
      source,
      reason: 'denied',
      configured: true,
      requiredPermissions,
    };
  }

  const granted = requiredPermissions.some((permission) => config.hasPermission!(permission));
  return {
    allowed: granted,
    source,
    reason: granted ? 'granted' : 'denied',
    configured: true,
    requiredPermissions,
  };
}

/**
 * 统一访问控制评估函数
 * 统一承接功能点（featurePoint）、路由（route）和传统权限角色（auth）三种校验模型
 *
 * @param target 校验目标描述
 * @param config 全局配置对象
 * @param options 可选配置（如跳过探针命令式调用记录）
 * @returns 结构化评估结果
 */
export function evaluateAccess(
  target: AccessTarget,
  config: EzAntdConfig,
  options?: {
    /** 是否跳过探针命令式记录（供组件级功能点等已显式注册来源的场景使用） */
    skipInspectRecord?: boolean;
  },
): AccessEvaluationResult {
  if (target.type === 'featurePoint') {
    if (!options?.skipInspectRecord) {
      getConfigInspectHook(config)?.recordImperative(target.code);
    }
    const featurePointPermissions = config.getFeaturePointPermissions?.() || {};
    const featurePointConfig = getFeaturePointPermission(
      target.code,
      featurePointPermissions,
    );
    return evaluateResourceAccess('featurePoint', featurePointConfig, config);
  }

  if (target.type === 'route') {
    const routePermissions = config.getRoutePermissions?.() || {};
    const routeConfig = getRoutePermission(target.path, routePermissions);
    return evaluateResourceAccess('route', routeConfig, config);
  }

  const requireAuth = target.requireAuth ?? true;
  const requiredPermissions = normalizeAuthValues(target.permission);
  const requiredRoles = normalizeAuthValues(target.role);
  const requirementMeta = {
    ...(requiredPermissions.length > 0 ? { requiredPermissions } : {}),
    ...(requiredRoles.length > 0 ? { requiredRoles } : {}),
  };

  if (requireAuth && !(config.isAuthenticated?.() ?? false)) {
    return {
      allowed: false,
      source: 'auth',
      reason: 'unauthenticated',
      ...requirementMeta,
    };
  }

  if (requiredPermissions.length > 0 && config.hasPermission) {
    const hasPerm = requiredPermissions.some((permission) =>
      config.hasPermission!(permission),
    );
    if (!hasPerm) {
      return {
        allowed: false,
        source: 'auth',
        reason: 'denied',
        ...requirementMeta,
      };
    }
  }

  if (requiredRoles.length > 0 && config.hasRole) {
    const hasMatchedRole = requiredRoles.some((role) => config.hasRole!(role));
    if (!hasMatchedRole) {
      return {
        allowed: false,
        source: 'auth',
        reason: 'denied',
        ...requirementMeta,
      };
    }
  }

  const hasRequirements = requiredPermissions.length > 0 || requiredRoles.length > 0;
  return {
    allowed: true,
    source: 'auth',
    reason: hasRequirements
      ? 'granted'
      : requireAuth
        ? 'no_permission_required'
        : 'public',
    ...requirementMeta,
  };
}

/**
 * 统一访问控制布尔检查函数
 *
 * @param target 校验目标描述
 * @param config 全局配置对象
 * @returns 是否允许访问
 */
export function checkAccess(target: AccessTarget, config: EzAntdConfig): boolean {
  return evaluateAccess(target, config).allowed;
}

/**
 * 根据路由路径获取权限配置
 * 支持精确匹配、末尾斜杠兼容、参数/通配模板匹配与段边界最长前缀匹配
 *
 * @param path 当前路由路径
 * @param routePermissions 路由权限映射配置
 * @returns 路由权限配置对象
 *
 * @example
 * const config = getRoutePermission('/admin/users', {
 *   '/admin': { requiresAuthentication: true, permissionIds: 'admin.view' },
 *   '/admin/users': { requiresAuthentication: true, permissionIds: ['user.view', 'user.manage'] }
 * });
 * // 返回: { requiresAuthentication: true, permissionIds: ['user.view', 'user.manage'] }
 */
export function getRoutePermission(
  path: string,
  routePermissions?: RoutePermissionMap,
): RoutePermissionConfig | undefined {
  if (!routePermissions) {
    return undefined;
  }

  // 1. 精确匹配（仅匹配自身属性，避免命中原型链）
  if (Object.prototype.hasOwnProperty.call(routePermissions, path)) {
    return routePermissions[path];
  }

  // 仅对以 `/` 开头的合法路由路径执行模板与前缀匹配，防止 `toString` 等非路径字符串误命中 `/`
  if (typeof path !== 'string' || !path.trim().startsWith('/')) {
    return undefined;
  }

  // 2. 统一匹配评分（精确 > 去尾斜杠精确 > 参数/通配模板 > 段边界最长前缀）
  let bestKey: string | undefined;
  let bestScore: RoutePathMatchScore | null = null;

  for (const routePath of Object.keys(routePermissions)) {
    const candidate = matchRoutePathScore(routePath, path);
    if (!candidate) {
      continue;
    }
    if (!bestScore || compareRouteMatchScore(candidate, bestScore) > 0) {
      bestScore = candidate;
      bestKey = routePath;
    }
  }

  if (bestKey !== undefined) {
    return routePermissions[bestKey];
  }

  // 3. 没有匹配，返回 undefined
  return undefined;
}

/**
 * 根据功能点编码获取权限配置
 *
 * @param code 功能点编码
 * @param featurePointPermissions 功能点权限映射配置
 * @returns 功能点权限配置对象
 *
 * @example
 * const config = getFeaturePointPermission('user.create', {
 *   'user.create': { requiresAuthentication: true, permissionIds: 'user.create' },
 *   'user.delete': { requiresAuthentication: true, permissionIds: ['user.delete', 'user.manage'] }
 * });
 * // 返回: { requiresAuthentication: true, permissionIds: 'user.create' }
 */
export function getFeaturePointPermission(
  code: string,
  featurePointPermissions?: FeaturePointPermissionMap,
): FeaturePointPermissionConfig | undefined {
  if (
    !featurePointPermissions
    || !Object.prototype.hasOwnProperty.call(featurePointPermissions, code)
  ) {
    return undefined;
  }

  // 直接返回映射的权限配置
  return featurePointPermissions[code];
}

/**
 * 获取用户有权限访问的第一个路由
 *
 * @param routePaths 路由路径优先级列表
 * @param config 全局配置对象
 * @param options 可选配置
 * @returns 第一个有权限的路由路径，如果都没权限则返回 fallback
 *
 * @example
 * const redirectPath = getFirstAccessibleRoute(
 *   ['/admin/application/list', '/admin/role/list', '/admin/user/list'],
 *   config,
 *   { basePath: '/admin', fallback: '/403' }
 * );
 * // 返回: 'application/list' (相对路径)
 */
export function getFirstAccessibleRoute(
  routePaths: string[],
  config: EzAntdConfig,
  options?: {
    /** 基础路径，用于提取相对路径 */
    basePath?: string;
    /** 如果都没权限，返回的默认路径 */
    fallback?: string;
  },
): string {
  const { basePath = '', fallback = '/403' } = options || {};

  // 遍历路由优先级列表
  for (const routePath of routePaths) {
    // 使用统一的权限判断函数
    if (hasRoutePermission(routePath, config)) {
      // 如果指定了 basePath，提取相对路径
      if (basePath && routePath.startsWith(basePath)) {
        return routePath.replace(`${basePath}/`, '');
      }
      return routePath;
    }
  }

  // 如果都没权限，返回 fallback
  return fallback;
}

/**
 * 判断用户是否有权限展示某个功能点
 *
 * @param code 功能点编码
 * @param config 全局配置对象
 * @returns 是否有权限展示该功能点
 */
export function hasFeaturePointPermission(
  code: string,
  config: EzAntdConfig,
): boolean {
  return evaluateAccess({ type: 'featurePoint', code }, config).allowed;
}

/**
 * 判断用户是否有权限访问某个路由
 *
 * @param path 路由路径
 * @param config 全局配置对象
 * @returns 是否有权限访问该路由
 */
export function hasRoutePermission(
  path: string,
  config: EzAntdConfig,
): boolean {
  return evaluateAccess({ type: 'route', path }, config).allowed;
}

/**
 * 认证与权限校验参数接口
 *
 * @deprecated 请迁移至功能点权限方案（evaluateAccess / hasFeaturePointPermission / useAccess）
 */
export interface AuthPermissionOptions {
  /** 需要验证的权限，支持单个权限或权限数组 */
  permission?: string | string[];
  /** 需要验证的角色，支持单个角色或角色数组 */
  role?: string | string[];
  /** 是否需要验证登录状态，默认为 true */
  requireAuth?: boolean;
}

/**
 * 判断用户是否满足登录态、权限与角色要求
 * 校验逻辑与 Auth 组件保持一致
 *
 * @deprecated 请迁移至功能点权限方案（evaluateAccess / hasFeaturePointPermission / useAccess）
 * @param options 权限与角色校验参数
 * @param config 全局配置对象
 * @returns 是否通过校验
 */
export function hasAuthPermission(
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- 保留旧版权限评估兼容签名
  options: AuthPermissionOptions,
  config: EzAntdConfig,
): boolean {
  return evaluateAccess({ type: 'auth', ...options }, config).allowed;
}
