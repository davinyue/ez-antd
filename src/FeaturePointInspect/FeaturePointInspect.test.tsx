import React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router';
import { legacy_createStore as createStore } from 'redux';
import { App as AntdApp, ConfigProvider as AntdConfigProvider, Button, Popconfirm, Tooltip } from 'antd';
import {
  ConfigProvider,
  FeaturePoint,
  SearchBar,
  TableActions,
  getFeaturePointPermission,
  getRoutePermission,
  hasFeaturePointPermission,
  useAccess,
  useConfig,
  useUpdateConfig,
  EZ_FP_INSPECT_CHANNEL,
  createInspectHostMessage,
  createInspectProbeMessage,
  isInspectHostMessage,
  isInspectOriginAllowed,
  isInspectProbeMessage,
  normalizeAllowedOrigins,
  normalizeInspectPathname,
  postInspectHostMessage,
  postInspectProbeMessage,
  useFeaturePointInspect,
  useFeaturePointInspectHost,
  withRouteAuth,
  type EzAntdConfig,
  type FeaturePointInspectHostMessage,
  type FeaturePointInspectProbeMessage,
} from '../index';

beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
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
  document.documentElement.removeAttribute('data-ez-fp-inspect');
  document.documentElement.removeAttribute('data-ez-fp-inspect-mode');
});

afterEach(() => {
  vi.restoreAllMocks();
  document.documentElement.removeAttribute('data-ez-fp-inspect');
  document.documentElement.removeAttribute('data-ez-fp-inspect-mode');
});

function createMockMessageSource() {
  const postMessage = vi.fn();
  return {
    source: { postMessage } as unknown as Window,
    postMessage,
  };
}

function dispatchHostMessage(
  data: unknown,
  options: { origin?: string; source?: Window } = {},
) {
  const origin = options.origin ?? window.location.origin;
  const event = new MessageEvent('message', {
    data,
    origin,
    source: options.source ?? null,
  });
  window.dispatchEvent(event);
}

describe('FeaturePointInspect protocol & origin security', () => {
  it('validates and normalizes allowedOrigins while rejecting wildcards and non-http protocols', () => {
    expect(
      normalizeAllowedOrigins([
        '*',
        'null',
        'javascript:alert(1)',
        'https://portal.example.com/path?a=1',
        'https://portal.example.com',
        'http://localhost:8080/sub',
        'invalid-url',
      ]),
    ).toEqual(['https://portal.example.com', 'http://localhost:8080']);

    const currentOrigin = window.location.origin;
    expect(isInspectOriginAllowed(currentOrigin)).toBe(true);
    expect(isInspectOriginAllowed('https://evil.example.com')).toBe(false);
    expect(isInspectOriginAllowed('*')).toBe(false);
    expect(isInspectOriginAllowed('null')).toBe(false);
    expect(isInspectOriginAllowed('https://portal.example.com', ['https://portal.example.com'])).toBe(
      true,
    );
    expect(isInspectOriginAllowed('https://evil.example.com', ['https://portal.example.com'])).toBe(
      false,
    );
  });

  it('normalizes pathnames against basename on segment boundaries', () => {
    expect(normalizeInspectPathname('/app/users', '/app')).toBe('/users');
    expect(normalizeInspectPathname('/app', '/app')).toBe('/');
    expect(normalizeInspectPathname('/app-extra/users', '/app')).toBe('/app-extra/users');
    expect(normalizeInspectPathname('users', '')).toBe('/users');
  });

  it('validates host/probe messages and blocks wildcard postMessage targets', () => {
    const hostMsg = createInspectHostMessage({ action: 'enter', mode: 'inspect' });
    expect(isInspectHostMessage(hostMsg, EZ_FP_INSPECT_CHANNEL)).toBe(true);
    expect(isInspectHostMessage(hostMsg, 'other-channel')).toBe(false);
    expect(isInspectHostMessage({ ...hostMsg, action: 'unknown' })).toBe(false);
    expect(
      isInspectHostMessage({
        ...hostMsg,
        action: 'sync-permissions',
        permissionOverrides: { x: null },
      }),
    ).toBe(false);
    expect(
      isInspectHostMessage({
        ...hostMsg,
        action: 'sync-permissions',
        permissionOverrides: { x: { requiresAuthentication: 'yes' } },
      }),
    ).toBe(false);
    expect(
      isInspectHostMessage({
        ...hostMsg,
        action: 'set-role-preview',
        rolePreview: { authenticated: true, permissions: [123] },
      }),
    ).toBe(false);
    expect(getFeaturePointPermission('constructor', {})).toBeUndefined();
    expect(getRoutePermission('toString', {})).toBeUndefined();

    const probeMsg = createInspectProbeMessage({ event: 'ready', pathname: '/users' });
    expect(isInspectProbeMessage(probeMsg, EZ_FP_INSPECT_CHANNEL)).toBe(true);
    expect(isInspectProbeMessage(probeMsg, 'other-channel')).toBe(false);

    const postSpy = vi.fn();
    const fakeWin = { postMessage: postSpy } as unknown as Window;
    expect(postInspectHostMessage(fakeWin, hostMsg, '*')).toBe(false);
    expect(postInspectHostMessage(fakeWin, hostMsg, 'null')).toBe(false);
    expect(postInspectProbeMessage(fakeWin, probeMsg, '*')).toBe(false);
    expect(postInspectHostMessage(fakeWin, hostMsg, 'https://portal.example.com')).toBe(true);
    expect(postSpy).toHaveBeenCalledTimes(1);
  });
});

describe('FeaturePointInspect probe & component integration', () => {
  it('hides denied items in normal mode, ignores untrusted origins, and activates inspect ghosts + snapshots', async () => {
    const { source, postMessage } = createMockMessageSource();
    const onDeniedClick = vi.fn();
    const onAllowedClick = vi.fn();

    const config: EzAntdConfig = {
      isAuthenticated: () => true,
      hasPermission: (perm) => perm === 'user:create' || perm === 'user:view',
      getFeaturePointPermissions: () => ({
        'user.create': { requiresAuthentication: true, permissionIds: 'user:create' },
        'user.delete': { requiresAuthentication: true, permissionIds: 'user:delete' },
        'table.view': { requiresAuthentication: true, permissionIds: 'user:view' },
        'table.delete': { requiresAuthentication: true, permissionIds: 'user:delete' },
        'search.export': { requiresAuthentication: true, permissionIds: 'user:delete' },
      }),
    };

    const store = createStore(() => ({
      user: {
        queryParam: {},
        pageData: {},
      },
    }));

    const ImperativeProbe: React.FC = () => {
      const effectiveCfg = useConfig();
      const canExport = hasFeaturePointPermission('imperative.check', effectiveCfg);
      return <span data-testid="imp">{String(canExport)}</span>;
    };

    const { rerender } = render(
      <Provider store={store}>
        <AntdConfigProvider>
          <AntdApp>
            <ConfigProvider value={config}>
              <FeaturePoint code="user.create" componentHint="DemoToolbar">
                <Button data-testid="btn-create" onClick={onAllowedClick}>
                  新增用户
                </Button>
              </FeaturePoint>
              <FeaturePoint code="user.delete" componentHint="DemoToolbar">
                <Button data-testid="btn-delete" onClick={onDeniedClick}>
                  删除用户
                </Button>
              </FeaturePoint>
              <FeaturePoint code="unconfigured.btn" componentHint="DemoToolbar">
                <Button data-testid="btn-unconfigured">未配置按钮</Button>
              </FeaturePoint>
              <SearchBar
                modelName="user"
                mobileMode="desktop"
                extraActions={[
                  {
                    key: 'export',
                    label: '导出',
                    featurePointCode: 'search.export',
                  },
                ]}
              />
              <TableActions
                mobileMode="desktop"
                actions={[
                  { type: 'view', featurePointCode: 'table.view', onClick: onAllowedClick },
                  { type: 'delete', featurePointCode: 'table.delete', onClick: onDeniedClick },
                ]}
              />
              <ImperativeProbe />
            </ConfigProvider>
          </AntdApp>
        </AntdConfigProvider>
      </Provider>,
    );

    // 正常态：无权限元素不渲染，允许元素保留 data-ez-fp-code 但无 data-ez-fp-state
    expect(screen.getByTestId('btn-create')).toHaveAttribute('data-ez-fp-code', 'user.create');
    expect(screen.getByTestId('btn-create')).not.toHaveAttribute('data-ez-fp-state');
    expect(screen.queryByTestId('btn-delete')).toBeNull();
    expect(screen.queryByRole('button', { name: /导\s*出/ })).toBeNull();
    expect(document.documentElement.getAttribute('data-ez-fp-inspect')).toBeNull();

    // 非法 Origin 消息被忽略
    await act(async () => {
      dispatchHostMessage(createInspectHostMessage({ action: 'enter' }), {
        origin: 'https://malicious.example.com',
        source,
      });
    });
    expect(document.documentElement.getAttribute('data-ez-fp-inspect')).toBeNull();

    // 合法同源激活巡检
    await act(async () => {
      dispatchHostMessage(createInspectHostMessage({ action: 'enter', mode: 'inspect' }), {
        source,
      });
      await Promise.resolve();
    });

    expect(document.documentElement.getAttribute('data-ez-fp-inspect')).toBe('active');
    expect(document.documentElement.getAttribute('data-ez-fp-inspect-mode')).toBe('inspect');

    // 无权限元素在巡检态以 ghost 占位呈现
    const deniedBtn = screen.getByTestId('btn-delete');
    expect(deniedBtn).toHaveAttribute('data-ez-fp-code', 'user.delete');
    expect(deniedBtn).toHaveAttribute('data-ez-fp-state', 'denied');
    expect(deniedBtn).toHaveAttribute('data-ez-fp-hidden', 'true');

    const unconfiguredBtn = screen.getByTestId('btn-unconfigured');
    expect(unconfiguredBtn).toHaveAttribute('data-ez-fp-state', 'unconfigured');

    const exportBtn = screen
      .getByRole('button', { name: /导\s*出/ })
      .closest('[data-ez-fp-code]');
    expect(exportBtn).toHaveAttribute('data-ez-fp-code', 'search.export');
    expect(exportBtn).toHaveAttribute('data-ez-fp-state', 'denied');

    const tableDeleteEl = document.querySelector('[data-ez-fp-code="table.delete"]');
    expect(tableDeleteEl).toHaveAttribute('data-ez-fp-state', 'denied');

    // inspect 模式下点击拦截并上报 select，不触发业务 onClick
    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-create'));
    });
    expect(onAllowedClick).not.toHaveBeenCalled();
    expect(screen.getByTestId('btn-create')).toHaveAttribute('data-ez-fp-selected', 'true');

    const selectCalls = postMessage.mock.calls
      .map((call) => call[0] as FeaturePointInspectProbeMessage)
      .filter((msg) => msg.event === 'select');
    expect(selectCalls).toHaveLength(1);
    if (selectCalls[0]?.event === 'select') {
      expect(selectCalls[0].payload.code).toBe('user.create');
      expect(selectCalls[0].payload.actualAllowed).toBe(true);
      expect(selectCalls[0].payload.evaluation.reason).toBe('granted');
    }

    // 切换为 interact 模式后允许业务点击正常触发
    await act(async () => {
      dispatchHostMessage(
        createInspectHostMessage({ action: 'set-mode', mode: 'interact' }),
        { source },
      );
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-create'));
    });
    expect(onAllowedClick).toHaveBeenCalledTimes(1);

    // 角色预览（纯内存覆写）：预览 visitor 仅拥有 user:delete，user.create 变为 denied 但 actualAllowed 仍为 true
    await act(async () => {
      dispatchHostMessage(
        createInspectHostMessage({
          action: 'set-role-preview',
          rolePreview: {
            authenticated: true,
            permissions: ['user:delete'],
            roleName: '删除员',
          },
        }),
        { source },
      );
      await Promise.resolve();
    });

    expect(screen.getByTestId('btn-create')).toHaveAttribute('data-ez-fp-state', 'denied');
    expect(screen.getByTestId('btn-delete')).toHaveAttribute('data-ez-fp-state', 'synced');

    const snapshotCalls = postMessage.mock.calls
      .map((call) => call[0] as FeaturePointInspectProbeMessage)
      .filter((msg) => msg.event === 'snapshot');
    const latestSnapshot = snapshotCalls[snapshotCalls.length - 1];
    expect(latestSnapshot?.event).toBe('snapshot');
    if (latestSnapshot?.event === 'snapshot') {
      const createItem = latestSnapshot.snapshot.items.find((i) => i.code === 'user.create');
      expect(createItem?.evaluation.allowed).toBe(false);
      expect(createItem?.actualAllowed).toBe(true);
      expect(createItem?.sources).toContain('component');
      expect(createItem?.componentHints).toContain('DemoToolbar');

      // SearchBar.extraActions 仅作为组件挂载采集，不应产生 imperative 来源
      const searchExportItem = latestSnapshot.snapshot.items.find(
        (i) => i.code === 'search.export',
      );
      expect(searchExportItem?.sources).toEqual(['component']);
    }

    // highlight + scrollIntoView
    const scrollSpy = vi.fn();
    screen.getByTestId('btn-unconfigured').scrollIntoView = scrollSpy;
    await act(async () => {
      dispatchHostMessage(
        createInspectHostMessage({
          action: 'highlight',
          code: 'unconfigured.btn',
          scrollIntoView: true,
        }),
        { source },
      );
    });
    expect(screen.getByTestId('btn-unconfigured')).toHaveAttribute('data-ez-fp-selected', 'true');
    expect(scrollSpy).toHaveBeenCalledTimes(1);

    // 退出巡检后清除属性、恢复真实鉴权状态
    await act(async () => {
      dispatchHostMessage(createInspectHostMessage({ action: 'exit' }), { source });
    });
    rerender(
      <Provider store={store}>
        <AntdConfigProvider>
          <AntdApp>
            <ConfigProvider value={config}>
              <FeaturePoint code="user.create" componentHint="DemoToolbar">
                <Button data-testid="btn-create">新增用户</Button>
              </FeaturePoint>
              <FeaturePoint code="user.delete" componentHint="DemoToolbar">
                <Button data-testid="btn-delete">删除用户</Button>
              </FeaturePoint>
            </ConfigProvider>
          </AntdApp>
        </AntdConfigProvider>
      </Provider>,
    );
    expect(document.documentElement.getAttribute('data-ez-fp-inspect')).toBeNull();
    expect(screen.getByTestId('btn-create')).not.toHaveAttribute('data-ez-fp-state');
    expect(screen.queryByTestId('btn-delete')).toBeNull();
  });

  it('records imperative featurePoint calls via ConfigProvider effectiveConfig hook', async () => {
    const { source, postMessage } = createMockMessageSource();

    const ImperativeConsumer: React.FC = () => {
      const [allowed, setAllowed] = React.useState<boolean | null>(null);
      return (
        <ConfigConsumerBridge
          onCheck={(cfg) => {
            setAllowed(hasFeaturePointPermission('imperative.export', cfg));
          }}
          allowed={allowed}
        />
      );
    };

    const config: EzAntdConfig = {
      isAuthenticated: () => true,
      hasPermission: (p) => p === 'export:run',
      getFeaturePointPermissions: () => ({
        'imperative.export': { requiresAuthentication: true, permissionIds: 'export:run' },
      }),
    };

    render(
      <ConfigProvider value={config}>
        <ImperativeConsumer />
      </ConfigProvider>,
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId('run-check'));
    });
    expect(screen.getByTestId('check-result').textContent).toBe('true');

    await act(async () => {
      dispatchHostMessage(createInspectHostMessage({ action: 'enter' }), { source });
      await Promise.resolve();
    });

    const snapshotMsgs = postMessage.mock.calls
      .map((c) => c[0] as FeaturePointInspectProbeMessage)
      .filter((m) => m.event === 'snapshot');
    const last = snapshotMsgs[snapshotMsgs.length - 1];
    expect(last?.event).toBe('snapshot');
    if (last?.event === 'snapshot') {
      const item = last.snapshot.items.find((i) => i.code === 'imperative.export');
      expect(item).toBeDefined();
      expect(item?.sources).toEqual(['imperative']);
      expect(item?.mountCount).toBe(0);
    }
  });

  it('exposes inspect attributes on mobile TableActions and MobileActionSheet', async () => {
    const { source, postMessage } = createMockMessageSource();
    const config: EzAntdConfig = {
      isAuthenticated: () => true,
      hasPermission: (p) => p === 'user:view',
      getFeaturePointPermissions: () => ({
        'row.view': { requiresAuthentication: true, permissionIds: 'user:view' },
        'row.edit': { requiresAuthentication: true, permissionIds: 'user:edit' },
        'row.perm': { requiresAuthentication: true, permissionIds: 'user:perm' },
        'row.delete': { requiresAuthentication: true, permissionIds: 'user:delete' },
      }),
    };

    render(
      <AntdConfigProvider>
        <AntdApp>
          <ConfigProvider value={config}>
            <TableActions
              mobileMode="mobile"
              mobileMaxInline={1}
              actions={[
                { type: 'view', featurePointCode: 'row.view', onClick: vi.fn() },
                { type: 'edit', featurePointCode: 'row.edit', onClick: vi.fn() },
                { type: 'permission', featurePointCode: 'row.perm', onClick: vi.fn() },
                { type: 'delete', featurePointCode: 'row.delete', onClick: vi.fn() },
              ]}
            />
          </ConfigProvider>
        </AntdApp>
      </AntdConfigProvider>,
    );

    // 正常态仅 1 个可见按钮
    expect(document.querySelectorAll('button.table-actions__mobile-btn')).toHaveLength(1);

    await act(async () => {
      dispatchHostMessage(createInspectHostMessage({ action: 'enter', mode: 'inspect' }), {
        source,
      });
      await Promise.resolve();
    });

    // 巡检态保留 denied 按钮并打开 MobileActionSheet 检查溢出按钮属性
    const inlineBtn = document.querySelector('button[data-ez-fp-code="row.view"]');
    expect(inlineBtn).toHaveAttribute('data-ez-fp-state', 'synced');

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '更多' }));
    });

    const sheetDeleteBtn = document.querySelector(
      '.table-actions-sheet button[data-ez-fp-code="row.delete"]',
    );
    expect(sheetDeleteBtn).toHaveAttribute('data-ez-fp-state', 'denied');
    expect(sheetDeleteBtn).toHaveAttribute('data-ez-fp-hidden', 'true');

    // inspect 模式下点击 sheet 内按钮应被捕获阶段拦截并上报 select
    await act(async () => {
      if (sheetDeleteBtn) {
        fireEvent.click(sheetDeleteBtn);
      }
    });
    const selectMsgs = postMessage.mock.calls
      .map((c) => c[0] as FeaturePointInspectProbeMessage)
      .filter((m) => m.event === 'select');
    expect(selectMsgs.some((m) => m.event === 'select' && m.payload.code === 'row.delete')).toBe(
      true,
    );
  });

  it('attaches data-ez-fp-code without wrapper DOM on single element and handles non-element or Fragment children safely', async () => {
    const { source } = createMockMessageSource();
    const config: EzAntdConfig = {
      isAuthenticated: () => true,
      hasPermission: (p) => p === 'fp:allow',
      getFeaturePointPermissions: () => ({
        'fp.single': { requiresAuthentication: true, permissionIds: 'fp:allow' },
        'fp.text': { requiresAuthentication: true, permissionIds: 'fp:allow' },
        'fp.fragment': { requiresAuthentication: true, permissionIds: 'fp:allow' },
        'fp.textDenied': { requiresAuthentication: true, permissionIds: 'fp:deny' },
      }),
    };

    const { container } = render(
      <ConfigProvider value={config}>
        <div data-testid="single-host">
          <FeaturePoint code="fp.single">
            <button type="button" data-testid="single-btn">
              单个按钮
            </button>
          </FeaturePoint>
        </div>
        <div data-testid="text-host">
          <FeaturePoint code="fp.text">纯文本节点</FeaturePoint>
        </div>
        <div data-testid="fragment-host">
          <FeaturePoint code="fp.fragment">
            <>
              <span>A</span>
              <span>B</span>
            </>
          </FeaturePoint>
        </div>
        <div data-testid="denied-text-host">
          <FeaturePoint code="fp.textDenied">无权文本</FeaturePoint>
        </div>
      </ConfigProvider>,
    );

    // 单节点不额外包裹 DOM
    const singleHost = screen.getByTestId('single-host');
    const singleBtn = screen.getByTestId('single-btn');
    expect(singleHost.children).toHaveLength(1);
    expect(singleHost.firstElementChild).toBe(singleBtn);
    expect(singleBtn).toHaveAttribute('data-ez-fp-code', 'fp.single');

    // 非要素与 Fragment 在正常态不包裹 span
    const textHost = screen.getByTestId('text-host');
    expect(textHost.textContent).toBe('纯文本节点');
    expect(textHost.querySelector('span[data-ez-fp-code]')).toBeNull();
    expect(screen.getByTestId('fragment-host').querySelector('[data-ez-fp-code]')).toBeNull();
    expect(screen.getByTestId('denied-text-host').textContent).toBe('');

    // 巡检态：非要素与 Fragment 安全包裹 inline-block span，denied 呈现 ghost 标记
    await act(async () => {
      dispatchHostMessage(createInspectHostMessage({ action: 'enter', mode: 'inspect' }), {
        source,
      });
      await Promise.resolve();
    });

    const textWrapper = container.querySelector('[data-testid="text-host"] > span[data-ez-fp-code="fp.text"]');
    expect(textWrapper).toHaveAttribute('data-ez-fp-state', 'synced');
    expect(textWrapper).toHaveStyle({ display: 'inline-block' });

    const fragWrapper = container.querySelector(
      '[data-testid="fragment-host"] > span[data-ez-fp-code="fp.fragment"]',
    );
    expect(fragWrapper).toHaveAttribute('data-ez-fp-state', 'synced');
    expect(fragWrapper?.textContent).toBe('AB');

    const deniedTextWrapper = container.querySelector(
      '[data-testid="denied-text-host"] > span[data-ez-fp-code="fp.textDenied"]',
    );
    expect(deniedTextWrapper).toHaveAttribute('data-ez-fp-state', 'denied');
    expect(deniedTextWrapper).toHaveAttribute('data-ez-fp-hidden', 'true');
  });

  it('attaches data-ez-fp-code on SearchBar addMenuCode, deleteMenuCode, and Tooltip-wrapped extraActions', async () => {
    const { source, postMessage } = createMockMessageSource();
    const onExtraClick = vi.fn();
    const config: EzAntdConfig = {
      isAuthenticated: () => true,
      hasPermission: (p) => p === 'user:add',
      getFeaturePointPermissions: () => ({
        'search.add': { requiresAuthentication: true, permissionIds: 'user:add' },
        'search.delete': { requiresAuthentication: true, permissionIds: 'user:delete' },
        'search.sync': { requiresAuthentication: true, permissionIds: 'user:sync' },
      }),
    };

    const store = createStore(() => ({
      user: {
        queryParam: {},
        pageData: {},
      },
    }));

    const { container } = render(
      <Provider store={store}>
        <AntdConfigProvider>
          <AntdApp>
            <ConfigProvider value={config}>
              <SearchBar
                modelName="user"
                mobileMode="desktop"
                showAddMenu
                addMenuCode="search.add"
                addMenuName="新增"
                showDeleteMenu
                deleteMenuCode="search.delete"
                deleteMenuName="删除"
                extraActions={[
                  {
                    key: 'sync',
                    label: '同步数据',
                    tooltip: '同步提示',
                    featurePointCode: 'search.sync',
                    onClick: onExtraClick,
                  },
                ]}
              />
            </ConfigProvider>
          </AntdApp>
        </AntdConfigProvider>
      </Provider>,
    );

    // 正常态：add 按钮携带 data-ez-fp-code；denied 的 delete 与 Tooltip 包裹的 extraAction 隐藏
    const addBtn = container.querySelector('button.ez-search-bar__btn-add');
    expect(addBtn).toHaveAttribute('data-ez-fp-code', 'search.add');
    expect(container.querySelector('button.ez-search-bar__btn-delete')).toBeNull();
    expect(container.querySelector('button.ez-search-bar__btn-extra')).toBeNull();

    // 巡检态：denied 的 deleteMenuCode 与 Tooltip 包裹的 extraAction 均以 ghost 呈现在真实按钮 DOM 上
    await act(async () => {
      dispatchHostMessage(createInspectHostMessage({ action: 'enter', mode: 'inspect' }), {
        source,
      });
      await Promise.resolve();
    });

    const deleteBtn = container.querySelector('button.ez-search-bar__btn-delete');
    expect(deleteBtn).toHaveAttribute('data-ez-fp-code', 'search.delete');
    expect(deleteBtn).toHaveAttribute('data-ez-fp-state', 'denied');
    expect(deleteBtn).toHaveAttribute('data-ez-fp-hidden', 'true');

    const extraBtn = container.querySelector('button.ez-search-bar__btn-extra');
    expect(extraBtn).not.toBeNull();
    expect(extraBtn?.tagName).toBe('BUTTON');
    expect(extraBtn).toHaveAttribute('data-ez-fp-code', 'search.sync');
    expect(extraBtn).toHaveAttribute('data-ez-fp-state', 'denied');
    expect(extraBtn).toHaveAttribute('data-ez-fp-hidden', 'true');

    // inspect 模式下点击 Tooltip 包裹的 extraAction 按钮被拦截并上报 select
    await act(async () => {
      if (extraBtn) {
        fireEvent.click(extraBtn);
      }
    });
    expect(onExtraClick).not.toHaveBeenCalled();
    const selectMsgs = postMessage.mock.calls
      .map((c) => c[0] as FeaturePointInspectProbeMessage)
      .filter((m) => m.event === 'select');
    expect(selectMsgs.some((m) => m.event === 'select' && m.payload.code === 'search.sync')).toBe(
      true,
    );
  });

  it('exposes data-ez-fp-code and denied ghosts on desktop ActionButton, mobile inline button, and MobileActionSheet normal/danger items', async () => {
    const { source, postMessage } = createMockMessageSource();
    const onDesktopDeniedClick = vi.fn();
    const config: EzAntdConfig = {
      isAuthenticated: () => true,
      hasPermission: (p) => p === 'row:view',
      getFeaturePointPermissions: () => ({
        'desk.view': { requiresAuthentication: true, permissionIds: 'row:view' },
        'desk.delete': { requiresAuthentication: true, permissionIds: 'row:delete' },
        'mob.view': { requiresAuthentication: true, permissionIds: 'row:view' },
        'mob.edit': { requiresAuthentication: true, permissionIds: 'row:edit' },
        'mob.perm': { requiresAuthentication: true, permissionIds: 'row:perm' },
        'mob.delete': { requiresAuthentication: true, permissionIds: 'row:delete' },
      }),
    };

    const { container } = render(
      <AntdConfigProvider>
        <AntdApp>
          <ConfigProvider value={config}>
            <TableActions
              mobileMode="desktop"
              actions={[
                { type: 'view', featurePointCode: 'desk.view', onClick: vi.fn() },
                { type: 'delete', featurePointCode: 'desk.delete', onClick: onDesktopDeniedClick },
              ]}
            />
            <TableActions
              mobileMode="mobile"
              mobileMaxInline={2}
              actions={[
                { type: 'view', featurePointCode: 'mob.view', onClick: vi.fn() },
                { type: 'edit', featurePointCode: 'mob.edit', onClick: vi.fn() },
                { type: 'permission', featurePointCode: 'mob.perm', onClick: vi.fn() },
                { type: 'delete', featurePointCode: 'mob.delete', onClick: vi.fn() },
              ]}
            />
          </ConfigProvider>
        </AntdApp>
      </AntdConfigProvider>,
    );

    // 正常态：桌面 Tooltip 内 ActionButton 与移动端内联按钮仅渲染已授权项
    const deskViewSpan = container.querySelector('.action-button[data-ez-fp-code="desk.view"]');
    expect(deskViewSpan).not.toBeNull();
    expect(container.querySelector('.action-button[data-ez-fp-code="desk.delete"]')).toBeNull();
    expect(container.querySelector('button[data-ez-fp-code="mob.view"]')).not.toBeNull();
    expect(container.querySelector('button[data-ez-fp-code="mob.edit"]')).toBeNull();

    // 激活巡检态
    await act(async () => {
      dispatchHostMessage(createInspectHostMessage({ action: 'enter', mode: 'inspect' }), {
        source,
      });
      await Promise.resolve();
    });

    // 桌面 Tooltip 内 denied ActionButton 呈现 ghost 且点击被拦截
    const deskDeleteSpan = container.querySelector('.action-button[data-ez-fp-code="desk.delete"]');
    expect(deskDeleteSpan).toHaveAttribute('data-ez-fp-state', 'denied');
    expect(deskDeleteSpan).toHaveAttribute('data-ez-fp-hidden', 'true');
    await act(async () => {
      if (deskDeleteSpan) {
        fireEvent.click(deskDeleteSpan);
      }
    });
    expect(onDesktopDeniedClick).not.toHaveBeenCalled();

    // 移动端内联 denied 胶囊按钮呈现 ghost
    const mobInlineDenied = container.querySelector('button[data-ez-fp-code="mob.edit"]');
    expect(mobInlineDenied).toHaveAttribute('data-ez-fp-state', 'denied');
    expect(mobInlineDenied).toHaveAttribute('data-ez-fp-hidden', 'true');

    // 打开 MobileActionSheet 检查普通组与危险组 denied 按钮
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '更多' }));
    });
    const sheetPermBtn = document.querySelector('.table-actions-sheet button[data-ez-fp-code="mob.perm"]');
    const sheetDeleteBtn = document.querySelector('.table-actions-sheet button[data-ez-fp-code="mob.delete"]');
    expect(sheetPermBtn).toHaveAttribute('data-ez-fp-state', 'denied');
    expect(sheetPermBtn).toHaveAttribute('data-ez-fp-hidden', 'true');
    expect(sheetDeleteBtn).toHaveAttribute('data-ez-fp-state', 'denied');
    expect(sheetDeleteBtn).toHaveAttribute('data-ez-fp-hidden', 'true');

    const selectMsgs = postMessage.mock.calls
      .map((c) => c[0] as FeaturePointInspectProbeMessage)
      .filter((m) => m.event === 'select');
    expect(selectMsgs.some((m) => m.event === 'select' && m.payload.code === 'desk.delete')).toBe(
      true,
    );
  });

  it('permits listed allowedOrigins while rejecting *, null, and unlisted origins', async () => {
    const portalSource = createMockMessageSource();
    const evilSource = createMockMessageSource();
    const config: EzAntdConfig = {
      isAuthenticated: () => true,
      hasPermission: () => true,
      getFeaturePointPermissions: () => ({
        'origin.test': { requiresAuthentication: true, permissionIds: 'ok' },
      }),
      featurePointInspect: {
        allowedOrigins: ['https://portal.example.com', '*', 'null'],
      },
    };

    render(
      <ConfigProvider value={config}>
        <FeaturePoint code="origin.test">
          <button type="button" data-testid="origin-btn">
            按钮
          </button>
        </FeaturePoint>
      </ConfigProvider>,
    );

    // 非白名单 Origin 与 'null' Origin 被拒绝
    await act(async () => {
      dispatchHostMessage(createInspectHostMessage({ action: 'enter' }), {
        origin: 'https://evil.example.com',
        source: evilSource.source,
      });
      dispatchHostMessage(createInspectHostMessage({ action: 'enter' }), {
        origin: 'null',
        source: evilSource.source,
      });
    });
    expect(document.documentElement.getAttribute('data-ez-fp-inspect')).toBeNull();
    expect(evilSource.postMessage).not.toHaveBeenCalled();

    // 白名单合法 https Origin 被接受并收到回传的 snapshot
    await act(async () => {
      dispatchHostMessage(createInspectHostMessage({ action: 'enter', mode: 'inspect' }), {
        origin: 'https://portal.example.com',
        source: portalSource.source,
      });
      await Promise.resolve();
    });

    expect(document.documentElement.getAttribute('data-ez-fp-inspect')).toBe('active');
    expect(portalSource.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({ event: 'snapshot' }),
      'https://portal.example.com',
    );
  });

  it('updates feature point rules live via sync-permissions without remounting and preserves raw config on role preview', async () => {
    const { source, postMessage } = createMockMessageSource();
    const authFlag = true;
    const permMap: Record<string, { requiresAuthentication: boolean; permissionIds?: string | string[] }> = {
      'live.denied': { requiresAuthentication: true, permissionIds: 'perm:missing' },
      'live.granted': { requiresAuthentication: true, permissionIds: 'perm:read' },
    };
    const config: EzAntdConfig = {
      isAuthenticated: () => authFlag,
      hasPermission: (p) => p === 'perm:read',
      getFeaturePointPermissions: () => permMap,
    };

    render(
      <ConfigProvider value={config}>
        <FeaturePoint code="live.denied">
          <button type="button" data-testid="live-denied-btn">
            待解锁按钮
          </button>
        </FeaturePoint>
        <FeaturePoint code="live.granted">
          <button type="button" data-testid="live-granted-btn">
            已授权按钮
          </button>
        </FeaturePoint>
        <FeaturePoint code="live.unconfigured">
          <button type="button" data-testid="live-unconfigured-btn">
            未配置按钮
          </button>
        </FeaturePoint>
      </ConfigProvider>,
    );

    await act(async () => {
      dispatchHostMessage(createInspectHostMessage({ action: 'enter', mode: 'inspect' }), {
        source,
      });
      await Promise.resolve();
    });

    const deniedNodeBefore = screen.getByTestId('live-denied-btn');
    const unconfiguredNodeBefore = screen.getByTestId('live-unconfigured-btn');
    expect(deniedNodeBefore).toHaveAttribute('data-ez-fp-state', 'denied');
    expect(unconfiguredNodeBefore).toHaveAttribute('data-ez-fp-state', 'unconfigured');

    // sync-permissions 热更新规则，不卸载重挂 DOM 节点
    await act(async () => {
      dispatchHostMessage(
        createInspectHostMessage({
          action: 'sync-permissions',
          permissionOverrides: {
            'live.denied': { requiresAuthentication: false },
            'live.unconfigured': { requiresAuthentication: true, permissionIds: 'perm:read' },
          },
        }),
        { source },
      );
      await Promise.resolve();
    });

    const deniedNodeAfter = screen.getByTestId('live-denied-btn');
    const unconfiguredNodeAfter = screen.getByTestId('live-unconfigured-btn');
    expect(deniedNodeAfter).toBe(deniedNodeBefore);
    expect(unconfiguredNodeAfter).toBe(unconfiguredNodeBefore);
    expect(deniedNodeAfter).toHaveAttribute('data-ez-fp-state', 'synced');
    expect(unconfiguredNodeAfter).toHaveAttribute('data-ez-fp-state', 'synced');

    // rolePreview 仅内存覆写，不修改外部 config 状态，且传入 null 可清除预览
    await act(async () => {
      dispatchHostMessage(
        createInspectHostMessage({
          action: 'set-role-preview',
          rolePreview: { authenticated: false, permissions: [], roleName: '未登录访客' },
        }),
        { source },
      );
      await Promise.resolve();
    });

    expect(authFlag).toBe(true);
    expect(config.isAuthenticated?.()).toBe(true);
    expect(config.hasPermission?.('perm:read')).toBe(true);
    expect(screen.getByTestId('live-granted-btn')).toHaveAttribute('data-ez-fp-state', 'denied');
    // sync-permissions 覆写为 requiresAuthentication: false 后即使未登录预览仍为 synced
    expect(deniedNodeAfter).toHaveAttribute('data-ez-fp-state', 'synced');

    const snapshotMsgs = postMessage.mock.calls
      .map((c) => c[0] as FeaturePointInspectProbeMessage)
      .filter((m) => m.event === 'snapshot');
    const previewSnapshot = snapshotMsgs[snapshotMsgs.length - 1];
    if (previewSnapshot?.event === 'snapshot') {
      const deniedItem = previewSnapshot.snapshot.items.find((i) => i.code === 'live.denied');
      const grantedItem = previewSnapshot.snapshot.items.find((i) => i.code === 'live.granted');
      expect(deniedItem?.mountCount).toBe(1);
      expect(deniedItem?.evaluation.allowed).toBe(true);
      expect(deniedItem?.actualAllowed).toBe(false);
      expect(grantedItem?.evaluation.allowed).toBe(false);
      expect(grantedItem?.actualAllowed).toBe(true);
    }

    await act(async () => {
      dispatchHostMessage(
        createInspectHostMessage({ action: 'set-role-preview', rolePreview: null }),
        { source },
      );
      await Promise.resolve();
    });
    expect(screen.getByTestId('live-granted-btn')).toHaveAttribute('data-ez-fp-state', 'synced');
  });

  it('records useAccess().canFeaturePoint under imperative source and clears imperative codes on pathname change', async () => {
    const { source, postMessage } = createMockMessageSource();
    const originalHref = `${window.location.pathname}${window.location.search}${window.location.hash}`;

    const HookImperativeProbe: React.FC = () => {
      const access = useAccess();
      const [result, setResult] = React.useState<boolean | null>(null);
      return (
        <div>
          <button
            type="button"
            data-testid="hook-check-btn"
            onClick={() => setResult(access.canFeaturePoint('hook.imperative.export'))}
          >
            check
          </button>
          <span data-testid="hook-check-res">{String(result)}</span>
        </div>
      );
    };

    const config: EzAntdConfig = {
      isAuthenticated: () => true,
      hasPermission: (p) => p === 'export:run',
      getFeaturePointPermissions: () => ({
        'hook.imperative.export': { requiresAuthentication: true, permissionIds: 'export:run' },
      }),
    };

    try {
      window.history.pushState({}, '', '/orders/list');

      render(
        <ConfigProvider value={config}>
          <HookImperativeProbe />
        </ConfigProvider>,
      );

      await act(async () => {
        fireEvent.click(screen.getByTestId('hook-check-btn'));
      });
      expect(screen.getByTestId('hook-check-res').textContent).toBe('true');

      await act(async () => {
        dispatchHostMessage(createInspectHostMessage({ action: 'enter' }), { source });
        await Promise.resolve();
      });

      const snapshotMsgsBefore = postMessage.mock.calls
        .map((c) => c[0] as FeaturePointInspectProbeMessage)
        .filter((m) => m.event === 'snapshot');
      const snapBefore = snapshotMsgsBefore[snapshotMsgsBefore.length - 1];
      expect(snapBefore?.event).toBe('snapshot');
      if (snapBefore?.event === 'snapshot') {
        expect(snapBefore.snapshot.pathname).toBe('/orders/list');
        const item = snapBefore.snapshot.items.find((i) => i.code === 'hook.imperative.export');
        expect(item?.sources).toEqual(['imperative']);
        expect(item?.mountCount).toBe(0);
      }

      // 路由路径变更后清空上一页遗留的命令式功能点采集记录
      postMessage.mockClear();
      await act(async () => {
        window.history.pushState({}, '', '/users/list');
        window.dispatchEvent(new PopStateEvent('popstate'));
        await Promise.resolve();
      });

      const snapshotMsgsAfter = postMessage.mock.calls
        .map((c) => c[0] as FeaturePointInspectProbeMessage)
        .filter((m) => m.event === 'snapshot');
      const snapAfter = snapshotMsgsAfter[snapshotMsgsAfter.length - 1];
      expect(snapAfter?.event).toBe('snapshot');
      if (snapAfter?.event === 'snapshot') {
        expect(snapAfter.snapshot.pathname).toBe('/users/list');
        expect(
          snapAfter.snapshot.items.find((i) => i.code === 'hook.imperative.export'),
        ).toBeUndefined();
      }
    } finally {
      window.history.replaceState({}, '', originalHref || '/');
    }
  });

  it('completely disables probe when featurePointInspect is false (no ready message, ignores host commands)', async () => {
    const parentPost = vi.fn();
    const fakeParent = { postMessage: parentPost } as unknown as Window;
    const parentSpy = vi.spyOn(window, 'parent', 'get').mockReturnValue(fakeParent);
    const { source, postMessage: hostReplySpy } = createMockMessageSource();

    const baseConfig: EzAntdConfig = {
      isAuthenticated: () => true,
      hasPermission: () => false,
      getFeaturePointPermissions: () => ({
        'disabled.fp': { requiresAuthentication: true, permissionIds: 'missing:perm' },
      }),
    };

    try {
      // 基线对照：默认启用探针时在 iframe 中挂载会发送 ready 握手
      const enabledMount = render(
        <ConfigProvider value={baseConfig}>
          <FeaturePoint code="disabled.fp">
            <button type="button" data-testid="btn-enabled">
              按钮
            </button>
          </FeaturePoint>
        </ConfigProvider>,
      );
      expect(parentPost).toHaveBeenCalledWith(
        expect.objectContaining({ event: 'ready' }),
        window.location.origin,
      );
      enabledMount.unmount();

      parentPost.mockClear();

      // featurePointInspect: false 时不发送 ready，且忽略所有宿主指令
      render(
        <ConfigProvider value={{ ...baseConfig, featurePointInspect: false }}>
          <FeaturePoint code="disabled.fp">
            <button type="button" data-testid="btn-disabled">
              按钮
            </button>
          </FeaturePoint>
        </ConfigProvider>,
      );

      expect(parentPost).not.toHaveBeenCalled();

      await act(async () => {
        dispatchHostMessage(createInspectHostMessage({ action: 'enter', mode: 'inspect' }), {
          source,
        });
        dispatchHostMessage(createInspectHostMessage({ action: 'request-snapshot' }), {
          source,
        });
        await Promise.resolve();
      });

      expect(document.documentElement.getAttribute('data-ez-fp-inspect')).toBeNull();
      expect(screen.queryByTestId('btn-disabled')).toBeNull();
      expect(hostReplySpy).not.toHaveBeenCalled();
    } finally {
      parentSpy.mockRestore();
    }
  });

  it('tracks history.pushState / replaceState / hashchange and clears stale imperative codes', async () => {
    const { source, postMessage } = createMockMessageSource();
    const initialHref = window.location.href;

    const ProbeHelper: React.FC = () => {
      const cfg = useConfig();
      return (
        <button
          type="button"
          data-testid="trigger-imp"
          onClick={() => hasFeaturePointPermission('pageA.imp', cfg)}
        >
          trigger
        </button>
      );
    };

    const { unmount } = render(
      <ConfigProvider value={{ isAuthenticated: () => true }}>
        <ProbeHelper />
      </ConfigProvider>,
    );

    try {
      await act(async () => {
        fireEvent.click(screen.getByTestId('trigger-imp'));
        dispatchHostMessage(createInspectHostMessage({ action: 'enter' }), { source });
        await Promise.resolve();
      });

      const beforeNavSnapshots = postMessage.mock.calls
        .map((c) => c[0] as FeaturePointInspectProbeMessage)
        .filter((m) => m.event === 'snapshot');
      const snap1 = beforeNavSnapshots[beforeNavSnapshots.length - 1];
      expect(
        snap1?.event === 'snapshot' && snap1.snapshot.items.some((i) => i.code === 'pageA.imp'),
      ).toBe(true);

      // history.pushState 不手动触发 popstate 也应清理旧页命令式记录并重新上报快照
      await act(async () => {
        window.history.pushState({}, '', '/next-page');
        await Promise.resolve();
      });

      const afterPushSnapshots = postMessage.mock.calls
        .map((c) => c[0] as FeaturePointInspectProbeMessage)
        .filter((m) => m.event === 'snapshot');
      const snap2 = afterPushSnapshots[afterPushSnapshots.length - 1];
      expect(snap2?.event).toBe('snapshot');
      if (snap2?.event === 'snapshot') {
        expect(snap2.snapshot.pathname).toBe('/next-page');
        expect(snap2.snapshot.items.some((i) => i.code === 'pageA.imp')).toBe(false);
      }

      // hashchange（HashRouter 风格）也应同步 pathname 并推送新快照
      await act(async () => {
        window.history.replaceState({}, '', '/#/hash-users?tab=1');
        window.dispatchEvent(new HashChangeEvent('hashchange'));
        await Promise.resolve();
      });

      const afterHashSnapshots = postMessage.mock.calls
        .map((c) => c[0] as FeaturePointInspectProbeMessage)
        .filter((m) => m.event === 'snapshot');
      const snap3 = afterHashSnapshots[afterHashSnapshots.length - 1];
      expect(snap3?.event).toBe('snapshot');
      if (snap3?.event === 'snapshot') {
        expect(snap3.snapshot.pathname).toBe('/hash-users');
      }
    } finally {
      unmount();
      window.history.replaceState({}, '', initialHref || '/');
    }
  });

  it('preserves active inspect root attributes across nested disabled ConfigProvider and cleans up on dynamic disable', async () => {
    const { source } = createMockMessageSource();

    const ToggleInspectControl: React.FC = () => {
      const updateConfig = useUpdateConfig();
      return (
        <button
          type="button"
          data-testid="disable-inspect"
          onClick={() => updateConfig({ featurePointInspect: false })}
        >
          disable
        </button>
      );
    };

    render(
      <ConfigProvider
        value={{
          isAuthenticated: () => true,
          hasPermission: () => false,
          getFeaturePointPermissions: () => ({
            'outer.denied': { requiresAuthentication: true, permissionIds: 'perm:missing' },
          }),
        }}
      >
        <FeaturePoint code="outer.denied">
          <button type="button" data-testid="outer-btn">
            outer
          </button>
        </FeaturePoint>
        <ConfigProvider value={{ featurePointInspect: false }}>
          <span data-testid="inner-child">inner</span>
        </ConfigProvider>
        <ToggleInspectControl />
      </ConfigProvider>,
    );

    await act(async () => {
      dispatchHostMessage(createInspectHostMessage({ action: 'enter' }), { source });
      await Promise.resolve();
    });

    // 内层禁用探针的 ConfigProvider 不应清除外层已激活的根节点属性
    expect(document.documentElement.getAttribute('data-ez-fp-inspect')).toBe('active');
    expect(screen.getByTestId('outer-btn')).toHaveAttribute('data-ez-fp-state', 'denied');

    // 动态切换外层 featurePointInspect: false 后应立即退出巡检幽灵渲染并清理属性
    await act(async () => {
      fireEvent.click(screen.getByTestId('disable-inspect'));
      await Promise.resolve();
    });

    expect(document.documentElement.getAttribute('data-ez-fp-inspect')).toBeNull();
    expect(screen.queryByTestId('outer-btn')).toBeNull();
  });

  it('recursively injects data-ez-fp-* onto Antd Popconfirm and Tooltip trigger elements', async () => {
    const { source, postMessage } = createMockMessageSource();
    const onConfirmClick = vi.fn();

    render(
      <AntdConfigProvider>
        <AntdApp>
          <ConfigProvider value={{ isAuthenticated: () => true }}>
            <FeaturePoint code="overlay.popconfirm" componentHint="OverlayTest">
              <Popconfirm title="确认删除？">
                <button type="button" data-testid="pop-trigger" onClick={onConfirmClick}>
                  删除项
                </button>
              </Popconfirm>
            </FeaturePoint>
            <FeaturePoint code="overlay.tooltip" componentHint="OverlayTest">
              <Tooltip title="提示">
                <button type="button" data-testid="tip-trigger">
                  提示项
                </button>
              </Tooltip>
            </FeaturePoint>
          </ConfigProvider>
        </AntdApp>
      </AntdConfigProvider>,
    );

    expect(screen.getByTestId('pop-trigger')).toHaveAttribute(
      'data-ez-fp-code',
      'overlay.popconfirm',
    );
    expect(screen.getByTestId('tip-trigger')).toHaveAttribute(
      'data-ez-fp-code',
      'overlay.tooltip',
    );

    await act(async () => {
      dispatchHostMessage(createInspectHostMessage({ action: 'enter', mode: 'inspect' }), {
        source,
      });
      await Promise.resolve();
    });

    expect(screen.getByTestId('pop-trigger')).toHaveAttribute('data-ez-fp-state', 'unconfigured');
    await act(async () => {
      fireEvent.click(screen.getByTestId('pop-trigger'));
    });

    expect(onConfirmClick).not.toHaveBeenCalled();
    const selectMsgs = postMessage.mock.calls
      .map((c) => c[0] as FeaturePointInspectProbeMessage)
      .filter((m) => m.event === 'select');
    expect(
      selectMsgs.some((m) => m.event === 'select' && m.payload.code === 'overlay.popconfirm'),
    ).toBe(true);
  });

  it('safely coexists with third-party history.pushState wrappers across unmount and remount without throwing or recursing', async () => {
    const savedPushState = window.history.pushState;
    const savedReplaceState = window.history.replaceState;
    const thirdPartyCalls: string[] = [];

    try {
      const first = render(
        <ConfigProvider value={{ isAuthenticated: () => true }}>
          <FeaturePoint code="history.coexist">
            <button type="button">btn</button>
          </FeaturePoint>
        </ConfigProvider>,
      );

      // 第三方 SDK 在 ConfigProvider 挂载后再次包裹 history.pushState
      const prevPush = window.history.pushState;
      const thirdPartyPush: History['pushState'] = function wrappedByThirdParty(
        this: History,
        ...args
      ) {
        thirdPartyCalls.push(String(args[2] ?? ''));
        return prevPush.apply(this, args);
      };
      window.history.pushState = thirdPartyPush;

      // 卸载 ConfigProvider 后调用 pushState 不应抛出 TypeError
      first.unmount();
      expect(() => {
        window.history.pushState({}, '', '/third-party-after-unmount');
      }).not.toThrow();
      expect(thirdPartyCalls).toEqual(['/third-party-after-unmount']);

      // 再次挂载新的 ConfigProvider 并调用 pushState 不应触发栈溢出，且仍可正常上报新路由快照
      const { source, postMessage } = createMockMessageSource();
      const second = render(
        <ConfigProvider value={{ isAuthenticated: () => true }}>
          <FeaturePoint code="history.coexist">
            <button type="button">btn</button>
          </FeaturePoint>
        </ConfigProvider>,
      );

      await act(async () => {
        dispatchHostMessage(createInspectHostMessage({ action: 'enter', mode: 'inspect' }), {
          source,
        });
        await Promise.resolve();
      });
      postMessage.mockClear();

      await act(async () => {
        expect(() => {
          window.history.pushState({}, '', '/third-party-after-remount');
        }).not.toThrow();
        await Promise.resolve();
      });

      expect(thirdPartyCalls).toEqual([
        '/third-party-after-unmount',
        '/third-party-after-remount',
      ]);
      const snapshots = postMessage.mock.calls
        .map((c) => c[0] as FeaturePointInspectProbeMessage)
        .filter((m) => m.event === 'snapshot');
      expect(
        snapshots.some(
          (m) => m.event === 'snapshot' && m.snapshot.pathname === '/third-party-after-remount',
        ),
      ).toBe(true);

      // 第三方卸载自身包装后，再卸载 ConfigProvider 应能正常还原原生 history.pushState
      window.history.pushState = prevPush;
      second.unmount();
      expect(window.history.pushState).toBe(savedPushState);
    } finally {
      window.history.pushState = savedPushState;
      window.history.replaceState = savedReplaceState;
    }
  });
});

const ConfigConsumerBridge: React.FC<{
  onCheck: (cfg: EzAntdConfig) => void;
  allowed: boolean | null;
}> = ({ onCheck, allowed }) => {
  const cfg = useConfig();
  return (
    <div>
      <button type="button" data-testid="run-check" onClick={() => onCheck(cfg)}>
        check
      </button>
      <span data-testid="check-result">{String(allowed)}</span>
    </div>
  );
};

describe('useFeaturePointInspectHost', () => {
  it('enforces active-tab isolation and orchestrates enter/exit across tab switches', () => {
    const onSelect = vi.fn();
    const onSnapshot = vi.fn();

    const iframeAPost = vi.fn();
    const iframeBPost = vi.fn();
    const winA = { postMessage: iframeAPost } as unknown as Window;
    const winB = { postMessage: iframeBPost } as unknown as Window;
    const iframeA = {
      contentWindow: winA,
      getAttribute: () => `${window.location.origin}/app-a`,
    } as unknown as HTMLIFrameElement;
    const iframeB = {
      contentWindow: winB,
      getAttribute: () => `${window.location.origin}/app-b`,
    } as unknown as HTMLIFrameElement;

    const { result, rerender } = renderHook(
      ({ activeTabKey }: { activeTabKey: string }) =>
        useFeaturePointInspectHost({
          activeTabKey,
          onSelect,
          onSnapshot,
        }),
      { initialProps: { activeTabKey: 'tab-a' } },
    );

    act(() => {
      result.current.registerIframe('tab-a', iframeA);
      result.current.registerIframe('tab-b', iframeB);
    });

    act(() => {
      result.current.enterInspect({
        mode: 'inspect',
        rolePreview: { authenticated: true, permissions: ['a:view'], roleName: '访客' },
      });
    });

    expect(result.current.active).toBe(true);
    expect(iframeAPost).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'enter', mode: 'inspect' }),
      window.location.origin,
    );
    expect(iframeBPost).not.toHaveBeenCalled();

    // 非激活页签 tab-b 上报的 select 与 snapshot 消息均应被严格隔离忽略
    act(() => {
      dispatchHostMessage(
        createInspectProbeMessage({
          event: 'select',
          payload: {
            code: 'b.btn',
            pathname: '/b',
            evaluation: { allowed: true, source: 'featurePoint', reason: 'granted' },
            actualAllowed: true,
          },
        }),
        { source: winB },
      );
      dispatchHostMessage(
        createInspectProbeMessage({
          event: 'snapshot',
          snapshot: {
            pathname: '/b',
            fullPath: '/b',
            items: [],
            timestamp: 1,
          },
        }),
        { source: winB },
      );
    });
    expect(onSelect).not.toHaveBeenCalled();
    expect(onSnapshot).not.toHaveBeenCalled();
    expect(result.current.selectedCode).toBeNull();
    expect(result.current.snapshot).toBeNull();

    // 激活页签 tab-a 上报的消息正常处理
    act(() => {
      dispatchHostMessage(
        createInspectProbeMessage({
          event: 'select',
          payload: {
            code: 'a.btn',
            pathname: '/a',
            evaluation: { allowed: true, source: 'featurePoint', reason: 'granted' },
            actualAllowed: true,
          },
        }),
        { source: winA },
      );
    });
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(result.current.selectedCode).toBe('a.btn');

    // 切换激活页签至 tab-b：向旧页签发送 exit，向新页签发送携带当前状态的 enter
    iframeAPost.mockClear();
    iframeBPost.mockClear();
    rerender({ activeTabKey: 'tab-b' });

    const exitMsg = iframeAPost.mock.calls[0]?.[0] as FeaturePointInspectHostMessage;
    expect(exitMsg?.action).toBe('exit');
    const enterBMsg = iframeBPost.mock.calls[0]?.[0] as FeaturePointInspectHostMessage;
    expect(enterBMsg?.action).toBe('enter');
    if (enterBMsg?.action === 'enter') {
      expect(enterBMsg.rolePreview?.roleName).toBe('访客');
    }

    // pruneIframes 清理已关闭页签 tab-a 后，切回 tab-a 也不再向 iframeA 发送消息且忽略 winA 上报
    iframeAPost.mockClear();
    act(() => {
      result.current.pruneIframes(['tab-b']);
    });
    rerender({ activeTabKey: 'tab-a' });
    expect(iframeAPost).not.toHaveBeenCalled();
    act(() => {
      dispatchHostMessage(
        createInspectProbeMessage({
          event: 'snapshot',
          snapshot: { pathname: '/a', fullPath: '/a', items: [], timestamp: 2 },
        }),
        { source: winA },
      );
    });
    expect(onSnapshot).not.toHaveBeenCalled();

    // 切回 tab-b 并退出巡检
    rerender({ activeTabKey: 'tab-b' });
    act(() => {
      result.current.exitInspect();
    });
    expect(result.current.active).toBe(false);
    expect(iframeBPost).toHaveBeenLastCalledWith(
      expect.objectContaining({ action: 'exit' }),
      window.location.origin,
    );
  });

  it('prevents inline-ref enter<->snapshot infinite loop, blocks disallowed iframe src, clears overrides on enterInspect({}), and exits on unmount', () => {
    const iframeAPost = vi.fn();
    const winA = { postMessage: iframeAPost } as unknown as Window;

    const HostTestWrapper: React.FC<{
      tabKey: string;
      iframeSrc?: string;
    }> = ({ tabKey, iframeSrc = `${window.location.origin}/app-a` }) => {
      const host = useFeaturePointInspectHost({ activeTabKey: tabKey });
      return (
        <div>
          <iframe
            title="sub"
            src={iframeSrc}
            ref={(el) => host.registerIframe(tabKey, el)}
          />
          <button
            type="button"
            data-testid="host-enter"
            onClick={() =>
              host.enterInspect({
                mode: 'inspect',
                rolePreview: { authenticated: true, permissions: ['a:view'] },
                permissionOverrides: {},
              })
            }
          >
            enter
          </button>
          <span data-testid="snap-count">{host.snapshot?.items.length ?? 0}</span>
        </div>
      );
    };

    const { rerender, unmount } = render(<HostTestWrapper tabKey="tab-a" />);
    const iframeEl = document.querySelector('iframe') as HTMLIFrameElement;
    Object.defineProperty(iframeEl, 'contentWindow', {
      configurable: true,
      value: winA,
    });

    // 重新绑定同实例并进入巡检
    rerender(<HostTestWrapper tabKey="tab-a" />);
    act(() => {
      fireEvent.click(screen.getByTestId('host-enter'));
    });

    expect(iframeAPost).toHaveBeenCalledTimes(1);
    expect(iframeAPost).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'enter', permissionOverrides: {} }),
      window.location.origin,
    );

    // 模拟子应用回传 snapshot 触发宿主重渲染（内联 ref 回调重建并再次执行）
    act(() => {
      dispatchHostMessage(
        createInspectProbeMessage({
          event: 'snapshot',
          snapshot: {
            pathname: '/app-a',
            fullPath: '/app-a',
            items: [
              {
                code: 'btn.a',
                sources: ['component'],
                mountCount: 1,
                componentHints: ['Button'],
                evaluation: { allowed: true, source: 'featurePoint', reason: 'unconfigured' },
                actualAllowed: true,
              },
            ],
            timestamp: Date.now(),
          },
        }),
        { source: winA },
      );
    });
    expect(screen.getByTestId('snap-count').textContent).toBe('1');
    // 禁止再次触发 enter 循环
    expect(iframeAPost).toHaveBeenCalledTimes(1);

    // 宿主卸载时主动向当前激活子应用发送 exit
    unmount();
    expect(iframeAPost).toHaveBeenCalledTimes(2);
    expect(iframeAPost).toHaveBeenLastCalledWith(
      expect.objectContaining({ action: 'exit' }),
      window.location.origin,
    );

    // 非法跨域 iframe.src 必须 fail-closed 拒绝发送消息
    const evilPost = vi.fn();
    const evilWin = { postMessage: evilPost } as unknown as Window;
    const evilIframe = {
      contentWindow: evilWin,
      src: 'https://evil.example.com/app',
      getAttribute: () => 'https://evil.example.com/app',
    } as unknown as HTMLIFrameElement;

    const { result: evilHost } = renderHook(() =>
      useFeaturePointInspectHost({ activeTabKey: 'evil-tab' }),
    );
    act(() => {
      evilHost.current.registerIframe('evil-tab', evilIframe);
      evilHost.current.enterInspect();
    });
    expect(evilPost).not.toHaveBeenCalled();
  });
});

describe('useFeaturePointInspect local controls', () => {
  it('supports local enterInspect, mode toggle, rolePreview, syncPermissions, highlightCode, labelHint, snapshot, and exitInspect', async () => {
    const onSaveClick = vi.fn();
    const inspectRef: { current: ReturnType<typeof useFeaturePointInspect> | null } = {
      current: null,
    };

    const LocalToolbarProbe: React.FC<{
      onInspectChange: (value: ReturnType<typeof useFeaturePointInspect>) => void;
    }> = ({ onInspectChange }) => {
      const inspect = useFeaturePointInspect();
      React.useEffect(() => {
        onInspectChange(inspect);
      }, [inspect, onInspectChange]);
      return (
        <div data-testid="local-toolbar">
          <span data-testid="local-active">{String(inspect.active)}</span>
          <span data-testid="local-mode">{inspect.mode}</span>
          <span data-testid="local-selected">{inspect.selectedCode ?? ''}</span>
          <span data-testid="local-label-hint">{inspect.lastSelection?.labelHint ?? ''}</span>
          <span data-testid="local-snapshot-count">{inspect.snapshot?.items.length ?? 0}</span>
          <span data-testid="local-role-preview">{inspect.rolePreview?.roleName ?? ''}</span>
        </div>
      );
    };

    const config: EzAntdConfig = {
      isAuthenticated: () => true,
      hasPermission: (perm) => perm === 'fp:view',
      getFeaturePointPermissions: () => ({
        'fp.save': { requiresAuthentication: true, permissionIds: 'fp:edit' },
      }),
    };

    render(
      <AntdConfigProvider>
        <AntdApp>
          <ConfigProvider value={config}>
            <FeaturePoint code="fp.unconfigured" componentHint="DemoPanel">
              <Button data-testid="btn-local-unconfigured" onClick={onSaveClick}>
                保存配置
              </Button>
            </FeaturePoint>
            <FeaturePoint code="fp.save" componentHint="DemoPanel">
              <Button data-testid="btn-local-denied" aria-label="编辑保存">
                编辑保存
              </Button>
            </FeaturePoint>
            <LocalToolbarProbe
              onInspectChange={(val) => {
                inspectRef.current = val;
              }}
            />
          </ConfigProvider>
        </AntdApp>
      </AntdConfigProvider>,
    );

    expect(screen.getByTestId('local-active').textContent).toBe('false');
    expect(screen.queryByTestId('btn-local-denied')).toBeNull();

    // 1. 本地进入巡检模式
    await act(async () => {
      inspectRef.current?.enterInspect({ mode: 'inspect' });
      await Promise.resolve();
    });

    expect(screen.getByTestId('local-active').textContent).toBe('true');
    expect(screen.getByTestId('local-mode').textContent).toBe('inspect');
    expect(document.documentElement.getAttribute('data-ez-fp-inspect')).toBe('active');
    expect(screen.getByTestId('btn-local-unconfigured')).toHaveAttribute(
      'data-ez-fp-state',
      'unconfigured',
    );
    expect(screen.getByTestId('btn-local-denied')).toHaveAttribute('data-ez-fp-state', 'denied');
    expect(screen.getByTestId('local-snapshot-count').textContent).toBe('2');

    // 2. inspect 模式下点击页面元素，校验 lastSelection.labelHint 与点击拦截
    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-local-unconfigured'));
    });
    expect(onSaveClick).not.toHaveBeenCalled();
    expect(screen.getByTestId('local-selected').textContent).toBe('fp.unconfigured');
    expect(screen.getByTestId('local-label-hint').textContent).toBe('保存配置');

    // 3. 切换至 interact 模式允许正常业务点击
    await act(async () => {
      inspectRef.current?.setInspectMode('interact');
    });
    expect(screen.getByTestId('local-mode').textContent).toBe('interact');
    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-local-unconfigured'));
    });
    expect(onSaveClick).toHaveBeenCalledTimes(1);

    // 4. 本地设置角色预览（切换到拥有 fp:edit 权限的角色）
    await act(async () => {
      inspectRef.current?.setRolePreview({
        authenticated: true,
        permissions: ['fp:edit'],
        roleName: '配置管理员',
      });
      await Promise.resolve();
    });
    expect(screen.getByTestId('btn-local-denied')).toHaveAttribute('data-ez-fp-state', 'synced');
    expect(inspectRef.current?.rolePreview?.roleName).toBe('配置管理员');

    // 5. 本地同步权限覆写，未配置功能点立即变为已同步
    await act(async () => {
      inspectRef.current?.syncPermissions({
        'fp.unconfigured': { requiresAuthentication: true, permissionIds: 'fp:edit' },
      });
      await Promise.resolve();
    });
    expect(screen.getByTestId('btn-local-unconfigured')).toHaveAttribute(
      'data-ez-fp-state',
      'synced',
    );
    const manualSnapshot = inspectRef.current?.requestSnapshot();
    expect(manualSnapshot?.items.some((item) => item.code === 'fp.unconfigured')).toBe(true);

    // 6. 本地高亮与滚动定位
    const scrollSpy = vi.fn();
    screen.getByTestId('btn-local-denied').scrollIntoView = scrollSpy;
    await act(async () => {
      inspectRef.current?.highlightCode('fp.save', true);
    });
    expect(screen.getByTestId('btn-local-denied')).toHaveAttribute('data-ez-fp-selected', 'true');
    expect(scrollSpy).toHaveBeenCalledTimes(1);

    // 7. 本地退出巡检，清理高亮、角色预览、临时覆写与快照
    await act(async () => {
      inspectRef.current?.exitInspect();
      await Promise.resolve();
    });
    expect(screen.getByTestId('local-active').textContent).toBe('false');
    expect(screen.getByTestId('local-selected').textContent).toBe('');
    expect(screen.getByTestId('local-snapshot-count').textContent).toBe('0');
    expect(inspectRef.current?.rolePreview).toBeNull();
    expect(document.documentElement.getAttribute('data-ez-fp-inspect')).toBeNull();
    expect(screen.queryByTestId('btn-local-denied')).toBeNull();
  });

  it('automatically reads basename-stripped pathname from React Router without configuring basename and refreshes snapshot on navigation', async () => {
    const inspectRef: { current: ReturnType<typeof useFeaturePointInspect> | null } = {
      current: null,
    };

    const RouterDemoPage: React.FC = () => {
      const inspect = useFeaturePointInspect();
      const location = useLocation();
      const navigate = useNavigate();
      const access = useAccess();

      // 仅在角色页渲染期执行命令式权限判断，验证首屏不被误清空且切页后自动清理
      if (location.pathname === '/admin/role/list') {
        access.canFeaturePoint('role.imperative.export');
      }

      React.useEffect(() => {
        inspectRef.current = inspect;
      }, [inspect]);

      return (
        <div>
          <span data-testid="router-pathname">{inspect.snapshot?.pathname ?? ''}</span>
          <span data-testid="router-fullpath">{inspect.snapshot?.fullPath ?? ''}</span>
          <span data-testid="router-items">
            {(inspect.snapshot?.items ?? []).map((item) => item.code).join(',')}
          </span>
          <FeaturePoint code="role.add">
            <Button data-testid="btn-role-add">新增角色</Button>
          </FeaturePoint>
          <button
            type="button"
            data-testid="btn-nav-users"
            onClick={() => navigate('/admin/user/list?tab=active')}
          >
            前往用户管理
          </button>
        </div>
      );
    };

    const config: EzAntdConfig = {
      isAuthenticated: () => true,
      hasPermission: () => true,
      getFeaturePointPermissions: () => ({
        'role.add': { requiresAuthentication: true },
        'role.imperative.export': { requiresAuthentication: true },
      }),
    };

    render(
      <MemoryRouter
        basename="/ez-auth-fe"
        initialEntries={['/ez-auth-fe/admin/role/list?page=1']}
      >
        <AntdConfigProvider>
          <AntdApp>
            <ConfigProvider value={config}>
              <RouterDemoPage />
            </ConfigProvider>
          </AntdApp>
        </AntdConfigProvider>
      </MemoryRouter>,
    );

    await act(async () => {
      inspectRef.current?.enterInspect({ mode: 'inspect' });
      await Promise.resolve();
    });

    // 零 basename 配置，探针直接拿到去掉 /ez-auth-fe 后的真实路由，且保留首屏命令式采集
    expect(screen.getByTestId('router-pathname').textContent).toBe('/admin/role/list');
    expect(screen.getByTestId('router-fullpath').textContent).toBe('/admin/role/list?page=1');
    expect(screen.getByTestId('router-items').textContent).toContain('role.add');
    expect(screen.getByTestId('router-items').textContent).toContain('role.imperative.export');

    // 点击按钮确认 select 载荷的 pathname 同样不含 basename
    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-role-add'));
    });
    expect(inspectRef.current?.lastSelection?.pathname).toBe('/admin/role/list');

    // SPA 导航至新路由后自动更新 pathname 并清空旧页命令式采集记录
    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-nav-users'));
      await Promise.resolve();
    });

    expect(screen.getByTestId('router-pathname').textContent).toBe('/admin/user/list');
    expect(screen.getByTestId('router-fullpath').textContent).toBe('/admin/user/list?tab=active');
    expect(screen.getByTestId('router-items').textContent).not.toContain('role.imperative.export');
  });

  it('keeps withRouteAuth page mounted during low-privilege or guest rolePreview without redirecting to /403 or /login', async () => {
    const inspectRef: { current: ReturnType<typeof useFeaturePointInspect> | null } = {
      current: null,
    };

    const ProtectedInnerPage: React.FC = () => {
      const inspect = useFeaturePointInspect();
      React.useEffect(() => {
        inspectRef.current = inspect;
      }, [inspect]);
      return (
        <div data-testid="protected-page">
          <FeaturePoint code="route.add">
            <Button data-testid="btn-route-add">新增路由</Button>
          </FeaturePoint>
        </div>
      );
    };

    const ProtectedPage = withRouteAuth(ProtectedInnerPage);

    const config: EzAntdConfig = {
      isAuthenticated: () => true,
      hasPermission: (perm) => perm === 'route:view' || perm === 'route:add',
      getRoutePermissions: () => ({
        '/admin/routes': { requiresAuthentication: true, permissionIds: 'route:view' },
      }),
      getFeaturePointPermissions: () => ({
        'route.add': { requiresAuthentication: true, permissionIds: 'route:add' },
      }),
      loginPath: '/login',
      forbiddenPath: '/403',
    };

    render(
      <MemoryRouter initialEntries={['/admin/routes']}>
        <AntdConfigProvider>
          <AntdApp>
            <ConfigProvider value={config}>
              <Routes>
                <Route path="/admin/routes" element={<ProtectedPage />} />
                <Route path="/403" element={<div data-testid="forbidden-page">403</div>} />
                <Route path="/login" element={<div data-testid="login-page">login</div>} />
              </Routes>
            </ConfigProvider>
          </AntdApp>
        </AntdConfigProvider>
      </MemoryRouter>,
    );

    expect(screen.getByTestId('protected-page')).toBeInTheDocument();

    // 预览无该路由访问权限的低权限角色：页面不应被踢到 /403，而功能点应呈现 denied 幽灵态
    await act(async () => {
      inspectRef.current?.enterInspect({
        mode: 'inspect',
        rolePreview: {
          authenticated: true,
          permissions: ['other:perm'],
          roleName: '其他系统管理员',
        },
      });
      await Promise.resolve();
    });

    expect(screen.getByTestId('protected-page')).toBeInTheDocument();
    expect(screen.queryByTestId('forbidden-page')).toBeNull();
    expect(screen.getByTestId('btn-route-add')).toHaveAttribute('data-ez-fp-state', 'denied');
    expect(screen.getByTestId('btn-route-add')).toHaveAttribute('data-ez-fp-hidden', 'true');

    // 预览未登录访客：同样停留在当前页面不跳转 /login
    await act(async () => {
      inspectRef.current?.setRolePreview({
        authenticated: false,
        permissions: [],
        roleName: '未登录访客',
      });
      await Promise.resolve();
    });

    expect(screen.getByTestId('protected-page')).toBeInTheDocument();
    expect(screen.queryByTestId('login-page')).toBeNull();
    expect(screen.getByTestId('btn-route-add')).toHaveAttribute('data-ez-fp-state', 'denied');
  });
});

describe('FeaturePointInspect hostConnected state', () => {
  it('defaults to false, ignores invalid origins, turns true on valid host message, stays true after exit, and resets when featurePointInspect is disabled', async () => {
    const HostConnectedProbe: React.FC = () => {
      const inspect = useFeaturePointInspect();
      return (
        <div>
          <span data-testid="probe-enabled">{String(inspect.enabled)}</span>
          <span data-testid="probe-active">{String(inspect.active)}</span>
          <span data-testid="probe-host-connected">{String(inspect.hostConnected)}</span>
        </div>
      );
    };

    const DynamicHostTestApp: React.FC = () => {
      const updateConfig = useUpdateConfig();
      return (
        <div>
          <HostConnectedProbe />
          <button
            type="button"
            data-testid="btn-disable-inspect"
            onClick={() => updateConfig({ featurePointInspect: false })}
          >
            禁用巡检
          </button>
          <button
            type="button"
            data-testid="btn-enable-inspect"
            onClick={() => updateConfig({ featurePointInspect: true })}
          >
            启用巡检
          </button>
        </div>
      );
    };

    render(
      <AntdConfigProvider>
        <AntdApp>
          <ConfigProvider value={{ isAuthenticated: () => true }}>
            <DynamicHostTestApp />
          </ConfigProvider>
        </AntdApp>
      </AntdConfigProvider>,
    );

    // 1. 默认 hostConnected 为 false
    expect(screen.getByTestId('probe-enabled').textContent).toBe('true');
    expect(screen.getByTestId('probe-host-connected').textContent).toBe('false');

    // 2. 非法 Origin 消息不得触发 hostConnected
    const evilSource = createMockMessageSource();
    await act(async () => {
      dispatchHostMessage(createInspectHostMessage({ action: 'enter' }), {
        origin: 'https://evil.example.com',
        source: evilSource.source,
      });
    });
    expect(screen.getByTestId('probe-host-connected').textContent).toBe('false');
    expect(screen.getByTestId('probe-active').textContent).toBe('false');

    // 3. 合法宿主消息触发 hostConnected 变为 true
    const hostSource = createMockMessageSource();
    await act(async () => {
      dispatchHostMessage(createInspectHostMessage({ action: 'enter' }), {
        origin: window.location.origin,
        source: hostSource.source,
      });
    });
    expect(screen.getByTestId('probe-host-connected').textContent).toBe('true');
    expect(screen.getByTestId('probe-active').textContent).toBe('true');

    // 4. 收到 exit 指令后 active 归 false，但 hostConnected 仍保持 true（避免本地浮球闪现）
    await act(async () => {
      dispatchHostMessage(createInspectHostMessage({ action: 'exit' }), {
        origin: window.location.origin,
        source: hostSource.source,
      });
    });
    expect(screen.getByTestId('probe-active').textContent).toBe('false');
    expect(screen.getByTestId('probe-host-connected').textContent).toBe('true');

    // 5. 动态禁用 featurePointInspect: false 后重置 hostConnected 为 false
    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-disable-inspect'));
    });
    expect(screen.getByTestId('probe-enabled').textContent).toBe('false');
    expect(screen.getByTestId('probe-host-connected').textContent).toBe('false');

    // 重新启用时仍为 false，需等待后续宿主消息
    await act(async () => {
      fireEvent.click(screen.getByTestId('btn-enable-inspect'));
    });
    expect(screen.getByTestId('probe-enabled').textContent).toBe('true');
    expect(screen.getByTestId('probe-host-connected').textContent).toBe('false');
  });
});
