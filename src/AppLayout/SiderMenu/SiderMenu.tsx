import React, { useState, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { Menu } from 'antd';
import type { MenuProps } from 'antd';
import { useConfig } from '../../ConfigProvider';
import {
  buildMenuMap,
  createMenuPermissionChecker,
  filterVisibleMenus,
  findActiveMenuChain,
  hasVisibleChildren,
} from '../menuUtils';
import { useSiderMenuStyle } from './SiderMenu.styles';

/**
 * 菜单项定义接口
 */
export interface MenuDef {
  /** 菜单id */
  id: string;
  /** 是否展示 */
  show?: boolean;
  /** 路径 */
  path: string;
  /** 图标 */
  icon?: React.ReactNode;
  /** 菜单标题 */
  title: string;
  /** 展示权限 */
  permission?: string | Array<string>;
  /** 展示角色 */
  role?: string | Array<string>;
  /** 下级 */
  childrens?: Array<MenuDef>;
  /** 上级菜单id */
  parentId?: string;
  [key: string]: any;
}

/**
 * 侧边栏菜单组件属性接口
 */
export interface SiderMenuProp {
  /** 菜单配置数组 */
  menus: Array<MenuDef>;
  /** 主题 */
  theme: 'light' | 'dark';
  /** 当点击菜单时 */
  onClickMenu?: (menu: MenuDef) => void;
  /** 侧边是否折叠 */
  collapsed?: boolean;
}

/**
 * 侧边栏菜单组件
 * 支持多级嵌套菜单、权限过滤、路由自动高亮与展开
 */
const SiderMenu: React.FC<SiderMenuProp> = ({
  menus = [],
  theme = 'dark',
  onClickMenu,
  collapsed = false,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { hasPermission, hasRole } = useConfig();
  const { hashId, cx } = useSiderMenuStyle();

  // 用于控制用户手动展开/收起的菜单
  const [userOpenKeys, setUserOpenKeys] = useState<string[] | undefined>(undefined);

  // 菜单权限校验器
  const checkMenuPermission = useMemo(
    () => createMenuPermissionChecker(hasPermission, hasRole),
    [hasPermission, hasRole],
  );

  // 过滤后的可见菜单树
  const visibleMenus = useMemo(
    () => filterVisibleMenus(menus, checkMenuPermission),
    [menus, checkMenuPermission],
  );

  // 获取可见菜单映射 (id -> menu)
  const menuMap = useMemo(() => buildMenuMap(visibleMenus), [visibleMenus]);

  // 计算当前激活的菜单链路
  const activeChain = useMemo(
    () => findActiveMenuChain(visibleMenus, location.pathname),
    [visibleMenus, location.pathname],
  );

  // 当前激活叶子菜单
  const currentMenu = useMemo(
    () => (activeChain.length > 0 ? activeChain[activeChain.length - 1] : undefined),
    [activeChain],
  );

  // 计算需要自动展开的祖先菜单 ID 列表（优先从 activeChain 提取，兼容无 parentId 的嵌套菜单）
  const openMenuIds = useMemo(() => {
    if (activeChain.length > 1) {
      return activeChain
        .slice(0, -1)
        .map((item) => item.id)
        .filter((id): id is string => Boolean(id));
    }

    const ids: string[] = [];
    let menu = currentMenu;

    while (menu && menu.parentId) {
      if (menu.parentId === '$') {
        break;
      }
      ids.push(menu.parentId);
      menu = menuMap.get(menu.parentId);
    }

    return ids;
  }, [activeChain, currentMenu, menuMap]);

  // 计算选中的菜单 ID
  const selectedMenuId = useMemo(
    () => (currentMenu ? [currentMenu.id] : []),
    [currentMenu],
  );

  // 构建 Ant Design Menu items
  const menuItems = useMemo(() => {
    function constructMenu(menuList: Array<MenuDef>): MenuProps['items'] {
      const items: MenuProps['items'] = [];
      for (const menu of menuList) {
        if (!hasVisibleChildren(menu)) {
          items.push({
            key: menu.id,
            icon: menu.icon,
            label: menu.title,
          });
        } else if (menu.childrens) {
          items.push({
            key: menu.id,
            icon: menu.icon,
            label: menu.title,
            children: constructMenu(menu.childrens),
          });
        }
      }
      return items;
    }

    return constructMenu(visibleMenus);
  }, [visibleMenus]);

  const menuClassName = cx(
    hashId,
    'app_sider_menu',
    theme === 'dark' ? 'app_dark_sider_menu' : 'app_light_sider_menu',
  );

  const menuClassNames = useMemo<MenuProps['classNames']>(
    () => ({
      popup: {
        root: cx(
          hashId,
          'app_sider_menu_popup',
          theme === 'dark' ? 'app_sider_menu_popup_dark' : 'app_sider_menu_popup_light',
        ),
      },
    }),
    [cx, hashId, theme],
  );

  // 点击菜单项
  const handleMenuClick = (item: { key: string }) => {
    const menuDef = menuMap.get(item.key);
    if (menuDef) {
      if (onClickMenu) {
        onClickMenu(menuDef);
      }
      navigate(menuDef.path);
    }
  };

  // 展开/收起子菜单
  const handleOpenChange = (keys: string[]) => {
    setUserOpenKeys(keys);
  };

  return (
    <Menu
      theme={theme}
      className={menuClassName}
      classNames={menuClassNames}
      mode='inline'
      onClick={handleMenuClick}
      onOpenChange={handleOpenChange}
      selectedKeys={selectedMenuId}
      openKeys={collapsed ? undefined : (userOpenKeys ?? openMenuIds)}
      items={menuItems}
    />
  );
};

export default SiderMenu;
