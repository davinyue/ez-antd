import type {
  FeaturePointPermissionMap,
  Request,
  RoutePermissionMap,
} from '../ConfigProvider/types';

/**
 * 系统前端路由条目数据结构
 */
export interface SysRouteItem {
  /** 路由唯一标识 */
  id: string;
  /** 所属应用系统标识 */
  appSystemId: string;
  /** 路由路径 */
  path: string;
  /** 路由名称 */
  name: string;
  /** 是否需要登录认证 */
  requiresAuthentication: boolean;
  /** 关联权限 ID 列表 */
  permissionIds?: string[];
}

/**
 * 系统功能点条目数据结构
 */
export interface SysFeaturePointItem {
  /** 功能点唯一标识 */
  id: string;
  /** 所属应用系统标识 */
  appSystemId: string;
  /** 所属路由标识 */
  routeId: string;
  /** 功能点编码 */
  code: string;
  /** 功能点名称 */
  name: string;
  /** 排序号 */
  sortNo: number;
  /** 是否需要登录认证 */
  requiresAuthentication: boolean;
  /** 关联权限 ID 列表 */
  permissionIds?: string[];
}

/**
 * 权限下拉选项条目
 */
export interface PermissionOptionItem {
  /** 权限唯一标识 */
  id: string;
  /** 权限名称 */
  name: string;
  /** 权限编码 */
  code: string;
}

/**
 * 角色选项条目
 */
export interface RoleOptionItem {
  /** 角色唯一标识 */
  id: string;
  /** 角色名称 */
  name: string;
  /** 角色编码 */
  code?: string;
  /** 所属应用系统名称 */
  appSystemName?: string;
}

/**
 * 当前用户的功能点巡检能力与操作权限声明
 */
export interface FeaturePointInspectCapabilities {
  /** 巡检能力总开关（默认 true，显式为 false 时禁用） */
  enabled?: boolean;
  /** 当前应用系统标识 */
  appSystemId?: string;
  /** 是否允许开启巡检查看/审计 */
  canInspect: boolean;
  /** 是否允许新建功能点 */
  canCreate: boolean;
  /** 是否允许编辑功能点 */
  canEdit: boolean;
  /** 是否允许删除功能点 */
  canDelete: boolean;
  /** 是否允许在配置抽屉内联新建权限 */
  canCreatePermission?: boolean;
  /** 是否允许新建前端路由 */
  canCreateRoute?: boolean;
  /** 是否允许编辑前端路由 */
  canEditRoute?: boolean;
  /** 是否允许删除前端路由 */
  canDeleteRoute?: boolean;
}

/**
 * 功能点巡检目录载荷（路由、功能点、权限选项与角色列表）
 */
export interface FeaturePointInspectCatalog {
  /** 当前应用系统标识 */
  appSystemId?: string;
  /** 系统前端路由列表 */
  routes: SysRouteItem[];
  /** 系统功能点列表 */
  featurePoints: SysFeaturePointItem[];
  /** 权限下拉选项列表 */
  permissionOptions: PermissionOptionItem[];
  /** 可用于视角预览的角色列表 */
  roles: RoleOptionItem[];
}

/**
 * 新增功能点请求载荷
 */
export interface SaveFeaturePointPayload {
  /** 所属前端路由 ID */
  routeId: string;
  /** 功能点编码 */
  code: string;
  /** 功能点名称 */
  name: string;
  /** 排序号 */
  sortNo: number;
  /** 是否需要登录认证 */
  requiresAuthentication: boolean;
  /** 关联权限 ID 列表 */
  permissionIds?: string[];
}

/**
 * 更新功能点请求载荷
 */
export interface UpdateFeaturePointPayload {
  /** 功能点 ID */
  id: string;
  /** 功能点编码 */
  code: string;
  /** 功能点名称 */
  name: string;
  /** 排序号 */
  sortNo: number;
  /** 是否需要登录认证 */
  requiresAuthentication: boolean;
  /** 关联权限 ID 列表 */
  permissionIds?: string[];
}

/**
 * 内联新建权限请求载荷
 */
export interface CreatePermissionPayload {
  /** 权限编码 */
  code: string;
  /** 权限名称 */
  name: string;
  /** 权限说明（可选） */
  describe?: string;
}

/**
 * 功能点变更（保存/更新/删除）返回结果
 */
export interface FeaturePointInspectMutationResult {
  /** 操作是否成功 */
  success: boolean;
  /** 新建或更新后的功能点 ID */
  id?: string;
  /** 同步后的最新功能点列表 */
  featurePoints?: SysFeaturePointItem[];
  /** 同步后的最新功能点权限映射表 */
  permissionMap?: FeaturePointPermissionMap;
}

/**
 * 新增前端路由请求载荷
 */
export interface SaveRoutePayload {
  /** 路由路径 */
  path: string;
  /** 路由名称 */
  name: string;
  /** 是否需要登录认证 */
  requiresAuthentication: boolean;
  /** 关联权限 ID 列表 */
  permissionIds?: string[];
}

/**
 * 更新前端路由请求载荷
 */
export interface UpdateRoutePayload {
  /** 路由 ID */
  id: string;
  /** 路由路径 */
  path: string;
  /** 路由名称 */
  name: string;
  /** 是否需要登录认证 */
  requiresAuthentication: boolean;
  /** 关联权限 ID 列表 */
  permissionIds?: string[];
}

/**
 * 前端路由变更（保存/更新/删除）返回结果
 */
export interface RouteInspectMutationResult {
  /** 操作是否成功 */
  success: boolean;
  /** 新建或更新后的路由 ID */
  id?: string;
  /** 同步后的最新路由列表 */
  routes?: SysRouteItem[];
  /** 同步后的最新路由权限映射表 */
  routePermissionMap?: RoutePermissionMap;
  /** 同步后的最新功能点列表（如删除路由级联清理后） */
  featurePoints?: SysFeaturePointItem[];
  /** 同步后的最新功能点权限映射表 */
  permissionMap?: FeaturePointPermissionMap;
}

/**
 * 功能点巡检器后台通信适配器接口
 */
export interface FeaturePointInspectorAdapter {
  /** 查询当前用户巡检与配置能力 */
  getCapabilities: () => Promise<FeaturePointInspectCapabilities>;
  /** 加载路由、功能点、权限选项与角色目录 */
  loadCatalog: () => Promise<FeaturePointInspectCatalog>;
  /** 按关键词远程检索角色列表（可选） */
  searchRoles?: (keyword: string) => Promise<RoleOptionItem[]>;
  /** 查询指定角色拥有的权限标识列表 */
  loadRolePermissions: (roleId: string) => Promise<string[]>;
  /** 查询指定功能点可访问的角色列表 */
  loadAccessibleRoles: (featurePointId: string) => Promise<RoleOptionItem[]>;
  /** 新建功能点并同步返回最新权限映射 */
  saveFeaturePoint: (
    payload: SaveFeaturePointPayload,
  ) => Promise<FeaturePointInspectMutationResult>;
  /** 更新功能点并同步返回最新权限映射 */
  updateFeaturePoint: (
    payload: UpdateFeaturePointPayload,
  ) => Promise<FeaturePointInspectMutationResult>;
  /** 删除功能点并同步返回最新权限映射 */
  deleteFeaturePoint: (id: string) => Promise<FeaturePointInspectMutationResult>;
  /** 内联新建权限并返回新建后的权限选项（可选） */
  createPermission?: (
    payload: CreatePermissionPayload,
  ) => Promise<PermissionOptionItem | null>;
  /** 查询指定前端路由可访问的角色列表（可选） */
  loadRouteAccessibleRoles?: (routeId: string) => Promise<RoleOptionItem[]>;
  /** 新增前端路由并同步返回最新路由权限映射（可选） */
  saveRoute?: (payload: SaveRoutePayload) => Promise<RouteInspectMutationResult>;
  /** 更新前端路由并同步返回最新路由权限映射（可选） */
  updateRoute?: (payload: UpdateRoutePayload) => Promise<RouteInspectMutationResult>;
  /** 删除前端路由并同步返回最新路由与功能点映射（可选） */
  deleteRoute?: (id: string) => Promise<RouteInspectMutationResult>;
}

/**
 * 默认 `easy-auth-client` 巡检适配器构造配置项
 */
export interface EasyAuthClientInspectorAdapterOptions {
  /** HTTP 请求实例（来自 ConfigProvider.request） */
  request: Request;
  /** 判断接口业务响应是否成功的回调 */
  responseIsSuccess?: (res: any) => boolean;
  /** 巡检接口基础路径，默认 '/featurePointInspect' */
  basePath?: string;
}

/**
 * 通用功能点巡检标注器组件属性接口
 */
export interface FeaturePointInspectorProps {
  /** 自定义巡检后台适配器；未传时基于 useConfig().request 使用默认 auth-client 适配器 */
  adapter?: FeaturePointInspectorAdapter;
  /** 默认 auth-client 适配器接口前缀，默认 '/featurePointInspect' */
  apiBasePath?: string;
  /** 可选同步传入巡检能力；未传时挂载及登录态变更后自动调用 adapter.getCapabilities() */
  capabilities?: FeaturePointInspectCapabilities | null;
  /** 当外层门户宿主（postMessage）建立控制连接时自动隐藏本地浮球和工具条，默认 true */
  hideWhenHostConnected?: boolean;
  /** 收起态悬浮按钮拖拽位置 localStorage 存储键，默认 'ez_react_antd_fp_inspector_trigger_pos' */
  storageKey?: string;
  /** 保存/更新/删除/刷新成功后回调，供业务端同步 session 缓存 */
  onPermissionsSynced?: (
    permissionMap: FeaturePointPermissionMap,
    featurePoints: SysFeaturePointItem[],
  ) => void;
  /** 刷新目录后同步路由权限缓存回调 */
  onRoutesSynced?: (
    routePermissionMap: RoutePermissionMap,
    routes: SysRouteItem[],
  ) => void;
}
