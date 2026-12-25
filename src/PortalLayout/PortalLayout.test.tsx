import { createRef, useEffect, useState } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App as AntdApp, ConfigProvider as AntdConfigProvider, message, theme as antdTheme } from 'antd';
import { ConfigProvider } from '../ConfigProvider';
import {
  EZ_THEME_SYNC_MESSAGE_TYPE,
  EZ_THEME_SYNC_REQUEST_TYPE,
  EZ_THEME_SYNC_STORAGE_KEY,
  readPersistedLayoutTheme,
  readSyncedLayoutTheme,
  writeSyncedLayoutTheme,
} from '../ThemeSwitcher';
import PortalLayout from './PortalLayout';
import type { PortalLayoutRef, PortalMenuItem, PortalTabItem } from './types';

const responsiveState = vi.hoisted(() => ({
  width: 1440,
}));

vi.mock('../Grid', () => ({
  useResponsive: () => ({
    width: responsiveState.width,
    type: responsiveState.width < 768 ? 'xs' : responsiveState.width < 992 ? 'md' : 'xl',
    isMobile: responsiveState.width < 768,
    isTablet: responsiveState.width >= 768 && responsiveState.width < 992,
    isDesktop: responsiveState.width >= 992,
    breakpoints: {
      xs: responsiveState.width < 576,
      sm: responsiveState.width >= 576 && responsiveState.width < 768,
      md: responsiveState.width >= 768 && responsiveState.width < 992,
      lg: responsiveState.width >= 992 && responsiveState.width < 1200,
      xl: responsiveState.width >= 1200 && responsiveState.width < 1600,
      xxl: responsiveState.width >= 1600,
    },
  }),
}));

const createSampleMenus = (): PortalMenuItem[] => [
  {
    id: 'sys-a',
    title: '系统A',
    type: 'business',
    children: [
      {
        id: 'a-group',
        title: '基础管理',
        type: 'group',
        children: [
          {
            id: 'a-users',
            title: '用户管理',
            path: '/a/users',
            menuParam: 'type=all',
          },
          {
            id: 'a-roles',
            title: '角色管理',
            path: '/a/roles',
          },
          {
            id: 'a-hidden',
            title: '隐藏详情页',
            path: '/a/detail',
            visible: false,
          },
        ],
      },
      {
        id: 'a-pinned',
        title: '固定公告',
        path: '/a/pinned',
        closable: false,
      },
      {
        id: 'a-external',
        title: '外部文档',
        path: 'https://docs.example.com/guide',
        openType: 'window',
      },
      {
        id: 'a-secret',
        title: '受限模块',
        path: '/a/secret',
        permission: 'secret:view',
      },
    ],
  },
  {
    id: 'sys-b',
    title: '系统B',
    type: 'business',
    children: [
      {
        id: 'b-orders',
        title: '订单中心',
        path: '/b/orders',
      },
      {
        id: 'b-audit',
        title: '审计日志',
        path: '/b/audit',
        role: 'auditor',
      },
    ],
  },
];

describe('PortalLayout', () => {
  const originalClipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  const originalMatchMediaDescriptor = Object.getOwnPropertyDescriptor(window, 'matchMedia');

  beforeEach(() => {
    responsiveState.width = 1440;
    window.localStorage.clear();
    vi.restoreAllMocks();
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });
  });

  afterEach(() => {
    window.localStorage.clear();
    if (originalMatchMediaDescriptor) {
      Object.defineProperty(window, 'matchMedia', originalMatchMediaDescriptor);
    } else {
      delete (window as Partial<Window>).matchMedia;
    }
    if (originalClipboardDescriptor) {
      Object.defineProperty(navigator, 'clipboard', originalClipboardDescriptor);
    } else {
      Reflect.deleteProperty(navigator, 'clipboard');
    }
  });

  it('renders default home tab and exposes openMenu, openTab, activeSystemId in renderHome context', () => {
    const menus = createSampleMenus();
    const layoutRef = createRef<PortalLayoutRef>();

    render(
      <PortalLayout
        ref={layoutRef}
        menus={menus}
        homeTab={{ key: 'home', label: '工作台' }}
        renderHome={({ openMenu, openTab, activeSystemId }) => (
          <div data-testid="home-panel" data-system={activeSystemId}>
            <button type="button" onClick={() => openMenu('a-users', 'from=home')}>
              打开用户
            </button>
            <button
              type="button"
              onClick={() =>
                openTab({
                  key: 'custom-help',
                  label: '帮助中心',
                  content: <div data-testid="custom-help-content">帮助内容</div>,
                })
              }
            >
              打开帮助
            </button>
          </div>
        )}
      />
    );

    expect(screen.getByTestId('home-panel')).toHaveAttribute('data-system', 'sys-a');
    expect(layoutRef.current?.getActiveTabKey()).toBe('home');

    fireEvent.click(screen.getByText('打开用户'));
    expect(layoutRef.current?.getActiveTabKey()).toBe('a-users');
    expect(layoutRef.current?.getTabs().find((t) => t.key === 'a-users')?.menuParam).toBe(
      'from=home'
    );

    fireEvent.click(screen.getByText('工作台'));
    fireEvent.click(screen.getByText('打开帮助'));
    expect(layoutRef.current?.getActiveTabKey()).toBe('custom-help');
    expect(screen.getByTestId('custom-help-content')).toBeInTheDocument();
  });

  it('supports multi-system Select switching and single-system / disabled switcher modes', () => {
    const menus = createSampleMenus();
    const onSystemChange = vi.fn();

    const { container, rerender } = render(
      <PortalLayout menus={menus} onSystemChange={onSystemChange} />
    );

    // 多个可用系统时展示 Select 下拉框
    const combobox = screen.getByRole('combobox');
    fireEvent.mouseDown(combobox);
    const sysBOption = document.querySelector(
      '.ant-select-item-option[title="系统B"]'
    ) as HTMLElement;
    expect(sysBOption).not.toBeNull();
    fireEvent.click(sysBOption);

    expect(onSystemChange).toHaveBeenCalledWith('sys-b', menus[1]);
    expect(screen.getByText('订单中心')).toBeInTheDocument();

    // 只有一个可用系统时展示静态标题
    const { container: singleContainer, unmount: unmountSingle } = render(
      <PortalLayout menus={[menus[0]]} />
    );
    expect(singleContainer.querySelector('.portal_layout_system_title')).toHaveTextContent('系统A');
    expect(singleContainer.querySelector('[role="combobox"]')).toBeNull();
    unmountSingle();

    // 关闭系统切换器时直接渲染传入菜单
    rerender(
      <PortalLayout
        menus={[{ id: 'direct-leaf', title: '直连页面', path: '/direct' }]}
        enableSystemSwitch={false}
      />
    );
    expect(container.querySelector('.portal_layout_system_container')).toBeNull();
    expect(screen.getByText('直连页面')).toBeInTheDocument();
  });

  it('opens iframe tab on menu click, updates existing tab when menuParam changes, opens window for openType="window", and supports renderTabContent & resolveMenuUrl', () => {
    const menus = createSampleMenus();
    const layoutRef = createRef<PortalLayoutRef>();
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const onIframeLoad = vi.fn();
    const resolveMenuUrl = vi.fn(
      (menu: PortalMenuItem, param?: string) => `/resolved${menu.path}?p=${param ?? ''}`
    );

    const { container, rerender } = render(
      <PortalLayout
        ref={layoutRef}
        menus={menus}
        resolveMenuUrl={resolveMenuUrl}
        onIframeLoad={onIframeLoad}
      />
    );

    // 点击基础管理展开子菜单并点击用户管理
    fireEvent.click(screen.getByText('基础管理'));
    fireEvent.click(screen.getByText('用户管理'));

    expect(resolveMenuUrl).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'a-users' }),
      'type=all'
    );
    const iframe = container.querySelector('iframe[title="用户管理"]') as HTMLIFrameElement;
    expect(iframe).toHaveAttribute('src', '/resolved/a/users?p=type=all');

    fireEvent.load(iframe);
    expect(onIframeLoad).toHaveBeenCalledWith(
      iframe,
      expect.objectContaining({ key: 'a-users' })
    );

    // 同菜单但参数变化时更新既有页签并递增 refreshVersion
    act(() => {
      layoutRef.current?.openMenu('a-users', 'type=vip');
    });
    const updatedTab = layoutRef.current?.getTabs().find((t) => t.key === 'a-users');
    expect(updatedTab?.menuParam).toBe('type=vip');
    expect(updatedTab?.refreshVersion).toBe(1);
    expect(updatedTab?.url).toBe('/resolved/a/users?p=type=vip');

    // openType === 'window' 调用 window.open（受 resolveMenuUrl 解析）且不新增页签
    fireEvent.click(screen.getByText('外部文档'));
    expect(openSpy).toHaveBeenCalledWith(
      '/resolvedhttps://docs.example.com/guide?p=',
      '_blank',
      'noopener,noreferrer'
    );
    expect(layoutRef.current?.getTabs().some((t) => t.key === 'a-external')).toBe(false);

    // 自定义 renderTabContent 与 helpers (refresh / close)
    const renderTabContent = vi.fn((tab: PortalTabItem, helpers) => (
      <div data-testid={`custom-${tab.key}`}>
        <span>{tab.key}</span>
        <button type="button" onClick={helpers.refresh}>
          刷新自定义
        </button>
        <button type="button" onClick={helpers.close}>
          关闭自定义
        </button>
      </div>
    ));

    rerender(
      <PortalLayout
        ref={layoutRef}
        menus={menus}
        renderTabContent={renderTabContent}
      />
    );

    expect(screen.getByTestId('custom-a-users')).toBeInTheDocument();
    fireEvent.click(screen.getByText('刷新自定义'));
    expect(layoutRef.current?.getTabs().find((t) => t.key === 'a-users')?.refreshVersion).toBe(2);
    fireEvent.click(screen.getByText('关闭自定义'));
    expect(layoutRef.current?.getTabs().some((t) => t.key === 'a-users')).toBe(false);
  });

  it('handles closing current/other/all tabs, protects non-closable tabs, and falls back to home tab', () => {
    const menus = createSampleMenus();
    const layoutRef = createRef<PortalLayoutRef>();
    const onTabClose = vi.fn();

    render(
      <PortalLayout
        ref={layoutRef}
        menus={menus}
        onTabClose={onTabClose}
      />
    );

    act(() => {
      layoutRef.current?.openMenu('a-pinned');
      layoutRef.current?.openMenu('a-users');
      layoutRef.current?.openMenu('a-roles');
    });

    // 不可关闭页签受保护
    act(() => {
      layoutRef.current?.closeTab('a-pinned');
      layoutRef.current?.closeTab('index');
    });
    expect(layoutRef.current?.getTabs().map((t) => t.key)).toEqual([
      'index',
      'a-pinned',
      'a-users',
      'a-roles',
    ]);

    // 关闭当前页签 a-roles，激活切回到前一个页签 a-users
    act(() => {
      layoutRef.current?.closeTab('a-roles');
    });
    expect(onTabClose).toHaveBeenCalledWith('a-roles', 'a-users', expect.any(Array));
    expect(layoutRef.current?.getActiveTabKey()).toBe('a-users');

    // 再打开 a-roles，然后关闭其它页签（保留 a-roles 与不可关闭的 index、a-pinned）
    act(() => {
      layoutRef.current?.openMenu('a-roles');
      layoutRef.current?.closeOtherTabs();
    });
    expect(layoutRef.current?.getTabs().map((t) => t.key)).toEqual([
      'index',
      'a-pinned',
      'a-roles',
    ]);

    // 关闭全部可关闭页签（a-roles 被关闭，index 与 a-pinned 保留）
    act(() => {
      layoutRef.current?.closeAllTabs();
    });
    expect(layoutRef.current?.getTabs().map((t) => t.key)).toEqual(['index', 'a-pinned']);

    // 验证最后一个可关闭页签关闭时回退到首页（无其它固定页签场景）
    const singleClosableRef = createRef<PortalLayoutRef>();
    render(
      <PortalLayout
        ref={singleClosableRef}
        menus={menus}
        initialMenuId="a-users"
      />
    );
    expect(singleClosableRef.current?.getTabs().map((t) => t.key)).toEqual(['a-users']);
    act(() => {
      singleClosableRef.current?.closeTab('a-users');
    });
    expect(singleClosableRef.current?.getTabs().map((t) => t.key)).toEqual(['index']);
    expect(singleClosableRef.current?.getActiveTabKey()).toBe('index');
  });

  it('refreshes active tab via TabActionFloat and copies share link via getTabShareLink & onCopyLink', async () => {
    const menus = createSampleMenus();
    const onTabRefresh = vi.fn();
    const onCopyLink = vi.fn();
    const getTabShareLink = vi.fn((tab: PortalTabItem) => `https://share.local/${tab.key}`);
    const layoutRef = createRef<PortalLayoutRef>();

    const { container } = render(
      <PortalLayout
        ref={layoutRef}
        menus={menus}
        initialMenuId="a-users"
        onTabRefresh={onTabRefresh}
        getTabShareLink={getTabShareLink}
        onCopyLink={onCopyLink}
      />
    );

    // 顶栏外露的刷新按钮直接刷新当前激活页签
    fireEvent.click(screen.getByRole('button', { name: '刷新当前' }));

    expect(onTabRefresh).toHaveBeenCalledWith(
      expect.objectContaining({ key: 'a-users', refreshVersion: 1 })
    );
    const iframe = container.querySelector('iframe[title="用户管理"]') as HTMLIFrameElement;
    expect(iframe.getAttribute('src')).toContain('__r=1');

    fireEvent.click(screen.getByRole('button', { name: '页签操作' }));
    fireEvent.click(screen.getByRole('button', { name: '复制链接' }));

    await waitFor(() => {
      expect(onCopyLink).toHaveBeenCalledWith(
        'https://share.local/a-users',
        true,
        expect.objectContaining({ key: 'a-users' })
      );
    });

    // 无 onCopyLink 时调用默认 message.success
    const successSpy = vi.spyOn(message, 'success').mockImplementation((() => () => {}) as any);
    const noCbRef = createRef<PortalLayoutRef>();
    render(<PortalLayout ref={noCbRef} menus={menus} initialMenuId="a-roles" />);
    const copyBtns = screen.getAllByRole('button', { name: '页签操作' });
    fireEvent.click(copyBtns[copyBtns.length - 1]);
    fireEvent.click(screen.getByRole('button', { name: '复制链接' }));
    await waitFor(() => {
      expect(successSpy).toHaveBeenCalledWith('链接已复制');
    });
  });

  it('hydrates initialMenuId (including visible: false) and initialTab when ready transitions from false to true', () => {
    const menus = createSampleMenus();
    const layoutRef = createRef<PortalLayoutRef>();

    const { rerender } = render(
      <PortalLayout
        ref={layoutRef}
        menus={[]}
        ready={false}
        initialMenuId="a-hidden"
        initialMenuParam="id=42"
      />
    );

    expect(layoutRef.current?.getTabs()).toEqual([]);
    expect(layoutRef.current?.getActiveTabKey()).toBe('');

    rerender(
      <PortalLayout
        ref={layoutRef}
        menus={menus}
        ready
        initialMenuId="a-hidden"
        initialMenuParam="id=42"
      />
    );

    expect(layoutRef.current?.getActiveTabKey()).toBe('a-hidden');
    expect(layoutRef.current?.getTabs()).toHaveLength(1);
    expect(layoutRef.current?.getTabs()[0].url).toContain('/a/detail?id=42');

    // 验证 initialTab 异步水合
    const tabRef = createRef<PortalLayoutRef>();
    const { rerender: rerenderInitialTab } = render(
      <PortalLayout
        ref={tabRef}
        menus={[]}
        ready={false}
        initialTab={{
          key: 'welcome-custom',
          label: '引导页',
          content: <div data-testid="init-tab-content">引导内容</div>,
        }}
      />
    );
    expect(tabRef.current?.getTabs()).toEqual([]);

    rerenderInitialTab(
      <PortalLayout
        ref={tabRef}
        menus={menus}
        ready
        initialTab={{
          key: 'welcome-custom',
          label: '引导页',
          content: <div data-testid="init-tab-content">引导内容</div>,
        }}
      />
    );

    expect(tabRef.current?.getActiveTabKey()).toBe('welcome-custom');
    expect(screen.getByTestId('init-tab-content')).toBeInTheDocument();
  });

  it('persists tabs and respects restorePersistedTabs true vs false', () => {
    const menus = createSampleMenus();
    const storageKey = 'portal_test_persist';

    window.localStorage.setItem(
      storageKey,
      JSON.stringify({
        activeTabKey: 'a-roles',
        tabs: [
          { key: 'a-users', menuParam: 'page=2' },
          { key: 'a-roles' },
          { key: 'a-secret' }, // 无权限应过滤
        ],
      })
    );

    const restoredRef = createRef<PortalLayoutRef>();
    const { unmount } = render(
      <PortalLayout
        ref={restoredRef}
        menus={menus}
        persistTabs
        persistenceKey={storageKey}
        restorePersistedTabs
        checkMenuPermission={(m) => m.permission !== 'secret:view'}
      />
    );

    expect(restoredRef.current?.getTabs().map((t) => t.key)).toEqual(['a-users', 'a-roles']);
    expect(restoredRef.current?.getActiveTabKey()).toBe('a-roles');
    unmount();

    // restorePersistedTabs={false} 时不恢复缓存页签，直接进入首页，且同步覆写/清理缓存
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({
        activeTabKey: 'a-roles',
        tabs: [{ key: 'a-roles' }],
      })
    );

    const freshRef = createRef<PortalLayoutRef>();
    render(
      <PortalLayout
        ref={freshRef}
        menus={menus}
        persistTabs
        persistenceKey={storageKey}
        restorePersistedTabs={false}
      />
    );

    expect(freshRef.current?.getTabs().map((t) => t.key)).toEqual(['index']);
    expect(freshRef.current?.getActiveTabKey()).toBe('index');
    expect(window.localStorage.getItem(storageKey)).toBeNull();
  });

  it('supports controlled and uncontrolled theme, collapsed, and activeSystemId', () => {
    const menus = createSampleMenus();
    const onThemeChange = vi.fn();
    const onCollapsedChange = vi.fn();
    const onSystemChange = vi.fn();

    // 非受控模式
    const { container, rerender } = render(
      <PortalLayout
        menus={menus}
        defaultTheme="dark"
        defaultCollapsed={false}
        defaultActiveSystemId="sys-a"
        onThemeChange={onThemeChange}
        onCollapsedChange={onCollapsedChange}
        onSystemChange={onSystemChange}
      />
    );

    expect(container.querySelector('.portal_layout_theme_dark')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '切换为浅色外观' }));
    expect(onThemeChange).toHaveBeenCalledWith('light');
    expect(container.querySelector('.portal_layout_theme_light')).not.toBeNull();

    const collapseBtn = container.querySelector('.portal_layout_sider_switch_button') as HTMLElement;
    fireEvent.click(collapseBtn);
    expect(onCollapsedChange).toHaveBeenCalledWith(true);
    expect(container.querySelector('.portal_layout_container_header_close')).not.toBeNull();

    // 受控模式：回调触发但未更新 props 前保持受控状态
    onThemeChange.mockClear();
    onCollapsedChange.mockClear();
    rerender(
      <PortalLayout
        menus={menus}
        theme="dark"
        collapsed={false}
        activeSystemId="sys-a"
        onThemeChange={onThemeChange}
        onCollapsedChange={onCollapsedChange}
        onSystemChange={onSystemChange}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: '展开更多主题设置' }));
    fireEvent.click(screen.getByRole('button', { name: '浅色' }));
    expect(onThemeChange).toHaveBeenCalledWith('light');
    expect(container.querySelector('.portal_layout_theme_dark')).not.toBeNull();

    fireEvent.click(container.querySelector('.portal_layout_sider_switch_button') as HTMLElement);
    expect(onCollapsedChange).toHaveBeenCalledWith(true);
    expect(container.querySelector('.portal_layout_container_header_open')).not.toBeNull();

    fireEvent.mouseDown(screen.getByRole('combobox'));
    fireEvent.click(document.querySelector('.ant-select-item-option[title="系统B"]') as HTMLElement);
    expect(onSystemChange).toHaveBeenCalledWith('sys-b', menus[1]);
    expect(screen.queryByText('订单中心')).toBeNull();
  });

  it('handles mobile responsive drawer open/close via mask (stopPropagation) and auto-collapses on menu click', () => {
    responsiveState.width = 375;
    const menus = createSampleMenus();
    const onCollapsedChange = vi.fn();

    const { container } = render(
      <PortalLayout menus={menus} onCollapsedChange={onCollapsedChange} />
    );

    // 移动端默认收起，不渲染遮罩
    expect(container.querySelector('.portal_layout_sider_collapsed_broken')).not.toBeNull();
    expect(container.querySelector('.portal_layout_mobile_mask')).toBeNull();

    // 点击折叠按钮打开抽屉
    fireEvent.click(container.querySelector('.portal_layout_sider_switch_button') as HTMLElement);
    expect(container.querySelector('.portal_layout_sider_open_broken')).not.toBeNull();
    expect(container.querySelector('.portal_layout_container_drawer_open')).not.toBeNull();

    // 点击遮罩关闭抽屉，且因 stopPropagation 只触发一次 onCollapsedChange(true)
    onCollapsedChange.mockClear();
    const mask = container.querySelector('.portal_layout_mobile_mask') as HTMLElement;
    expect(mask).not.toBeNull();
    fireEvent.click(mask);
    expect(onCollapsedChange).toHaveBeenCalledTimes(1);
    expect(onCollapsedChange).toHaveBeenCalledWith(true);
    expect(container.querySelector('.portal_layout_sider_collapsed_broken')).not.toBeNull();

    // 重新打开抽屉并点击菜单，应自动收起抽屉
    fireEvent.click(container.querySelector('.portal_layout_sider_switch_button') as HTMLElement);
    fireEvent.click(screen.getByText('固定公告'));
    expect(container.querySelector('.portal_layout_sider_collapsed_broken')).not.toBeNull();
  });

  it('exposes complete imperative PortalLayoutRef API', () => {
    const menus = createSampleMenus();
    const layoutRef = createRef<PortalLayoutRef>();

    const { container } = render(<PortalLayout ref={layoutRef} menus={menus} />);

    act(() => {
      expect(layoutRef.current?.openMenu('a-users')).toBe(true);
      expect(layoutRef.current?.openMenu('missing')).toBe(false);
      layoutRef.current?.openTab({ key: 'custom-1', label: '自定义一', path: '/c1' });
      layoutRef.current?.activateTab('a-users');
    });
    expect(layoutRef.current?.getActiveTabKey()).toBe('a-users');
    expect(layoutRef.current?.getTabs().map((t) => t.key)).toEqual([
      'index',
      'a-users',
      'custom-1',
    ]);

    act(() => {
      layoutRef.current?.refreshTab('a-users');
    });
    expect(layoutRef.current?.getTabs().find((t) => t.key === 'a-users')?.refreshVersion).toBe(1);

    act(() => {
      layoutRef.current?.closeOtherTabs('custom-1');
    });
    expect(layoutRef.current?.getTabs().map((t) => t.key)).toEqual(['index', 'custom-1']);

    act(() => {
      layoutRef.current?.closeTab('custom-1');
    });
    expect(layoutRef.current?.getTabs().map((t) => t.key)).toEqual(['index']);

    act(() => {
      layoutRef.current?.openMenu('a-users');
      layoutRef.current?.closeAllTabs();
    });
    expect(layoutRef.current?.getTabs().map((t) => t.key)).toEqual(['index']);

    act(() => {
      layoutRef.current?.setActiveSystem('sys-b');
    });
    expect(screen.getByText('订单中心')).toBeInTheDocument();

    act(() => {
      layoutRef.current?.setCollapsed(true);
      layoutRef.current?.setTheme('light');
    });
    expect(container.querySelector('.portal_layout_container_header_close')).not.toBeNull();
    expect(container.querySelector('.portal_layout_theme_light')).not.toBeNull();
  });

  it('filters menus via checkMenuPermission and ConfigProvider hasPermission / hasRole', () => {
    const menus = createSampleMenus();

    const { rerender } = render(
      <ConfigProvider
        value={{
          hasPermission: (perm) => perm !== 'secret:view',
          hasRole: (role) => role === 'auditor',
        }}
      >
        <PortalLayout menus={menus} />
      </ConfigProvider>
    );

    expect(screen.queryByText('受限模块')).toBeNull();
    expect(screen.getByText('固定公告')).toBeInTheDocument();

    // 切换到系统B验证 role 权限放行
    fireEvent.mouseDown(screen.getByRole('combobox'));
    fireEvent.click(document.querySelector('.ant-select-item-option[title="系统B"]') as HTMLElement);
    expect(screen.getByText('审计日志')).toBeInTheDocument();

    // 传入自定义 checkMenuPermission 时优先使用自定义校验
    rerender(
      <ConfigProvider
        value={{
          hasPermission: () => true,
          hasRole: () => true,
        }}
      >
        <PortalLayout
          menus={menus}
          checkMenuPermission={(menu) => menu.id !== 'a-pinned'}
        />
      </ConfigProvider>
    );
    expect(screen.queryByText('固定公告')).toBeNull();
  });

  it('renders custom slots and triggers logo, user menu, and logout callbacks', () => {
    const menus = createSampleMenus();
    const onLogoClick = vi.fn();
    const onLogout = vi.fn();
    const onUserMenuClick = vi.fn();

    const { container } = render(
      <PortalLayout
        menus={menus}
        appName="统一门户"
        onLogoClick={onLogoClick}
        siderExtra={<div data-testid="sider-extra">快捷入口</div>}
        siderFooter={<div data-testid="sider-footer">v1.0.0</div>}
        headerLeftExtra={<div data-testid="header-left-extra">环境:测试</div>}
        headerRightRender={(defaultNode) => (
          <div data-testid="header-right-wrapper">
            <span data-testid="header-right-badge">PRO</span>
            {defaultNode}
          </div>
        )}
        headerExtra={<span data-testid="header-extra">消息(2)</span>}
        userInfo={{ userName: '管理员' }}
        userMenuItems={[{ key: 'profile', label: '个人资料' }]}
        onUserMenuClick={onUserMenuClick}
        onLogout={onLogout}
      />
    );

    fireEvent.click(container.querySelector('.portal_layout_brand') as HTMLElement);
    expect(onLogoClick).toHaveBeenCalledTimes(1);

    expect(screen.getByTestId('sider-extra')).toHaveTextContent('快捷入口');
    expect(screen.getByTestId('sider-footer')).toHaveTextContent('v1.0.0');
    expect(screen.getByTestId('header-left-extra')).toHaveTextContent('环境:测试');
    expect(screen.getByTestId('header-right-badge')).toHaveTextContent('PRO');
    expect(screen.getByTestId('header-extra')).toHaveTextContent('消息(2)');
    expect(screen.getByText('您好:管理员')).toBeInTheDocument();
  });

  it('handles openType="window" empty path guard and resolveMenuUrl integration', () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const resolveMenuUrl = vi.fn((menu: PortalMenuItem, param?: string) =>
      menu.id === 'win-empty' ? '   ' : `https://sso.example.com${menu.path}?token=1&p=${param ?? ''}`
    );
    const menus: PortalMenuItem[] = [
      { id: 'win-empty', title: '空外链', path: '', openType: 'window' },
      { id: 'win-custom', title: '带解析外链', path: '/ext', menuParam: 'a=1', openType: 'window' },
    ];
    const layoutRef = createRef<PortalLayoutRef>();

    render(
      <PortalLayout
        ref={layoutRef}
        menus={menus}
        enableSystemSwitch={false}
        resolveMenuUrl={resolveMenuUrl}
      />
    );

    act(() => {
      expect(layoutRef.current?.openMenu('win-empty')).toBe(false);
    });
    expect(openSpy).not.toHaveBeenCalled();

    act(() => {
      expect(layoutRef.current?.openMenu('win-custom')).toBe(true);
    });
    expect(openSpy).toHaveBeenCalledWith(
      'https://sso.example.com/ext?token=1&p=a=1',
      '_blank',
      'noopener,noreferrer'
    );
  });

  it('keeps accurate activeSystemId and exact onSystemChange count during rapid sequential PortalLayoutRef calls in same tick', () => {
    const menus = createSampleMenus();
    const onSystemChange = vi.fn();
    const layoutRef = createRef<PortalLayoutRef>();

    const { container } = render(
      <PortalLayout
        ref={layoutRef}
        menus={menus}
        checkMenuPermission={() => true}
        onSystemChange={onSystemChange}
      />
    );

    // 同一 tick 内先切到 sys-b 再切回 sys-a，应触发两次切换且最终停留在 sys-a
    act(() => {
      layoutRef.current?.openMenu('b-orders');
      layoutRef.current?.openMenu('a-users');
    });
    expect(onSystemChange).toHaveBeenCalledTimes(2);
    expect(onSystemChange).toHaveBeenNthCalledWith(1, 'sys-b', menus[1]);
    expect(onSystemChange).toHaveBeenNthCalledWith(2, 'sys-a', menus[0]);
    expect(container.querySelector('.ant-select-content')).toHaveAttribute('title', '系统A');

    // 同一 tick 内连续打开同一系统 sys-b 下两个菜单，onSystemChange('sys-b') 只应触发一次
    onSystemChange.mockClear();
    act(() => {
      layoutRef.current?.openMenu('b-orders');
      layoutRef.current?.openMenu('b-audit');
    });
    expect(onSystemChange).toHaveBeenCalledTimes(1);
    expect(onSystemChange).toHaveBeenCalledWith('sys-b', menus[1]);
    expect(container.querySelector('.ant-select-content')).toHaveAttribute('title', '系统B');
    expect(layoutRef.current?.getActiveTabKey()).toBe('b-audit');
  });

  it('falls back immediately to first valid system when dynamic menus remove or revoke current internalSystemId', () => {
    const menus = createSampleMenus();
    const layoutRef = createRef<PortalLayoutRef>();

    const { rerender } = render(
      <PortalLayout
        ref={layoutRef}
        menus={menus}
        checkMenuPermission={() => true}
      />
    );

    act(() => {
      layoutRef.current?.setActiveSystem('sys-b');
    });
    expect(screen.getByText('订单中心')).toBeInTheDocument();

    // 动态移除 sys-b 后应立即回退到 sys-a
    rerender(
      <PortalLayout
        ref={layoutRef}
        menus={[menus[0]]}
        checkMenuPermission={() => true}
      />
    );
    expect(screen.getByText('固定公告')).toBeInTheDocument();

    // 重新切回 sys-b，然后通过权限收回 sys-b 下全部菜单，应回退到 sys-a
    rerender(
      <PortalLayout
        ref={layoutRef}
        menus={menus}
        checkMenuPermission={() => true}
      />
    );
    act(() => {
      layoutRef.current?.setActiveSystem('sys-b');
    });
    expect(screen.getByText('订单中心')).toBeInTheDocument();

    rerender(
      <PortalLayout
        ref={layoutRef}
        menus={menus}
        checkMenuPermission={(m) => m.id !== 'b-orders' && m.id !== 'b-audit'}
      />
    );
    expect(screen.getByText('固定公告')).toBeInTheDocument();
  });

  it('does not clear existing localStorage persisted tabs when persistTabs={true} and menus is initially empty', () => {
    const menus = createSampleMenus();
    const storageKey = 'portal_empty_menus_guard';
    const initialPayload = JSON.stringify({
      activeTabKey: 'a-users',
      tabs: [{ key: 'a-users', menuParam: 'page=3' }],
    });
    window.localStorage.setItem(storageKey, initialPayload);

    const { rerender } = render(
      <PortalLayout
        menus={[]}
        ready={false}
        persistTabs
        persistenceKey={storageKey}
      />
    );

    // ready=false 且 menus=[] 时不应清空现有持久化数据
    expect(window.localStorage.getItem(storageKey)).toBe(initialPayload);

    // 即使 ready=true 但 menus 仍为空数组，也不应清空已有缓存
    rerender(
      <PortalLayout
        menus={[]}
        ready
        persistTabs
        persistenceKey={storageKey}
      />
    );
    expect(window.localStorage.getItem(storageKey)).toBe(initialPayload);

    // 菜单到达后应保留有效持久化数据（此处挂载新实例模拟异步加载完成）
    const hydratedRef = createRef<PortalLayoutRef>();
    render(
      <PortalLayout
        ref={hydratedRef}
        menus={menus}
        ready
        persistTabs
        persistenceKey={storageKey}
      />
    );
    expect(hydratedRef.current?.getTabs().map((t) => t.key)).toEqual(['a-users']);
  });

  it('fires tab lifecycle callbacks accurately across inactive close, closeAllTabs, closeOtherTabs no-op, and openTab with home key', () => {
    const menus = createSampleMenus();
    const onTabChange = vi.fn();
    const onTabsChange = vi.fn();
    const layoutRef = createRef<PortalLayoutRef>();

    render(
      <PortalLayout
        ref={layoutRef}
        menus={menus}
        onTabChange={onTabChange}
        onTabsChange={onTabsChange}
      />
    );

    act(() => {
      layoutRef.current?.openMenu('a-users');
      layoutRef.current?.openMenu('a-roles');
    });

    // 当前激活页签为 a-roles，关闭非激活页签 a-users 不应触发 onTabChange
    onTabChange.mockClear();
    act(() => {
      layoutRef.current?.closeTab('a-users');
    });
    expect(onTabChange).not.toHaveBeenCalled();
    expect(layoutRef.current?.getActiveTabKey()).toBe('a-roles');

    // closeOtherTabs('non-existent') 应为空操作
    onTabChange.mockClear();
    onTabsChange.mockClear();
    act(() => {
      layoutRef.current?.closeOtherTabs('non-existent');
    });
    expect(onTabChange).not.toHaveBeenCalled();
    expect(onTabsChange).not.toHaveBeenCalled();

    // 激活首页（不可关闭）并再打开一个可关闭页签后执行 closeAllTabs，首页保持激活且不触发 onTabChange
    act(() => {
      layoutRef.current?.activateTab('index');
    });
    onTabChange.mockClear();
    act(() => {
      layoutRef.current?.closeAllTabs();
    });
    expect(layoutRef.current?.getActiveTabKey()).toBe('index');
    expect(onTabChange).not.toHaveBeenCalled();

    // openTab 使用首页 key 更新内容时应保留 isHome 标识
    act(() => {
      layoutRef.current?.openTab({
        key: 'index',
        label: '新首页',
        content: <div data-testid="updated-home">新首页内容</div>,
      });
    });
    const homeItem = layoutRef.current?.getTabs().find((t) => t.key === 'index');
    expect(homeItem?.isHome).toBe(true);
  });

  it('supports closable homeTab and closes cleanly without auto-respawning home tab', () => {
    const menus = createSampleMenus();
    const layoutRef = createRef<PortalLayoutRef>();

    const { container } = render(
      <PortalLayout
        ref={layoutRef}
        menus={menus}
        homeTab={{ key: 'index', label: '可关闭首页', closable: true }}
      />
    );

    const closeIcon = container.querySelector('.portal_top_tab_bar_close') as HTMLElement;
    expect(closeIcon).not.toBeNull();

    fireEvent.click(closeIcon);
    expect(layoutRef.current?.getTabs()).toEqual([]);
    expect(layoutRef.current?.getActiveTabKey()).toBe('');
  });

  it('ignores openType="window" menus for initialMenuId and persistTabs restoration', () => {
    const menus = createSampleMenus();
    const storageKey = 'portal_ignore_window_restore';

    window.localStorage.setItem(
      storageKey,
      JSON.stringify({
        activeTabKey: 'a-external',
        tabs: [
          { key: 'a-external' },
          { key: 'a-users' },
        ],
      })
    );

    const layoutRef = createRef<PortalLayoutRef>();
    render(
      <PortalLayout
        ref={layoutRef}
        menus={menus}
        initialMenuId="a-external"
        persistTabs
        persistenceKey={storageKey}
        restorePersistedTabs
      />
    );

    expect(layoutRef.current?.getTabs().map((t) => t.key)).toEqual(['a-users']);
    expect(layoutRef.current?.getActiveTabKey()).toBe('a-users');
  });

  it('triggers onCollapsedChange when crossing responsive breakpoint in uncontrolled and controlled modes', () => {
    const menus = createSampleMenus();
    const onCollapsedChange = vi.fn();

    // 非受控模式：桌面 -> 窄屏 -> 桌面
    responsiveState.width = 1440;
    const { rerender } = render(
      <PortalLayout menus={menus} onCollapsedChange={onCollapsedChange} />
    );
    expect(onCollapsedChange).not.toHaveBeenCalled();

    responsiveState.width = 1024;
    rerender(<PortalLayout menus={menus} onCollapsedChange={onCollapsedChange} />);
    expect(onCollapsedChange).toHaveBeenCalledWith(true);

    responsiveState.width = 1440;
    rerender(<PortalLayout menus={menus} onCollapsedChange={onCollapsedChange} />);
    expect(onCollapsedChange).toHaveBeenCalledWith(false);

    // 受控模式：collapsed={false} 时跨入窄屏触发 onCollapsedChange(true)
    const controlledChange = vi.fn();
    responsiveState.width = 1440;
    const { rerender: rerenderControlled } = render(
      <PortalLayout menus={menus} collapsed={false} onCollapsedChange={controlledChange} />
    );

    responsiveState.width = 1024;
    rerenderControlled(
      <PortalLayout menus={menus} collapsed={false} onCollapsedChange={controlledChange} />
    );
    expect(controlledChange).toHaveBeenCalledWith(true);
  });

  it('preserves exact initial iframe URL without __r=0 when appendTimestamp={false} or resolveMenuUrl is used', () => {
    const menus = createSampleMenus();

    const { container } = render(
      <PortalLayout
        menus={menus}
        initialMenuId="a-users"
        appendTimestamp={false}
      />
    );
    const iframeNoTs = container.querySelector('iframe[title="用户管理"]') as HTMLIFrameElement;
    expect(iframeNoTs).toHaveAttribute('src', '/a/users?type=all');

    const { container: customContainer } = render(
      <PortalLayout
        menus={menus}
        initialMenuId="a-roles"
        resolveMenuUrl={(menu) => `/custom-entry${menu.path}?fixed=1`}
      />
    );
    const iframeCustom = customContainer.querySelector(
      'iframe[title="角色管理"]'
    ) as HTMLIFrameElement;
    expect(iframeCustom).toHaveAttribute('src', '/custom-entry/a/roles?fixed=1');
  });

  it('omits sidebar section labels and renders compact system switcher row with indicator dot', () => {
    const menus = createSampleMenus();
    const { container } = render(
      <PortalLayout menus={menus} checkMenuPermission={() => true} />
    );

    expect(screen.queryByText('CURRENT SYSTEM')).not.toBeInTheDocument();
    expect(screen.queryByText('PLATFORM')).not.toBeInTheDocument();
    expect(container.querySelector('.portal_layout_system_label')).toBeNull();
    expect(container.querySelector('.portal_layout_section')).toBeNull();
    expect(
      container.querySelector('.portal_layout_system_row .portal_layout_system_dot')
    ).toBeInTheDocument();
  });

  it('supports Antd v6 ConfigProvider theme customization, darkAlgorithm, nested multi-themes, dynamic prefixCls, and App feedback', async () => {
    const menus = createSampleMenus();

    const { container } = render(
      <AntdConfigProvider
        prefixCls="custom"
        iconPrefixCls="customicon"
        theme={{
          algorithm: antdTheme.darkAlgorithm,
          token: {
            colorPrimary: '#722ed1',
            borderRadius: 12,
          },
        }}
      >
        <AntdApp>
          <PortalLayout menus={menus} initialMenuId="a-users" />
        </AntdApp>
      </AntdConfigProvider>
    );

    const rootBox = container.querySelector('.portal_layout_box') as HTMLElement;
    expect(rootBox).not.toBeNull();
    const rootHash = Array.from(rootBox.classList).find((cls) => cls.startsWith('ez-css-'));
    expect(rootHash).toBeTruthy();

    const siderWrapper = container.querySelector('.portal_sider_menu_wrapper') as HTMLElement;
    expect(Array.from(siderWrapper.classList).some((cls) => cls.startsWith('ez-css-'))).toBe(true);

    const headerBox = container.querySelector('.portal_header_menu_box') as HTMLElement;
    expect(Array.from(headerBox.classList).some((cls) => cls.startsWith('ez-css-'))).toBe(true);

    const tabBar = container.querySelector('.portal_top_tab_bar') as HTMLElement;
    expect(Array.from(tabBar.classList).some((cls) => cls.startsWith('ez-css-'))).toBe(true);

    const iframeContainer = container.querySelector('.portal_iframe_container') as HTMLElement;
    expect(Array.from(iframeContainer.classList).some((cls) => cls.startsWith('ez-css-'))).toBe(true);

    const tabActionBox = container.querySelector('.portal_tab_action_header') as HTMLElement;
    expect(Array.from(tabActionBox.classList).some((cls) => cls.startsWith('ez-css-'))).toBe(true);

    // 验证系统选择器弹层挂载了相同 hashId
    const combobox = screen.getByRole('combobox');
    fireEvent.mouseDown(combobox);
    const selectDropdown = document.querySelector('.portal_layout_select_dropdown') as HTMLElement;
    expect(selectDropdown).not.toBeNull();
    expect(selectDropdown).toHaveClass(rootHash as string);

    // 验证样式表已注入定制主色（darkAlgorithm 衍生色）与自定义 prefixCls
    const expectedDarkPrimary = antdTheme.getDesignToken({
      algorithm: antdTheme.darkAlgorithm,
      token: { colorPrimary: '#722ed1', borderRadius: 12 },
    }).colorPrimary;
    const allStyles = Array.from(document.head.querySelectorAll('style'))
      .map((el) => el.textContent || '')
      .join('\n');
    expect(allStyles).toContain(`--portal-primary:${expectedDarkPrimary}`);
    expect(allStyles).toContain('.custom-layout');
    expect(allStyles).toContain('.custom-menu');

    // 验证嵌套多主题各自生成独立 hashId
    const { container: nestedContainer } = render(
      <AntdConfigProvider theme={{ token: { colorPrimary: '#1677ff' } }}>
        <div data-testid="theme-a">
          <PortalLayout menus={menus} />
        </div>
        <AntdConfigProvider theme={{ token: { colorPrimary: '#eb2f96' } }}>
          <div data-testid="theme-b">
            <PortalLayout menus={menus} />
          </div>
        </AntdConfigProvider>
      </AntdConfigProvider>
    );

    const boxA = nestedContainer.querySelector('[data-testid="theme-a"] .portal_layout_box') as HTMLElement;
    const boxB = nestedContainer.querySelector('[data-testid="theme-b"] .portal_layout_box') as HTMLElement;
    const hashA = Array.from(boxA.classList).find((cls) => cls.startsWith('ez-css-'));
    const hashB = Array.from(boxB.classList).find((cls) => cls.startsWith('ez-css-'));
    expect(hashA).toBeTruthy();
    expect(hashB).toBeTruthy();
    expect(hashA).not.toBe(hashB);

    // 验证 <App> 包裹下复制链接通过 feedback.message 正常触发且不抛错
    fireEvent.click(screen.getAllByRole('button', { name: '页签操作' })[0]);
    fireEvent.click(screen.getByRole('button', { name: '复制链接' }));
    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalled();
    });
  });

  it('defaults to light sidebar and syncs Sider/Menu theme when toggling between light and dark modes', () => {
    const menus = createSampleMenus();
    const layoutRef = createRef<PortalLayoutRef>();

    const { container } = render(<PortalLayout ref={layoutRef} menus={menus} />);

    // 默认浅色状态下左侧菜单栏为 .portal_layout_theme_light，Sider 与 Menu 均为浅色
    expect(container.querySelector('.portal_layout_theme_light')).not.toBeNull();
    expect(container.querySelector('.portal_layout_theme_dark')).toBeNull();
    expect(container.querySelector('.ant-layout-sider-light')).not.toBeNull();
    expect(container.querySelector('.ant-menu-light')).not.toBeNull();
    expect(layoutRef.current?.getThemeConfig()).toMatchObject({
      mode: 'light',
      siderTheme: 'light',
    });

    // 切换为暗黑模式，侧栏与 Menu 同步切为暗色
    fireEvent.click(screen.getByRole('button', { name: '切换为暗黑外观' }));
    expect(container.querySelector('.portal_layout_theme_dark')).not.toBeNull();
    expect(container.querySelector('.ant-layout-sider-dark')).not.toBeNull();
    expect(container.querySelector('.ant-menu-dark')).not.toBeNull();
    expect(layoutRef.current?.getThemeConfig()).toMatchObject({
      mode: 'dark',
      siderTheme: 'dark',
    });

    // 从暗黑模式切回浅色模式，左侧菜单栏与 Sider/Menu 同步切回浅色
    fireEvent.click(screen.getByRole('button', { name: '切换为浅色外观' }));
    expect(container.querySelector('.portal_layout_theme_light')).not.toBeNull();
    expect(container.querySelector('.portal_layout_theme_dark')).toBeNull();
    expect(container.querySelector('.ant-layout-sider-light')).not.toBeNull();
    expect(container.querySelector('.ant-menu-light')).not.toBeNull();
    expect(layoutRef.current?.getThemeConfig()).toMatchObject({
      mode: 'light',
      siderTheme: 'light',
    });
  });

  it('preserves active tab React state without unmounting when switching primary color via ThemeSwitcher', () => {
    const menus = createSampleMenus();
    const layoutRef = createRef<PortalLayoutRef>();
    const onMount = vi.fn();
    const onUnmount = vi.fn();

    const StatefulCounterTab = () => {
      const [count, setCount] = useState(0);
      useEffect(() => {
        onMount();
        return () => onUnmount();
      }, []);
      return (
        <div>
          <span data-testid="tab-counter">{count}</span>
          <button type="button" onClick={() => setCount((prev) => prev + 1)}>
            计数加一
          </button>
        </div>
      );
    };

    const { container } = render(
      <PortalLayout
        ref={layoutRef}
        menus={menus}
        initialTab={{
          key: 'counter-tab',
          label: '计数器页签',
          content: <StatefulCounterTab />,
        }}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: '计数加一' }));
    expect(screen.getByTestId('tab-counter')).toHaveTextContent('1');
    expect(onMount).toHaveBeenCalledTimes(1);
    expect(onUnmount).not.toHaveBeenCalled();

    // 点击侧栏底部方案 C 外露“翡翠绿”主色点
    fireEvent.click(screen.getByRole('button', { name: '切换全局主色为翡翠绿' }));

    // 页签未卸载重建，内部 state 保持为 1
    expect(screen.getByTestId('tab-counter')).toHaveTextContent('1');
    expect(onMount).toHaveBeenCalledTimes(1);
    expect(onUnmount).not.toHaveBeenCalled();

    // ref.getThemeConfig().colorPrimary 与内部样式表同步更新为 #00b96b
    expect(layoutRef.current?.getThemeConfig().colorPrimary).toBe('#00b96b');
    const rootBox = container.querySelector('.portal_layout_box') as HTMLElement;
    const rootHash = Array.from(rootBox.classList).find((cls) => cls.startsWith('ez-css-'));
    expect(rootHash).toBeTruthy();
    const scopedStyles = Array.from(document.head.querySelectorAll('style'))
      .map((el) => el.textContent || '')
      .filter((text) => text.includes(rootHash as string))
      .join('\n');
    expect(scopedStyles).toContain('--portal-primary:#00b96b');
  });

  it('inherits outer ConfigProvider dark theme and colorPrimary without overriding outer styles when themeConfig is omitted', () => {
    const menus = createSampleMenus();
    const layoutRef = createRef<PortalLayoutRef>();

    const { container } = render(
      <AntdConfigProvider
        theme={{
          token: { colorPrimary: '#00b96b' },
          algorithm: antdTheme.darkAlgorithm,
        }}
      >
        <PortalLayout ref={layoutRef} menus={menus} />
      </AntdConfigProvider>
    );

    expect(layoutRef.current?.getThemeConfig()).toMatchObject({
      mode: 'dark',
      siderTheme: 'dark',
      colorPrimary: '#00b96b',
    });

    // 不覆盖外层暗黑样式：侧栏与样式表保持外层 darkAlgorithm 风格
    expect(container.querySelector('.portal_layout_theme_dark')).not.toBeNull();
    expect(container.querySelector('.ant-layout-sider-dark')).not.toBeNull();
    const expectedDarkPrimary = antdTheme.getDesignToken({
      algorithm: antdTheme.darkAlgorithm,
      token: { colorPrimary: '#00b96b' },
    }).colorPrimary;
    const rootBox = container.querySelector('.portal_layout_box') as HTMLElement;
    const rootHash = Array.from(rootBox.classList).find((cls) => cls.startsWith('ez-css-'));
    const scopedStyles = Array.from(document.head.querySelectorAll('style'))
      .map((el) => el.textContent || '')
      .filter((text) => text.includes(rootHash as string))
      .join('\n');
    expect(scopedStyles).toContain(`--portal-primary:${expectedDarkPrimary}`);
  });

  it('supports controlled/uncontrolled themeConfig, setThemeConfig, and mode="system" matchMedia updates', () => {
    const menus = createSampleMenus();
    const onThemeConfigChange = vi.fn();
    const uncontrolledRef = createRef<PortalLayoutRef>();

    // 非受控 defaultThemeConfig + ref.setThemeConfig
    const { container, rerender } = render(
      <PortalLayout
        ref={uncontrolledRef}
        menus={menus}
        defaultThemeConfig={{
          mode: 'light',
          colorPrimary: '#722ed1',
          compact: false,
          borderRadius: 6,
        }}
        onThemeConfigChange={onThemeConfigChange}
      />
    );

    expect(uncontrolledRef.current?.getThemeConfig()).toMatchObject({
      mode: 'light',
      siderTheme: 'light',
      colorPrimary: '#722ed1',
      compact: false,
      borderRadius: 6,
    });

    act(() => {
      uncontrolledRef.current?.setThemeConfig({ compact: true, borderRadius: 10 });
    });
    expect(onThemeConfigChange).toHaveBeenCalledWith({
      mode: 'light',
      siderTheme: 'light',
      colorPrimary: '#722ed1',
      compact: true,
      borderRadius: 10,
    });
    expect(uncontrolledRef.current?.getThemeConfig()).toMatchObject({
      compact: true,
      borderRadius: 10,
    });

    // 受控 themeConfig：回调触发但 props 未变更前保持受控值
    onThemeConfigChange.mockClear();
    rerender(
      <PortalLayout
        ref={uncontrolledRef}
        menus={menus}
        themeConfig={{
          mode: 'light',
          siderTheme: 'light',
          colorPrimary: '#1677ff',
          compact: false,
          borderRadius: 6,
        }}
        onThemeConfigChange={onThemeConfigChange}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: '切换全局主色为火山橙' }));
    expect(onThemeConfigChange).toHaveBeenCalledWith({
      mode: 'light',
      siderTheme: 'light',
      colorPrimary: '#fa541c',
      compact: false,
      borderRadius: 6,
    });
    expect(uncontrolledRef.current?.getThemeConfig().colorPrimary).toBe('#1677ff');

    act(() => {
      uncontrolledRef.current?.setThemeConfig({ mode: 'dark' });
    });
    expect(onThemeConfigChange).toHaveBeenCalledWith({
      mode: 'dark',
      siderTheme: 'dark',
      colorPrimary: '#1677ff',
      compact: false,
      borderRadius: 6,
    });
    expect(container.querySelector('.portal_layout_theme_light')).not.toBeNull();

    // mode='system' 响应 matchMedia('(prefers-color-scheme: dark)') 动态变化
    let systemMatches = false;
    const listeners = new Set<(event: MediaQueryListEvent) => void>();
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        get matches() {
          return query === '(prefers-color-scheme: dark)' ? systemMatches : false;
        },
        media: query,
        onchange: null,
        addListener: vi.fn((cb: (event: MediaQueryListEvent) => void) => listeners.add(cb)),
        removeListener: vi.fn((cb: (event: MediaQueryListEvent) => void) => listeners.delete(cb)),
        addEventListener: vi.fn((_type: string, cb: (event: MediaQueryListEvent) => void) =>
          listeners.add(cb)
        ),
        removeEventListener: vi.fn((_type: string, cb: (event: MediaQueryListEvent) => void) =>
          listeners.delete(cb)
        ),
        dispatchEvent: vi.fn(),
      })),
    });

    // 清除前段非受控切换持久化的缓存，避免干扰 mode='system' 初始模式验证
    window.localStorage.clear();

    const systemRef = createRef<PortalLayoutRef>();
    const { container: systemContainer } = render(
      <PortalLayout
        ref={systemRef}
        menus={menus}
        defaultThemeConfig={{ mode: 'system' }}
      />
    );

    expect(systemContainer.querySelector('.portal_layout_theme_light')).not.toBeNull();
    expect(systemContainer.querySelector('.ant-layout-sider-light')).not.toBeNull();

    act(() => {
      systemMatches = true;
      listeners.forEach((cb) =>
        cb({ matches: true, media: '(prefers-color-scheme: dark)' } as MediaQueryListEvent)
      );
    });
    expect(systemContainer.querySelector('.portal_layout_theme_dark')).not.toBeNull();
    expect(systemContainer.querySelector('.ant-layout-sider-dark')).not.toBeNull();
    expect(systemContainer.querySelector('.ant-menu-dark')).not.toBeNull();

    act(() => {
      systemMatches = false;
      listeners.forEach((cb) =>
        cb({ matches: false, media: '(prefers-color-scheme: dark)' } as MediaQueryListEvent)
      );
    });
    expect(systemContainer.querySelector('.portal_layout_theme_light')).not.toBeNull();
    expect(systemContainer.querySelector('.ant-layout-sider-light')).not.toBeNull();
    expect(systemContainer.querySelector('.ant-menu-light')).not.toBeNull();
  });

  it('activates internal dark/light Antd theme for defaultTheme="dark", outer dark + theme="light", and guards controlled theme (C1 regression)', () => {
    const menus = createSampleMenus();
    const expectedDarkLayoutBg = antdTheme.getDesignToken({
      algorithm: antdTheme.darkAlgorithm,
    }).colorBgLayout;
    const expectedLightLayoutBg = antdTheme.getDesignToken({
      algorithm: antdTheme.defaultAlgorithm,
    }).colorBgLayout;

    // 1. 外层默认浅色下，<PortalLayout defaultTheme="dark" /> 内部注入 CSS 必须处于暗黑态
    const { container: defaultDarkContainer, unmount: unmountDefaultDark } = render(
      <PortalLayout menus={menus} defaultTheme="dark" />
    );
    expect(defaultDarkContainer.querySelector('.portal_layout_theme_dark')).not.toBeNull();
    const defaultDarkBox = defaultDarkContainer.querySelector('.portal_layout_box') as HTMLElement;
    const defaultDarkHash = Array.from(defaultDarkBox.classList).find((cls) => cls.startsWith('ez-css-'));
    const defaultDarkStyles = Array.from(document.head.querySelectorAll('style'))
      .map((el) => el.textContent || '')
      .filter((text) => text.includes(defaultDarkHash as string))
      .join('\n');
    expect(defaultDarkStyles).toContain(`--portal-page-bg:${expectedDarkLayoutBg}`);
    expect(defaultDarkStyles).not.toContain(`--portal-page-bg:${expectedLightLayoutBg}`);
    unmountDefaultDark();

    // 2. 外层 darkAlgorithm 包裹 <PortalLayout theme="light" /> 时，侧栏与内部样式均切换回浅色背景
    const { container: forcedLightContainer, unmount: unmountForcedLight } = render(
      <AntdConfigProvider theme={{ algorithm: antdTheme.darkAlgorithm }}>
        <PortalLayout menus={menus} theme="light" />
      </AntdConfigProvider>
    );
    expect(forcedLightContainer.querySelector('.portal_layout_theme_light')).not.toBeNull();
    const forcedLightBox = forcedLightContainer.querySelector('.portal_layout_box') as HTMLElement;
    const forcedLightHash = Array.from(forcedLightBox.classList).find((cls) => cls.startsWith('ez-css-'));
    const forcedLightStyles = Array.from(document.head.querySelectorAll('style'))
      .map((el) => el.textContent || '')
      .filter((text) => text.includes(forcedLightHash as string))
      .join('\n');
    expect(forcedLightStyles).toContain(`--portal-page-bg:${expectedLightLayoutBg}`);
    expect(forcedLightStyles).not.toContain('--portal-page-bg:#000000');
    expect(forcedLightStyles).not.toContain('--portal-card-bg:#141414');
    unmountForcedLight();

    // 3. 受控 <PortalLayout theme="dark" /> 点击切浅色（外部不更新 theme）时，不副作用篡改内部主题
    const onThemeChange = vi.fn();
    const onThemeConfigChange = vi.fn();
    const controlledRef = createRef<PortalLayoutRef>();
    const { container: controlledContainer } = render(
      <PortalLayout
        ref={controlledRef}
        menus={menus}
        theme="dark"
        onThemeChange={onThemeChange}
        onThemeConfigChange={onThemeConfigChange}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: '切换为浅色外观' }));
    expect(onThemeChange).toHaveBeenCalledWith('light');
    expect(onThemeConfigChange).toHaveBeenCalledWith(
      expect.objectContaining({ mode: 'light', siderTheme: 'light' })
    );
    expect(controlledContainer.querySelector('.portal_layout_theme_dark')).not.toBeNull();
    expect(controlledRef.current?.getThemeConfig()).toMatchObject({
      mode: 'dark',
      siderTheme: 'dark',
    });

    const controlledBox = controlledContainer.querySelector('.portal_layout_box') as HTMLElement;
    const controlledHash = Array.from(controlledBox.classList).find((cls) => cls.startsWith('ez-css-'));
    const controlledStyles = Array.from(document.head.querySelectorAll('style'))
      .map((el) => el.textContent || '')
      .filter((text) => text.includes(controlledHash as string))
      .join('\n');
    expect(controlledStyles).toContain(`--portal-page-bg:${expectedDarkLayoutBg}`);
  });

  it('keeps default #1677ff primary without double-darkening drift under outer darkAlgorithm without seed colorPrimary (H2 regression)', () => {
    const menus = createSampleMenus();
    const layoutRef = createRef<PortalLayoutRef>();

    render(
      <AntdConfigProvider theme={{ algorithm: antdTheme.darkAlgorithm }}>
        <PortalLayout ref={layoutRef} menus={menus} />
      </AntdConfigProvider>
    );

    expect(layoutRef.current?.getThemeConfig().colorPrimary).toBe('#1677ff');

    // 切换紧凑模式与切回浅色模式，colorPrimary 仍严格保持 #1677ff
    fireEvent.click(screen.getByRole('button', { name: '展开更多主题设置' }));
    fireEvent.click(screen.getByRole('button', { name: '紧凑' }));
    expect(layoutRef.current?.getThemeConfig()).toMatchObject({
      mode: 'dark',
      compact: true,
      colorPrimary: '#1677ff',
    });

    fireEvent.click(screen.getByRole('button', { name: '切换为浅色外观' }));
    expect(layoutRef.current?.getThemeConfig()).toMatchObject({
      mode: 'light',
      siderTheme: 'light',
      compact: true,
      colorPrimary: '#1677ff',
    });
  });

  it('preserves sequential same-tick setThemeConfig calls and skips redundant callbacks on repeated clicks (H3 regression)', () => {
    const menus = createSampleMenus();
    const layoutRef = createRef<PortalLayoutRef>();
    const onThemeChange = vi.fn();
    const onThemeConfigChange = vi.fn();

    render(
      <PortalLayout
        ref={layoutRef}
        menus={menus}
        onThemeChange={onThemeChange}
        onThemeConfigChange={onThemeConfigChange}
      />
    );

    // 同一 tick 连续调用 setThemeConfig，两次修改均应保留
    act(() => {
      layoutRef.current?.setThemeConfig({ mode: 'dark' });
      layoutRef.current?.setThemeConfig({ colorPrimary: '#00b96b' });
    });

    expect(layoutRef.current?.getThemeConfig()).toMatchObject({
      mode: 'dark',
      siderTheme: 'dark',
      colorPrimary: '#00b96b',
    });
    expect(onThemeConfigChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        mode: 'dark',
        siderTheme: 'dark',
        colorPrimary: '#00b96b',
      })
    );

    // 重复点击当前已选中的主色圆点与已激活的外观模式按钮，不应重复触发回调
    onThemeChange.mockClear();
    onThemeConfigChange.mockClear();

    fireEvent.click(screen.getByRole('button', { name: '切换全局主色为翡翠绿' }));
    fireEvent.click(screen.getByRole('button', { name: '展开更多主题设置' }));
    fireEvent.click(screen.getByRole('button', { name: '暗黑' }));

    expect(onThemeChange).not.toHaveBeenCalled();
    expect(onThemeConfigChange).not.toHaveBeenCalled();
  });

  it('prioritizes mode="light" over siderTheme="dark" and keeps both React tab state and iframe DOM instance mounted across mode and compact toggles (M1/M4 regression)', () => {
    const menus = createSampleMenus();
    const m1Ref = createRef<PortalLayoutRef>();

    // M1：mode='light' 与 siderTheme='dark' 同时传入时，左侧菜单栏仍为浅色且不允许暗色侧栏
    const { container: m1Container, unmount: unmountM1 } = render(
      <PortalLayout
        ref={m1Ref}
        menus={menus}
        themeConfig={{ mode: 'light', siderTheme: 'dark' }}
        initialMenuId="a-users"
      />
    );
    expect(m1Container.querySelector('.portal_layout_theme_light')).not.toBeNull();
    expect(m1Container.querySelector('.portal_layout_theme_dark')).toBeNull();
    expect(m1Ref.current?.getThemeConfig()).toMatchObject({
      mode: 'light',
      siderTheme: 'light',
    });
    unmountM1();

    // M4：非受控下实际完成 light -> dark -> light 与 compact 切换，全程保持 React 状态与 iframe DOM 实例不卸载
    const layoutRef = createRef<PortalLayoutRef>();

    const StatefulKeepAliveTab = () => {
      const [count, setCount] = useState(0);
      return (
        <div>
          <span data-testid="keepalive-count">{count}</span>
          <button type="button" onClick={() => setCount((prev) => prev + 1)}>
            递增保活计数
          </button>
        </div>
      );
    };

    const { container } = render(
      <PortalLayout
        ref={layoutRef}
        menus={menus}
        defaultThemeConfig={{ mode: 'light' }}
        initialMenuId="a-users"
      />
    );

    const iframeBefore = container.querySelector('iframe[title="用户管理"]') as HTMLIFrameElement;
    expect(iframeBefore).not.toBeNull();

    act(() => {
      layoutRef.current?.openTab({
        key: 'keepalive-react',
        label: '保活页签',
        content: <StatefulKeepAliveTab />,
      });
    });

    fireEvent.click(screen.getByRole('button', { name: '递增保活计数' }));
    expect(screen.getByTestId('keepalive-count')).toHaveTextContent('1');

    // light -> dark
    act(() => {
      layoutRef.current?.setThemeConfig({ mode: 'dark' });
    });
    expect(container.querySelector('.portal_layout_theme_dark')).not.toBeNull();
    expect(container.querySelector('.portal_layout_theme_light')).toBeNull();
    expect(layoutRef.current?.getThemeConfig()).toMatchObject({
      mode: 'dark',
      siderTheme: 'dark',
    });
    expect(container.querySelector('iframe[title="用户管理"]')).toBe(iframeBefore);
    expect(screen.getByTestId('keepalive-count')).toHaveTextContent('1');

    // compact: false -> true
    act(() => {
      layoutRef.current?.setThemeConfig({ compact: true });
    });
    expect(layoutRef.current?.getThemeConfig().compact).toBe(true);

    // dark -> light
    act(() => {
      layoutRef.current?.setThemeConfig({ mode: 'light' });
    });
    expect(container.querySelector('.portal_layout_theme_light')).not.toBeNull();
    expect(container.querySelector('.portal_layout_theme_dark')).toBeNull();
    expect(layoutRef.current?.getThemeConfig()).toMatchObject({
      mode: 'light',
      siderTheme: 'light',
    });

    // compact: true -> false
    act(() => {
      layoutRef.current?.setThemeConfig({ compact: false });
    });

    const iframeAfter = container.querySelector('iframe[title="用户管理"]') as HTMLIFrameElement;
    expect(iframeAfter).toBe(iframeBefore);
    expect(screen.getByTestId('keepalive-count')).toHaveTextContent('1');
  });

  it('safely ignores explicit undefined fields in setThemeConfig patch while updating mode', () => {
    const menus = createSampleMenus();
    const layoutRef = createRef<PortalLayoutRef>();

    const { container } = render(
      <PortalLayout
        ref={layoutRef}
        menus={menus}
        defaultThemeConfig={{
          mode: 'light',
          colorPrimary: '#00b96b',
          compact: true,
          borderRadius: 10,
        }}
      />
    );

    expect(() => {
      act(() => {
        layoutRef.current?.setThemeConfig({
          mode: 'dark',
          colorPrimary: undefined,
          compact: undefined,
          borderRadius: undefined,
        });
      });
    }).not.toThrow();

    expect(container.querySelector('.portal_layout_theme_dark')).not.toBeNull();
    expect(layoutRef.current?.getThemeConfig()).toEqual({
      mode: 'dark',
      siderTheme: 'dark',
      colorPrimary: '#00b96b',
      compact: true,
      borderRadius: 10,
    });
  });

  it('writes initial theme to localStorage and broadcasts postMessage to loaded same-origin iframes on theme changes (Plan A)', () => {
    const menus = createSampleMenus();
    const { container } = render(<PortalLayout menus={menus} />);

    // 挂载即同步初始主题到默认 localStorage key
    expect(readSyncedLayoutTheme(EZ_THEME_SYNC_STORAGE_KEY)).toEqual({
      mode: 'light',
      siderTheme: 'light',
      resolvedDark: false,
      colorPrimary: '#1677ff',
      compact: false,
      borderRadius: 6,
    });

    // 打开同域 iframe 页签并触发 load
    fireEvent.click(screen.getByText('基础管理'));
    fireEvent.click(screen.getByText('用户管理'));

    const iframe = container.querySelector('iframe[title="用户管理"]') as HTMLIFrameElement;
    expect(iframe).not.toBeNull();
    const iframePostMessage = vi.fn();
    Object.defineProperty(iframe, 'contentWindow', {
      configurable: true,
      value: { postMessage: iframePostMessage },
    });

    fireEvent.load(iframe);
    expect(iframePostMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        type: EZ_THEME_SYNC_MESSAGE_TYPE,
        storageKey: EZ_THEME_SYNC_STORAGE_KEY,
        payload: expect.objectContaining({
          mode: 'light',
          siderTheme: 'light',
          resolvedDark: false,
          colorPrimary: '#1677ff',
        }),
      }),
      window.location.origin,
    );

    // 切换暗黑外观与翡翠绿主色，应同步更新 localStorage 并向已加载 iframe 定向广播 postMessage
    iframePostMessage.mockClear();
    fireEvent.click(screen.getByRole('button', { name: '切换为暗黑外观' }));
    fireEvent.click(screen.getByRole('button', { name: '切换全局主色为翡翠绿' }));

    const expectedPayload = {
      mode: 'dark',
      siderTheme: 'dark',
      resolvedDark: true,
      colorPrimary: '#00b96b',
      compact: false,
      borderRadius: 6,
    };
    expect(readSyncedLayoutTheme(EZ_THEME_SYNC_STORAGE_KEY)).toEqual(expectedPayload);
    expect(iframePostMessage).toHaveBeenLastCalledWith(
      expect.objectContaining({
        type: EZ_THEME_SYNC_MESSAGE_TYPE,
        storageKey: EZ_THEME_SYNC_STORAGE_KEY,
        payload: expectedPayload,
        timestamp: expect.any(Number),
      }),
      window.location.origin,
    );
  });

  it('replies to same-origin child handshake requests, pushes subsequent updates, prunes closed windows, and ignores cross-origin requests', () => {
    const menus = createSampleMenus();
    render(<PortalLayout menus={menus} />);

    const dispatchHandshake = (origin: string, source: unknown, storageKey = EZ_THEME_SYNC_STORAGE_KEY) => {
      const event = new MessageEvent('message', {
        origin,
        data: {
          type: EZ_THEME_SYNC_REQUEST_TYPE,
          storageKey,
        },
      });
      Object.defineProperty(event, 'source', {
        configurable: true,
        value: source,
      });
      window.dispatchEvent(event);
    };

    const evilChild = { postMessage: vi.fn(), closed: false };
    dispatchHandshake('https://evil.example', evilChild);
    expect(evilChild.postMessage).not.toHaveBeenCalled();

    const sameOriginChild = { postMessage: vi.fn(), closed: false };
    dispatchHandshake(window.location.origin, sameOriginChild);
    expect(sameOriginChild.postMessage).toHaveBeenCalledTimes(1);
    expect(sameOriginChild.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        type: EZ_THEME_SYNC_MESSAGE_TYPE,
        storageKey: EZ_THEME_SYNC_STORAGE_KEY,
        payload: expect.objectContaining({
          mode: 'light',
          resolvedDark: false,
          colorPrimary: '#1677ff',
        }),
      }),
      window.location.origin,
    );

    // 后续主题变更继续推送给已完成握手的同源子窗口
    sameOriginChild.postMessage.mockClear();
    fireEvent.click(screen.getByRole('button', { name: '切换为暗黑外观' }));
    expect(sameOriginChild.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        type: EZ_THEME_SYNC_MESSAGE_TYPE,
        payload: expect.objectContaining({
          mode: 'dark',
          siderTheme: 'dark',
          resolvedDark: true,
        }),
      }),
      window.location.origin,
    );

    // 子窗口关闭后自动剔除，不再发送消息
    sameOriginChild.postMessage.mockClear();
    sameOriginChild.closed = true;
    fireEvent.click(screen.getByRole('button', { name: '切换全局主色为翡翠绿' }));
    expect(sameOriginChild.postMessage).not.toHaveBeenCalled();
  });

  it('handles syncThemeToIframe={false} cleanly with persistTheme={false} and default persistTheme={true}', () => {
    const menus = createSampleMenus();

    // 1. syncThemeToIframe={false} + persistTheme={false}：既不写 localStorage，也不广播 postMessage 与回复握手
    const { container: disabledAllContainer, unmount: unmountDisabledAll } = render(
      <PortalLayout
        menus={menus}
        initialMenuId="a-users"
        syncThemeToIframe={false}
        persistTheme={false}
      />,
    );

    expect(window.localStorage.getItem(EZ_THEME_SYNC_STORAGE_KEY)).toBeNull();

    const iframeNoPersist = disabledAllContainer.querySelector('iframe[title="用户管理"]') as HTMLIFrameElement;
    const iframeNoPersistPostMessage = vi.fn();
    Object.defineProperty(iframeNoPersist, 'contentWindow', {
      configurable: true,
      value: { postMessage: iframeNoPersistPostMessage },
    });
    fireEvent.load(iframeNoPersist);

    const childWindowNoPersist = { postMessage: vi.fn(), closed: false };
    const handshakeNoPersist = new MessageEvent('message', {
      origin: window.location.origin,
      data: {
        type: EZ_THEME_SYNC_REQUEST_TYPE,
        storageKey: EZ_THEME_SYNC_STORAGE_KEY,
      },
    });
    Object.defineProperty(handshakeNoPersist, 'source', {
      configurable: true,
      value: childWindowNoPersist,
    });
    window.dispatchEvent(handshakeNoPersist);

    fireEvent.click(screen.getByRole('button', { name: '切换为暗黑外观' }));
    fireEvent.click(screen.getByRole('button', { name: '切换全局主色为翡翠绿' }));

    expect(window.localStorage.getItem(EZ_THEME_SYNC_STORAGE_KEY)).toBeNull();
    expect(iframeNoPersistPostMessage).not.toHaveBeenCalled();
    expect(childWindowNoPersist.postMessage).not.toHaveBeenCalled();
    unmountDisabledAll();

    // 2. syncThemeToIframe={false} + 默认 persistTheme={true}：不广播 postMessage 与回复握手，但本地切换仍写入 localStorage 并在重挂时恢复
    const { container: persistOnlyContainer, unmount: unmountPersistOnly } = render(
      <PortalLayout menus={menus} initialMenuId="a-users" syncThemeToIframe={false} />,
    );

    expect(window.localStorage.getItem(EZ_THEME_SYNC_STORAGE_KEY)).toBeNull();

    const iframePersistOnly = persistOnlyContainer.querySelector('iframe[title="用户管理"]') as HTMLIFrameElement;
    const iframePersistOnlyPostMessage = vi.fn();
    Object.defineProperty(iframePersistOnly, 'contentWindow', {
      configurable: true,
      value: { postMessage: iframePersistOnlyPostMessage },
    });
    fireEvent.load(iframePersistOnly);

    const childWindowPersistOnly = { postMessage: vi.fn(), closed: false };
    const handshakePersistOnly = new MessageEvent('message', {
      origin: window.location.origin,
      data: {
        type: EZ_THEME_SYNC_REQUEST_TYPE,
        storageKey: EZ_THEME_SYNC_STORAGE_KEY,
      },
    });
    Object.defineProperty(handshakePersistOnly, 'source', {
      configurable: true,
      value: childWindowPersistOnly,
    });
    window.dispatchEvent(handshakePersistOnly);

    fireEvent.click(screen.getByRole('button', { name: '切换为暗黑外观' }));
    fireEvent.click(screen.getByRole('button', { name: '切换全局主色为翡翠绿' }));

    expect(iframePersistOnlyPostMessage).not.toHaveBeenCalled();
    expect(childWindowPersistOnly.postMessage).not.toHaveBeenCalled();
    expect(readPersistedLayoutTheme(EZ_THEME_SYNC_STORAGE_KEY)).toEqual({
      mode: 'dark',
      siderTheme: 'dark',
      resolvedDark: true,
      colorPrimary: '#00b96b',
      compact: false,
      borderRadius: 6,
    });
    unmountPersistOnly();

    const remountRef = createRef<PortalLayoutRef>();
    const { container: remountContainer } = render(
      <PortalLayout
        ref={remountRef}
        menus={menus}
        initialMenuId="a-users"
        syncThemeToIframe={false}
      />,
    );

    expect(remountContainer.querySelector('.portal_layout_theme_dark')).not.toBeNull();
    expect(remountRef.current?.getThemeConfig()).toEqual({
      mode: 'dark',
      siderTheme: 'dark',
      colorPrimary: '#00b96b',
      compact: false,
      borderRadius: 6,
    });
  });

  it('isolates both localStorage and postMessage channel when custom themeStorageKey is specified', () => {
    const menus = createSampleMenus();
    const customKey = 'custom-portal:theme-channel';
    const { container } = render(
      <PortalLayout menus={menus} initialMenuId="a-users" themeStorageKey={customKey} />,
    );

    expect(window.localStorage.getItem(EZ_THEME_SYNC_STORAGE_KEY)).toBeNull();
    expect(readSyncedLayoutTheme(customKey)).toMatchObject({
      mode: 'light',
      colorPrimary: '#1677ff',
    });

    const iframe = container.querySelector('iframe[title="用户管理"]') as HTMLIFrameElement;
    const iframePostMessage = vi.fn();
    Object.defineProperty(iframe, 'contentWindow', {
      configurable: true,
      value: { postMessage: iframePostMessage },
    });
    fireEvent.load(iframe);
    expect(iframePostMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        type: EZ_THEME_SYNC_MESSAGE_TYPE,
        storageKey: customKey,
      }),
      window.location.origin,
    );

    // 默认通道握手请求被忽略，匹配 customKey 的握手请求正常应答
    const defaultChannelChild = { postMessage: vi.fn(), closed: false };
    const customChannelChild = { postMessage: vi.fn(), closed: false };

    const defaultEvent = new MessageEvent('message', {
      origin: window.location.origin,
      data: {
        type: EZ_THEME_SYNC_REQUEST_TYPE,
        storageKey: EZ_THEME_SYNC_STORAGE_KEY,
      },
    });
    Object.defineProperty(defaultEvent, 'source', {
      configurable: true,
      value: defaultChannelChild,
    });
    window.dispatchEvent(defaultEvent);
    expect(defaultChannelChild.postMessage).not.toHaveBeenCalled();

    const customEvent = new MessageEvent('message', {
      origin: window.location.origin,
      data: {
        type: EZ_THEME_SYNC_REQUEST_TYPE,
        storageKey: customKey,
      },
    });
    Object.defineProperty(customEvent, 'source', {
      configurable: true,
      value: customChannelChild,
    });
    window.dispatchEvent(customEvent);
    expect(customChannelChild.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        type: EZ_THEME_SYNC_MESSAGE_TYPE,
        storageKey: customKey,
      }),
      window.location.origin,
    );
  });

  it('does not emit duplicate postMessage broadcasts across unrelated rerenders with inline themeConfig object literals', () => {
    const menus = createSampleMenus();
    const { container, rerender } = render(
      <PortalLayout
        menus={menus}
        initialMenuId="a-users"
        appName="门户一"
        themeConfig={{ mode: 'dark', colorPrimary: '#00b96b' }}
      />,
    );

    const iframe = container.querySelector('iframe[title="用户管理"]') as HTMLIFrameElement;
    const iframePostMessage = vi.fn();
    Object.defineProperty(iframe, 'contentWindow', {
      configurable: true,
      value: { postMessage: iframePostMessage },
    });
    fireEvent.load(iframe);
    expect(iframePostMessage).toHaveBeenCalledTimes(1);

    // 传入全新内联对象字面量（值未变）与无关属性变更，不应重复触发广播
    iframePostMessage.mockClear();
    rerender(
      <PortalLayout
        menus={menus}
        initialMenuId="a-users"
        appName="门户二"
        themeConfig={{ mode: 'dark', colorPrimary: '#00b96b' }}
      />,
    );
    expect(iframePostMessage).not.toHaveBeenCalled();
  });

  it('clears previous child window references when themeStorageKey switches from channel-A to channel-B', () => {
    const menus = createSampleMenus();
    const { rerender } = render(<PortalLayout menus={menus} themeStorageKey="channel-A" />);

    const dispatchHandshake = (source: unknown, storageKey: string) => {
      const event = new MessageEvent('message', {
        origin: window.location.origin,
        data: {
          type: EZ_THEME_SYNC_REQUEST_TYPE,
          storageKey,
        },
      });
      Object.defineProperty(event, 'source', {
        configurable: true,
        value: source,
      });
      window.dispatchEvent(event);
    };

    const childA = { postMessage: vi.fn(), closed: false };
    dispatchHandshake(childA, 'channel-A');
    expect(childA.postMessage).toHaveBeenCalledTimes(1);
    expect(childA.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        type: EZ_THEME_SYNC_MESSAGE_TYPE,
        storageKey: 'channel-A',
      }),
      window.location.origin,
    );

    // 切换通道到 channel-B 后，旧通道子窗口应被清理，后续 channel-B 主题变更不再发往 childA
    childA.postMessage.mockClear();
    rerender(<PortalLayout menus={menus} themeStorageKey="channel-B" />);

    const childB = { postMessage: vi.fn(), closed: false };
    dispatchHandshake(childB, 'channel-B');
    expect(childB.postMessage).toHaveBeenCalledTimes(1);

    childB.postMessage.mockClear();
    fireEvent.click(screen.getByRole('button', { name: '切换为暗黑外观' }));

    expect(childA.postMessage).not.toHaveBeenCalled();
    expect(childB.postMessage).toHaveBeenCalledTimes(1);
    expect(childB.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        type: EZ_THEME_SYNC_MESSAGE_TYPE,
        storageKey: 'channel-B',
        payload: expect.objectContaining({
          mode: 'dark',
          resolvedDark: true,
        }),
      }),
      window.location.origin,
    );
  });

  it('persists theme by default (persistTheme={true}), restores on remount without resetting storage, and replies dark theme to iframe handshake', () => {
    const menus = createSampleMenus();
    const { unmount } = render(<PortalLayout menus={menus} initialMenuId="a-users" />);

    fireEvent.click(screen.getByRole('button', { name: '切换为暗黑外观' }));
    fireEvent.click(screen.getByRole('button', { name: '切换全局主色为翡翠绿' }));
    fireEvent.click(screen.getByRole('button', { name: '展开更多主题设置' }));
    fireEvent.click(screen.getByRole('button', { name: '紧凑' }));
    fireEvent.click(screen.getByRole('button', { name: '10' }));

    const expectedPersistedPayload = {
      mode: 'dark',
      siderTheme: 'dark',
      resolvedDark: true,
      colorPrimary: '#00b96b',
      compact: true,
      borderRadius: 10,
    };
    expect(readPersistedLayoutTheme(EZ_THEME_SYNC_STORAGE_KEY)).toEqual(expectedPersistedPayload);
    unmount();

    const remountRef = createRef<PortalLayoutRef>();
    const { container: remountContainer } = render(
      <PortalLayout ref={remountRef} menus={menus} initialMenuId="a-users" />,
    );

    // 自动恢复为暗黑 + #00b96b + 紧凑 + 圆角 10，且挂载时不会把 localStorage 覆盖回浅色
    expect(remountContainer.querySelector('.portal_layout_theme_dark')).not.toBeNull();
    expect(remountContainer.querySelector('.portal_layout_theme_light')).toBeNull();
    expect(remountRef.current?.getThemeConfig()).toEqual({
      mode: 'dark',
      siderTheme: 'dark',
      colorPrimary: '#00b96b',
      compact: true,
      borderRadius: 10,
    });
    expect(readPersistedLayoutTheme(EZ_THEME_SYNC_STORAGE_KEY)).toEqual(expectedPersistedPayload);
    expect(readSyncedLayoutTheme(EZ_THEME_SYNC_STORAGE_KEY)).toEqual(expectedPersistedPayload);

    // 新挂载同源 iframe 握手会收到暗黑 + #00b96b + 紧凑 + 圆角 10
    const childWindow = { postMessage: vi.fn(), closed: false };
    const handshakeEvent = new MessageEvent('message', {
      origin: window.location.origin,
      data: {
        type: EZ_THEME_SYNC_REQUEST_TYPE,
        storageKey: EZ_THEME_SYNC_STORAGE_KEY,
      },
    });
    Object.defineProperty(handshakeEvent, 'source', {
      configurable: true,
      value: childWindow,
    });
    window.dispatchEvent(handshakeEvent);

    expect(childWindow.postMessage).toHaveBeenCalledTimes(1);
    expect(childWindow.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        type: EZ_THEME_SYNC_MESSAGE_TYPE,
        storageKey: EZ_THEME_SYNC_STORAGE_KEY,
        payload: expectedPersistedPayload,
      }),
      window.location.origin,
    );
  });

  it('does not lock subsequent outer dark PortalLayout to light via transient mirror written by un-interacted default mount', () => {
    const menus = createSampleMenus();

    // 挂载未交互的默认 PortalLayout 后卸载（仅写入 persisted: false 瞬时镜像）
    const { unmount } = render(<PortalLayout menus={menus} />);
    expect(readSyncedLayoutTheme(EZ_THEME_SYNC_STORAGE_KEY)?.mode).toBe('light');
    expect(readPersistedLayoutTheme(EZ_THEME_SYNC_STORAGE_KEY)).toBeNull();
    unmount();

    // 在暗黑外层 AntdConfigProvider 下挂载新 PortalLayout，应正确继承外层暗黑主题
    const darkOuterRef = createRef<PortalLayoutRef>();
    const { container } = render(
      <AntdConfigProvider theme={{ algorithm: antdTheme.darkAlgorithm }}>
        <PortalLayout ref={darkOuterRef} menus={menus} />
      </AntdConfigProvider>,
    );

    expect(container.querySelector('.portal_layout_theme_dark')).not.toBeNull();
    expect(container.querySelector('.portal_layout_theme_light')).toBeNull();
    expect(darkOuterRef.current?.getThemeConfig()).toMatchObject({
      mode: 'dark',
      siderTheme: 'dark',
    });
  });

  it('does not restore persisted localStorage theme or overwrite it on toggle when persistTheme={false}', () => {
    const menus = createSampleMenus();
    const prePersistedDark = {
      mode: 'dark' as const,
      siderTheme: 'dark' as const,
      resolvedDark: true,
      colorPrimary: '#00b96b',
      compact: true,
      borderRadius: 10,
    };
    writeSyncedLayoutTheme(prePersistedDark);
    const rawBefore = window.localStorage.getItem(EZ_THEME_SYNC_STORAGE_KEY);

    const noPersistRef = createRef<PortalLayoutRef>();
    const { container } = render(
      <PortalLayout
        ref={noPersistRef}
        menus={menus}
        persistTheme={false}
        syncThemeToIframe={false}
      />,
    );

    // 不恢复缓存中的暗黑主题，保持默认浅色
    expect(container.querySelector('.portal_layout_theme_light')).not.toBeNull();
    expect(container.querySelector('.portal_layout_theme_dark')).toBeNull();
    expect(noPersistRef.current?.getThemeConfig()).toEqual({
      mode: 'light',
      siderTheme: 'light',
      colorPrimary: '#1677ff',
      compact: false,
      borderRadius: 6,
    });

    // 本地切换后 UI 改变，但不改写 localStorage
    fireEvent.click(screen.getByRole('button', { name: '切换为暗黑外观' }));
    fireEvent.click(screen.getByRole('button', { name: '切换全局主色为火山橙' }));
    expect(container.querySelector('.portal_layout_theme_dark')).not.toBeNull();
    expect(noPersistRef.current?.getThemeConfig()).toMatchObject({
      mode: 'dark',
      siderTheme: 'dark',
      colorPrimary: '#fa541c',
    });
    expect(window.localStorage.getItem(EZ_THEME_SYNC_STORAGE_KEY)).toBe(rawBefore);
    expect(readPersistedLayoutTheme(EZ_THEME_SYNC_STORAGE_KEY)).toEqual(prePersistedDark);
  });

  it('does not overwrite existing persisted dark cache on controlled themeConfig mount or prop updates even with default syncThemeToIframe={true}', () => {
    const menus = createSampleMenus();
    const prePersistedDark = {
      mode: 'dark' as const,
      siderTheme: 'dark' as const,
      resolvedDark: true,
      colorPrimary: '#00b96b',
      compact: true,
      borderRadius: 10,
    };
    writeSyncedLayoutTheme(prePersistedDark);
    const rawBefore = window.localStorage.getItem(EZ_THEME_SYNC_STORAGE_KEY);

    const controlledRef = createRef<PortalLayoutRef>();
    const { container, rerender } = render(
      <PortalLayout
        ref={controlledRef}
        menus={menus}
        themeConfig={{ mode: 'light', colorPrimary: '#722ed1' }}
      />,
    );

    expect(container.querySelector('.portal_layout_theme_light')).not.toBeNull();
    expect(controlledRef.current?.getThemeConfig()).toMatchObject({
      mode: 'light',
      colorPrimary: '#722ed1',
    });
    expect(window.localStorage.getItem(EZ_THEME_SYNC_STORAGE_KEY)).toBe(rawBefore);
    expect(readPersistedLayoutTheme(EZ_THEME_SYNC_STORAGE_KEY)).toEqual(prePersistedDark);

    // 后续受控 prop 变化同样不会把受控值写回覆盖既有持久化缓存
    rerender(
      <PortalLayout
        ref={controlledRef}
        menus={menus}
        themeConfig={{ mode: 'light', colorPrimary: '#fa541c', compact: true, borderRadius: 4 }}
      />,
    );

    expect(controlledRef.current?.getThemeConfig()).toMatchObject({
      mode: 'light',
      colorPrimary: '#fa541c',
      compact: true,
      borderRadius: 4,
    });
    expect(window.localStorage.getItem(EZ_THEME_SYNC_STORAGE_KEY)).toBe(rawBefore);
    expect(readPersistedLayoutTheme(EZ_THEME_SYNC_STORAGE_KEY)).toEqual(prePersistedDark);
  });

  it('keeps existing persisted dark cache intact when persistTheme={false} with default syncThemeToIframe={true} and still replies current theme on iframe handshake', () => {
    const menus = createSampleMenus();
    const prePersistedDark = {
      mode: 'dark' as const,
      siderTheme: 'dark' as const,
      resolvedDark: true,
      colorPrimary: '#00b96b',
      compact: true,
      borderRadius: 10,
    };
    writeSyncedLayoutTheme(prePersistedDark);
    const rawBefore = window.localStorage.getItem(EZ_THEME_SYNC_STORAGE_KEY);

    const sandboxRef = createRef<PortalLayoutRef>();
    const { container } = render(
      <PortalLayout ref={sandboxRef} menus={menus} persistTheme={false} />,
    );

    expect(container.querySelector('.portal_layout_theme_light')).not.toBeNull();
    expect(window.localStorage.getItem(EZ_THEME_SYNC_STORAGE_KEY)).toBe(rawBefore);
    expect(readPersistedLayoutTheme(EZ_THEME_SYNC_STORAGE_KEY)).toEqual(prePersistedDark);

    // 点击切换沙箱主题后，既有持久化暗黑缓存依然不被销毁
    fireEvent.click(screen.getByRole('button', { name: '切换为暗黑外观' }));
    fireEvent.click(screen.getByRole('button', { name: '切换全局主色为火山橙' }));
    expect(sandboxRef.current?.getThemeConfig()).toMatchObject({
      mode: 'dark',
      colorPrimary: '#fa541c',
    });
    expect(window.localStorage.getItem(EZ_THEME_SYNC_STORAGE_KEY)).toBe(rawBefore);
    expect(readPersistedLayoutTheme(EZ_THEME_SYNC_STORAGE_KEY)).toEqual(prePersistedDark);

    // 子 iframe 握手仍能收到当前沙箱实例的主题
    const childWindow = { postMessage: vi.fn(), closed: false };
    const handshakeEvent = new MessageEvent('message', {
      origin: window.location.origin,
      data: {
        type: EZ_THEME_SYNC_REQUEST_TYPE,
        storageKey: EZ_THEME_SYNC_STORAGE_KEY,
      },
    });
    Object.defineProperty(handshakeEvent, 'source', {
      configurable: true,
      value: childWindow,
    });
    window.dispatchEvent(handshakeEvent);

    expect(childWindow.postMessage).toHaveBeenCalledTimes(1);
    expect(childWindow.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        type: EZ_THEME_SYNC_MESSAGE_TYPE,
        storageKey: EZ_THEME_SYNC_STORAGE_KEY,
        payload: {
          mode: 'dark',
          siderTheme: 'dark',
          resolvedDark: true,
          colorPrimary: '#fa541c',
          compact: false,
          borderRadius: 6,
        },
      }),
      window.location.origin,
    );
  });

  it('reloads persisted theme from new channel on runtime themeStorageKey switch without overwriting channel-B with channel-A', () => {
    const menus = createSampleMenus();
    const channelADark = {
      mode: 'dark' as const,
      siderTheme: 'dark' as const,
      resolvedDark: true,
      colorPrimary: '#00b96b',
      compact: true,
      borderRadius: 10,
    };
    const channelBLight = {
      mode: 'light' as const,
      siderTheme: 'light' as const,
      resolvedDark: false,
      colorPrimary: '#722ed1',
      compact: false,
      borderRadius: 4,
    };

    writeSyncedLayoutTheme(channelADark, 'channel-A');
    writeSyncedLayoutTheme(channelBLight, 'channel-B');

    const layoutRef = createRef<PortalLayoutRef>();
    const { container, rerender } = render(
      <PortalLayout ref={layoutRef} menus={menus} themeStorageKey="channel-A" />,
    );

    expect(container.querySelector('.portal_layout_theme_dark')).not.toBeNull();
    expect(layoutRef.current?.getThemeConfig()).toEqual({
      mode: 'dark',
      siderTheme: 'dark',
      colorPrimary: '#00b96b',
      compact: true,
      borderRadius: 10,
    });

    // 运行期切换至 channel-B，应从 channel-B 重新加载浅色 #722ed1，绝不将 channel-A 暗黑跨通道覆写到 channel-B
    rerender(<PortalLayout ref={layoutRef} menus={menus} themeStorageKey="channel-B" />);

    expect(container.querySelector('.portal_layout_theme_light')).not.toBeNull();
    expect(container.querySelector('.portal_layout_theme_dark')).toBeNull();
    expect(layoutRef.current?.getThemeConfig()).toEqual({
      mode: 'light',
      siderTheme: 'light',
      colorPrimary: '#722ed1',
      compact: false,
      borderRadius: 4,
    });
    expect(readPersistedLayoutTheme('channel-B')).toEqual(channelBLight);
    expect(readPersistedLayoutTheme('channel-A')).toEqual(channelADark);
  });

  it('centers brand logo and app name horizontally in expanded sider with ellipsis protection', () => {
    const menus = createSampleMenus();
    const { container } = render(
      <PortalLayout menus={menus} appName="门户平台" defaultCollapsed={false} />,
    );

    expect(container.querySelector('.portal_layout_logo')).not.toBeNull();
    expect(container.querySelector('.portal_layout_brand')).not.toBeNull();
    expect(screen.getByText('门户平台')).toBeInTheDocument();

    const allStyles = Array.from(document.head.querySelectorAll('style'))
      .map((el) => el.textContent || '')
      .join('\n');

    expect(allStyles).toMatch(/--portal-header-height:64px;--portal-logo-height:64px/);
    expect(allStyles).toMatch(
      /\.portal_layout_logo\{[^}]*box-sizing:border-box[^}]*justify-content:center[^}]*border-bottom:1px solid var\(--portal-logo-divider\)/,
    );
    expect(allStyles).toMatch(
      /\.portal_layout_brand\{[^}]*justify-content:center[^}]*max-width:100%/,
    );
    expect(allStyles).toMatch(
      /\.portal_layout_logo_txt\{[^}]*flex:0 1 auto[^}]*min-width:0/,
    );
    expect(allStyles).toMatch(
      /\.portal_layout_header_row\{[^}]*line-height:normal[^}]*\}/,
    );
    expect(allStyles).not.toMatch(
      /\.portal_layout_header_row\{[^}]*border-bottom:/,
    );
    expect(allStyles).toMatch(
      /\.portal_layout_sider_switch_button\{[^}]*height:100%[^}]*display:flex[^}]*align-items:center[^}]*justify-content:center/,
    );
    expect(allStyles).toMatch(
      /\.portal_top_tab_bar\{[^}]*display:flex[^}]*align-items:center[^}]*height:100%[^}]*line-height:normal/,
    );
    expect(allStyles).toMatch(
      /\.portal_header_menu_box\{[^}]*height:100%[^}]*line-height:normal/,
    );
  });

  it('defaults tab actions to header placement without floating ball, supports float/none compatibility, and supports right-click copy link on inactive tabs', async () => {
    const menus = createSampleMenus();
    const layoutRef = createRef<PortalLayoutRef>();
    const onCopyLink = vi.fn();

    const { container, rerender } = render(
      <PortalLayout
        ref={layoutRef}
        menus={menus}
        initialMenuId="a-users"
        getTabShareLink={(tab) => `https://portal.test/share/${tab.key}`}
        onCopyLink={onCopyLink}
      />,
    );

    // 默认位于顶栏页签右端，不渲染右侧悬浮球
    expect(container.querySelector('.portal_tab_action_header')).not.toBeNull();
    expect(container.querySelector('.portal_tab_action_float')).toBeNull();

    // 再打开第二个页签，此时 a-users 为非激活页签
    act(() => {
      layoutRef.current?.openMenu('a-roles');
    });
    expect(layoutRef.current?.getActiveTabKey()).toBe('a-roles');

    // 右键非激活页签「用户管理」并复制链接，应精准复制 a-users 的链接而非当前激活页签
    const usersTab = container.querySelectorAll('.portal_top_tab_bar_item')[0] as HTMLElement;
    fireEvent.contextMenu(usersTab, { clientX: 180, clientY: 44 });
    fireEvent.click(screen.getByRole('button', { name: '复制链接' }));
    await waitFor(() => {
      expect(onCopyLink).toHaveBeenCalledWith(
        'https://portal.test/share/a-users',
        true,
        expect.objectContaining({ key: 'a-users' }),
      );
    });

    // 显式指定 tabActionPlacement="float" 时兼容展示悬浮球
    rerender(
      <PortalLayout
        ref={layoutRef}
        menus={menus}
        tabActionPlacement="float"
      />,
    );
    expect(container.querySelector('.portal_tab_action_header')).toBeNull();
    expect(container.querySelector('.portal_tab_action_float')).not.toBeNull();

    // showTabActionFloat={false} 保持向后兼容完全隐藏
    rerender(
      <PortalLayout
        ref={layoutRef}
        menus={menus}
        showTabActionFloat={false}
      />,
    );
    expect(container.querySelector('.portal_tab_action_header')).toBeNull();
    expect(container.querySelector('.portal_tab_action_float')).toBeNull();
  });
});
