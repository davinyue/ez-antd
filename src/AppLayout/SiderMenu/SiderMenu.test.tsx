import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import type { MenuProps } from 'antd';
import SiderMenu, { type MenuDef } from './SiderMenu';

let menuProps: MenuProps | undefined;

const routerState = vi.hoisted(() => ({
  pathname: '/admin/appSystem/list',
}));

vi.mock('antd', () => ({
  App: {},
  ConfigProvider: {},
  Menu: (props: MenuProps) => {
    menuProps = props;
    return <div data-testid="sider-menu" />;
  },
  Modal: {},
  message: {},
  notification: {},
  theme: {},
}));

vi.mock('react-router', () => ({
  useLocation: () => ({ pathname: routerState.pathname }),
  useNavigate: () => vi.fn(),
}));

vi.mock('../../ConfigProvider', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../ConfigProvider')>();
  return {
    ...actual,
    useConfig: () => ({}),
  };
});

describe('SiderMenu', () => {
  beforeEach(() => {
    menuProps = undefined;
    routerState.pathname = '/admin/appSystem/list';
  });

  it('uses shared sider menu class for light theme styles', () => {
    render(<SiderMenu menus={[]} theme="light" />);

    expect(menuProps?.className).toBe('app_sider_menu app_light_sider_menu');
  });

  it('keeps dark theme class while using shared sider menu class', () => {
    render(<SiderMenu menus={[]} theme="dark" />);

    expect(menuProps?.className).toBe('app_sider_menu app_dark_sider_menu');
  });

  it('computes openKeys and selectedKeys for nested menus without parentId', () => {
    const menus: MenuDef[] = [
      {
        id: 'system',
        path: '/admin',
        title: '系统管理',
        childrens: [
          {
            id: 'app-group',
            path: '/admin/app',
            title: '应用中心',
            childrens: [
              {
                id: 'app-list',
                path: '/admin/appSystem/list',
                title: '应用列表',
              },
            ],
          },
          {
            id: 'role-list',
            path: '/admin/role/list',
            title: '角色列表',
          },
        ],
      },
    ];

    render(<SiderMenu menus={menus} theme="dark" />);

    expect(menuProps?.openKeys).toEqual(['system', 'app-group']);
    expect(menuProps?.selectedKeys).toEqual(['app-list']);
  });
});
