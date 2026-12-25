import React, { useEffect } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router';
import { ConfigProvider } from '../../ConfigProvider';
import type { MenuDef } from '../SiderMenu';
import MobileTabBar from './MobileTabBar';

type ScrollToFn = (options?: ScrollToOptions | number, y?: number) => void;

interface ScrollGeometryState {
  clientWidth: number;
  scrollWidth: number;
  scrollLeft: number;
  scrollTo: ReturnType<typeof vi.fn<ScrollToFn>>;
  buttonMetrics: Map<string, { offsetLeft: number; clientWidth: number }>;
}

const scrollGeometry: ScrollGeometryState = {
  clientWidth: 320,
  scrollWidth: 800,
  scrollLeft: 0,
  scrollTo: vi.fn<ScrollToFn>(),
  buttonMetrics: new Map(),
};

type DescriptorSnapshot = {
  target: object;
  prop: string;
  descriptor: PropertyDescriptor | undefined;
};

const savedDescriptors: DescriptorSnapshot[] = [];

function overridePrototypeProperty(
  target: object,
  prop: string,
  descriptor: PropertyDescriptor,
) {
  savedDescriptors.push({
    target,
    prop,
    descriptor: Object.getOwnPropertyDescriptor(target, prop),
  });
  Object.defineProperty(target, prop, {
    configurable: true,
    ...descriptor,
  });
}

function installScrollGeometryMock() {
  const originalClientWidth = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth');
  const originalScrollWidth = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollWidth');
  const originalScrollLeft = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollLeft');
  const originalOffsetLeft = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetLeft');

  overridePrototypeProperty(HTMLDivElement.prototype, 'clientWidth', {
    get() {
      if ((this as HTMLElement).classList?.contains('app_mobile_tab_bar__scroll')) {
        return scrollGeometry.clientWidth;
      }
      return originalClientWidth?.get?.call(this) ?? 0;
    },
  });

  overridePrototypeProperty(HTMLDivElement.prototype, 'scrollWidth', {
    get() {
      if ((this as HTMLElement).classList?.contains('app_mobile_tab_bar__scroll')) {
        return scrollGeometry.scrollWidth;
      }
      return originalScrollWidth?.get?.call(this) ?? 0;
    },
  });

  overridePrototypeProperty(HTMLDivElement.prototype, 'scrollLeft', {
    get() {
      if ((this as HTMLElement).classList?.contains('app_mobile_tab_bar__scroll')) {
        return scrollGeometry.scrollLeft;
      }
      return originalScrollLeft?.get?.call(this) ?? 0;
    },
    set(value: number) {
      if ((this as HTMLElement).classList?.contains('app_mobile_tab_bar__scroll')) {
        scrollGeometry.scrollLeft = value;
        return;
      }
      originalScrollLeft?.set?.call(this, value);
    },
  });

  overridePrototypeProperty(HTMLDivElement.prototype, 'scrollTo', {
    writable: true,
    value(options?: ScrollToOptions | number, y?: number) {
      if ((this as HTMLElement).classList?.contains('app_mobile_tab_bar__scroll')) {
        if (typeof options === 'object' && options !== null) {
          scrollGeometry.scrollTo(options);
        } else {
          scrollGeometry.scrollTo(options, y);
        }
      }
    },
  });

  overridePrototypeProperty(HTMLButtonElement.prototype, 'offsetLeft', {
    get() {
      if ((this as HTMLElement).classList?.contains('app_mobile_tab_bar__item')) {
        const label = (this as HTMLElement).textContent?.trim() ?? '';
        const metric = scrollGeometry.buttonMetrics.get(label);
        if (metric) {
          return metric.offsetLeft;
        }
      }
      return originalOffsetLeft?.get?.call(this) ?? 0;
    },
  });

  overridePrototypeProperty(HTMLButtonElement.prototype, 'clientWidth', {
    get() {
      if ((this as HTMLElement).classList?.contains('app_mobile_tab_bar__item')) {
        const label = (this as HTMLElement).textContent?.trim() ?? '';
        const metric = scrollGeometry.buttonMetrics.get(label);
        if (metric) {
          return metric.clientWidth;
        }
      }
      return originalClientWidth?.get?.call(this) ?? 0;
    },
  });
}

function restoreScrollGeometryMock() {
  while (savedDescriptors.length > 0) {
    const item = savedDescriptors.pop();
    if (!item) {
      continue;
    }
    if (item.descriptor) {
      Object.defineProperty(item.target, item.prop, item.descriptor);
    } else {
      delete (item.target as Record<string, unknown>)[item.prop];
    }
  }
}

interface RouterProbeProps {
  onNavigateReady?: (navigate: ReturnType<typeof useNavigate>) => void;
}

const RouterProbe: React.FC<RouterProbeProps> = ({ onNavigateReady }) => {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    onNavigateReady?.(navigate);
  }, [navigate, onNavigateReady]);

  return <div data-testid="current-pathname">{location.pathname}</div>;
};

interface TestHarnessProps {
  menus: MenuDef[];
  initialPath?: string;
  onClickMenu?: (menu: MenuDef) => void;
  onNavigateReady?: (navigate: ReturnType<typeof useNavigate>) => void;
}

const TestHarness: React.FC<TestHarnessProps> = ({
  menus,
  initialPath = '/tab-1',
  onClickMenu,
  onNavigateReady,
}) => (
  <ConfigProvider value={{}}>
    <MemoryRouter initialEntries={[initialPath]}>
      <RouterProbe onNavigateReady={onNavigateReady} />
      <MobileTabBar menus={menus} onClickMenu={onClickMenu} />
    </MemoryRouter>
  </ConfigProvider>
);

function createFlatMenus(count: number): MenuDef[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `tab-${idx + 1}`,
    path: `/tab-${idx + 1}`,
    title: `菜单${idx + 1}`,
  }));
}

describe('MobileTabBar', () => {
  beforeEach(() => {
    scrollGeometry.clientWidth = 320;
    scrollGeometry.scrollWidth = 800;
    scrollGeometry.scrollLeft = 0;
    scrollGeometry.scrollTo = vi.fn<ScrollToFn>();
    scrollGeometry.buttonMetrics.clear();
  });

  afterEach(() => {
    restoreScrollGeometryMock();
    vi.restoreAllMocks();
  });

  describe('layout and horizontal scroll fades', () => {
    it('applies spread class when visible top-level menus are at most 5', () => {
      const menus: MenuDef[] = [
        ...createFlatMenus(5),
        { id: 'hidden-tab', path: '/hidden', title: '隐藏菜单', show: false },
      ];

      const { container } = render(<TestHarness menus={menus} />);
      const tabButtons = container.querySelectorAll('.app_mobile_tab_bar__item');

      expect(tabButtons).toHaveLength(5);
      tabButtons.forEach((button) => {
        expect(button).toHaveClass('app_mobile_tab_bar__item--spread');
      });
    });

    it('omits spread class when visible menus exceed 5 and toggles left/right scroll fades on scroll boundaries', () => {
      installScrollGeometryMock();
      const menus = createFlatMenus(8);

      const { container } = render(<TestHarness menus={menus} initialPath="/tab-1" />);
      const tabButtons = container.querySelectorAll('.app_mobile_tab_bar__item');
      const scrollContainer = container.querySelector('.app_mobile_tab_bar__scroll') as HTMLDivElement;

      expect(tabButtons).toHaveLength(8);
      tabButtons.forEach((button) => {
        expect(button).not.toHaveClass('app_mobile_tab_bar__item--spread');
      });

      // 初始 scrollLeft = 0，仅展示右侧渐隐提示
      expect(container.querySelector('.app_mobile_tab_bar__fade--left')).toBeNull();
      expect(container.querySelector('.app_mobile_tab_bar__fade--right')).not.toBeNull();

      // 滚动到中间位置，两侧渐隐提示均显示
      scrollGeometry.scrollLeft = 100;
      fireEvent.scroll(scrollContainer);
      expect(container.querySelector('.app_mobile_tab_bar__fade--left')).not.toBeNull();
      expect(container.querySelector('.app_mobile_tab_bar__fade--right')).not.toBeNull();

      // 滚动到最右侧边界（800 - 320 = 480），仅展示左侧渐隐提示
      scrollGeometry.scrollLeft = 480;
      fireEvent.scroll(scrollContainer);
      expect(container.querySelector('.app_mobile_tab_bar__fade--left')).not.toBeNull();
      expect(container.querySelector('.app_mobile_tab_bar__fade--right')).toBeNull();

      // 回到最左侧，恢复仅右侧渐隐提示
      scrollGeometry.scrollLeft = 0;
      fireEvent.scroll(scrollContainer);
      expect(container.querySelector('.app_mobile_tab_bar__fade--left')).toBeNull();
      expect(container.querySelector('.app_mobile_tab_bar__fade--right')).not.toBeNull();
    });
  });

  describe('active tab scroll into view', () => {
    it('scrolls centered with auto behavior on initial mount for far-right active menu and uses smooth behavior on subsequent route switch', () => {
      installScrollGeometryMock();
      scrollGeometry.clientWidth = 320;
      scrollGeometry.scrollWidth = 800;
      scrollGeometry.buttonMetrics.set('菜单1', { offsetLeft: 0, clientWidth: 80 });
      scrollGeometry.buttonMetrics.set('菜单7', { offsetLeft: 560, clientWidth: 80 });

      const menus: MenuDef[] = [
        ...createFlatMenus(6),
        {
          id: 'tab-7',
          path: '/tab-7',
          title: '菜单7',
          childrens: [
            { id: 'tab-7-child', path: '/tab-7/detail', title: '子页面7' },
          ],
        },
        { id: 'tab-8', path: '/tab-8', title: '菜单8' },
      ];

      let navigateFn: ReturnType<typeof useNavigate> | undefined;

      render(
        <TestHarness
          menus={menus}
          initialPath="/tab-7/detail"
          onNavigateReady={(nav) => {
            navigateFn = nav;
          }}
        />,
      );

      // targetLeft = 560 - (320 - 80) / 2 = 440
      expect(scrollGeometry.scrollTo).toHaveBeenCalledWith({
        left: 440,
        behavior: 'auto',
      });

      scrollGeometry.scrollTo.mockClear();

      act(() => {
        navigateFn?.('/tab-1');
      });

      expect(scrollGeometry.scrollTo).toHaveBeenCalledWith({
        left: 0,
        behavior: 'smooth',
      });
    });

    it('still uses auto behavior on first non-empty menu render after async empty initial menus', () => {
      installScrollGeometryMock();
      scrollGeometry.clientWidth = 320;
      scrollGeometry.scrollWidth = 800;
      scrollGeometry.buttonMetrics.set('菜单7', { offsetLeft: 560, clientWidth: 80 });

      const menus = createFlatMenus(8);

      const { rerender } = render(<TestHarness menus={[]} initialPath="/tab-7" />);
      expect(scrollGeometry.scrollTo).not.toHaveBeenCalled();

      rerender(<TestHarness menus={menus} initialPath="/tab-7" />);
      expect(scrollGeometry.scrollTo).toHaveBeenCalledWith({
        left: 440,
        behavior: 'auto',
      });
    });
  });

  describe('top-level click and nested submenu sheet interactions', () => {
    const buildNestedMenus = (): MenuDef[] => [
      {
        id: 'dashboard',
        path: '/dashboard',
        title: '工作台',
      },
      {
        id: 'system',
        path: '/system',
        title: '系统管理',
        childrens: [
          {
            id: 'auth-group',
            path: '/system/auth',
            title: '权限管理',
            childrens: [
              {
                id: 'role-assign',
                path: '/system/auth/role/assign',
                title: '角色授权',
              },
              {
                id: 'user-grant',
                path: '/system/auth/user/grant',
                title: '用户授权',
              },
            ],
          },
          {
            id: 'audit-group',
            path: '/system/audit',
            title: '日志管理',
            childrens: [
              {
                id: 'login-log',
                path: '/system/audit/login',
                title: '登录日志',
              },
            ],
          },
        ],
      },
    ];

    it('navigates directly and calls onClickMenu without opening sheet for leaf top-level tab', () => {
      const onClickMenu = vi.fn();
      const menus = buildNestedMenus();

      render(
        <TestHarness
          menus={menus}
          initialPath="/system/auth/role/assign"
          onClickMenu={onClickMenu}
        />,
      );

      fireEvent.click(screen.getByRole('button', { name: '工作台' }));

      expect(screen.getByTestId('current-pathname')).toHaveTextContent('/dashboard');
      expect(onClickMenu).toHaveBeenCalledTimes(1);
      expect(onClickMenu).toHaveBeenCalledWith(expect.objectContaining({ id: 'dashboard', path: '/dashboard' }));
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('opens dialog without navigating when clicking parent tab even if it has path, and closes via mask, close button, Escape, and tab toggle', () => {
      const onClickMenu = vi.fn();
      const menus = buildNestedMenus();

      const { container } = render(
        <TestHarness
          menus={menus}
          initialPath="/dashboard"
          onClickMenu={onClickMenu}
        />,
      );

      const parentTab = screen.getByRole('button', { name: '系统管理' });

      // 1. 点击带 path 的一级父菜单：打开 dialog 且不跳转
      fireEvent.click(parentTab);
      expect(screen.getByRole('dialog', { name: '系统管理' })).toBeInTheDocument();
      expect(screen.getByTestId('current-pathname')).toHaveTextContent('/dashboard');
      expect(onClickMenu).not.toHaveBeenCalled();

      // 2. 点击遮罩关闭
      const mask = container.querySelector('.app_mobile_submenu_sheet__mask') as HTMLElement;
      fireEvent.click(mask);
      expect(screen.queryByRole('dialog')).toBeNull();

      // 3. 重新打开并通过关闭按钮关闭
      fireEvent.click(parentTab);
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: '关闭子菜单' }));
      expect(screen.queryByRole('dialog')).toBeNull();

      // 4. 重新打开并通过 Escape 键关闭
      fireEvent.click(parentTab);
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(screen.queryByRole('dialog')).toBeNull();

      // 5. 重新打开并再次点击同一一级父 Tab 关闭
      fireEvent.click(parentTab);
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      fireEvent.click(parentTab);
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('auto-expands active level-2 branch, highlights level-3 leaf, expands another level-2 branch without navigating or closing, and closes on leaf click', () => {
      const onClickMenu = vi.fn();
      const menus = buildNestedMenus();

      render(
        <TestHarness
          menus={menus}
          initialPath="/system/auth/role/assign"
          onClickMenu={onClickMenu}
        />,
      );

      fireEvent.click(screen.getByRole('button', { name: '系统管理' }));

      const authBranch = screen.getByRole('menuitem', { name: '权限管理' });
      const activeLeaf = screen.getByRole('menuitem', { name: '角色授权' });
      const auditBranch = screen.getByRole('menuitem', { name: '日志管理' });

      expect(authBranch).toHaveAttribute('aria-expanded', 'true');
      expect(activeLeaf).toHaveAttribute('aria-current', 'page');
      expect(auditBranch).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByRole('menuitem', { name: '登录日志' })).toBeNull();

      // 点击未展开的 2 级父菜单：只展开下级 3 级菜单，不跳转、不关闭面板
      fireEvent.click(auditBranch);
      expect(auditBranch).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByTestId('current-pathname')).toHaveTextContent('/system/auth/role/assign');
      expect(onClickMenu).not.toHaveBeenCalled();

      // 点击叶子子菜单：导航、触发回调并自动关闭面板
      const loginLogLeaf = screen.getByRole('menuitem', { name: '登录日志' });
      fireEvent.click(loginLogLeaf);
      expect(screen.getByTestId('current-pathname')).toHaveTextContent('/system/audit/login');
      expect(onClickMenu).toHaveBeenCalledTimes(1);
      expect(onClickMenu).toHaveBeenCalledWith(expect.objectContaining({ id: 'login-log', path: '/system/audit/login' }));
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('highlights active leaf and auto-expands ancestor branches even when menu id is empty string', () => {
      const menusWithEmptyIds: MenuDef[] = [
        {
          id: '',
          path: '/system',
          title: '系统管理',
          childrens: [
            {
              id: '',
              path: '/system/auth',
              title: '权限管理',
              childrens: [
                {
                  id: '',
                  path: '/system/auth/role',
                  title: '角色授权',
                },
              ],
            },
          ],
        },
      ];

      render(
        <TestHarness
          menus={menusWithEmptyIds}
          initialPath="/system/auth/role"
        />,
      );

      const topTab = screen.getByRole('button', { name: '系统管理' });
      expect(topTab).toHaveAttribute('aria-current', 'true');

      fireEvent.click(topTab);

      expect(screen.getByRole('menuitem', { name: '权限管理' })).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByRole('menuitem', { name: '角色授权' })).toHaveAttribute('aria-current', 'page');
    });

    it('does not ghost-reopen submenu sheet when navigating from A to B and back to A', () => {
      const menus = buildNestedMenus();
      let navigateFn: ReturnType<typeof useNavigate> | undefined;

      render(
        <TestHarness
          menus={menus}
          initialPath="/dashboard"
          onNavigateReady={(nav) => {
            navigateFn = nav;
          }}
        />,
      );

      // 在路由 A (/dashboard) 打开子菜单弹窗
      fireEvent.click(screen.getByRole('button', { name: '系统管理' }));
      expect(screen.getByRole('dialog', { name: '系统管理' })).toBeInTheDocument();

      // 跳转到路由 B 后弹窗自动关闭
      act(() => {
        navigateFn?.('/system/audit/login');
      });
      expect(screen.queryByRole('dialog')).toBeNull();

      // 返回路由 A 时弹窗不得幽灵复现
      act(() => {
        navigateFn?.('/dashboard');
      });
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('does not re-trigger scrollTo when parent re-renders with equivalent menus array reference', async () => {
      installScrollGeometryMock();
      scrollGeometry.clientWidth = 320;
      scrollGeometry.scrollWidth = 800;
      scrollGeometry.buttonMetrics.set('菜单7', { offsetLeft: 560, clientWidth: 80 });

      const initialMenus = createFlatMenus(8);
      const { rerender } = render(<TestHarness menus={initialMenus} initialPath="/tab-7" />);

      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 30));
      });
      expect(scrollGeometry.scrollTo).toHaveBeenCalledWith({
        left: 440,
        behavior: 'auto',
      });

      scrollGeometry.scrollTo.mockClear();

      // 传入内容等价但引用全新的 menus 数组
      const clonedMenus = createFlatMenus(8);
      rerender(<TestHarness menus={clonedMenus} initialPath="/tab-7" />);

      expect(scrollGeometry.scrollTo).not.toHaveBeenCalled();
    });

    it('switches to another parent tab dialog directly and closes dialog plus navigates when clicking another leaf tab directly', () => {
      const onClickMenu = vi.fn();
      const menus: MenuDef[] = [
        ...buildNestedMenus(),
        {
          id: 'monitor',
          path: '/monitor',
          title: '运维监控',
          childrens: [
            { id: 'monitor-metrics', path: '/monitor/metrics', title: '指标大盘' },
          ],
        },
      ];

      render(
        <TestHarness
          menus={menus}
          initialPath="/system/auth/role/assign"
          onClickMenu={onClickMenu}
        />,
      );

      // 打开第一个父 Tab 面板
      fireEvent.click(screen.getByRole('button', { name: '系统管理' }));
      expect(screen.getByRole('dialog', { name: '系统管理' })).toBeInTheDocument();

      // 面板展开时直接点击另一个父 Tab 切换面板
      fireEvent.click(screen.getByRole('button', { name: '运维监控' }));
      expect(screen.getByRole('dialog', { name: '运维监控' })).toBeInTheDocument();
      expect(screen.getByRole('menuitem', { name: '指标大盘' })).toBeInTheDocument();

      // 面板展开时直接点击底部叶子 Tab：关闭面板并导航
      fireEvent.click(screen.getByRole('button', { name: '工作台' }));
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(screen.getByTestId('current-pathname')).toHaveTextContent('/dashboard');
      expect(onClickMenu).toHaveBeenCalledTimes(1);
      expect(onClickMenu).toHaveBeenCalledWith(expect.objectContaining({ id: 'dashboard', path: '/dashboard' }));
    });

    it('restores default expanded active path after manually collapsing a branch, closing, and reopening the same parent tab', () => {
      const menus = buildNestedMenus();

      render(
        <TestHarness
          menus={menus}
          initialPath="/system/auth/role/assign"
        />,
      );

      const parentTab = screen.getByRole('button', { name: '系统管理' });
      fireEvent.click(parentTab);

      const authBranch = screen.getByRole('menuitem', { name: '权限管理' });
      expect(authBranch).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByRole('menuitem', { name: '角色授权' })).toBeInTheDocument();

      // 手动折叠激活分支
      fireEvent.click(authBranch);
      expect(authBranch).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByRole('menuitem', { name: '角色授权' })).toBeNull();

      // 关闭后再打开同一父 Tab，应恢复默认展开激活路径
      fireEvent.click(screen.getByRole('button', { name: '关闭子菜单' }));
      expect(screen.queryByRole('dialog')).toBeNull();

      fireEvent.click(parentTab);
      expect(screen.getByRole('menuitem', { name: '权限管理' })).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByRole('menuitem', { name: '角色授权' })).toHaveAttribute('aria-current', 'page');
    });

    it('isolates duplicate ids across top-level tabs without mis-highlighting or mis-expanding sibling tab items', () => {
      const duplicateIdMenus: MenuDef[] = [
        {
          id: 'tab-a',
          path: '/a',
          title: '业务A',
          childrens: [
            {
              id: 'settings',
              path: '/a/settings',
              title: '设置',
              childrens: [
                {
                  id: 'settings-leaf',
                  path: '/a/settings/detail',
                  title: 'A详情',
                },
              ],
            },
          ],
        },
        {
          id: 'tab-b',
          path: '/b',
          title: '业务B',
          childrens: [
            {
              id: 'settings',
              path: '/b/settings',
              title: '设置',
              childrens: [
                {
                  id: 'settings-leaf',
                  path: '/b/settings/detail',
                  title: 'B详情',
                },
              ],
            },
          ],
        },
      ];

      render(
        <TestHarness
          menus={duplicateIdMenus}
          initialPath="/a/settings/detail"
        />,
      );

      // 打开业务B面板，不应因同名 id: 'settings' 而误展开或误高亮业务B内节点
      fireEvent.click(screen.getByRole('button', { name: '业务B' }));
      expect(screen.getByRole('dialog', { name: '业务B' })).toBeInTheDocument();

      const tabBSettingsBranch = screen.getByRole('menuitem', { name: '设置' });
      expect(tabBSettingsBranch).toHaveAttribute('aria-expanded', 'false');
      expect(tabBSettingsBranch).not.toHaveClass('app_mobile_submenu_sheet__item--active-branch');
      expect(screen.queryByRole('menuitem', { name: 'B详情' })).toBeNull();

      // 手动展开业务B的同名分支后，其子叶子也不得被误高亮
      fireEvent.click(tabBSettingsBranch);
      const tabBLeaf = screen.getByRole('menuitem', { name: 'B详情' });
      expect(tabBLeaf).not.toHaveAttribute('aria-current', 'page');
      expect(tabBLeaf).not.toHaveClass('app_mobile_submenu_sheet__item--active');
    });

    it('does not recreate ResizeObserver or interrupt smooth scroll on route change, and repositions only when container size actually changes', async () => {
      const originalResizeObserver = globalThis.ResizeObserver;
      let resizeObserverConstructCount = 0;
      let latestResizeCallback: ResizeObserverCallback | undefined;

      class ControlledResizeObserver implements ResizeObserver {
        constructor(callback: ResizeObserverCallback) {
          resizeObserverConstructCount += 1;
          latestResizeCallback = callback;
        }

        observe() {}

        unobserve() {}

        disconnect() {}
      }

      globalThis.ResizeObserver = ControlledResizeObserver;

      try {
        installScrollGeometryMock();
        scrollGeometry.clientWidth = 320;
        scrollGeometry.scrollWidth = 800;
        scrollGeometry.buttonMetrics.set('菜单2', { offsetLeft: 240, clientWidth: 80 });
        scrollGeometry.buttonMetrics.set('菜单7', { offsetLeft: 560, clientWidth: 80 });

        const menus = createFlatMenus(8);
        let navigateFn: ReturnType<typeof useNavigate> | undefined;

        render(
          <TestHarness
            menus={menus}
            initialPath="/tab-7"
            onNavigateReady={(nav) => {
              navigateFn = nav;
            }}
          />,
        );

        await act(async () => {
          await new Promise((resolve) => setTimeout(resolve, 30));
        });

        expect(resizeObserverConstructCount).toBe(1);
        expect(scrollGeometry.scrollTo).toHaveBeenCalledWith({
          left: 440,
          behavior: 'auto',
        });

        scrollGeometry.scrollTo.mockClear();

        // 路由切换：ResizeObserver 不应重建，且仅触发一次 smooth 滚动（不被 auto 打断）
        act(() => {
          navigateFn?.('/tab-2');
        });

        expect(resizeObserverConstructCount).toBe(1);
        expect(scrollGeometry.scrollTo).toHaveBeenCalledTimes(1);
        expect(scrollGeometry.scrollTo).toHaveBeenCalledWith({
          left: 120,
          behavior: 'smooth',
        });

        scrollGeometry.scrollTo.mockClear();

        // 容器尺寸未真实变化时触发 ResizeObserver 回调，不应触发 scrollTo
        act(() => {
          latestResizeCallback?.([], {} as ResizeObserver);
        });
        expect(scrollGeometry.scrollTo).not.toHaveBeenCalled();

        // 容器尺寸真实变化（clientWidth: 320 -> 360）时触发 auto 重新定位
        scrollGeometry.clientWidth = 360;
        act(() => {
          latestResizeCallback?.([], {} as ResizeObserver);
        });
        expect(scrollGeometry.scrollTo).toHaveBeenCalledTimes(1);
        expect(scrollGeometry.scrollTo).toHaveBeenCalledWith({
          left: 100,
          behavior: 'auto',
        });
      } finally {
        globalThis.ResizeObserver = originalResizeObserver;
      }
    });
  });

  describe('desktop wheel and mouse drag horizontal scrolling', () => {
    it('translates vertical wheel deltaY into clamped scrollLeft and prevents default when overflowing', () => {
      installScrollGeometryMock();
      scrollGeometry.clientWidth = 320;
      scrollGeometry.scrollWidth = 800;
      scrollGeometry.scrollLeft = 0;

      const menus = createFlatMenus(8);
      const { container } = render(<TestHarness menus={menus} initialPath="/tab-1" />);
      const scrollContainer = container.querySelector('.app_mobile_tab_bar__scroll') as HTMLDivElement;

      const forwardEvent = new WheelEvent('wheel', {
        deltaY: 120,
        deltaX: 0,
        bubbles: true,
        cancelable: true,
      });
      act(() => {
        scrollContainer.dispatchEvent(forwardEvent);
      });

      expect(forwardEvent.defaultPrevented).toBe(true);
      expect(scrollGeometry.scrollLeft).toBe(120);
      expect(container.querySelector('.app_mobile_tab_bar__fade--left')).not.toBeNull();

      // 超过最大可滚范围（800 - 320 = 480）时应 clamp 到 480
      const clampMaxEvent = new WheelEvent('wheel', {
        deltaY: 500,
        deltaX: 0,
        bubbles: true,
        cancelable: true,
      });
      act(() => {
        scrollContainer.dispatchEvent(clampMaxEvent);
      });

      expect(clampMaxEvent.defaultPrevented).toBe(true);
      expect(scrollGeometry.scrollLeft).toBe(480);

      // 反向滚轮超出 0 时应 clamp 到 0
      const clampMinEvent = new WheelEvent('wheel', {
        deltaY: -600,
        deltaX: 0,
        bubbles: true,
        cancelable: true,
      });
      act(() => {
        scrollContainer.dispatchEvent(clampMinEvent);
      });

      expect(clampMinEvent.defaultPrevented).toBe(true);
      expect(scrollGeometry.scrollLeft).toBe(0);
    });

    it('does not intercept wheel events or mutate scrollLeft for horizontal trackpad scroll or non-overflowing container', () => {
      installScrollGeometryMock();
      scrollGeometry.clientWidth = 320;
      scrollGeometry.scrollWidth = 800;
      scrollGeometry.scrollLeft = 50;

      const menus = createFlatMenus(8);
      const { container, rerender } = render(<TestHarness menus={menus} initialPath="/tab-1" />);
      const scrollContainer = container.querySelector('.app_mobile_tab_bar__scroll') as HTMLDivElement;

      // 原生横向滚轮/触控板（|deltaX| >= |deltaY|）
      const horizontalWheelEvent = new WheelEvent('wheel', {
        deltaX: 80,
        deltaY: 10,
        bubbles: true,
        cancelable: true,
      });
      act(() => {
        scrollContainer.dispatchEvent(horizontalWheelEvent);
      });

      expect(horizontalWheelEvent.defaultPrevented).toBe(false);
      expect(scrollGeometry.scrollLeft).toBe(50);

      // 未溢出容器（scrollWidth <= clientWidth）
      scrollGeometry.scrollWidth = 320;
      scrollGeometry.scrollLeft = 0;
      rerender(<TestHarness menus={createFlatMenus(4)} initialPath="/tab-1" />);

      const nonOverflowScrollContainer = container.querySelector('.app_mobile_tab_bar__scroll') as HTMLDivElement;
      const nonOverflowWheelEvent = new WheelEvent('wheel', {
        deltaY: 120,
        deltaX: 0,
        bubbles: true,
        cancelable: true,
      });
      act(() => {
        nonOverflowScrollContainer.dispatchEvent(nonOverflowWheelEvent);
      });

      expect(nonOverflowWheelEvent.defaultPrevented).toBe(false);
      expect(scrollGeometry.scrollLeft).toBe(0);
    });

    it('supports left-button drag above 5px threshold with --dragging class and suppresses immediate post-drag click', () => {
      installScrollGeometryMock();
      scrollGeometry.clientWidth = 320;
      scrollGeometry.scrollWidth = 800;
      scrollGeometry.scrollLeft = 0;

      const onClickMenu = vi.fn();
      const menus: MenuDef[] = [
        { id: 'tab-1', path: '/tab-1', title: '菜单1' },
        { id: 'tab-2', path: '/tab-2', title: '菜单2' },
        {
          id: 'tab-3',
          path: '/tab-3',
          title: '菜单3',
          childrens: [{ id: 'tab-3-1', path: '/tab-3/1', title: '子菜单3-1' }],
        },
        ...createFlatMenus(5).map((item, idx) => ({
          ...item,
          id: `extra-${idx + 4}`,
          path: `/extra-${idx + 4}`,
          title: `菜单${idx + 4}`,
        })),
      ];

      const { container } = render(
        <TestHarness menus={menus} initialPath="/tab-1" onClickMenu={onClickMenu} />,
      );
      const scrollContainer = container.querySelector('.app_mobile_tab_bar__scroll') as HTMLDivElement;
      const leafTab2 = screen.getByRole('button', { name: '菜单2' });
      const parentTab3 = screen.getByRole('button', { name: '菜单3' });

      // 拖拽叶子菜单超过阈值：进入拖拽态，更新 scrollLeft，松手后的紧随 click 被拦截不导航
      fireEvent.mouseDown(leafTab2, { button: 0, clientX: 200 });
      act(() => {
        fireEvent.mouseMove(window, { clientX: 120, buttons: 1 });
      });

      expect(scrollContainer).toHaveClass('app_mobile_tab_bar__scroll--dragging');
      expect(scrollGeometry.scrollLeft).toBe(80);

      act(() => {
        fireEvent.mouseUp(window);
      });
      expect(scrollContainer).not.toHaveClass('app_mobile_tab_bar__scroll--dragging');

      fireEvent.click(leafTab2);
      expect(screen.getByTestId('current-pathname')).toHaveTextContent('/tab-1');
      expect(onClickMenu).not.toHaveBeenCalled();

      // 拖拽父菜单超过阈值：松手后的 click 同样被拦截，不会弹出子菜单
      fireEvent.mouseDown(parentTab3, { button: 0, clientX: 200 });
      act(() => {
        fireEvent.mouseMove(window, { clientX: 150, buttons: 1 });
      });
      expect(scrollContainer).toHaveClass('app_mobile_tab_bar__scroll--dragging');
      expect(scrollGeometry.scrollLeft).toBe(130);

      act(() => {
        fireEvent.mouseUp(window);
      });
      fireEvent.click(parentTab3);
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('treats mouse movement below 5px threshold as normal click and triggers navigation', () => {
      installScrollGeometryMock();
      scrollGeometry.clientWidth = 320;
      scrollGeometry.scrollWidth = 800;
      scrollGeometry.scrollLeft = 0;

      const onClickMenu = vi.fn();
      const menus = createFlatMenus(8);
      const { container } = render(
        <TestHarness menus={menus} initialPath="/tab-1" onClickMenu={onClickMenu} />,
      );
      const scrollContainer = container.querySelector('.app_mobile_tab_bar__scroll') as HTMLDivElement;
      const tab2 = screen.getByRole('button', { name: '菜单2' });

      fireEvent.mouseDown(tab2, { button: 0, clientX: 200 });
      act(() => {
        fireEvent.mouseMove(window, { clientX: 198, buttons: 1 });
      });

      expect(scrollContainer).not.toHaveClass('app_mobile_tab_bar__scroll--dragging');
      expect(scrollGeometry.scrollLeft).toBe(0);

      act(() => {
        fireEvent.mouseUp(window);
      });
      fireEvent.click(tab2);

      expect(screen.getByTestId('current-pathname')).toHaveTextContent('/tab-2');
      expect(onClickMenu).toHaveBeenCalledTimes(1);
      expect(onClickMenu).toHaveBeenCalledWith(expect.objectContaining({ id: 'tab-2', path: '/tab-2' }));
    });

    it('resets click suppression after macrotask timeout when mouseup happens outside without immediate click', async () => {
      installScrollGeometryMock();
      scrollGeometry.clientWidth = 320;
      scrollGeometry.scrollWidth = 800;
      scrollGeometry.scrollLeft = 0;

      const onClickMenu = vi.fn();
      const menus = createFlatMenus(8);
      render(<TestHarness menus={menus} initialPath="/tab-1" onClickMenu={onClickMenu} />);
      const tab2 = screen.getByRole('button', { name: '菜单2' });

      // 拖拽后在外部松手，不触发立即 click
      fireEvent.mouseDown(tab2, { button: 0, clientX: 200 });
      act(() => {
        fireEvent.mouseMove(window, { clientX: 120, buttons: 1 });
      });
      act(() => {
        fireEvent.mouseUp(window);
      });

      // 等待宏任务 setTimeout(..., 0) 复位 suppressClickRef
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10));
      });

      // 下一次真实点击应正常触发导航
      fireEvent.click(tab2);
      expect(screen.getByTestId('current-pathname')).toHaveTextContent('/tab-2');
      expect(onClickMenu).toHaveBeenCalledTimes(1);
    });

    it('ignores non-left mouse buttons and mouseDown within 500ms after touchStart', () => {
      installScrollGeometryMock();
      scrollGeometry.clientWidth = 320;
      scrollGeometry.scrollWidth = 800;
      scrollGeometry.scrollLeft = 0;

      const menus = createFlatMenus(8);
      const { container } = render(<TestHarness menus={menus} initialPath="/tab-1" />);
      const scrollContainer = container.querySelector('.app_mobile_tab_bar__scroll') as HTMLDivElement;

      // 1. 右键（button: 2）不进入拖拽模式
      fireEvent.mouseDown(scrollContainer, { button: 2, clientX: 200 });
      act(() => {
        fireEvent.mouseMove(window, { clientX: 100, buttons: 2 });
      });
      expect(scrollContainer).not.toHaveClass('app_mobile_tab_bar__scroll--dragging');
      expect(scrollGeometry.scrollLeft).toBe(0);
      act(() => {
        fireEvent.mouseUp(window);
      });

      // 2. 触摸后 500ms 保护窗口内触发的合成 mouseDown 不进入拖拽模式
      fireEvent.touchStart(scrollContainer);
      fireEvent.mouseDown(scrollContainer, { button: 0, clientX: 200 });
      act(() => {
        fireEvent.mouseMove(window, { clientX: 100, buttons: 1 });
      });
      expect(scrollContainer).not.toHaveClass('app_mobile_tab_bar__scroll--dragging');
      expect(scrollGeometry.scrollLeft).toBe(0);
      act(() => {
        fireEvent.mouseUp(window);
      });
    });

    it('exits dragging on window blur and ignores subsequent mousemove', () => {
      installScrollGeometryMock();
      scrollGeometry.clientWidth = 320;
      scrollGeometry.scrollWidth = 800;
      scrollGeometry.scrollLeft = 0;

      const menus = createFlatMenus(8);
      const { container } = render(<TestHarness menus={menus} initialPath="/tab-1" />);
      const scrollContainer = container.querySelector('.app_mobile_tab_bar__scroll') as HTMLDivElement;

      fireEvent.mouseDown(scrollContainer, { button: 0, clientX: 200 });
      act(() => {
        fireEvent.mouseMove(window, { clientX: 120, buttons: 1 });
      });
      expect(scrollContainer).toHaveClass('app_mobile_tab_bar__scroll--dragging');
      expect(scrollGeometry.scrollLeft).toBe(80);

      act(() => {
        fireEvent.blur(window);
      });
      expect(scrollContainer).not.toHaveClass('app_mobile_tab_bar__scroll--dragging');

      act(() => {
        fireEvent.mouseMove(window, { clientX: 60, buttons: 1 });
      });
      expect(scrollGeometry.scrollLeft).toBe(80);
    });

    it('ends dragging automatically when mousemove reports buttons: 0', () => {
      installScrollGeometryMock();
      scrollGeometry.clientWidth = 320;
      scrollGeometry.scrollWidth = 800;
      scrollGeometry.scrollLeft = 0;

      const menus = createFlatMenus(8);
      const { container } = render(<TestHarness menus={menus} initialPath="/tab-1" />);
      const scrollContainer = container.querySelector('.app_mobile_tab_bar__scroll') as HTMLDivElement;

      fireEvent.mouseDown(scrollContainer, { button: 0, clientX: 200 });
      act(() => {
        fireEvent.mouseMove(window, { clientX: 120, buttons: 1 });
      });
      expect(scrollContainer).toHaveClass('app_mobile_tab_bar__scroll--dragging');
      expect(scrollGeometry.scrollLeft).toBe(80);

      // 模拟在 iframe 等外部松开导致 mouseup 丢失，下一帧 mousemove buttons === 0
      act(() => {
        fireEvent.mouseMove(window, { clientX: 80, buttons: 0 });
      });
      expect(scrollContainer).not.toHaveClass('app_mobile_tab_bar__scroll--dragging');
      expect(scrollGeometry.scrollLeft).toBe(80);

      // 已清理监听，后续即便带 buttons: 1 也不再继续滚动
      act(() => {
        fireEvent.mouseMove(window, { clientX: 40, buttons: 1 });
      });
      expect(scrollGeometry.scrollLeft).toBe(80);
    });

    it('clears dragging state and listeners when rerendering empty menus and restoring menus', () => {
      installScrollGeometryMock();
      scrollGeometry.clientWidth = 320;
      scrollGeometry.scrollWidth = 800;
      scrollGeometry.scrollLeft = 0;

      const menus = createFlatMenus(8);
      const { container, rerender } = render(<TestHarness menus={menus} initialPath="/tab-1" />);
      const scrollContainer = container.querySelector('.app_mobile_tab_bar__scroll') as HTMLDivElement;

      fireEvent.mouseDown(scrollContainer, { button: 0, clientX: 200 });
      act(() => {
        fireEvent.mouseMove(window, { clientX: 120, buttons: 1 });
      });
      expect(scrollContainer).toHaveClass('app_mobile_tab_bar__scroll--dragging');
      expect(scrollGeometry.scrollLeft).toBe(80);

      rerender(<TestHarness menus={[]} initialPath="/tab-1" />);
      expect(container.querySelector('.app_mobile_tab_bar__scroll')).toBeNull();

      rerender(<TestHarness menus={menus} initialPath="/tab-1" />);
      const restoredContainer = container.querySelector('.app_mobile_tab_bar__scroll') as HTMLDivElement;
      expect(restoredContainer).not.toHaveClass('app_mobile_tab_bar__scroll--dragging');

      act(() => {
        fireEvent.mouseMove(window, { clientX: 40, buttons: 1 });
      });
      expect(scrollGeometry.scrollLeft).toBe(80);
    });

    it('cleans up window drag listeners on unmount during active drag without throwing', () => {
      installScrollGeometryMock();
      scrollGeometry.clientWidth = 320;
      scrollGeometry.scrollWidth = 800;
      scrollGeometry.scrollLeft = 0;

      const removeListenerSpy = vi.spyOn(window, 'removeEventListener');
      const menus = createFlatMenus(8);
      const { container, unmount } = render(<TestHarness menus={menus} initialPath="/tab-1" />);
      const scrollContainer = container.querySelector('.app_mobile_tab_bar__scroll') as HTMLDivElement;

      fireEvent.mouseDown(scrollContainer, { button: 0, clientX: 200 });
      act(() => {
        fireEvent.mouseMove(window, { clientX: 120, buttons: 1 });
      });
      expect(scrollGeometry.scrollLeft).toBe(80);

      removeListenerSpy.mockClear();
      expect(() => unmount()).not.toThrow();

      expect(removeListenerSpy).toHaveBeenCalledWith('mousemove', expect.any(Function));
      expect(removeListenerSpy).toHaveBeenCalledWith('mouseup', expect.any(Function));
      expect(removeListenerSpy).toHaveBeenCalledWith('blur', expect.any(Function));

      expect(() => {
        fireEvent.mouseMove(window, { clientX: 40, buttons: 1 });
      }).not.toThrow();
      expect(scrollGeometry.scrollLeft).toBe(80);
    });

    it('ignores ctrlKey wheel zoom and scales DOM_DELTA_LINE deltaY by 32px per line', () => {
      installScrollGeometryMock();
      scrollGeometry.clientWidth = 320;
      scrollGeometry.scrollWidth = 800;
      scrollGeometry.scrollLeft = 0;

      const menus = createFlatMenus(8);
      const { container } = render(<TestHarness menus={menus} initialPath="/tab-1" />);
      const scrollContainer = container.querySelector('.app_mobile_tab_bar__scroll') as HTMLDivElement;

      const zoomWheelEvent = new WheelEvent('wheel', {
        deltaY: 120,
        deltaX: 0,
        ctrlKey: true,
        bubbles: true,
        cancelable: true,
      });
      act(() => {
        scrollContainer.dispatchEvent(zoomWheelEvent);
      });
      expect(zoomWheelEvent.defaultPrevented).toBe(false);
      expect(scrollGeometry.scrollLeft).toBe(0);

      const lineWheelEvent = new WheelEvent('wheel', {
        deltaY: 3,
        deltaX: 0,
        deltaMode: 1,
        bubbles: true,
        cancelable: true,
      });
      act(() => {
        scrollContainer.dispatchEvent(lineWheelEvent);
      });
      expect(lineWheelEvent.defaultPrevented).toBe(true);
      expect(scrollGeometry.scrollLeft).toBe(96);
    });

    it('toggles --scrollable class based on container overflow', () => {
      installScrollGeometryMock();
      scrollGeometry.clientWidth = 320;
      scrollGeometry.scrollWidth = 800;

      const menus = createFlatMenus(8);
      const { container, rerender } = render(<TestHarness menus={menus} initialPath="/tab-1" />);
      const scrollContainer = container.querySelector('.app_mobile_tab_bar__scroll') as HTMLDivElement;
      expect(scrollContainer).toHaveClass('app_mobile_tab_bar__scroll--scrollable');

      scrollGeometry.scrollWidth = 320;
      rerender(<TestHarness menus={createFlatMenus(4)} initialPath="/tab-1" />);
      const nonOverflowContainer = container.querySelector('.app_mobile_tab_bar__scroll') as HTMLDivElement;
      expect(nonOverflowContainer).not.toHaveClass('app_mobile_tab_bar__scroll--scrollable');
    });

    it('refreshes touch guard window on touchEnd to block subsequent synthetic mouseDown', () => {
      installScrollGeometryMock();
      scrollGeometry.clientWidth = 320;
      scrollGeometry.scrollWidth = 800;
      scrollGeometry.scrollLeft = 0;

      let now = 1000;
      vi.spyOn(Date, 'now').mockImplementation(() => now);

      const menus = createFlatMenus(8);
      const { container } = render(<TestHarness menus={menus} initialPath="/tab-1" />);
      const scrollContainer = container.querySelector('.app_mobile_tab_bar__scroll') as HTMLDivElement;

      fireEvent.touchStart(scrollContainer);

      // 400ms 后触发 touchEnd，刷新触摸保护时间戳为 1400
      now = 1400;
      fireEvent.touchEnd(scrollContainer);

      // 再过 300ms（距离 touchStart 已 700ms > 500ms，但距离 touchEnd 仅 300ms <= 500ms）
      now = 1700;
      fireEvent.mouseDown(scrollContainer, { button: 0, clientX: 200 });
      act(() => {
        fireEvent.mouseMove(window, { clientX: 100, buttons: 1 });
      });

      expect(scrollContainer).not.toHaveClass('app_mobile_tab_bar__scroll--dragging');
      expect(scrollGeometry.scrollLeft).toBe(0);
    });
  });
});
