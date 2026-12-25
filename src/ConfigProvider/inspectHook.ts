import type { EzAntdConfig } from './types';

/**
 * 挂在有效配置对象上的内部巡检追踪 Symbol，不参与枚举且不暴露到公开 API
 */
export const EZ_CONFIG_INSPECT_HOOK = Symbol('ez-react-antd:config-inspect-hook');

/**
 * 内部探针追踪回调接口
 */
export interface EzConfigInspectHook {
  /** 记录命令式功能点检查 */
  recordImperative: (code: string) => void;
  /** 巡检角色预览激活时保留的原始真实配置，供路由守卫 HOC 避免因预览低权限角色被误跳至 /403 或 /login */
  rawConfig?: EzAntdConfig;
}

type EzAntdConfigWithHook = EzAntdConfig & {
  [EZ_CONFIG_INSPECT_HOOK]?: EzConfigInspectHook;
};

/**
 * 从配置对象中读取内部巡检追踪回调
 *
 * @param config 配置对象
 * @returns 巡检追踪回调或 undefined
 */
export function getConfigInspectHook(
  config: EzAntdConfig | undefined,
): EzConfigInspectHook | undefined {
  if (!config) {
    return undefined;
  }
  return (config as EzAntdConfigWithHook)[EZ_CONFIG_INSPECT_HOOK];
}
