import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import type { MenuProps } from 'antd';
import type { PortalMenuItem } from '../types';
import SiderMenu from './SiderMenu';

let capturedMenuProps: MenuProps | undefined;

vi.mock('antd', async (importOriginal) => {
  const actual = await importOriginal<typeof import('antd')>();
  return {
    ...actual,
    Menu: (props: MenuProps) => {
      capturedMenuProps = props;
      const selectedKey = props.selectedKeys?.[0];
      return (
        <div data-testid="portal-sider-menu" className={props.className}>
          {selectedKey ? (
            <div className="ant-menu-item ant-menu-item-selected" data-menu-id={selectedKey}>
              {selectedKey}
            </div>
          ) : null}
        </div>
      );
    },
  };
});

describe('PortalLayout SiderMenu', () => {
  beforeEach(() => {
    capturedMenuProps = undefined;
  });

  it('applies dark and light theme class names', () => {
    const { rerender } = render(<SiderMenu menus={[]} theme="dark" />);
    expect(capturedMenuProps?.className).toBe('portal_sider_menu portal_sider_menu_dark');
    expect(capturedMenuProps?.theme).toBe('dark');

    rerender(<SiderMenu menus={[]} theme="light" />);
    expect(capturedMenuProps?.className).toBe('portal_sider_menu portal_sider_menu_light');
    expect(capturedMenuProps?.theme).toBe('light');
  });

  it('hides visible: false menus and empty parent groups whose children fail permission check', () => {
    const menus: PortalMenuItem[] = [
      { id: 'home', title: '工作台', path: '/home' },
      { id: 'hidden-leaf', title: '隐藏菜单', path: '/hidden', visible: false },
      {
        id: 'empty-group',
        title: '无权限分组',
        children: [
          { id: 'secret-1', title: '机密一', path: '/s1', permission: 'secret' },
          { id: 'hidden-child', title: '隐藏子项', path: '/hc', visible: false },
        ],
      },
      {
        id: 'visible-group',
        title: '业务分组',
        children: [
          { id: 'allowed-child', title: '允许子项', path: '/ok', permission: 'read' },
          { id: 'denied-child', title: '拒绝子项', path: '/no', permission: 'secret' },
        ],
      },
    ];

    render(
      <SiderMenu
        menus={menus}
        checkMenuPermission={(menu) => menu.permission !== 'secret'}
      />
    );

    expect(capturedMenuProps?.items).toEqual([
      expect.objectContaining({ key: 'home', label: '工作台' }),
      expect.objectContaining({
        key: 'visible-group',
        label: '业务分组',
        children: [expect.objectContaining({ key: 'allowed-child', label: '允许子项' })],
      }),
    ]);
  });

  it('renders string icon via IconShow and ReactNode icon directly', () => {
    const menus: PortalMenuItem[] = [
      { id: 'str-icon', title: '字符串图标', path: '/s', icon: 'antd$HomeOutlined' },
      {
        id: 'node-icon',
        title: '节点图标',
        path: '/n',
        icon: <span data-testid="custom-react-icon">★</span>,
      },
    ];

    render(<SiderMenu menus={menus} />);

    const items = capturedMenuProps?.items as Array<{ key: string; icon?: React.ReactNode }>;
    expect(items).toHaveLength(2);

    const { container } = render(
      <>
        {items[0].icon}
        {items[1].icon}
      </>
    );

    expect(container.querySelector('.anticon-home')).not.toBeNull();
    expect(screen.getByTestId('custom-react-icon')).toHaveTextContent('★');
  });

  it('invokes onClickMenu with menu object and menuParam when an item is clicked', () => {
    const onClickMenu = vi.fn();
    const targetMenu: PortalMenuItem = {
      id: 'orders',
      title: '订单管理',
      path: '/orders',
      menuParam: 'status=pending',
    };

    render(<SiderMenu menus={[targetMenu]} onClickMenu={onClickMenu} />);

    capturedMenuProps?.onClick?.({
      key: 'orders',
    } as Parameters<NonNullable<MenuProps['onClick']>>[0]);

    expect(onClickMenu).toHaveBeenCalledWith(targetMenu, 'status=pending');

    capturedMenuProps?.onClick?.({
      key: 'unknown',
    } as Parameters<NonNullable<MenuProps['onClick']>>[0]);
    expect(onClickMenu).toHaveBeenCalledTimes(1);
  });

  it('auto-expands parent keys when currentMenuId changes and clears openKeys when collapsed', () => {
    const menus: PortalMenuItem[] = [
      {
        id: 'g1',
        title: '分组一',
        children: [
          {
            id: 'g1-sub',
            title: '子分组',
            children: [{ id: 'm1', title: '菜单一', path: '/m1' }],
          },
        ],
      },
      {
        id: 'g2',
        title: '分组二',
        children: [{ id: 'm2', title: '菜单二', path: '/m2' }],
      },
    ];

    const { rerender } = render(<SiderMenu menus={menus} currentMenuId="m1" />);
    expect(capturedMenuProps?.selectedKeys).toEqual(['m1']);
    expect(capturedMenuProps?.openKeys).toEqual(['g1-sub', 'g1']);

    // 用户手动折叠/展开后，切换 currentMenuId 应重置手动展开并自动展开新父链
    act(() => {
      capturedMenuProps?.onOpenChange?.(['g1']);
    });
    expect(capturedMenuProps?.openKeys).toEqual(['g1']);

    rerender(<SiderMenu menus={menus} currentMenuId="m2" />);
    expect(capturedMenuProps?.selectedKeys).toEqual(['m2']);
    expect(capturedMenuProps?.openKeys).toEqual(['g2']);

    rerender(<SiderMenu menus={menus} currentMenuId="m2" collapsed />);
    expect(capturedMenuProps?.openKeys).toBeUndefined();

    // 模拟 rc-menu 在收起态触发 onOpenChange([]) 或悬停悬浮子菜单后关闭
    act(() => {
      capturedMenuProps?.onOpenChange?.(['g2']);
      capturedMenuProps?.onOpenChange?.([]);
    });

    // 窗口拉大恢复展开态时，应自动恢复当前选中菜单的父级展开链而非停留在空数组
    rerender(<SiderMenu menus={menus} currentMenuId="m2" collapsed={false} />);
    expect(capturedMenuProps?.openKeys).toEqual(['g2']);
    const popupRoot = (
      capturedMenuProps?.classNames as { popup?: { root?: string } } | undefined
    )?.popup?.root ?? '';
    expect(popupRoot.split(/\s+/)).toEqual(
      expect.arrayContaining(['portal_sider_menu_popup', 'portal_sider_menu_popup_dark'])
    );
    expect(capturedMenuProps?.builtinPlacements?.rightTop?.overflow).toEqual(
      expect.objectContaining({ adjustY: 1, shiftY: true })
    );
  });

  it('does not render empty group or business nodes as clickable leaf items and resets userOpenKeys when menus prop changes', () => {
    const menusA: PortalMenuItem[] = [
      { id: 'empty-group', title: '空分组', type: 'group', children: [] },
      { id: 'empty-biz', title: '空业务', type: 'business' },
      {
        id: 'g1',
        title: '分组A',
        children: [{ id: 'm1', title: '页面A', path: '/a' }],
      },
    ];
    const menusB: PortalMenuItem[] = [
      {
        id: 'g2',
        title: '分组B',
        children: [{ id: 'm1', title: '页面A2', path: '/a2' }],
      },
    ];

    const { rerender } = render(<SiderMenu menus={menusA} currentMenuId="m1" />);
    expect(capturedMenuProps?.items).toEqual([
      expect.objectContaining({
        key: 'g1',
        label: '分组A',
      }),
    ]);

    act(() => {
      capturedMenuProps?.onOpenChange?.(['g1', 'stale-key']);
    });
    expect(capturedMenuProps?.openKeys).toEqual(['g1', 'stale-key']);

    rerender(<SiderMenu menus={menusB} currentMenuId="m1" />);
    expect(capturedMenuProps?.openKeys).toEqual(['g2']);
  });

  it('auto-scrolls off-screen selected menu item into view on initial mount and skips when already visible', () => {
    vi.useFakeTimers();
    const rafSpy = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((cb: FrameRequestCallback) => {
        return window.setTimeout(() => cb(0), 16);
      });
    const cancelRafSpy = vi
      .spyOn(window, 'cancelAnimationFrame')
      .mockImplementation((id: number) => {
        window.clearTimeout(id);
      });

    try {
      const scrollToMock = vi.fn();
      const menus: PortalMenuItem[] = [
        {
          id: 'g-long',
          title: '长列表',
          children: [
            { id: 'item-01', title: '菜单 01', path: '/01' },
            { id: 'item-38', title: '菜单 38', path: '/38' },
          ],
        },
      ];

      const { container, rerender } = render(
        <div
          data-testid="scroll-container"
          style={{ overflowY: 'auto', height: '400px' }}
        >
          <SiderMenu menus={menus} currentMenuId="item-38" />
        </div>
      );

      const scrollContainer = container.querySelector('[data-testid="scroll-container"]') as HTMLElement;
      Object.defineProperty(scrollContainer, 'clientHeight', { value: 400, configurable: true });
      Object.defineProperty(scrollContainer, 'scrollHeight', { value: 2000, configurable: true });
      Object.defineProperty(scrollContainer, 'scrollTop', { value: 0, writable: true, configurable: true });
      scrollContainer.scrollTo = scrollToMock;
      scrollContainer.getBoundingClientRect = () =>
        ({ top: 100, bottom: 500, height: 400, left: 0, right: 268, width: 268, x: 0, y: 100, toJSON: () => ({}) });

      const selectedEl = container.querySelector('.ant-menu-item-selected') as HTMLElement;
      selectedEl.getBoundingClientRect = () =>
        ({ top: 1800, bottom: 1844, height: 44, left: 12, right: 256, width: 244, x: 12, y: 1800, toJSON: () => ({}) });

      // 首屏刷新时超出可视区（1800 > 500），应以 behavior: 'auto' 即时居中滚入
      act(() => {
        vi.advanceTimersByTime(16);
      });

      expect(scrollToMock).toHaveBeenCalledTimes(1);
      expect(scrollToMock).toHaveBeenCalledWith({
        top: 1522,
        behavior: 'auto',
      });

      // 切换到已在可视区内的菜单项：不应触发无谓滚动
      scrollToMock.mockClear();
      rerender(
        <div
          data-testid="scroll-container"
          style={{ overflowY: 'auto', height: '400px' }}
        >
          <SiderMenu menus={menus} currentMenuId="item-01" />
        </div>
      );

      const visibleSelectedEl = container.querySelector('.ant-menu-item-selected') as HTMLElement;
      visibleSelectedEl.getBoundingClientRect = () =>
        ({ top: 220, bottom: 264, height: 44, left: 12, right: 256, width: 244, x: 12, y: 220, toJSON: () => ({}) });

      act(() => {
        vi.advanceTimersByTime(1200);
      });

      expect(scrollToMock).not.toHaveBeenCalled();

      // 再次切换到不可见的菜单项：应以 behavior: 'smooth' 平滑滚入，且兜底定时器不重复触发相同目标
      rerender(
        <div
          data-testid="scroll-container"
          style={{ overflowY: 'auto', height: '400px' }}
        >
          <SiderMenu menus={menus} currentMenuId="item-38" />
        </div>
      );

      const offscreenAgainEl = container.querySelector('.ant-menu-item-selected') as HTMLElement;
      offscreenAgainEl.getBoundingClientRect = () =>
        ({ top: 1800, bottom: 1844, height: 44, left: 12, right: 256, width: 244, x: 12, y: 1800, toJSON: () => ({}) });

      act(() => {
        vi.advanceTimersByTime(1200);
      });

      expect(scrollToMock).toHaveBeenCalledTimes(1);
      expect(scrollToMock).toHaveBeenCalledWith({
        top: 1522,
        behavior: 'smooth',
      });
    } finally {
      rafSpy.mockRestore();
      cancelRafSpy.mockRestore();
      vi.useRealTimers();
    }
  });
});
