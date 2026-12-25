import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useUpdateConfig } from 'ez-react-antd';
import {
  ALL_DEMO_PERMISSIONS,
  DEMO_AVATARS,
  DEMO_FEATURE_POINT_PERMISSIONS,
  DEMO_ROUTE_PERMISSIONS,
} from '../mock/datasets';

export type RolePresetKey = 'admin' | 'editor' | 'viewer' | 'guest';

export interface LayoutDemoSettings {
  appName: string;
  userName: string;
  avatar: string;
  showHeaderExtra: boolean;
  showCustomUserMenu: boolean;
  showPermissionMenu: boolean;
}

export interface AuthDemoState {
  isAuthenticated: boolean;
  permissions: string[];
  roles: string[];
}

export interface ExampleDemoContextValue {
  auth: AuthDemoState;
  setIsAuthenticated: (value: boolean) => void;
  setPermissions: (permissions: string[]) => void;
  setRoles: (roles: string[]) => void;
  applyRolePreset: (preset: RolePresetKey) => void;
  layoutSettings: LayoutDemoSettings;
  updateLayoutSettings: (patch: Partial<LayoutDemoSettings>) => void;
}

const DEFAULT_AUTH_STATE: AuthDemoState = {
  isAuthenticated: true,
  permissions: [...ALL_DEMO_PERMISSIONS],
  roles: ['admin', 'editor'],
};

const DEFAULT_LAYOUT_SETTINGS: LayoutDemoSettings = {
  appName: 'Ez-React-Antd',
  userName: '张明轩',
  avatar: DEMO_AVATARS.admin,
  showHeaderExtra: true,
  showCustomUserMenu: true,
  showPermissionMenu: true,
};

const ExampleDemoContext = createContext<ExampleDemoContextValue | null>(null);

export function createPermissionMatchers(authState: AuthDemoState) {
  return {
    isAuthenticated: () => authState.isAuthenticated,
    hasPermission: (permission: string | string[] | undefined | null) => {
      if (!permission) return true;
      if (Array.isArray(permission)) {
        return permission.some((item) => authState.permissions.includes(item));
      }
      return authState.permissions.includes(permission);
    },
    hasRole: (role: string | string[] | undefined | null) => {
      if (!role) return true;
      if (Array.isArray(role)) {
        return role.some((item) => authState.roles.includes(item));
      }
      return authState.roles.includes(role);
    },
    getRoutePermissions: () => DEMO_ROUTE_PERMISSIONS,
    getFeaturePointPermissions: () => DEMO_FEATURE_POINT_PERMISSIONS,
  };
}

export const INITIAL_AUTH_STATE = DEFAULT_AUTH_STATE;

/**
 * 示例应用全局演示状态提供者
 * 负责同步权限模拟状态到 ez-react-antd ConfigProvider，并管理 AppLayout 演示配置
 */
export const ExampleDemoProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const updateConfig = useUpdateConfig();
  const [auth, setAuth] = useState<AuthDemoState>(DEFAULT_AUTH_STATE);
  const [layoutSettings, setLayoutSettings] = useState<LayoutDemoSettings>(DEFAULT_LAYOUT_SETTINGS);

  const syncAuthState = useCallback(
    (nextAuth: AuthDemoState) => {
      setAuth(nextAuth);
      updateConfig(createPermissionMatchers(nextAuth));
    },
    [updateConfig]
  );

  const setIsAuthenticated = useCallback(
    (value: boolean) => {
      syncAuthState({
        ...auth,
        isAuthenticated: value,
      });
    },
    [auth, syncAuthState]
  );

  const setPermissions = useCallback(
    (permissions: string[]) => {
      syncAuthState({
        ...auth,
        permissions,
      });
    },
    [auth, syncAuthState]
  );

  const setRoles = useCallback(
    (roles: string[]) => {
      syncAuthState({
        ...auth,
        roles,
      });
    },
    [auth, syncAuthState]
  );

  const applyRolePreset = useCallback(
    (preset: RolePresetKey) => {
      if (preset === 'admin') {
        syncAuthState({
          isAuthenticated: true,
          permissions: [...ALL_DEMO_PERMISSIONS],
          roles: ['admin', 'editor'],
        });
        return;
      }
      if (preset === 'editor') {
        syncAuthState({
          isAuthenticated: true,
          permissions: ['user:view', 'user:create', 'user:edit', 'org:add', 'org:edit'],
          roles: ['editor'],
        });
        return;
      }
      if (preset === 'viewer') {
        syncAuthState({
          isAuthenticated: true,
          permissions: ['user:view'],
          roles: ['viewer'],
        });
        return;
      }
      syncAuthState({
        isAuthenticated: false,
        permissions: [],
        roles: [],
      });
    },
    [syncAuthState]
  );

  const updateLayoutSettings = useCallback((patch: Partial<LayoutDemoSettings>) => {
    setLayoutSettings((prev) => ({
      ...prev,
      ...patch,
    }));
  }, []);

  const contextValue = useMemo<ExampleDemoContextValue>(
    () => ({
      auth,
      setIsAuthenticated,
      setPermissions,
      setRoles,
      applyRolePreset,
      layoutSettings,
      updateLayoutSettings,
    }),
    [
      auth,
      setIsAuthenticated,
      setPermissions,
      setRoles,
      applyRolePreset,
      layoutSettings,
      updateLayoutSettings,
    ]
  );

  return (
    <ExampleDemoContext.Provider value={contextValue}>
      {children}
    </ExampleDemoContext.Provider>
  );
};

export function useExampleDemo(): ExampleDemoContextValue {
  const ctx = useContext(ExampleDemoContext);
  if (!ctx) {
    throw new Error('useExampleDemo must be used within ExampleDemoProvider');
  }
  return ctx;
}
