import { useMemo } from 'react';
import { useConfig } from './ConfigProvider';
import {
  checkAccess,
  evaluateAccess,
  type AccessEvaluationResult,
  type AccessTarget,
  type AuthPermissionOptions,
} from './utils';

/**
 * useAccess Hook 返回值接口
 */
export interface UseAccessResult {
  /** 统一访问控制评估方法，返回结构化结果 */
  evaluate: (target: AccessTarget) => AccessEvaluationResult;
  /** 统一访问控制布尔判断方法 */
  check: (target: AccessTarget) => boolean;
  /** 判断是否拥有指定功能点权限 */
  canFeaturePoint: (code: string) => boolean;
  /** 判断是否拥有指定路由访问权限 */
  canRoute: (path: string) => boolean;
  /**
   * 兼容旧版权限与角色校验方法
   * @deprecated 请改用 canFeaturePoint 进行基于功能点编码的权限校验
   */
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- 内部保留旧版 Auth 鉴权接口兼容
  canAuth: (options: AuthPermissionOptions) => boolean;
}

/**
 * 统一访问控制 Hook
 * 返回引用稳定的方法集合，并在每次调用时动态读取最新 ConfigProvider 配置，避免外部权限仓库变更时出现过期闭包
 *
 * @returns 访问控制评估与快捷判断方法集合
 */
export function useAccess(): UseAccessResult {
  const config = useConfig();

  return useMemo<UseAccessResult>(
    () => ({
      evaluate: (target: AccessTarget) => evaluateAccess(target, config),
      check: (target: AccessTarget) => checkAccess(target, config),
      canFeaturePoint: (code: string) =>
        evaluateAccess({ type: 'featurePoint', code }, config).allowed,
      canRoute: (path: string) =>
        evaluateAccess({ type: 'route', path }, config).allowed,
      // eslint-disable-next-line @typescript-eslint/no-deprecated -- 内部兼容旧版 Auth 鉴权方法
      canAuth: (options: AuthPermissionOptions) =>
        evaluateAccess({ type: 'auth', ...options }, config).allowed,
    }),
    [config],
  );
}
