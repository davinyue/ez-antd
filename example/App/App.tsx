import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Provider } from 'react-redux';
import { BrowserRouter, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router';
import {
  Alert,
  App as AntdApp,
  Button,
  ConfigProvider as AntdConfigProvider,
  Tag,
  message,
} from 'antd';
import zhCN from 'antd/locale/zh_CN';
import {
  AppstoreOutlined,
  ControlOutlined,
  CrownOutlined,
  FormOutlined,
  HomeOutlined,
  LayoutOutlined,
  NotificationOutlined,
  SafetyCertificateOutlined,
  SelectOutlined,
  SettingOutlined,
  SwapOutlined,
  TableOutlined,
  UserOutlined,
} from '@ant-design/icons';
import {
  AppLayout,
  ConfigProvider,
  NoFoundPage,
  NotAuthorizedPage,
  useEzToken,
  useSyncedLayoutTheme,
  type EzAntdConfig,
  type HeaderUserMenuItem,
  type LayoutThemeConfig,
  type MenuDef,
} from 'ez-react-antd';
import {
  ExampleDemoProvider,
  INITIAL_AUTH_STATE,
  createPermissionMatchers,
  useExampleDemo,
} from '../context/ExampleDemoContext';
import { mockRequest, mockResponseIsSuccess, mockUpload } from '../mock/mockRequest';
import { exampleStore } from '../store';
import OverviewPage from '../pages/OverviewPage';
import AppLayoutPage from '../pages/AppLayoutPage';
import PortalLayoutPage from '../pages/PortalLayoutPage';
import PortalPreviewPage from '../pages/PortalPreviewPage';
import GridPage from '../pages/GridPage';
import FeedbackPage from '../pages/FeedbackPage';
import RemoteSelectPage from '../pages/RemoteSelectPage';
import IconAndUploadPage from '../pages/IconAndUploadPage';
import TableShowcasePage from '../pages/TableShowcasePage';
import RemoteTreePage from '../pages/RemoteTreePage';
import SelectorsPage from '../pages/SelectorsPage';
import PermissionPage from '../pages/PermissionPage';
import RoutingPage from '../pages/RoutingPage';
import HocPage from '../pages/HocPage';
import './App.less';

type ExampleShellMode = 'admin' | 'portal';

const SHELL_MODE_STORAGE_KEY = 'ezExampleShellMode';

const INITIAL_EZ_CONFIG: EzAntdConfig = {
  request: mockRequest,
  responseIsSuccess: mockResponseIsSuccess,
  upload: mockUpload,
  loginPath: '/hoc/sandbox/login',
  forbiddenPath: '/hoc/sandbox/403',
  ...createPermissionMatchers(INITIAL_AUTH_STATE),
};

/**
 * 解析示例应用初始外壳模式（URL query > sessionStorage > 默认 admin）
 */
function resolveInitialShellMode(): ExampleShellMode {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const queryShell = params.get('shell');
    if (queryShell === 'portal' || queryShell === 'admin') {
      try {
        window.sessionStorage.setItem(SHELL_MODE_STORAGE_KEY, queryShell);
      } catch {
        // 忽略存储受限异常
      }
      return queryShell;
    }

    try {
      const stored = window.sessionStorage.getItem(SHELL_MODE_STORAGE_KEY);
      if (stored === 'portal' || stored === 'admin') {
        return stored;
      }
    } catch {
      // 忽略存储受限异常
    }
  }

  return 'admin';
}

const AdminOnlyDemoPage: React.FC = () => {
  const navigate = useNavigate();
  return (
    <div style={{ padding: 16 }}>
      <Alert
        type="success"
        showIcon
        title="管理员专属菜单页面"
        description="该菜单项在 AppLayout.menus 中配置了 permission: 'admin:panel'。在“权限与配置”或“AppLayout”页面切换为访客/未登录时，侧边栏与移动端底部导航栏会自动隐藏该菜单。"
        action={
          <Button size="small" onClick={() => navigate('/layout/app-layout')}>
            返回布局配置
          </Button>
        }
      />
    </div>
  );
};

interface ExampleShellProps {
  isInIframe: boolean;
  layoutThemeConfig: LayoutThemeConfig;
  onLayoutThemeConfigChange: (nextConfig: Required<LayoutThemeConfig>) => void;
  onSwitchToPortalShell?: () => void;
}

const ExampleShell: React.FC<ExampleShellProps> = ({
  isInIframe,
  layoutThemeConfig,
  onLayoutThemeConfigChange,
  onSwitchToPortalShell,
}) => {
  const navigate = useNavigate();
  const { auth, layoutSettings } = useExampleDemo();
  const [messageApi, contextHolder] = message.useMessage();

  const menus = useMemo<MenuDef[]>(() => {
    const baseMenus: MenuDef[] = [
      {
        id: 'overview',
        path: '/',
        title: '组件概览',
        icon: <HomeOutlined />,
        show: true,
      },
      {
        id: 'layout',
        path: '/layout',
        title: '布局与响应式',
        icon: <LayoutOutlined />,
        show: true,
        childrens: [
          {
            id: 'layout-admin',
            parentId: 'layout',
            path: '/layout/app-layout',
            title: 'AppLayout 应用布局',
            show: true,
          },
          {
            id: 'layout-portal',
            parentId: 'layout',
            path: '/layout/portal-layout',
            title: 'PortalLayout 门户布局',
            show: true,
          },
          {
            id: 'layout-grid',
            parentId: 'layout',
            path: '/layout/grid',
            title: 'Grid 与 useResponsive',
            show: true,
          },
        ],
      },
      {
        id: 'feedback',
        path: '/feedback',
        title: '反馈与展示',
        icon: <NotificationOutlined />,
        show: true,
      },
      {
        id: 'form',
        path: '/form',
        title: '表单与录入',
        icon: <FormOutlined />,
        show: true,
        childrens: [
          {
            id: 'form-select',
            parentId: 'form',
            path: '/form/remote-select',
            title: '远程下拉与级联',
            show: true,
          },
          {
            id: 'form-icon-upload',
            parentId: 'form',
            path: '/form/icon-upload',
            title: '图标选择与图片上传',
            show: true,
          },
        ],
      },
      {
        id: 'data',
        path: '/data',
        title: '数据展示',
        icon: <TableOutlined />,
        show: true,
        childrens: [
          {
            id: 'data-table',
            parentId: 'data',
            path: '/data/table',
            title: '搜索栏与远程表格',
            show: true,
          },
          {
            id: 'data-tree',
            parentId: 'data',
            path: '/data/remote-tree',
            title: 'RemoteTree 远程树',
            show: true,
          },
        ],
      },
      {
        id: 'selector',
        path: '/selector/all',
        title: '表格选择器',
        icon: <SelectOutlined />,
        show: true,
      },
      {
        id: 'advanced',
        path: '/advanced',
        title: '权限、路由与 HOC',
        icon: <SafetyCertificateOutlined />,
        show: true,
        childrens: [
          {
            id: 'auth-permission',
            parentId: 'advanced',
            path: '/auth/permission',
            title: '配置与权限控制',
            show: true,
          },
          {
            id: 'routing',
            parentId: 'advanced',
            path: '/routing',
            title: '路由与异常页面',
            show: true,
          },
          {
            id: 'hoc',
            parentId: 'advanced',
            path: '/hoc',
            title: '高阶组件 HOC',
            icon: <ControlOutlined />,
            show: true,
          },
        ],
      },
    ];

    if (layoutSettings.showPermissionMenu) {
      baseMenus.push({
        id: 'admin-only-menu',
        path: '/admin-only',
        title: '管理员专属菜单',
        icon: <CrownOutlined />,
        permission: 'admin:panel',
        show: true,
      });
    }

    return baseMenus;
  }, [layoutSettings.showPermissionMenu]);

  const userMenuItems = useMemo<HeaderUserMenuItem[] | undefined>(() => {
    if (!layoutSettings.showCustomUserMenu) {
      return undefined;
    }
    const items: HeaderUserMenuItem[] = [
      {
        key: 'profile',
        label: '权限设置中心',
        icon: <UserOutlined />,
      },
      {
        key: 'layout-settings',
        label: '布局属性调节',
        icon: <SettingOutlined />,
      },
      {
        key: 'overview',
        label: '全部组件索引',
        icon: <AppstoreOutlined />,
      },
    ];
    if (!isInIframe && onSwitchToPortalShell) {
      items.push({
        key: 'switch-portal-shell',
        label: '切换为 PortalLayout 导航壳',
        icon: <SwapOutlined />,
      });
    }
    return items;
  }, [isInIframe, layoutSettings.showCustomUserMenu, onSwitchToPortalShell]);

  const headerExtra = layoutSettings.showHeaderExtra ? (
    <div className="example-app__header-extra">
      <Tag color="processing">dev:example 实时源码模式</Tag>
      <Tag color={auth.isAuthenticated ? 'success' : 'error'}>
        {auth.isAuthenticated ? `角色：${auth.roles.join(' / ') || '无'}` : '未登录'}
      </Tag>
      {!isInIframe && onSwitchToPortalShell && (
        <Button
          size="small"
          type="primary"
          ghost
          icon={<SwapOutlined />}
          onClick={onSwitchToPortalShell}
        >
          切换 PortalLayout 外壳
        </Button>
      )}
    </div>
  ) : undefined;

  return (
    <>
      {contextHolder}
      <AppLayout
        appName={layoutSettings.appName}
        menus={menus}
        themeConfig={layoutThemeConfig}
        onThemeConfigChange={onLayoutThemeConfigChange}
        applyThemeToProvider={false}
        syncThemeFromParent={false}
        userInfo={{
          userName: layoutSettings.userName,
          avatar: layoutSettings.avatar,
        }}
        headerExtra={headerExtra}
        userMenuItems={userMenuItems}
        onUserMenuClick={({ key }) => {
          if (key === 'profile') {
            navigate('/auth/permission');
          } else if (key === 'layout-settings') {
            navigate('/layout/app-layout');
          } else if (key === 'overview') {
            navigate('/');
          } else if (key === 'switch-portal-shell') {
            onSwitchToPortalShell?.();
          }
        }}
        onLogout={() => {
          messageApi.info('触发了 AppLayout onLogout 回调（示例模式不退出）');
        }}
      >
        <div className="example-app__content">
          <Routes>
            <Route path="/" element={<OverviewPage />} />
            <Route path="/layout/app-layout" element={<AppLayoutPage />} />
            <Route path="/layout/admin-layout" element={<AppLayoutPage />} />
            <Route
              path="/layout/portal-layout"
              element={
                <PortalLayoutPage
                  onSwitchToPortalShell={!isInIframe ? onSwitchToPortalShell : undefined}
                />
              }
            />
            <Route path="/layout/grid" element={<GridPage />} />
            <Route path="/feedback" element={<FeedbackPage />} />
            <Route path="/form/remote-select" element={<RemoteSelectPage />} />
            <Route path="/form/icon-upload" element={<IconAndUploadPage />} />
            <Route path="/data/table" element={<TableShowcasePage />} />
            <Route path="/data/remote-tree" element={<RemoteTreePage />} />
            <Route path="/selector/all" element={<SelectorsPage />} />
            <Route path="/auth/permission" element={<PermissionPage />} />
            <Route path="/routing/*" element={<RoutingPage />} />
            <Route path="/hoc/*" element={<HocPage />} />
            <Route path="/admin-only" element={<AdminOnlyDemoPage />} />
            <Route path="/403" element={<NotAuthorizedPage />} />
            <Route path="*" element={<NoFoundPage />} />
          </Routes>
        </div>
      </AppLayout>
    </>
  );
};

interface AppRouterProps {
  layoutThemeConfig: Required<LayoutThemeConfig>;
  systemDark: boolean;
  onLayoutThemeConfigChange: (nextConfig: Required<LayoutThemeConfig>) => void;
}

const AppRouter: React.FC<AppRouterProps> = ({
  layoutThemeConfig,
  systemDark,
  onLayoutThemeConfigChange,
}) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [shellMode, setShellMode] = useState<ExampleShellMode>(() => resolveInitialShellMode());
  const isInIframe = typeof window !== 'undefined' && window.parent !== window;

  const queryShellParam = searchParams.get('shell');
  const queryShell: ExampleShellMode | null =
    queryShellParam === 'portal' || queryShellParam === 'admin' ? queryShellParam : null;
  const effectiveShellMode: ExampleShellMode = queryShell ?? shellMode;

  useEffect(() => {
    if (queryShell) {
      try {
        window.sessionStorage.setItem(SHELL_MODE_STORAGE_KEY, queryShell);
      } catch {
        // 忽略存储受限异常
      }
    }
  }, [queryShell]);

  const switchShell = useCallback(
    (nextShell: ExampleShellMode) => {
      try {
        window.sessionStorage.setItem(SHELL_MODE_STORAGE_KEY, nextShell);
      } catch {
        // 忽略存储受限异常
      }
      setShellMode(nextShell);
      navigate('/', { replace: true });
    },
    [navigate]
  );

  const isStandalonePreviewSandbox =
    searchParams.get('embed') === '1' || searchParams.has('theme');

  return (
    <Routes>
      <Route
        path="/portal-preview"
        element={
          <PortalPreviewPage
            mode="preview"
            systemDark={systemDark}
            portalThemeConfig={isStandalonePreviewSandbox ? undefined : layoutThemeConfig}
            onPortalThemeConfigChange={
              isStandalonePreviewSandbox ? undefined : onLayoutThemeConfigChange
            }
          />
        }
      />
      <Route
        path="/*"
        element={
          !isInIframe && effectiveShellMode === 'portal' ? (
            <PortalPreviewPage
              mode="shell"
              systemDark={systemDark}
              portalThemeConfig={layoutThemeConfig}
              onPortalThemeConfigChange={onLayoutThemeConfigChange}
              onSwitchToAdminShell={() => switchShell('admin')}
            />
          ) : (
            <ExampleShell
              isInIframe={isInIframe}
              layoutThemeConfig={layoutThemeConfig}
              onLayoutThemeConfigChange={onLayoutThemeConfigChange}
              onSwitchToPortalShell={!isInIframe ? () => switchShell('portal') : undefined}
            />
          )
        }
      />
    </Routes>
  );
};

/**
 * 将当前 Ant Design 主题 Token 同步至文档根 CSS 变量，供示例应用业务页面样式实时消费
 */
const ExampleThemeCssVars: React.FC = () => {
  const { token } = useEzToken();

  useEffect(() => {
    if (typeof document === 'undefined') {
      return;
    }
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty('--example-primary', token.colorPrimary);
    rootStyle.setProperty('--example-primary-hover', token.colorPrimaryHover);
    rootStyle.setProperty('--example-primary-bg', token.colorPrimaryBg);
    rootStyle.setProperty('--example-primary-bg-hover', token.colorPrimaryBgHover);
    rootStyle.setProperty('--example-primary-border', token.colorPrimaryBorder);
    rootStyle.setProperty('--example-bg-container', token.colorBgContainer);
    rootStyle.setProperty('--example-bg-subtle', token.colorFillAlter);
    rootStyle.setProperty('--example-bg-layout', token.colorBgLayout);
    rootStyle.setProperty('--example-border', token.colorBorder);
    rootStyle.setProperty('--example-border-secondary', token.colorBorderSecondary);
    rootStyle.setProperty('--example-text', token.colorText);
    rootStyle.setProperty('--example-text-secondary', token.colorTextSecondary);
    rootStyle.setProperty('--example-text-tertiary', token.colorTextTertiary);
    rootStyle.setProperty('--example-error-bg', token.colorErrorBg);
    rootStyle.setProperty('--example-error-border', token.colorErrorBorder);
  }, [token]);

  return null;
};

/**
 * 示例应用主题根容器（置于 BrowserRouter 内，在 /portal-preview 沙箱模式下彻底隔离宿主同步主题）
 */
const ExampleAppRoot: React.FC = () => {
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const isStandalonePreviewSandbox =
    location.pathname === '/portal-preview'
    && (searchParams.get('embed') === '1' || searchParams.has('theme'));

  const sandboxQueryTheme = searchParams.get('theme');
  const sandboxFallbackConfig = useMemo<LayoutThemeConfig | undefined>(
    () =>
      isStandalonePreviewSandbox
        ? { mode: sandboxQueryTheme === 'dark' ? 'dark' : 'light' }
        : undefined,
    [isStandalonePreviewSandbox, sandboxQueryTheme]
  );

  const { themeConfig, systemDark, antdThemeConfig, updateSyncedTheme } = useSyncedLayoutTheme({
    enabled: !isStandalonePreviewSandbox,
    syncBodyBackground: !isStandalonePreviewSandbox,
    fallbackConfig: sandboxFallbackConfig,
  });

  const handleLayoutThemeConfigChange = useCallback(
    (nextConfig: Required<LayoutThemeConfig>) => {
      updateSyncedTheme(nextConfig);
    },
    [updateSyncedTheme]
  );

  return (
    <AntdConfigProvider locale={zhCN} theme={antdThemeConfig}>
      <AntdApp>
        <ExampleThemeCssVars />
        <ConfigProvider value={INITIAL_EZ_CONFIG}>
          <ExampleDemoProvider>
            <AppRouter
              layoutThemeConfig={themeConfig}
              systemDark={systemDark}
              onLayoutThemeConfigChange={handleLayoutThemeConfigChange}
            />
          </ExampleDemoProvider>
        </ConfigProvider>
      </AntdApp>
    </AntdConfigProvider>
  );
};

/**
 * 示例应用根组件（示范方案 B 根级接入 useSyncedLayoutTheme 与 PortalLayout / AppLayout 双向同域同步）
 */
const App: React.FC = () => (
  <Provider store={exampleStore}>
    <BrowserRouter>
      <ExampleAppRoot />
    </BrowserRouter>
  </Provider>
);

export default App;
