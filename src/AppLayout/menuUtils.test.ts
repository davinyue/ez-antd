import { describe, it, expect } from 'vitest';
import type { MenuDef } from './SiderMenu';
import {
  createMenuPermissionChecker,
  filterVisibleMenus,
  findActiveMenuChain,
  getMenuStableKey,
} from './menuUtils';

function createLeaf(overrides: Partial<MenuDef> & Pick<MenuDef, 'id' | 'path' | 'title'>): MenuDef {
  return {
    ...overrides,
  };
}

describe('menuUtils', () => {
  describe('filterVisibleMenus', () => {
    it('filters hidden menus, permission/role denied items, and parents whose children are all filtered out without mutating input', () => {
      const originalMenus: MenuDef[] = [
        createLeaf({ id: 'dashboard', path: '/dashboard', title: '工作台' }),
        createLeaf({ id: 'hidden', path: '/hidden', title: '隐藏菜单', show: false }),
        createLeaf({
          id: 'secret',
          path: '/secret',
          title: '无权限菜单',
          permission: 'secret:view',
        }),
        createLeaf({
          id: 'auditor',
          path: '/auditor',
          title: '审计菜单',
          role: 'auditor',
        }),
        {
          id: 'empty-after-filter',
          path: '/empty-group',
          title: '全部被过滤的父菜单',
          childrens: [
            createLeaf({
              id: 'child-hidden',
              path: '/empty-group/hidden',
              title: '隐藏子菜单',
              show: false,
            }),
            createLeaf({
              id: 'child-no-perm',
              path: '/empty-group/no-perm',
              title: '受限子菜单',
              permission: 'admin:only',
            }),
          ],
        },
        {
          id: 'system',
          path: '/system',
          title: '系统管理',
          childrens: [
            createLeaf({
              id: 'user',
              path: '/system/user/list',
              title: '用户管理',
              permission: 'user:view',
            }),
            createLeaf({
              id: 'denied-role-child',
              path: '/system/audit',
              title: '审计日志',
              role: 'super-admin',
            }),
          ],
        },
      ];

      const snapshot = structuredClone(originalMenus);
      const checker = createMenuPermissionChecker(
        (perm) => perm === 'user:view',
        (role) => role === 'user',
      );

      const visible = filterVisibleMenus(originalMenus, checker);

      expect(visible).toEqual([
        {
          id: 'dashboard',
          path: '/dashboard',
          title: '工作台',
          childrens: undefined,
        },
        {
          id: 'system',
          path: '/system',
          title: '系统管理',
          childrens: [
            {
              id: 'user',
              path: '/system/user/list',
              title: '用户管理',
              permission: 'user:view',
              childrens: undefined,
            },
          ],
        },
      ]);
      expect(originalMenus).toEqual(snapshot);
    });
  });

  describe('findActiveMenuChain', () => {
    it('matches exact leaf route and returns full chain without parentId', () => {
      const leaf = createLeaf({ id: 'role-list', path: '/admin/role/list', title: '角色列表' });
      const top: MenuDef = {
        id: 'admin',
        path: '/admin',
        title: '系统管理',
        childrens: [leaf],
      };

      const chain = findActiveMenuChain([top], '/admin/role/list');

      expect(chain).toEqual([top, leaf]);
    });

    it('prefers longest segment prefix match over shorter parent/sibling paths', () => {
      const adminOverview = createLeaf({ id: 'admin-overview', path: '/admin', title: '管理概览' });
      const roleList = createLeaf({ id: 'role-list', path: '/admin/role/list', title: '角色列表' });
      const systemGroup: MenuDef = {
        id: 'system',
        path: '/system',
        title: '系统',
        childrens: [adminOverview, roleList],
      };

      const chain = findActiveMenuChain([systemGroup], '/admin/role/list/123');

      expect(chain).toEqual([systemGroup, roleList]);
    });

    it('falls back to /list route for edit or permission sub-pages in the same module', () => {
      const roleList = createLeaf({ id: 'role-list', path: '/admin/role/list', title: '角色列表' });
      const userList = createLeaf({ id: 'user-list', path: '/admin/user/list', title: '用户列表' });
      const authGroup: MenuDef = {
        id: 'auth',
        path: '/admin/auth',
        title: '权限中心',
        childrens: [userList, roleList],
      };

      const chain = findActiveMenuChain([authGroup], '/admin/role/permission/1');

      expect(chain).toEqual([authGroup, roleList]);
    });

    it('skips empty path parents and empty path leaves so they never preempt valid matches', () => {
      const emptyLeaf = createLeaf({ id: 'empty-leaf', path: '', title: '占位节点' });
      const roleList = createLeaf({ id: 'role-list', path: '/admin/role/list', title: '角色列表' });
      const emptyParent: MenuDef = {
        id: 'empty-parent',
        path: '',
        title: '空路径父菜单',
        childrens: [roleList],
      };

      const chain = findActiveMenuChain([emptyLeaf, emptyParent], '/admin/role/list');

      expect(chain).toEqual([emptyParent, roleList]);
    });

    it('returns a 3-level ancestor chain for 3-level nested menus without parentId', () => {
      const level3Leaf = createLeaf({
        id: 'perm-assign',
        path: '/admin/auth/role/assign',
        title: '角色授权',
      });
      const level2Branch: MenuDef = {
        id: 'role-branch',
        path: '/admin/auth/role',
        title: '角色管理',
        childrens: [level3Leaf],
      };
      const level1Root: MenuDef = {
        id: 'auth-root',
        path: '/admin/auth',
        title: '权限管理',
        childrens: [level2Branch],
      };

      const chain = findActiveMenuChain([level1Root], '/admin/auth/role/assign');

      expect(chain).toHaveLength(3);
      expect(chain).toEqual([level1Root, level2Branch, level3Leaf]);
    });

    it('matches root path "/" only on exact "/" and never matches "/admin/role"', () => {
      const home = createLeaf({ id: 'home', path: '/', title: '首页' });
      const user = createLeaf({ id: 'user', path: '/user', title: '用户' });

      expect(findActiveMenuChain([home, user], '/')).toEqual([home]);
      expect(findActiveMenuChain([home, user], '/admin/role')).toEqual([]);
    });

    it('matches routes with trailing slashes normally', () => {
      const roleList = createLeaf({ id: 'role-list', path: '/admin/role/list', title: '角色列表' });

      expect(findActiveMenuChain([roleList], '/admin/role/list/')).toEqual([roleList]);
    });

    it('does not falsely match non-segment boundaries or middle-segment substrings', () => {
      const roleMenu = createLeaf({ id: 'role', path: '/admin/role', title: '角色' });
      const userMenu = createLeaf({ id: 'user', path: '/user', title: '用户' });

      expect(findActiveMenuChain([roleMenu], '/admin/role-v2')).toEqual([]);
      expect(findActiveMenuChain([userMenu], '/app/user/profile')).toEqual([]);
    });
  });

  describe('getMenuStableKey', () => {
    it('falls back to path or fallbackPath when id or path is blank whitespace', () => {
      const blankIdWithPath = createLeaf({ id: '   ', path: '/dashboard', title: '工作台' });
      const blankBoth = createLeaf({ id: '   ', path: '  \t ', title: '占位' });
      const emptyBoth = createLeaf({ id: '', path: '', title: '空占位' });

      expect(getMenuStableKey(blankIdWithPath, 'tab-0')).toBe('/dashboard');
      expect(getMenuStableKey(blankBoth, 'tab-1')).toBe('tab-1');
      expect(getMenuStableKey(emptyBoth, 'tab-2')).toBe('tab-2');
    });
  });
});
