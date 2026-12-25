import React from 'react';
import { evaluateAccess, useConfig } from '../ConfigProvider';

/**
 * 权限控制组件属性接口
 *
 * @deprecated 请改用 FeaturePoint 组件进行基于功能点编码的权限控制
 */
export interface AuthProps {
  /** 需要验证的权限,支持单个权限或权限数组 */
  permission?: string | string[];
  /** 需要验证的角色,支持单个角色或角色数组 */
  role?: string | string[];
  /** 是否需要验证登录状态,默认为 true */
  requireAuth?: boolean;
  /** 子组件 */
  children?: React.ReactNode;
}

/**
 * 权限控制组件
 * 用于根据用户的登录状态、权限和角色来控制子组件的显示
 *
 * @deprecated 请改用 FeaturePoint 组件进行基于功能点编码的权限控制
 */
// eslint-disable-next-line @typescript-eslint/no-deprecated -- 保留旧版 Auth 组件对外接口兼容
const Auth: React.FC<AuthProps> = ({
  permission,
  role,
  requireAuth = true,
  children,
}) => {
  const config = useConfig();

  // 使用统一的认证与权限判断函数
  if (!evaluateAccess({ type: 'auth', permission, role, requireAuth }, config).allowed) {
    return null;
  }

  // 所有验证通过,显示子组件
  return <>{children}</>;
};

// eslint-disable-next-line @typescript-eslint/no-deprecated -- 保留旧版 Auth 组件默认导出兼容
export default Auth;
