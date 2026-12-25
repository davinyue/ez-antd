import React from 'react';
import {
  Navigate,
  useLocation,
} from 'react-router';
import { evaluateAccess, useConfig } from '../ConfigProvider';
import { getConfigInspectHook } from '../ConfigProvider/inspectHook';

/**
 * withAuth HOC 新增的属性
 *
 * @deprecated 请改用 withRouteAuth 基于路由配置进行鉴权
 */
export interface WithAuthProps {
  /** 权限码，支持单个或多个（满足任一即可） */
  permission?: string | string[];
  /** 角色，支持单个或多个（满足任一即可） */
  role?: string | string[];
}

/**
 * withAuth HOC
 * 为组件添加鉴权功能，自动检查用户登录状态、权限和角色
 *
 * @deprecated 请改用 withRouteAuth 基于路由配置进行鉴权
 * @param SourceComponent - 要包装的组件
 * @returns 包装后的组件，会新增 permission 和 role 两个可选属性
 */
export default function withAuth<P extends object = object>(
  SourceComponent: React.ComponentType<P> | React.LazyExoticComponent<React.ComponentType<P>>,
// eslint-disable-next-line @typescript-eslint/no-deprecated -- 保留旧版 WithAuthProps 兼容签名
): React.ComponentType<P & WithAuthProps> {
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- 保留旧版 WithAuthProps 兼容组件类型
  return function WithAuthComponent(props: P & WithAuthProps) {
    const location = useLocation();
    const config = useConfig();
    const routeAuthConfig = getConfigInspectHook(config)?.rawConfig || config;

    const evaluation = evaluateAccess(
      {
        type: 'auth',
        permission: props.permission,
        role: props.role,
        requireAuth: true,
      },
      routeAuthConfig,
    );

    const loginPath = routeAuthConfig.loginPath || '/login';
    const forbiddenPath = routeAuthConfig.forbiddenPath || '/403';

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
