import React from 'react';
import {
  Navigate,
  useLocation,
} from 'react-router';
import { evaluateAccess, useConfig } from '../ConfigProvider';
import { getConfigInspectHook } from '../ConfigProvider/inspectHook';

/**
 * withRouteAuth HOC
 * 为路由组件添加基于路径的鉴权功能
 * 自动从 ConfigProvider 的 getRoutePermissions 配置中查询当前路由所需权限
 *
 * 权限验证规则：
 * - 未配置 - 默认需要登录但不需要权限
 * - requiresAuthentication: false - 公开访问，不需要登录
 * - requiresAuthentication: true + permissionIds: undefined / [] - 需要登录，不需要权限
 * - requiresAuthentication: true + permissionIds: string/array - 需要登录且需要权限
 *
 * @param SourceComponent - 要包装的组件
 * @returns 包装后的组件，会自动根据路由路径进行权限验证
 */
export default function withRouteAuth<P extends object = object>(
  SourceComponent: React.ComponentType<P> | React.LazyExoticComponent<React.ComponentType<P>>,
): React.ComponentType<P> {
  return function WithRouteAuthComponent(props: P) {
    const location = useLocation();
    const config = useConfig();
    const routeAuthConfig = getConfigInspectHook(config)?.rawConfig || config;

    const loginPath = routeAuthConfig.loginPath || '/login';
    const forbiddenPath = routeAuthConfig.forbiddenPath || '/403';

    const evaluation = evaluateAccess(
      { type: 'route', path: location.pathname },
      routeAuthConfig,
    );

    if (!evaluation.allowed) {
      if (evaluation.reason === 'unauthenticated') {
        const reqUrl = encodeURIComponent(location.pathname + location.search);
        return <Navigate to={`${loginPath}?req_url=${reqUrl}`} />;
      }
      return <Navigate to={forbiddenPath} />;
    }

    const Component = SourceComponent as React.ComponentType<any>;
    return <Component {...props} />;
  };
}
