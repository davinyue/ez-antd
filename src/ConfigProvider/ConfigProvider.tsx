import React, { createContext, useContext, useState, useCallback } from 'react';
import { FeaturePointInspectProvider } from '../FeaturePointInspect/FeaturePointInspectContext';
import type { EzAntdConfig } from './types';
import { defaultConfig } from './defaults';

/** 全局配置 Context */
export const ConfigContext = createContext<EzAntdConfig>(defaultConfig);

/** 更新配置的方法类型 */
export type UpdateConfigFunction = (newConfig: Partial<EzAntdConfig>) => void;

/** 配置更新 Context */
const UpdateConfigContext = createContext<UpdateConfigFunction>(() => {
  console.warn('UpdateConfigContext not initialized');
});

/**
 * 获取全局配置的 Hook
 * @returns 全局配置对象
 * @example
 * const { request, responseIsSuccess } = useConfig();
 */
export const useConfig = () => useContext(ConfigContext);

/**
 * 获取更新配置方法的 Hook
 * @returns 更新配置的函数
 * @example
 * const updateConfig = useUpdateConfig();
 * updateConfig({ buttonPermissions: {...} });
 */
export const useUpdateConfig = () => useContext(UpdateConfigContext);

/**
 * 全局配置提供者组件
 * 用于为整个应用提供全局配置，支持动态更新配置与功能点巡检探针集成
 */
export const ConfigProvider: React.FC<{
  /** 子组件 */
  children: React.ReactNode;
  /** 初始配置对象 */
  value: EzAntdConfig;
}> = ({ children, value }) => {
  // 使用 state 管理配置，支持动态更新
  const [config, setConfig] = useState<EzAntdConfig>(() => ({
    ...defaultConfig,
    ...value,
  }));

  // 更新配置的方法
  const updateConfig = useCallback((newConfig: Partial<EzAntdConfig>) => {
    setConfig((prevConfig) => ({
      ...prevConfig,
      ...newConfig,
    }));
  }, []);

  return (
    <UpdateConfigContext.Provider value={updateConfig}>
      <FeaturePointInspectProvider config={config}>
        {(effectiveConfig) => (
          <ConfigContext.Provider value={effectiveConfig}>
            {children}
          </ConfigContext.Provider>
        )}
      </FeaturePointInspectProvider>
    </UpdateConfigContext.Provider>
  );
};
