import React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { legacy_createStore as createStore, type UnknownAction } from 'redux';
import { createTheme } from '@ant-design/cssinjs';
import {
  App as AntdApp,
  ConfigProvider as AntdConfigProvider,
  Input,
  Modal,
  message as staticMessage,
  notification as staticNotification,
  theme as antdTheme,
} from 'antd';
import {
  computeTokenScopeHash,
  fnv1aHash,
  getColorLuminance,
  isDarkColor,
  isDarkThemeToken,
  mixColors,
  parseColorToRgba,
  useEzAppFeedback,
  withAlpha,
  type EzAppFeedback,
} from '../theme';
import { ConfigProvider as EzConfigProvider } from '../ConfigProvider';
import Drawer from '../Drawer';
import DrawerRemoteTableSelect from '../DrawerRemoteTableSelect';
import ErrorNotification from '../ErrorNotification';
import IconSelect from '../IconSelect';
import IconShow from '../IconSelect/IconShow';
import Loading from '../Loading';
import RemoteModalSelect from '../RemoteModalSelect';
import RemoteTable from '../RemoteTable';
import RemoteTableSelect from '../RemoteTableSelect';
import RemoteTree from '../RemoteTree';
import SearchBar from '../SearchBar';
import TableActions from '../TableActions';

function findEzHashClass(element: Element | null): string | undefined {
  if (!element) {
    return undefined;
  }
  return Array.from(element.classList).find((cls) => cls.startsWith('ez-css-'));
}

function getAllInjectedCss(): string {
  return Array.from(document.head.querySelectorAll('style'))
    .map((styleEl) => styleEl.textContent || '')
    .join('\n');
}

function getCssForHash(hashId: string | undefined): string {
  if (!hashId) {
    return '';
  }
  return Array.from(document.head.querySelectorAll('style'))
    .map((styleEl) => styleEl.textContent || '')
    .filter((text) => text.includes(hashId))
    .join('\n');
}

function createMockStore() {
  const sampleRows = [
    { id: '1', name: '测试节点一' },
    { id: '2', name: '测试节点二' },
  ];
  const modelState = {
    loading: false,
    queryParam: {},
    pageData: {
      data: sampleRows,
      pagination: {
        currentPage: 1,
        pageSize: 10,
        total: 2,
      },
    },
  };

  return createStore(
    (
      state: Record<string, typeof modelState> = {
        user: modelState,
        role: modelState,
        drawerSelect: modelState,
        modalSelect: modelState,
      },
      action: UnknownAction,
    ) => {
      void action;
      return state;
    },
  );
}

function createMockEzConfig() {
  return {
    request: {
      getRequest: vi.fn().mockResolvedValue({
        data: {
          success: true,
          data: [
            { id: 'tree-1', name: '系统管理', isLeaf: false },
            { id: 'tree-2', name: '日志审计', isLeaf: true },
          ],
        },
      }),
      postRequest: vi.fn().mockResolvedValue({ data: { success: true } }),
      putRequest: vi.fn().mockResolvedValue({ data: { success: true } }),
      deleteRequest: vi.fn().mockResolvedValue({ data: { success: true } }),
    },
    responseIsSuccess: (response?: { data?: { success?: boolean } }) =>
      response?.data?.success === true,
  };
}

const sampleColumns = [
  {
    title: '名称',
    dataIndex: 'name',
    key: 'name',
  },
];

describe('ez-react-antd 主题自定义专项测试', () => {
  const originalMatchMedia = window.matchMedia;
  const originalInnerWidth = window.innerWidth;

  beforeAll(() => {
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
  });

  beforeEach(() => {
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      writable: true,
      value: 1280,
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      writable: true,
      value: originalInnerWidth,
    });
  });

  if (originalMatchMedia) {
    // 保留引用避免 unused 告警
    void originalMatchMedia;
  }

  describe('1. src/theme 底座单测', () => {
    it('parseColorToRgba 正确解析 3/4/6/8 位 hex、rgb/rgba、空格斜杠语法并拦截非法输入', () => {
      expect(parseColorToRgba('#f80')).toEqual([255, 136, 0, 1]);
      expect(parseColorToRgba('#F80C')).toEqual([255, 136, 0, 204 / 255]);
      expect(parseColorToRgba('#00b96b')).toEqual([0, 185, 107, 1]);
      expect(parseColorToRgba('#00b96b80')).toEqual([0, 185, 107, 128 / 255]);

      expect(parseColorToRgba('rgb(10, 20, 30)')).toEqual([10, 20, 30, 1]);
      expect(parseColorToRgba('rgba(10, 20, 30, 0.5)')).toEqual([10, 20, 30, 0.5]);
      expect(parseColorToRgba('rgb(10 20 30)')).toEqual([10, 20, 30, 1]);
      expect(parseColorToRgba('rgb(10 20 30 / 0.25)')).toEqual([10, 20, 30, 0.25]);
      expect(parseColorToRgba('rgba(10 20 30 / 50%)')).toEqual([10, 20, 30, 0.5]);

      expect(parseColorToRgba('')).toBeNull();
      expect(parseColorToRgba('not-a-color')).toBeNull();
      expect(parseColorToRgba('#12')).toBeNull();
      expect(parseColorToRgba('#zzzzzz')).toBeNull();
      expect(parseColorToRgba('var(--ez-primary)')).toBeNull();
    });

    it('withAlpha 与 mixColors 正确计算颜色并支持 CSS 表达式降级 color-mix', () => {
      expect(withAlpha('#00b96b', 0.5)).toBe('rgba(0, 185, 107, 0.5)');
      expect(withAlpha('rgb(20, 20, 20)', 1.5)).toBe('rgba(20, 20, 20, 1)');
      expect(withAlpha('#000', -0.2)).toBe('rgba(0, 0, 0, 0)');
      expect(withAlpha('var(--ez-primary)', 0.4)).toBe(
        'color-mix(in srgb, var(--ez-primary) 40%, transparent)',
      );

      expect(mixColors('#ffffff', '#000000', 0.5)).toBe('rgb(128, 128, 128)');
      expect(mixColors('rgba(200, 100, 0, 1)', 'rgba(0, 0, 0, 0)', 0.5)).toBe(
        'rgba(100, 50, 0, 0.5)',
      );
      expect(mixColors('var(--ez-primary)', '#141414', 0.3)).toBe(
        'color-mix(in srgb, var(--ez-primary) 30%, #141414)',
      );
    });

    it('getColorLuminance、isDarkColor 与 isDarkThemeToken 准确判定明暗色', () => {
      expect(getColorLuminance('#000000')).toBe(0);
      expect(getColorLuminance('#ffffff')).toBe(1);
      expect(getColorLuminance('#141414')).toBeLessThan(0.05);
      expect(getColorLuminance('invalid-color')).toBe(1);

      expect(isDarkColor('#141414')).toBe(true);
      expect(isDarkColor('#1f1f1f')).toBe(true);
      expect(isDarkColor('#ffffff')).toBe(false);
      expect(isDarkColor('invalid-color')).toBe(false);

      expect(isDarkThemeToken(null)).toBe(false);
      expect(isDarkThemeToken(undefined)).toBe(false);
      expect(isDarkThemeToken({})).toBe(false);
      expect(isDarkThemeToken({ colorBgContainer: '#141414' })).toBe(true);
      expect(isDarkThemeToken({ colorBgBase: '#000000' })).toBe(true);
      expect(isDarkThemeToken({ colorBgContainer: '#ffffff', colorBgBase: '#141414' })).toBe(
        false,
      );
    });

    it('fnv1aHash 具有确定性且 computeTokenScopeHash 在不同配置下产出不同 ez-css-* 哈希', () => {
      expect(fnv1aHash('ez-react-antd')).toBe(fnv1aHash('ez-react-antd'));
      expect(fnv1aHash('theme-a')).not.toBe(fnv1aHash('theme-b'));

      let defaultToken: Record<string, any> = {};
      let primaryGreenToken: Record<string, any> = {};
      let darkAlgorithmToken: Record<string, any> = {};

      function TokenCollector({ onCollect }: { onCollect: (token: Record<string, any>) => void }) {
        const { token } = antdTheme.useToken();
        onCollect(token);
        return null;
      }

      render(
        <>
          <AntdConfigProvider>
            <TokenCollector
              onCollect={(t) => {
                defaultToken = t;
              }}
            />
          </AntdConfigProvider>
          <AntdConfigProvider theme={{ token: { colorPrimary: '#00b96b' } }}>
            <TokenCollector
              onCollect={(t) => {
                primaryGreenToken = t;
              }}
            />
          </AntdConfigProvider>
          <AntdConfigProvider theme={{ algorithm: antdTheme.darkAlgorithm }}>
            <TokenCollector
              onCollect={(t) => {
                darkAlgorithmToken = t;
              }}
            />
          </AntdConfigProvider>
        </>,
      );

      const baseHash = computeTokenScopeHash(defaultToken, 'ant', 'anticon');
      const greenHash = computeTokenScopeHash(primaryGreenToken, 'ant', 'anticon');
      const darkHash = computeTokenScopeHash(darkAlgorithmToken, 'ant', 'anticon');
      const prefixChangedHash = computeTokenScopeHash(defaultToken, 'custom-ant', 'anticon');
      const iconPrefixChangedHash = computeTokenScopeHash(defaultToken, 'ant', 'custom-icon');

      expect(baseHash).toMatch(/^ez-css-[a-z0-9]+$/);
      expect(computeTokenScopeHash(defaultToken, 'ant', 'anticon')).toBe(baseHash);
      expect(new Set([baseHash, greenHash, darkHash, prefixChangedHash, iconPrefixChangedHash]).size).toBe(5);

      // SSR 水合确定性：不同顺序创建的 Theme 实例（自增 theme.id 不同）对相同衍生 Token 产出一致的 ez-css-* 类名
      const ssrThemeA = createTheme((seed) => seed);
      const ssrThemeB = createTheme((seed) => seed);
      expect(ssrThemeA.id).not.toBe(ssrThemeB.id);

      let themeInstanceIdA = -1;
      let themeInstanceIdB = -1;
      function ThemeIdProbe({ onThemeId }: { onThemeId: (id: number) => void }) {
        const { theme } = antdTheme.useToken();
        onThemeId(theme.id);
        return null;
      }

      const { container: ssrContainer } = render(
        <>
          <AntdConfigProvider
            theme={{
              algorithm: (seed) => antdTheme.defaultAlgorithm(seed),
              token: { colorPrimary: '#00b96b' },
            }}
          >
            <ThemeIdProbe
              onThemeId={(id) => {
                themeInstanceIdA = id;
              }}
            />
            <div data-testid="ssr-a">
              <Loading>
                <span>A</span>
              </Loading>
            </div>
          </AntdConfigProvider>
          <AntdConfigProvider
            theme={{
              algorithm: (seed) => antdTheme.defaultAlgorithm(seed),
              token: { colorPrimary: '#00b96b' },
            }}
          >
            <ThemeIdProbe
              onThemeId={(id) => {
                themeInstanceIdB = id;
              }}
            />
            <div data-testid="ssr-b">
              <Loading>
                <span>B</span>
              </Loading>
            </div>
          </AntdConfigProvider>
        </>,
      );

      expect(themeInstanceIdA).not.toBe(themeInstanceIdB);
      const hashA = findEzHashClass(ssrContainer.querySelector('[data-testid="ssr-a"] .loading_layout_box'));
      const hashB = findEzHashClass(ssrContainer.querySelector('[data-testid="ssr-b"] .loading_layout_box'));
      expect(hashA).toMatch(/^ez-css-[a-z0-9]+$/);
      expect(hashA).toBe(hashB);
    });

    it('useEzAppFeedback 在包裹 <App> 时优先使用上下文实例，未包裹时平滑回退静态 API', () => {
      let insideAppFeedback: EzAppFeedback | null = null;
      let outsideAppFeedback: EzAppFeedback | null = null;
      let contextAppApi: ReturnType<typeof AntdApp.useApp> | null = null;

      function FeedbackProbe({ onCapture }: { onCapture: (fb: EzAppFeedback) => void }) {
        const fb = useEzAppFeedback();
        onCapture(fb);
        return null;
      }

      function AppProbe() {
        contextAppApi = AntdApp.useApp();
        const fb = useEzAppFeedback();
        insideAppFeedback = fb;
        return null;
      }

      render(
        <>
          <FeedbackProbe
            onCapture={(fb) => {
              outsideAppFeedback = fb;
            }}
          />
          <AntdConfigProvider>
            <AntdApp>
              <AppProbe />
            </AntdApp>
          </AntdConfigProvider>
        </>,
      );

      expect(outsideAppFeedback).not.toBeNull();
      expect(outsideAppFeedback!.message).toBe(staticMessage);
      expect(outsideAppFeedback!.modal).toBe(Modal);
      expect(outsideAppFeedback!.notification).toBe(staticNotification);

      expect(insideAppFeedback).not.toBeNull();
      expect(contextAppApi).not.toBeNull();
      expect(insideAppFeedback!.message).toBe(contextAppApi!.message);
      expect(insideAppFeedback!.modal).toBe(contextAppApi!.modal);
      expect(insideAppFeedback!.notification).toBe(contextAppApi!.notification);
      expect(insideAppFeedback!.modal).not.toBe(Modal);
    });
  });

  describe('2. 多组件真实主题自定义集成测试', () => {
    it('自定义品牌色与圆角下各组件挂载 ez-css-* 类名且 head 注入品牌色与圆角样式', async () => {
      const store = createMockStore();
      const ezConfig = createMockEzConfig();

      const { container } = render(
        <Provider store={store}>
          <EzConfigProvider value={ezConfig as any}>
            <AntdConfigProvider
              theme={{
                token: {
                  colorPrimary: '#00b96b',
                  borderRadius: 10,
                  borderRadiusLG: 14,
                  colorText: '#123456',
                },
              }}
            >
              <div data-testid="custom-brand-suite">
                <Loading loading>
                  <span>加载内容</span>
                </Loading>
                <ErrorNotification data={{ msg: '自定义文本颜色错误' }} />
                <RemoteTree api="/api/tree" showSearch />
                <RemoteTable modelName="user" columns={sampleColumns} needQueryParam />
                <SearchBar modelName="user" showAddMenu>
                  <SearchBar.Item label="关键字" name="keyword">
                    <Input placeholder="请输入" />
                  </SearchBar.Item>
                </SearchBar>
                <TableActions
                  mobileMode="desktop"
                  actions={[
                    { type: 'edit', onClick: vi.fn() },
                    { type: 'delete', onClick: vi.fn() },
                  ]}
                />
                <RemoteModalSelect
                  tableProp={{ modelName: 'modalSelect', columns: sampleColumns, needQueryParam: true }}
                />
                <RemoteTableSelect modelName="role" columns={sampleColumns} needQueryParam />
                <IconSelect />
                <Drawer open title="品牌抽屉">
                  <div>抽屉正文</div>
                </Drawer>
                <DrawerRemoteTableSelect
                  open
                  title="品牌抽屉选择"
                  modelName="drawerSelect"
                  columns={sampleColumns}
                  needQueryParam
                />
              </div>
            </AntdConfigProvider>
          </EzConfigProvider>
        </Provider>,
      );

      await waitFor(() => {
        expect(container.querySelector('.icon_select_container')).not.toBeNull();
        expect(container.querySelector('.remote_tree_box .ant-tree-treenode')).not.toBeNull();
      });

      const scopedTargets: Array<Element | null> = [
        container.querySelector('.loading_layout_box'),
        container.querySelector('.remote_tree_box'),
        container.querySelector('.remote_tree_top_menu_box'),
        container.querySelector('.remote_table_box'),
        container.querySelector('.table_search_bar'),
        container.querySelector('.table-actions'),
        container.querySelector('.action-button'),
        container.querySelectorAll('.davinyu_RemoteTableSelect_box')[0] ?? null,
        container.querySelectorAll('.davinyu_RemoteTableSelect_box')[1] ?? null,
        container.querySelector('.icon_select_container'),
        document.body.querySelector('.drawer_box')?.closest('.ant-drawer') ?? null,
        document.body.querySelector('.drawer-remote-table-select')?.closest('.ant-drawer') ?? null,
      ];

      const hashes = scopedTargets.map((el) => findEzHashClass(el));
      hashes.forEach((hash) => {
        expect(hash).toMatch(/^ez-css-[a-z0-9]+$/);
      });

      const primaryHash = hashes[0]!;
      const scopedCss = getCssForHash(primaryHash);
      expect(scopedCss).toContain('#00b96b');
      expect(scopedCss).toMatch(/border-radius:\s*10px/);
      expect(scopedCss).toMatch(/border-radius:\s*14px/);

      // ErrorNotification 文本色随 token.colorText 动态变化（#123456 -> rgb(18, 52, 86)）
      const errorTitle = screen.getByText('错误信息:');
      const errorContent = screen.getByText('自定义文本颜色错误');
      expect(errorTitle).toHaveStyle({ color: 'rgb(18, 52, 86)' });
      expect(errorContent).toHaveStyle({ color: 'rgb(18, 52, 86)' });
    });

    it('暗黑模式 darkAlgorithm 下 ErrorNotification 文本变为亮色且组件注入暗色容器背景', async () => {
      const store = createMockStore();
      const ezConfig = createMockEzConfig();
      let computedDarkToken: Record<string, any> = {};

      function DarkTokenSpy() {
        const { token } = antdTheme.useToken();
        computedDarkToken = token;
        return null;
      }

      const { container } = render(
        <Provider store={store}>
          <EzConfigProvider value={ezConfig as any}>
            <AntdConfigProvider theme={{ algorithm: antdTheme.darkAlgorithm }}>
              <DarkTokenSpy />
              <Loading loading>
                <span>暗黑加载</span>
              </Loading>
              <ErrorNotification data={{ msg: '暗黑模式错误信息' }} />
              <RemoteTree api="/api/tree" showSearch />
              <RemoteTable modelName="user" columns={sampleColumns} needQueryParam />
              <SearchBar modelName="user">
                <SearchBar.Item label="名称" name="name">
                  <Input placeholder="名称" />
                </SearchBar.Item>
              </SearchBar>
              <TableActions
                mobileMode="mobile"
                actions={[
                  { type: 'view', onClick: vi.fn() },
                  { type: 'edit', onClick: vi.fn() },
                  { type: 'delete', onClick: vi.fn() },
                ]}
              />
              <DrawerRemoteTableSelect
                open
                title="暗黑抽屉选择"
                modelName="drawerSelect"
                columns={sampleColumns}
                needQueryParam
              />
            </AntdConfigProvider>
          </EzConfigProvider>
        </Provider>,
      );

      await waitFor(() => {
        expect(container.querySelector('.remote_tree_box .ant-tree-treenode')).not.toBeNull();
      });

      const errorTitle = screen.getByText('错误信息:');
      const errorMsg = screen.getByText('暗黑模式错误信息');
      expect(computedDarkToken.colorText).toMatch(/^rgba\(255,\s*255,\s*255,\s*0\.85\)$/);
      expect(errorTitle).toHaveStyle({ color: 'rgba(255, 255, 255, 0.85)' });
      expect(errorMsg).toHaveStyle({ color: 'rgba(255, 255, 255, 0.85)' });
      expect(errorTitle.style.color).not.toBe('rgba(0, 0, 0, 0.85)');

      const darkHash = findEzHashClass(container.querySelector('.remote_table_box'));
      expect(darkHash).toMatch(/^ez-css-[a-z0-9]+$/);

      const darkCss = getCssForHash(darkHash);
      // 暗黑模式下容器背景应为 #141414 / rgba(20, 20, 20, ...) / #1f1f1f，而不是硬编码 #ffffff
      expect(darkCss).toContain('#141414');
      expect(darkCss).toContain('rgba(20, 20, 20, 0.65)');
      expect(darkCss).toContain('#1f1f1f');
      expect(darkCss).not.toMatch(/background(?:-color)?:\s*#ffffff\b/i);

      // 校验其它组件同样挂载同一暗黑 hashId
      expect(findEzHashClass(container.querySelector('.loading_layout_box'))).toBe(darkHash);
      expect(findEzHashClass(container.querySelector('.remote_tree_box'))).toBe(darkHash);
      expect(findEzHashClass(container.querySelector('.table_search_bar'))).toBe(darkHash);
      expect(findEzHashClass(container.querySelector('.table-actions'))).toBe(darkHash);
      const drawerRoot = document.body
        .querySelector('.drawer-remote-table-select')
        ?.closest('.ant-drawer');
      expect(findEzHashClass(drawerRoot ?? null)).toBe(darkHash);
    });

    it('紧凑模式 compactAlgorithm 下 RemoteTree 行高响应为 34px，SearchBar 与 TableActions 同步收紧', async () => {
      const store = createMockStore();
      const ezConfig = createMockEzConfig();

      const { container } = render(
        <Provider store={store}>
          <EzConfigProvider value={ezConfig as any}>
            <AntdConfigProvider theme={{ algorithm: antdTheme.compactAlgorithm }}>
              <RemoteTree api="/api/tree" />
              <SearchBar modelName="user">
                <SearchBar.Item label="关键词" name="kw">
                  <Input placeholder="关键词" />
                </SearchBar.Item>
              </SearchBar>
              <TableActions
                mobileMode="desktop"
                actions={[
                  { type: 'edit', onClick: vi.fn() },
                  { type: 'view', onClick: vi.fn() },
                ]}
              />
            </AntdConfigProvider>
          </EzConfigProvider>
        </Provider>,
      );

      await waitFor(() => {
        expect(container.querySelector('.remote_tree_box .ant-tree-treenode')).not.toBeNull();
      });

      const compactHash = findEzHashClass(container.querySelector('.remote_tree_box'));
      expect(compactHash).toMatch(/^ez-css-[a-z0-9]+$/);
      expect(findEzHashClass(container.querySelector('.table_search_bar'))).toBe(compactHash);
      expect(findEzHashClass(container.querySelector('.action-button'))).toBe(compactHash);

      const compactCss = getCssForHash(compactHash);
      // compactAlgorithm 下 controlHeight=28 -> RemoteTree rowHeight = 28 + 6 = 34px（非默认 38px 或 40px）
      expect(compactCss).toMatch(/min-height:\s*34px/);
      expect(compactCss).toMatch(/height:\s*34px/);
      expect(compactCss).not.toMatch(/min-height:\s*(?:38|40)px/);
      // SearchBar controlHeight=28px, ActionButton buttonSize=28-2=26px
      expect(compactCss).toMatch(/height:\s*28px/);
      expect(compactCss).toMatch(/width:\s*26px;\s*height:\s*26px/);
    });

    it('局部嵌套多主题隔离：浅色绿与暗黑紫同时存在，同名组件拥有独立 hashId 且 head 样式互不覆盖', async () => {
      const ezConfig = createMockEzConfig();

      const { container } = render(
        <EzConfigProvider value={ezConfig as any}>
          <div data-testid="theme-light-zone">
            <AntdConfigProvider
              theme={{
                algorithm: antdTheme.defaultAlgorithm,
                token: { colorPrimary: '#00b96b' },
              }}
            >
              <Loading loading>
                <span>浅色区</span>
              </Loading>
              <RemoteTree api="/api/tree" />
              <TableActions mobileMode="desktop" actions={[{ type: 'edit', onClick: vi.fn() }]} />
            </AntdConfigProvider>
          </div>
          <div data-testid="theme-dark-zone">
            <AntdConfigProvider
              theme={{
                algorithm: antdTheme.darkAlgorithm,
                token: { colorPrimary: '#722ed1' },
              }}
            >
              <Loading loading>
                <span>暗黑区</span>
              </Loading>
              <RemoteTree api="/api/tree" />
              <TableActions mobileMode="desktop" actions={[{ type: 'edit', onClick: vi.fn() }]} />
            </AntdConfigProvider>
          </div>
        </EzConfigProvider>,
      );

      await waitFor(() => {
        expect(
          container.querySelectorAll('[data-testid="theme-light-zone"] .ant-tree-treenode').length,
        ).toBeGreaterThan(0);
        expect(
          container.querySelectorAll('[data-testid="theme-dark-zone"] .ant-tree-treenode').length,
        ).toBeGreaterThan(0);
      });

      const lightLoading = container.querySelector(
        '[data-testid="theme-light-zone"] .loading_layout_box',
      );
      const darkLoading = container.querySelector(
        '[data-testid="theme-dark-zone"] .loading_layout_box',
      );
      const lightTree = container.querySelector('[data-testid="theme-light-zone"] .remote_tree_box');
      const darkTree = container.querySelector('[data-testid="theme-dark-zone"] .remote_tree_box');
      const lightActionBtn = container.querySelector(
        '[data-testid="theme-light-zone"] .action-button',
      );
      const darkActionBtn = container.querySelector(
        '[data-testid="theme-dark-zone"] .action-button',
      );

      const lightHash = findEzHashClass(lightLoading);
      const darkHash = findEzHashClass(darkLoading);

      expect(lightHash).toMatch(/^ez-css-[a-z0-9]+$/);
      expect(darkHash).toMatch(/^ez-css-[a-z0-9]+$/);
      expect(darkHash).not.toBe(lightHash);

      expect(findEzHashClass(lightTree)).toBe(lightHash);
      expect(findEzHashClass(lightActionBtn)).toBe(lightHash);
      expect(findEzHashClass(darkTree)).toBe(darkHash);
      expect(findEzHashClass(darkActionBtn)).toBe(darkHash);

      const lightCss = getCssForHash(lightHash);
      const darkCss = getCssForHash(darkHash);

      expect(lightCss).toContain('#00b96b');
      expect(lightCss).toContain('rgba(255, 255, 255, 0.55)');
      expect(lightCss).not.toContain('#141414');
      expect(lightCss).not.toContain('#642ab5');

      expect(darkCss).toContain('rgba(20, 20, 20, 0.65)');
      expect(darkCss).toContain('#141414');
      // darkAlgorithm 下 #722ed1 会计算为主色 #642ab5
      expect(darkCss).toContain('#642ab5');
      expect(darkCss).not.toContain('#00b96b');

      const allCss = getAllInjectedCss();
      expect(allCss).toContain(lightHash!);
      expect(allCss).toContain(darkHash!);
    });

    it('自定义 prefixCls 与 iconPrefixCls 下注入规则与 IconShow 使用自定义前缀类名', async () => {
      const store = createMockStore();
      const ezConfig = createMockEzConfig();

      const { container } = render(
        <Provider store={store}>
          <EzConfigProvider value={ezConfig as any}>
            <AntdConfigProvider prefixCls="custom-ant" iconPrefixCls="custom-icon">
              <RemoteTree api="/api/tree" showSearch />
              <RemoteTable modelName="user" columns={sampleColumns} needQueryParam />
              <SearchBar modelName="user">
                <SearchBar.Item label="账号" name="account">
                  <Input placeholder="账号" />
                </SearchBar.Item>
              </SearchBar>
              <Drawer open title="自定义前缀抽屉">
                <div>抽屉内容</div>
              </Drawer>
              <TableActions
                mobileMode="mobile"
                actions={[
                  { type: 'view', onClick: vi.fn() },
                  { type: 'edit', onClick: vi.fn() },
                  { type: 'delete', onClick: vi.fn() },
                ]}
              />
              <div data-testid="icon-show-wrap">
                <IconShow iconValue="fs$faUser" />
                <IconShow iconValue="antd$UserOutlined" />
              </div>
            </AntdConfigProvider>
          </EzConfigProvider>
        </Provider>,
      );

      await waitFor(() => {
        expect(
          container.querySelector('.remote_tree_box .custom-ant-tree-treenode'),
        ).not.toBeNull();
      });

      const prefixHash = findEzHashClass(container.querySelector('.remote_tree_box'));
      expect(prefixHash).toMatch(/^ez-css-[a-z0-9]+$/);
      expect(findEzHashClass(container.querySelector('.remote_table_box'))).toBe(prefixHash);
      expect(findEzHashClass(container.querySelector('.table_search_bar'))).toBe(prefixHash);
      expect(
        findEzHashClass(document.body.querySelector('.drawer_box')?.closest('.custom-ant-drawer') ?? null),
      ).toBe(prefixHash);

      const prefixCss = getCssForHash(prefixHash);
      expect(prefixCss).toContain('.custom-ant-tree-treenode');
      expect(prefixCss).toContain('.custom-ant-table-wrapper');
      expect(prefixCss).toContain('.custom-ant-drawer-body');
      expect(prefixCss).toContain('.custom-ant-btn');
      expect(prefixCss).toContain('.custom-icon');

      const iconWrap = screen.getByTestId('icon-show-wrap');
      expect(iconWrap.querySelectorAll('.custom-icon').length).toBeGreaterThanOrEqual(2);
    });

    it('带 <App> 时 TableActions 确认操作走动态 modal.confirm，不带 <App> 时平滑回退静态 Modal.confirm', () => {
      const staticConfirmSpy = vi.spyOn(Modal, 'confirm').mockImplementation(
        (() => ({ destroy: vi.fn(), update: vi.fn() })) as unknown as typeof Modal.confirm,
      );

      const onConfirmInApp = vi.fn();
      const onConfirmFallback = vi.fn();

      const { unmount } = render(
        <AntdConfigProvider>
          <AntdApp>
            <TableActions
              mobileMode="desktop"
              actions={[
                {
                  type: 'delete',
                  confirm: { title: 'App内确认删除' },
                  onClick: onConfirmInApp,
                },
              ]}
            />
          </AntdApp>
        </AntdConfigProvider>,
      );

      const inAppBtn = document.querySelector('.action-button.action-delete') as HTMLElement;
      expect(inAppBtn).not.toBeNull();
      act(() => {
        fireEvent.click(inAppBtn);
      });

      expect(staticConfirmSpy).not.toHaveBeenCalled();
      expect(document.querySelector('.custom-ant-modal-confirm-title, .ant-modal-confirm-title')).toHaveTextContent(
        'App内确认删除',
      );

      unmount();

      render(
        <AntdConfigProvider>
          <TableActions
            mobileMode="desktop"
            actions={[
              {
                type: 'delete',
                confirm: { title: '静态回退确认删除' },
                onClick: onConfirmFallback,
              },
            ]}
          />
        </AntdConfigProvider>,
      );

      const fallbackBtn = document.querySelector('.action-button.action-delete') as HTMLElement;
      expect(fallbackBtn).not.toBeNull();
      expect(() => {
        fireEvent.click(fallbackBtn);
      }).not.toThrow();

      expect(staticConfirmSpy).toHaveBeenCalledTimes(1);
      expect(staticConfirmSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          title: '静态回退确认删除',
        }),
      );
    });

    it('回归验证：Loading 可选属性与 Loading/Drawer/RemoteTree forwardRef 透传、RemoteTable 无 hover 固定列透字、BEM 弹层后代选择器与 order 优先级生效', async () => {
      const store = createMockStore();
      const ezConfig = createMockEzConfig();
      const loadingRef = React.createRef<any>();
      const drawerRef = React.createRef<any>();
      const treeRef = React.createRef<any>();

      const { container } = render(
        <Provider store={store}>
          <EzConfigProvider value={ezConfig as any}>
            <AntdConfigProvider
              theme={{
                token: {
                  colorPrimary: '#00b96b',
                  padding: 20,
                },
              }}
            >
              <Loading ref={loadingRef}>
                <div data-testid="loading-optional-child">省略 loading 属性正常渲染</div>
              </Loading>
              <RemoteTree ref={treeRef} api="/api/tree" />
              <RemoteTable modelName="user" columns={sampleColumns} needQueryParam />
              <RemoteModalSelect
                tableProp={{ modelName: 'modalSelect', columns: sampleColumns, needQueryParam: true }}
              />
              <Drawer ref={drawerRef} open title="Ref 抽屉">
                <div>抽屉Ref正文</div>
              </Drawer>
              <DrawerRemoteTableSelect
                open
                title="BEM 弹层优先级验证"
                modelName="drawerSelect"
                columns={sampleColumns}
                needQueryParam
              />
            </AntdConfigProvider>
          </EzConfigProvider>
        </Provider>,
      );

      // 1. Loading 省略 loading 属性默认不展示遮罩且渲染子内容
      expect(screen.getByTestId('loading-optional-child')).toHaveTextContent('省略 loading 属性正常渲染');
      expect(container.querySelector('.loading_box')).toBeNull();
      expect(container.querySelector('.loading_box_none')).not.toBeNull();

      // 2. Loading / Drawer / RemoteTree forwardRef 透传
      expect(loadingRef.current).not.toBeNull();
      expect(drawerRef.current).not.toBeNull();
      expect(treeRef.current).not.toBeNull();

      // 3. RemoteTable hover 不再覆写 > td 背景色（避免固定列半透明透字）
      const tableHash = findEzHashClass(container.querySelector('.remote_table_box'));
      expect(tableHash).toMatch(/^ez-css-[a-z0-9]+$/);
      const tableCss = getCssForHash(tableHash);
      expect(tableCss).toContain('transform:translateY(-2px)');
      expect(tableCss).not.toMatch(/tr:hover\s*>\s*td\s*\{[^}]*background/);

      // 4. DrawerRemoteTableSelect BEM 后代选择器命中及 order: 20 优先级覆盖 Drawer padding
      const drawerSelectPanel = document.body.querySelector('.drawer-remote-table-select') as HTMLElement | null;
      expect(drawerSelectPanel).not.toBeNull();
      const drawerSelectRoot = drawerSelectPanel!.closest('.ant-drawer');
      const drawerSelectHash = findEzHashClass(drawerSelectRoot ?? null);
      expect(drawerSelectHash).toBe(tableHash);

      const drawerSelectCss = getCssForHash(drawerSelectHash);
      expect(drawerSelectCss).toMatch(/\.drawer-remote-table-select\s+\.drawer-remote-table-select__body/);
      expect(drawerSelectCss).toMatch(/\.drawer-remote-table-select\s+\.drawer-remote-table-select__footer-count/);
      expect(drawerSelectCss).toMatch(/\.drawer_box\.drawer-remote-table-select\s+\.ant-drawer-body/);

      const bemBody = drawerSelectPanel!.querySelector('.drawer-remote-table-select__body') as HTMLElement | null;
      const bemFooterCount = drawerSelectPanel!.querySelector('.drawer-remote-table-select__footer-count') as HTMLElement | null;
      const bemAntDrawerBody = drawerSelectPanel!.querySelector('.ant-drawer-body') as HTMLElement | null;
      expect(bemBody).not.toBeNull();
      expect(bemFooterCount).not.toBeNull();
      expect(bemAntDrawerBody).not.toBeNull();
      expect(window.getComputedStyle(bemBody!).display).toBe('flex');
      expect(window.getComputedStyle(bemBody!).flexDirection).toBe('column');
      expect(window.getComputedStyle(bemFooterCount!).color).toBe('rgb(0, 185, 107)');
      expect(window.getComputedStyle(bemFooterCount!).fontWeight).toBe('600');
      expect(window.getComputedStyle(bemAntDrawerBody!).padding).toBe('20px');

      // 5. RemoteModalSelect 弹层挂载 hashId 且 .ant-modal-body 命中样式规则
      const addButton = screen.getByRole('button', { name: /添\s*加/ });
      act(() => {
        fireEvent.click(addButton);
      });

      await waitFor(() => {
        expect(document.body.querySelector('.davinyu_RemoteTableSelect_add_modal')).not.toBeNull();
      });

      const modalEl = document.body.querySelector('.davinyu_RemoteTableSelect_add_modal') as HTMLElement;
      const modalRoot = modalEl.closest('.ant-modal-root');
      const modalHash = findEzHashClass(modalRoot ?? modalEl);
      expect(modalHash).toBe(tableHash);

      const modalCss = getCssForHash(modalHash);
      expect(modalCss).toMatch(/\.davinyu_RemoteTableSelect_add_modal\s+\.ant-modal-body\{padding:5px 20px!important;\}/);
      const modalBody = modalEl.querySelector('.ant-modal-body') as HTMLElement | null;
      expect(modalBody).not.toBeNull();
      expect(window.getComputedStyle(modalBody!).padding).toBe('5px 20px');
    });
  });
});
