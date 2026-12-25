import { evaluateAccess } from '../../ConfigProvider';
import { PORTAL_LAYOUT_CONSTANTS } from '../constants';
import type {
  PortalMenuItem,
  PortalMenuOpenType,
  PortalMenuPermissionChecker,
  PortalMenuType,
} from '../types';

/**
 * 门户菜单索引结构
 */
export interface PortalMenuIndex {
  /** 菜单 ID 到菜单对象的映射 */
  menuMap: Map<string, PortalMenuItem>;
  /** 菜单 ID 到直接父级菜单 ID 的映射 */
  parentMap: Map<string, string>;
  /** 菜单 ID 到顶级祖先菜单对象的映射 */
  topMenuMap: Map<string, PortalMenuItem>;
}

/**
 * 判断入参是否为菜单索引对象
 */
function isPortalMenuIndex(
  indexOrMap: PortalMenuIndex | Map<string, PortalMenuItem>
): indexOrMap is PortalMenuIndex {
  return 'menuMap' in indexOrMap;
}

/**
 * 构建菜单索引（包含节点映射、父级映射与顶级业务系统映射）
 *
 * @param menus 菜单树列表
 * @returns 菜单索引对象
 */
export function buildMenuIndex(menus: PortalMenuItem[]): PortalMenuIndex {
  const menuMap = new Map<string, PortalMenuItem>();
  const parentMap = new Map<string, string>();
  const topMenuMap = new Map<string, PortalMenuItem>();

  if (!menus || menus.length === 0) {
    return { menuMap, parentMap, topMenuMap };
  }

  const visit = (
    nodes: PortalMenuItem[],
    parentMenu?: PortalMenuItem,
    topMenu?: PortalMenuItem
  ) => {
    for (const menu of nodes) {
      if (!menu || !menu.id) {
        continue;
      }

      const resolvedParentId =
        parentMenu?.id
        ?? (menu.parentId && menu.parentId !== PORTAL_LAYOUT_CONSTANTS.TOP_MENU_PARENT_ID
          ? menu.parentId
          : undefined);

      const resolvedTopMenu = topMenu ?? menu;

      menuMap.set(menu.id, menu);
      if (resolvedParentId) {
        parentMap.set(menu.id, resolvedParentId);
      }
      topMenuMap.set(menu.id, resolvedTopMenu);

      if (menu.children && menu.children.length > 0) {
        visit(menu.children, menu, resolvedTopMenu);
      }
    }
  };

  visit(menus);

  // 兼容扁平传入且仅通过 parentId 关联父子关系的菜单结构
  for (const [menuId, menu] of menuMap.entries()) {
    if (!parentMap.has(menuId)) {
      continue;
    }
    const currentTop = topMenuMap.get(menuId);
    if (currentTop !== menu) {
      continue;
    }
    let cursorId: string | undefined = menuId;
    const visited = new Set<string>([menuId]);
    while (cursorId) {
      const nextParentId = parentMap.get(cursorId);
      if (!nextParentId || visited.has(nextParentId)) {
        break;
      }
      const parentNode = menuMap.get(nextParentId);
      if (!parentNode) {
        break;
      }
      visited.add(nextParentId);
      cursorId = nextParentId;
    }
    const resolvedRoot = menuMap.get(cursorId);
    if (resolvedRoot) {
      topMenuMap.set(menuId, resolvedRoot);
    }
  }

  return { menuMap, parentMap, topMenuMap };
}

/**
 * 构建菜单 ID 到菜单对象的映射表
 *
 * @param menus 菜单列表
 * @returns 菜单映射表
 */
export function buildMenuMap(menus: PortalMenuItem[]): Map<string, PortalMenuItem> {
  return buildMenuIndex(menus).menuMap;
}

/**
 * 根据菜单 ID 查找菜单项
 *
 * @param menuId 菜单 ID
 * @param menuMap 菜单映射表
 * @returns 菜单对象或 undefined
 */
export function findMenu(
  menuId: string,
  menuMap: Map<string, PortalMenuItem>
): PortalMenuItem | undefined {
  return menuMap.get(menuId);
}

/**
 * 查找指定菜单所属的顶级菜单（业务系统）
 *
 * @param menuId 菜单 ID
 * @param indexOrMap 菜单索引或映射表
 * @returns 顶级菜单对象或 undefined
 */
export function findTopMenu(
  menuId: string,
  indexOrMap: PortalMenuIndex | Map<string, PortalMenuItem>
): PortalMenuItem | undefined {
  if (isPortalMenuIndex(indexOrMap)) {
    return indexOrMap.topMenuMap.get(menuId);
  }

  let menu = indexOrMap.get(menuId);
  if (!menu) {
    return undefined;
  }

  const visited = new Set<string>([menu.id]);
  while (menu.parentId && menu.parentId !== PORTAL_LAYOUT_CONSTANTS.TOP_MENU_PARENT_ID) {
    if (visited.has(menu.parentId)) {
      break;
    }
    const parentMenu = indexOrMap.get(menu.parentId);
    if (!parentMenu) {
      break;
    }
    visited.add(parentMenu.id);
    menu = parentMenu;
  }

  return menu;
}

/**
 * 获取菜单的所有父级菜单 ID 列表（从直接父级向上到顶级菜单）
 *
 * @param menuId 菜单 ID
 * @param indexOrMap 菜单索引或映射表
 * @returns 父级菜单 ID 数组
 */
export function getParentMenuIds(
  menuId: string,
  indexOrMap: PortalMenuIndex | Map<string, PortalMenuItem>
): string[] {
  const parentIds: string[] = [];
  const visited = new Set<string>([menuId]);

  if (isPortalMenuIndex(indexOrMap)) {
    let currentId: string | undefined = menuId;
    while (currentId) {
      const parentId = indexOrMap.parentMap.get(currentId);
      if (
        !parentId
        || parentId === PORTAL_LAYOUT_CONSTANTS.TOP_MENU_PARENT_ID
        || visited.has(parentId)
        || !indexOrMap.menuMap.has(parentId)
      ) {
        break;
      }
      visited.add(parentId);
      parentIds.push(parentId);
      currentId = parentId;
    }
    return parentIds;
  }

  let menu = indexOrMap.get(menuId);
  while (menu && menu.parentId && menu.parentId !== PORTAL_LAYOUT_CONSTANTS.TOP_MENU_PARENT_ID) {
    if (visited.has(menu.parentId) || !indexOrMap.has(menu.parentId)) {
      break;
    }
    visited.add(menu.parentId);
    parentIds.push(menu.parentId);
    menu = indexOrMap.get(menu.parentId);
  }

  return parentIds;
}

/**
 * 归一化菜单打开方式
 *
 * @param openType 菜单打开方式
 * @returns 归一化后的打开方式
 */
export function normalizeOpenType(openType?: PortalMenuOpenType): 'iframe' | 'window' | 'custom' {
  const normalized = openType?.toLowerCase();
  if (normalized === 'window') {
    return 'window';
  }
  if (normalized === 'custom') {
    return 'custom';
  }
  return 'iframe';
}

/**
 * 归一化菜单节点类型
 *
 * @param type 菜单节点类型
 * @returns 归一化后的节点类型
 */
export function normalizeMenuType(
  type?: PortalMenuType
): 'menu' | 'group' | 'business' | undefined {
  const normalized = type?.toLowerCase();
  if (normalized === 'menu' || normalized === 'group' || normalized === 'business') {
    return normalized;
  }
  return undefined;
}

/**
 * 判断菜单是否展示在左侧导航树中
 *
 * @param menu 菜单对象
 * @returns 是否在导航树中展示
 */
export function isMenuVisibleInNav(menu: PortalMenuItem): boolean {
  return menu.visible !== false;
}

/**
 * 创建门户菜单权限校验函数
 *
 * @param options 权限与角色校验配置
 * @returns 菜单权限校验函数
 */
export function createPortalPermissionChecker(options?: {
  checkMenuPermission?: PortalMenuPermissionChecker;
  hasPermission?: (permission: string | string[] | undefined | null) => boolean;
  hasRole?: (role: string | string[] | undefined | null) => boolean;
}): PortalMenuPermissionChecker {
  if (options?.checkMenuPermission) {
    return options.checkMenuPermission;
  }

  const hasPermission = options?.hasPermission;
  const hasRole = options?.hasRole;

  return (menu: PortalMenuItem) =>
    evaluateAccess(
      {
        type: 'auth',
        permission: menu.permission,
        role: menu.role,
        requireAuth: false,
      },
      { hasPermission, hasRole },
    ).allowed;
}

/**
 * 判断菜单是否允许作为页签或窗口打开
 *
 * @param menu 菜单对象
 * @param checkPermission 可选权限校验函数
 * @returns 是否允许打开
 */
export function isMenuOpenable(
  menu: PortalMenuItem | undefined,
  checkPermission?: PortalMenuPermissionChecker
): menu is PortalMenuItem {
  if (!menu) {
    return false;
  }
  if (checkPermission && !checkPermission(menu)) {
    return false;
  }

  const normalizedType = normalizeMenuType(menu.type);
  if (normalizedType === 'business' || normalizedType === 'group') {
    return false;
  }
  if (normalizedType === 'menu') {
    return true;
  }

  return (
    (!menu.children || menu.children.length === 0)
    && (Boolean(menu.path?.trim()) || normalizeOpenType(menu.openType) === 'custom')
  );
}

/**
 * 判断菜单是否允许作为布局内页签打开（排除外部新窗口打开类型）
 *
 * @param menu 菜单对象
 * @param checkPermission 可选权限校验函数
 * @returns 是否允许作为页签打开
 */
export function isTabOpenableMenu(
  menu: PortalMenuItem | undefined,
  checkPermission?: PortalMenuPermissionChecker
): menu is PortalMenuItem {
  return isMenuOpenable(menu, checkPermission) && normalizeOpenType(menu.openType) !== 'window';
}

/**
 * 判断菜单节点在导航中是否存在可访问的菜单项
 *
 * @param menu 菜单对象
 * @param checkPermission 权限校验函数
 * @param requireChild 是否要求至少存在一个可访问子菜单
 * @returns 是否可访问
 */
export function hasAccessibleNavigationMenu(
  menu: PortalMenuItem,
  checkPermission: PortalMenuPermissionChecker,
  requireChild: boolean = false
): boolean {
  if (!isMenuVisibleInNav(menu) || !checkPermission(menu)) {
    return false;
  }
  if (menu.children && menu.children.length > 0) {
    return menu.children.some((child) => hasAccessibleNavigationMenu(child, checkPermission, false));
  }
  const normalizedType = normalizeMenuType(menu.type);
  if (normalizedType === 'group' || normalizedType === 'business') {
    return false;
  }
  return !requireChild;
}

/**
 * 将菜单附加参数追加到路径上（保留 #hash 片段）
 *
 * @param path 原始菜单路径
 * @param menuParam 菜单附加 query 参数
 * @returns 拼接参数后的路径
 */
export function appendMenuParamToPath(path: string, menuParam?: string | null): string {
  const param = menuParam?.trim().replace(/^[?&]+/, '');
  if (!param) {
    return path;
  }
  const hashIndex = path.indexOf('#');
  const basePath = hashIndex >= 0 ? path.slice(0, hashIndex) : path;
  const hashFragment = hashIndex >= 0 ? path.slice(hashIndex) : '';
  const separator = basePath.includes('?') ? '&' : '?';
  return `${basePath}${separator}${param}${hashFragment}`;
}

/**
 * 为路径追加防缓存时间戳参数（保留 #hash 片段）
 *
 * @param path 原始路径
 * @param timestamp 指定时间戳（可选，默认使用当前时间）
 * @returns 追加时间戳后的路径
 */
export function addTimestampToPath(path: string, timestamp?: number): string {
  const ts = timestamp ?? Date.now();
  const hashIndex = path.indexOf('#');
  const basePath = hashIndex >= 0 ? path.slice(0, hashIndex) : path;
  const hashFragment = hashIndex >= 0 ? path.slice(hashIndex) : '';
  const separator = basePath.includes('?') ? '&' : '?';
  return `${basePath}${separator}__t=${ts}${hashFragment}`;
}

/**
 * 将已通过同源代理配置的远端菜单地址转换为当前页面同源路径
 *
 * @param path 原始菜单路径
 * @param currentOrigin 当前页面 origin
 * @param proxiedBaseUrls 已代理的基础地址列表
 * @returns 归一化后的菜单路径
 */
export function normalizeMenuPathToCurrentOrigin(
  path: string,
  currentOrigin: string = typeof window !== 'undefined' ? window.location.origin : '',
  proxiedBaseUrls: string[] = []
): string {
  if (!currentOrigin) {
    return path;
  }

  try {
    const menuUrl = new URL(path, currentOrigin);

    if (menuUrl.origin === currentOrigin) {
      return `${menuUrl.pathname}${menuUrl.search}${menuUrl.hash}`;
    }

    for (const baseUrlText of proxiedBaseUrls) {
      if (!baseUrlText) {
        continue;
      }
      const baseUrl = new URL(baseUrlText, currentOrigin);
      const basePath = baseUrl.pathname.replace(/\/+$/, '');
      const isSameProxyTarget =
        menuUrl.origin === baseUrl.origin
        && (menuUrl.pathname === basePath || menuUrl.pathname.startsWith(`${basePath}/`));

      if (isSameProxyTarget) {
        return `${menuUrl.pathname}${menuUrl.search}${menuUrl.hash}`;
      }
    }
  } catch {
    return path;
  }

  return path;
}

/**
 * 构建最终菜单访问地址
 *
 * @param path 原始菜单路径
 * @param menuParam 菜单附加参数
 * @param options 构建配置项
 * @returns 最终访问地址
 */
export function buildMenuPath(
  path: string,
  menuParam?: string | null,
  options?: {
    appendTimestamp?: boolean;
    timestamp?: number;
    currentOrigin?: string;
    proxiedBaseUrls?: string[];
  }
): string {
  const normalizedPath = normalizeMenuPathToCurrentOrigin(
    path,
    options?.currentOrigin,
    options?.proxiedBaseUrls
  );
  const pathWithParam = appendMenuParamToPath(normalizedPath, menuParam);
  if (options?.appendTimestamp === false) {
    return pathWithParam;
  }
  return addTimestampToPath(pathWithParam, options?.timestamp);
}
