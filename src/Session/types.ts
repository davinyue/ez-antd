import type {
  FeaturePointPermissionMap,
  RoutePermissionMap,
} from '../ConfigProvider/types';

/**
 * 第三方平台绑定信息结构
 */
export interface EzThirdPlatformBind {
  id: string;
  platform: string;
  clientId: string;
  nick?: string;
  openId: string;
  unionId?: string;
}

/**
 * 跨同域系统共享的用户基础档案字段
 */
export interface EzSharedUserProfile {
  /** 用户 ID */
  userId?: string;
  /** 用户名 / 账号 */
  userName?: string;
  /** 昵称 */
  nick?: string;
  /** 头像地址或文件 ID */
  avatar?: string;
  /** 邮箱 */
  email?: string;
  /** 手机号 */
  phone?: string;
  /** 性别代码 */
  sex?: string;
  /** 性别名称 */
  sexName?: string;
  /** 是否游客 */
  isTourist?: boolean;
  /** 登录方式 */
  loginType?: string;
  /** 是否已设置密码 */
  hasPassword?: boolean;
  /** 第三方平台绑定列表 */
  thirdPlatformBinds?: EzThirdPlatformBind[];
}

/**
 * 通用前端会话用户信息结构（合并共享基础档案与当前应用专属授权上下文）
 */
export interface EzSessionUserInfo extends EzSharedUserProfile {
  /** 应用级 Open ID */
  openId?: string;
  /** 跨应用 Union ID */
  unionId?: string;
  /** 当前应用下的用户权限编码列表 */
  permissions?: string[];
  /** 当前应用下的用户角色编码列表 */
  roles?: string[];
  /** 当前生效的用户访问令牌（Cookie 优先） */
  userToken?: string;
  /** 令牌过期时间（毫秒时间戳） */
  userTokenExpiresIn?: number;
  /** 当前应用系统名称 */
  appSystemName?: string;
  /** 当前应用系统图标 */
  appSystemIcon?: string;
  /** OAuth2 授权提示信息 */
  oauth2Tips?: string[];
}

/**
 * 清理会话时的细粒度控制参数
 */
export interface RemoveEzUserInfoOptions {
  /** 是否一并清理共享用户档案与令牌 Cookie，默认 true */
  clearShared?: boolean;
  /**
   * 触发清理时的原请求令牌（例如收到 1203 时的请求令牌）。
   * 若当前 Cookie 已被其他页签更新为新令牌，则仅清本应用前缀缓存，不误删新会话的 Cookie 与共享档案。
   */
  expectedToken?: string | null;
}

/**
 * 会话变更事件类型
 */
export type EzSessionChangeReason =
  | 'profile-updated'
  | 'authz-updated'
  | 'logout'
  | 'external-sync';

/**
 * 会话变更订阅回调载荷
 */
export interface EzSessionChangeEvent<TUser extends EzSessionUserInfo = EzSessionUserInfo> {
  /** 触发原因 */
  reason: EzSessionChangeReason;
  /** 是否来自同域其他标签页的 storage 事件 */
  external: boolean;
  /** 变更后的当前用户信息快照 */
  userInfo: TUser | null;
}

/**
 * 创建统一前端会话管理器的配置项
 */
export interface CreateEzSessionManagerOptions {
  /**
   * 当前应用专属的存储前缀（例如 `'ez_auth_'`、`'efpp_'`）。
   * 支持传函数以在运行时或测试环境中动态读取 `SysConfig.storagePrefix`。
   */
  storagePrefix: string | (() => string);
  /** 跨同域系统共享的用户基础档案存储键，默认 `'ez-react-antd:shared-user-profile'` */
  sharedProfileKey?: string;
  /** 令牌 Cookie 名称，默认 `'x-auth-token'` */
  tokenCookieName?: string;
  /** 令牌 Cookie 路径，默认 `'/'` */
  cookiePath?: string;
  /** 令牌 Cookie 域名，默认空字符串（当前域） */
  cookieDomain?: string;
  /** 会话、权限、路由与功能点缓存有效期（毫秒），默认 5 分钟 */
  cacheExpiresMs?: number;
}

/**
 * 统一前端会话管理器接口（向后兼容既有 session.ts 全部方法）
 */
export interface EzSessionManager<TUser extends EzSessionUserInfo = EzSessionUserInfo> {
  /** 获取合并后的当前用户信息（共享基础档案 + 本应用授权数据 + 唯一令牌真相源） */
  getUserInfo: () => TUser | null;
  /** 获取当前共享用户基础档案（不含本应用权限/角色） */
  getSharedUserProfile: () => EzSharedUserProfile | null;
  /** 获取当前生效的用户访问令牌（优先读取 x-auth-token Cookie，缺失时回退应用会话令牌） */
  getUserToken: () => string | null;
  /** 写入令牌 Cookie（正确按秒设置过期时间；无过期时间时写入浏览器会话级 Cookie） */
  setTokenCookie: (token: string, expiresAtMs?: number | null) => void;
  /** 删除令牌 Cookie */
  removeTokenCookie: () => void;
  /** 写入用户信息（自动拆分为共享基础档案层与应用隔离层） */
  setUserInfo: (userInfo: TUser) => void;
  /** 清理会话信息（仅清当前业务前缀缓存，绝不调用 localStorage.clear()） */
  removeUserInfo: (options?: RemoveEzUserInfoOptions) => void;
  /** 判断用户是否已登录 */
  isAuthenticated: () => boolean;
  /** 判断用户信息缓存是否在有效期内且与当前令牌指纹一致 */
  hasValidUserInfoCache: () => boolean;
  /** 判断本应用权限与角色缓存是否在有效期内且与当前令牌指纹一致 */
  hasValidPermissionAndRoleCache: () => boolean;
  /** 写入本应用权限与角色缓存（仅写应用隔离层，不影响其他同域系统） */
  setPermissionAndRoleCache: (permissions: string[], roles: string[]) => void;
  /** 判断是否拥有指定权限（数组采用 AND 逻辑，与既有约定一致） */
  hasPermission: (permission: string | string[] | undefined | null) => boolean;
  /** 判断是否拥有指定角色（数组采用 AND 逻辑，与既有约定一致） */
  hasRole: (role: string | string[] | undefined | null) => boolean;
  /** 获取当前应用路由权限映射 */
  getRoutePermissions: () => RoutePermissionMap;
  /** 设置当前应用路由权限映射 */
  setRoutePermissions: (routePermissions: RoutePermissionMap) => void;
  /** 判断当前应用路由权限缓存是否有效 */
  hasValidRoutePermissionsCache: () => boolean;
  /** 移除当前应用路由权限缓存 */
  removeRoutePermissions: () => void;
  /** 获取当前应用功能点权限映射 */
  getFeaturePointPermissions: () => FeaturePointPermissionMap;
  /** 判断是否拥有指定功能点访问权限（未配置或无权限要求时默认放行，多权限为 OR 逻辑） */
  hasFeaturePointPermission: (featurePointCode: string) => boolean;
  /** 设置当前应用功能点权限映射 */
  setFeaturePointPermissions: (featurePointPermissions: FeaturePointPermissionMap) => void;
  /** 判断当前应用功能点权限缓存是否有效 */
  hasValidFeaturePointPermissionsCache: () => boolean;
  /** 移除当前应用功能点权限缓存 */
  removeFeaturePointPermissions: () => void;
  /** 订阅本页签与同域跨标签页的会话/档案变更事件，返回取消订阅函数 */
  subscribe: (listener: (event: EzSessionChangeEvent<TUser>) => void) => () => void;
}
