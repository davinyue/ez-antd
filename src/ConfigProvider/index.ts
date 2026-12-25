// 导出类型
export type {
  RequestConfig,
  RequestParam,
  AxiosResponse,
  Request,
  EzAntdConfig,
  RoutePermissionConfig,
  FeaturePointPermissionConfig,
  RoutePermissionMap,
  FeaturePointPermissionMap,
} from './types';

// 导出默认配置
export { defaultConfig } from './defaults';

// 导出组件、Context 和 Hook
export {
  ConfigProvider,
  ConfigContext,
  useConfig,
  useUpdateConfig,
  type UpdateConfigFunction,
} from './ConfigProvider';

export { useAccess, type UseAccessResult } from './useAccess';

// 导出工具函数
export {
  evaluateAccess,
  checkAccess,
  normalizeAuthValues,
  getRoutePermission,
  getFeaturePointPermission,
  getFirstAccessibleRoute,
  hasFeaturePointPermission,
  hasRoutePermission,
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- 保留旧版 Auth 鉴权工具函数的向后兼容导出
  hasAuthPermission,
  type AccessTarget,
  type AccessEvaluationReason,
  type AccessEvaluationResult,
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- 保留旧版 Auth 鉴权参数类型的向后兼容导出
  type AuthPermissionOptions,
} from './utils';

export {
  normalizeRoutePath,
  stripTrailingSlash,
  compareRouteMatchScore,
  matchRoutePathScore,
  isExactOrParamRouteMatch,
  validateRoutePathInput,
  suggestGeneralizedRoutePaths,
  type RoutePathMatchScore,
  type GeneralizedRoutePathSuggestion,
} from './routePathMatch';
