import { evaluateAccess } from '../ConfigProvider';
import type { MenuDef } from './SiderMenu';

/**
 * 菜单权限校验函数类型
 * @param menu 菜单定义
 * @returns 是否有权限展示该菜单
 */
export type MenuPermissionChecker = (menu: MenuDef) => boolean;

/**
 * 叶子菜单及其祖先路径记录
 */
interface LeafMenuEntry {
  /** 从一级菜单到叶子节点的完整链路 */
  chain: MenuDef[];
  /** 标准化后的叶子菜单路径 */
  normalizedPath: string;
}

/**
 * 根据全局配置权限与角色校验函数创建菜单权限检查器
 * @param hasPermission 权限校验函数
 * @param hasRole 角色校验函数
 * @returns 菜单权限检查函数
 */
export function createMenuPermissionChecker(
  hasPermission?: (permission: string | string[] | undefined | null) => boolean,
  hasRole?: (role: string | string[] | undefined | null) => boolean,
): MenuPermissionChecker {
  return (menu: MenuDef): boolean => {
    if (menu.show === false) {
      return false;
    }
    return evaluateAccess(
      {
        type: 'auth',
        permission: menu.permission,
        role: menu.role,
        requireAuth: false,
      },
      { hasPermission, hasRole },
    ).allowed;
  };
}

/**
 * 判断菜单节点是否存在可见的子菜单
 * @param menu 菜单节点（通常为过滤后的菜单节点）
 * @returns 是否仍有非空子菜单
 */
export function hasVisibleChildren(menu: MenuDef): boolean {
  return Boolean(menu.childrens && menu.childrens.length > 0);
}

/**
 * 递归过滤可见菜单树，不修改原始菜单对象
 * - `menu.show === false` 或 `!checkPermission(menu)` 的节点会被过滤
 * - 原本存在 `childrens` 且非空的父节点，若过滤后子菜单为空，则一并隐藏
 * - 无子菜单的节点保留，并将 `childrens` 设为 `undefined`
 * @param menus 原始菜单数组
 * @param checkPermission 菜单权限校验函数
 * @returns 过滤后的可见菜单数组
 */
export function filterVisibleMenus(
  menus: MenuDef[],
  checkPermission: MenuPermissionChecker,
): MenuDef[] {
  const result: MenuDef[] = [];

  for (const menu of menus) {
    if (menu.show === false || !checkPermission(menu)) {
      continue;
    }

    if (menu.childrens && menu.childrens.length > 0) {
      const visibleChildren = filterVisibleMenus(menu.childrens, checkPermission);
      if (visibleChildren.length > 0) {
        result.push({
          ...menu,
          childrens: visibleChildren,
        });
      }
    } else {
      result.push({
        ...menu,
        childrens: undefined,
      });
    }
  }

  return result;
}

/**
 * 获取菜单节点的稳定唯一 Key
 * 优先级：非空 `menu.id` > 非空 `menu.path` > `fallbackPath`
 * @param menu 菜单节点
 * @param fallbackPath 兜底路径或位置标识
 * @returns 稳定的菜单 Key
 */
export function getMenuStableKey(menu: MenuDef, fallbackPath: string): string {
  if (typeof menu.id === 'string' && menu.id.trim().length > 0) {
    return menu.id;
  }
  if (typeof menu.path === 'string' && menu.path.trim().length > 0) {
    return menu.path;
  }
  return fallbackPath;
}

/**
 * 标准化菜单路径：去除首尾空白并移除末尾多余 `/`（根路径 `'/'` 保留）
 * @param path 原始路径
 * @returns 标准化后的路径
 */
export function normalizeMenuPath(path?: string): string {
  if (!path) {
    return '';
  }
  const trimmed = path.trim();
  if (!trimmed) {
    return '';
  }
  if (/^\/+$/.test(trimmed)) {
    return '/';
  }
  return trimmed.replace(/\/+$/, '');
}

/**
 * 通过 DFS 收集可见菜单树中所有叶子节点及其完整祖先链路
 * @param menus 可见菜单列表
 * @param ancestors 当前递归祖先链
 * @param collector 收集结果数组
 */
function collectLeafEntries(
  menus: MenuDef[],
  ancestors: MenuDef[],
  collector: LeafMenuEntry[],
): void {
  for (const menu of menus) {
    const chain = [...ancestors, menu];
    if (hasVisibleChildren(menu) && menu.childrens) {
      collectLeafEntries(menu.childrens, chain, collector);
    } else {
      collector.push({
        chain,
        normalizedPath: normalizeMenuPath(menu.path),
      });
    }
  }
}

/**
 * 从候选匹配结果中选择指定长度指标最长的条目
 * @param entries 叶子条目数组
 * @param scoreFn 长度评分函数，返回大于 0 表示有效候选
 * @returns 评分最高的链路，未命中返回 `null`
 */
function pickLongestMatch(
  entries: LeafMenuEntry[],
  scoreFn: (entry: LeafMenuEntry) => number,
): MenuDef[] | null {
  let bestChain: MenuDef[] | null = null;
  let bestScore = -1;

  for (const entry of entries) {
    const score = scoreFn(entry);
    if (score > bestScore) {
      bestScore = score;
      bestChain = entry.chain;
    }
  }

  return bestChain;
}

/**
 * 根据当前路由路径在可见菜单树中查找激活的菜单链路 `[topLevel, ..., leaf]`
 * 匹配优先级：
 * 1. 精确匹配叶子路径
 * 2. 段前缀匹配叶子路径（跳过根路径 `'/'`，取最长路径）
 * 3. `/list` 列表子页兜底（取最长基路径）
 * @param visibleMenus 已过滤的可见菜单树
 * @param pathname 当前路由路径
 * @returns 命中的完整菜单链路，未命中返回空数组
 */
export function findActiveMenuChain(
  visibleMenus: MenuDef[],
  pathname: string,
): MenuDef[] {
  const normalizedPathname = normalizeMenuPath(pathname);
  if (!normalizedPathname || visibleMenus.length === 0) {
    return [];
  }

  const leaves: LeafMenuEntry[] = [];
  collectLeafEntries(visibleMenus, [], leaves);

  // 1. 精确匹配叶子
  for (const entry of leaves) {
    if (entry.normalizedPath !== '' && entry.normalizedPath === normalizedPathname) {
      return entry.chain;
    }
  }

  // 2. 段前缀匹配叶子（跳过根路径 '/'，取 normalizedMenuPath.length 最长）
  const prefixMatch = pickLongestMatch(leaves, (entry) => {
    if (
      entry.normalizedPath !== '' &&
      entry.normalizedPath !== '/' &&
      normalizedPathname.startsWith(`${entry.normalizedPath}/`)
    ) {
      return entry.normalizedPath.length;
    }
    return -1;
  });
  if (prefixMatch) {
    return prefixMatch;
  }

  // 3. 列表子页兜底：/xxx/list -> 基路径 /xxx
  const listBaseMatch = pickLongestMatch(leaves, (entry) => {
    if (!entry.normalizedPath.endsWith('/list')) {
      return -1;
    }
    const base = entry.normalizedPath.slice(0, -5);
    if (!base || base === '/') {
      return -1;
    }
    if (normalizedPathname === base || normalizedPathname.startsWith(`${base}/`)) {
      return base.length;
    }
    return -1;
  });
  if (listBaseMatch) {
    return listBaseMatch;
  }

  return [];
}

/**
 * 遍历菜单树构建 `id -> MenuDef` 映射
 * @param menus 菜单数组
 * @returns 菜单 ID 映射表
 */
export function buildMenuMap(menus: MenuDef[]): Map<string, MenuDef> {
  const map = new Map<string, MenuDef>();
  const queue = [...menus];

  while (queue.length > 0) {
    const menu = queue.shift();
    if (!menu) {
      continue;
    }
    if (menu.id) {
      map.set(menu.id, menu);
    }
    if (menu.childrens && menu.childrens.length > 0) {
      queue.push(...menu.childrens);
    }
  }

  return map;
}
