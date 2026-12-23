import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  Col,
  Descriptions,
  Drawer,
  Empty,
  Row,
  Segmented,
  Space,
  Switch,
  Tag,
  Typography,
  message,
} from 'antd';
import {
  ApiOutlined,
  AppstoreOutlined,
  ArrowLeftOutlined,
  BorderOuterOutlined,
  ClearOutlined,
  CompassOutlined,
  ControlOutlined,
  CrownOutlined,
  ExportOutlined,
  EyeInvisibleOutlined,
  FormOutlined,
  HomeOutlined,
  LayoutOutlined,
  NotificationOutlined,
  PictureOutlined,
  PlusOutlined,
  PushpinOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  SecurityScanOutlined,
  SelectOutlined,
  SettingOutlined,
  ShareAltOutlined,
  SlidersOutlined,
  SwapOutlined,
  TableOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import {
  PortalLayout,
  type PortalHeaderUserMenuItem,
  type PortalHomeRenderContext,
  type PortalLayoutRef,
  type PortalMenuItem,
  type PortalTabItem,
  type PortalTabRenderHelpers,
  type PortalTheme,
  type PortalThemeConfig,
} from 'ez-react-antd';
import { useExampleDemo } from '../../context/ExampleDemoContext';
import './PortalPreviewPage.less';

const { Paragraph, Text, Title } = Typography;

export interface PortalPreviewPageProps {
  /** 'shell' 表示作为整个示例中心的主菜单导航壳运行；'preview' 表示独立预览页 */
  mode?: 'shell' | 'preview';
  /** 当前操作系统是否为暗色偏好（用于 mode='system' 下控制面板回显） */
  systemDark?: boolean;
  /** 受控全局主题配置（用于双向同步示例应用外层 ConfigProvider 与 iframe 子页） */
  portalThemeConfig?: PortalThemeConfig;
  /** 全局主题配置变更回调 */
  onPortalThemeConfigChange?: (nextConfig: Required<PortalThemeConfig>) => void;
  /** 切换回 AppLayout 外壳回调（shell 模式下使用） */
  onSwitchToAdminShell?: () => void;
}

interface PortalEventLog {
  id: number;
  time: string;
  event: string;
  detail: string;
}

interface CustomWorkspaceContentProps {
  tab: PortalTabItem;
  helpers: PortalTabRenderHelpers;
}

const CustomWorkspaceContent: React.FC<CustomWorkspaceContentProps> = ({ tab, helpers }) => {
  const [counter, setCounter] = useState(1);

  return (
    <div className="portal-preview-page__custom-tab">
      <Card
        title={
          <Space size={8}>
            <ThunderboltOutlined style={{ color: 'var(--example-primary, #1677ff)' }} />
            <span>自定义 React 保活页签（openType: &apos;custom&apos;）</span>
          </Space>
        }
        extra={
          <Space size={8}>
            <Button size="small" icon={<ReloadOutlined />} onClick={helpers.refresh}>
              刷新当前页签
            </Button>
            <Button size="small" danger onClick={helpers.close}>
              关闭页签
            </Button>
          </Space>
        }
      >
        <Space orientation="vertical" size={16} style={{ width: '100%' }}>
          <Alert
            type="info"
            showIcon
            title="页签保活与刷新机制验证"
            description="PortalLayout 内部使用 Tabs destroyOnHidden={false}。切换到其他 iframe 页签再切回，下方计数器状态会自动保留；点击「刷新当前页签」会递增 refreshVersion 并重新挂载此组件。"
          />

          <Descriptions
            bordered
            size="small"
            column={2}
            items={[
              { key: 'tabKey', label: '页签 Key', children: tab.key },
              { key: 'menuPath', label: '菜单路径', children: tab.menu?.path || '-' },
              {
                key: 'refreshVersion',
                label: '刷新版本号（refreshVersion）',
                children: <Tag color="processing">{tab.refreshVersion ?? 0}</Tag>,
              },
              {
                key: 'openType',
                label: '打开方式',
                children: <Tag color="purple">{tab.menu?.openType || 'custom'}</Tag>,
              },
            ]}
          />

          <Card size="small" title="本地交互状态计数器（切换页签不丢失）">
            <Space size={12} wrap>
              <Text>
                当前计数：<Text strong>{counter}</Text>
              </Text>
              <Button type="primary" size="small" icon={<PlusOutlined />} onClick={() => setCounter((c) => c + 1)}>
                计数 +1
              </Button>
              <Button size="small" onClick={() => setCounter(0)}>
                归零
              </Button>
            </Space>
          </Card>
        </Space>
      </Card>
    </div>
  );
};

interface DynamicSecurityTabProps {
  onOpenAdminOnly: () => void;
  onCloseSelf: () => void;
}

const DynamicSecurityTab: React.FC<DynamicSecurityTabProps> = ({
  onOpenAdminOnly,
  onCloseSelf,
}) => {
  const { auth } = useExampleDemo();
  const [scanCount, setScanCount] = useState(0);

  return (
    <div className="portal-preview-page__custom-tab">
      <Card
        title={
          <Space size={8}>
            <SecurityScanOutlined style={{ color: '#16a34a' }} />
            <span>安全中心（通过 openTab 动态打开）</span>
          </Space>
        }
        extra={
          <Button size="small" onClick={onCloseSelf}>
            关闭当前页签
          </Button>
        }
      >
        <Space orientation="vertical" size={16} style={{ width: '100%' }}>
          <Alert
            type="success"
            showIcon
            title="命令式动态页签示例"
            description="该页签不依赖左侧菜单树节点，而是通过 PortalLayoutRef.openTab / context.openTab 动态注入自定义 React 内容。"
          />
          <Descriptions
            bordered
            size="small"
            column={1}
            items={[
              {
                key: 'authState',
                label: '登录态',
                children: auth.isAuthenticated ? (
                  <Tag color="success">已认证</Tag>
                ) : (
                  <Tag color="error">未登录</Tag>
                ),
              },
              {
                key: 'roles',
                label: '当前角色',
                children: auth.roles.map((role) => (
                  <Tag key={role} color="processing">
                    {role}
                  </Tag>
                )),
              },
              {
                key: 'adminPanelPerm',
                label: 'admin:panel 权限',
                children: auth.permissions.includes('admin:panel') ? (
                  <Tag color="green">已授权（可见管理员专属菜单）</Tag>
                ) : (
                  <Tag color="orange">未授权（管理员专属菜单已过滤）</Tag>
                ),
              },
            ]}
          />
          <Space wrap>
            <Button type="primary" onClick={() => setScanCount((c) => c + 1)}>
              执行安全巡检（已完成 {scanCount} 次）
            </Button>
            <Button onClick={onOpenAdminOnly}>尝试打开管理员专属页签</Button>
          </Space>
        </Space>
      </Card>
    </div>
  );
};

const LONG_MENU_LABELS = [
  '订单中心总览',
  '商品类目管理',
  '库存预警监控',
  '仓储物流调度',
  '供应商档案库',
  '采购计划审批',
  '财务对账明细',
  '发票开具管理',
  '结算周期配置',
  '客户分级运营',
  '会员积分规则',
  '优惠券投放台',
  '促销活动编排',
  '渠道分销看板',
  '售后工单处理',
  '退款审核记录',
  '风控规则引擎',
  '异常交易拦截',
  '经营分析大盘',
  '转化漏斗报表',
  '留存趋势分析',
  '实时流量监控',
  '消息推送模板',
  '站内通知记录',
  '短信通道管理',
  '邮件回执追踪',
  '组织架构维护',
  '岗位职责配置',
  '数据权限策略',
  '接口密钥管理',
  '开放平台应用',
  '定时任务调度',
  '消息队列监控',
  '缓存命中分析',
  '文件存储管理',
  '导出任务中心',
  '多语言词条库',
  '系统参数设置',
  '操作行为追踪',
  '安全审计日志',
];

const LONG_MENU_ICONS = [
  'antd$FileTextOutlined',
  'antd$AppstoreOutlined',
  'antd$DashboardOutlined',
  'antd$TableOutlined',
  'antd$BarChartOutlined',
  'antd$DatabaseOutlined',
  'antd$CloudOutlined',
  'antd$SettingOutlined',
  'antd$TeamOutlined',
  'antd$AuditOutlined',
];

/**
 * 构建 40 项长列表子菜单演示数据
 */
function buildLongMenuItems(count = 40): PortalMenuItem[] {
  return Array.from({ length: count }, (_, index) => {
    const seq = String(index + 1).padStart(2, '0');
    const label = LONG_MENU_LABELS[index] ?? `业务子模块 ${seq}`;
    return {
      id: `long-menu-item-${seq}`,
      title: `${seq} · ${label}`,
      path: `/demo/long-menu/${seq}`,
      icon: LONG_MENU_ICONS[index % LONG_MENU_ICONS.length],
      type: 'menu',
      openType: 'custom',
    };
  });
}

const PORTAL_MENUS: PortalMenuItem[] = [
  {
    id: 'sys-foundation',
    title: '基础与布局',
    type: 'business',
    icon: 'antd$LayoutOutlined',
    children: [
      {
        id: 'group-layout',
        title: '布局与响应式',
        type: 'group',
        icon: 'antd$LayoutOutlined',
        children: [
          {
            id: 'layout-admin',
            title: 'AppLayout 应用布局',
            path: '/layout/app-layout',
            icon: 'antd$LayoutOutlined',
            type: 'menu',
            openType: 'iframe',
          },
          {
            id: 'layout-portal',
            title: 'PortalLayout 门户布局',
            path: '/layout/portal-layout',
            icon: 'antd$AppstoreOutlined',
            type: 'menu',
            openType: 'iframe',
          },
          {
            id: 'layout-grid',
            title: 'Grid 与 useResponsive',
            path: '/layout/grid',
            icon: 'antd$BorderOuterOutlined',
            type: 'menu',
            openType: 'iframe',
          },
          {
            id: 'layout-new-tab',
            title: '新标签打开（Grid 示例）',
            path: '/layout/grid?shell=admin',
            icon: 'antd$ExportOutlined',
            type: 'menu',
            openType: 'window',
          },
        ],
      },
      {
        id: 'group-feedback',
        title: '反馈与展示',
        type: 'group',
        icon: 'antd$NotificationOutlined',
        children: [
          {
            id: 'feedback',
            title: '反馈与展示组件',
            path: '/feedback',
            icon: 'antd$NotificationOutlined',
            type: 'menu',
            openType: 'iframe',
          },
        ],
      },
    ],
  },
  {
    id: 'sys-data',
    title: '表单与数据',
    type: 'business',
    icon: 'antd$TableOutlined',
    children: [
      {
        id: 'group-form',
        title: '表单与录入',
        type: 'group',
        icon: 'antd$FormOutlined',
        children: [
          {
            id: 'form-select',
            title: '远程下拉与级联',
            path: '/form/remote-select',
            icon: 'antd$FormOutlined',
            type: 'menu',
            openType: 'iframe',
            menuParam: 'source=portal',
          },
          {
            id: 'form-icon-upload',
            title: '图标选择与图片上传',
            path: '/form/icon-upload',
            icon: 'antd$PictureOutlined',
            type: 'menu',
            openType: 'iframe',
          },
        ],
      },
      {
        id: 'group-data',
        title: '数据展示与选择',
        type: 'group',
        icon: 'antd$TableOutlined',
        children: [
          {
            id: 'data-table',
            title: '搜索栏与远程表格',
            path: '/data/table',
            icon: 'antd$TableOutlined',
            type: 'menu',
            openType: 'iframe',
          },
          {
            id: 'data-tree',
            title: 'RemoteTree 远程树',
            path: '/data/remote-tree',
            icon: 'antd$ShareAltOutlined',
            type: 'menu',
            openType: 'iframe',
          },
          {
            id: 'selector-all',
            title: '表格选择器全家桶',
            path: '/selector/all',
            icon: 'antd$SelectOutlined',
            type: 'menu',
            openType: 'iframe',
          },
        ],
      },
    ],
  },
  {
    id: 'sys-platform',
    title: '权限与门户演示',
    type: 'business',
    icon: 'antd$SafetyCertificateOutlined',
    children: [
      {
        id: 'group-advanced',
        title: '权限、路由与 HOC',
        type: 'group',
        icon: 'antd$ControlOutlined',
        children: [
          {
            id: 'auth-permission',
            title: '配置与权限控制',
            path: '/auth/permission',
            icon: 'antd$SafetyCertificateOutlined',
            type: 'menu',
            openType: 'iframe',
          },
          {
            id: 'routing',
            title: '路由与异常页面',
            path: '/routing',
            icon: 'antd$CompassOutlined',
            type: 'menu',
            openType: 'iframe',
          },
          {
            id: 'hoc',
            title: '高阶组件 HOC',
            path: '/hoc',
            icon: 'antd$ControlOutlined',
            type: 'menu',
            openType: 'iframe',
          },
          {
            id: 'admin-only',
            title: '管理员专属菜单',
            path: '/admin-only',
            icon: 'antd$CrownOutlined',
            type: 'menu',
            openType: 'iframe',
            permission: 'admin:panel',
          },
        ],
      },
      {
        id: 'group-portal-features',
        title: '门户特性演示',
        type: 'group',
        icon: 'antd$AppstoreOutlined',
        children: [
          {
            id: 'portal-custom',
            title: '自定义 React 保活页签',
            path: '/custom/workspace',
            icon: <ThunderboltOutlined />,
            type: 'menu',
            openType: 'custom',
          },
          {
            id: 'portal-pinned',
            title: '固定监控页（不可关闭）',
            path: '/feedback',
            icon: 'antd$PushpinOutlined',
            type: 'menu',
            openType: 'iframe',
            closable: false,
          },
          {
            id: 'portal-hidden',
            title: '隐藏穿透报表',
            path: '/data/remote-tree',
            icon: 'antd$EyeInvisibleOutlined',
            type: 'menu',
            openType: 'iframe',
            visible: false,
          },
          {
            id: 'portal-window',
            title: '新标签打开示例中心',
            path: '/?shell=admin',
            icon: 'antd$ExportOutlined',
            type: 'menu',
            openType: 'window',
          },
          {
            id: 'group-nested-level2',
            title: '多级嵌套演示',
            type: 'group',
            icon: 'antd$ApartmentOutlined',
            children: [
              {
                id: 'portal-nested-table',
                title: '三级菜单 · 表格',
                path: '/data/table',
                menuParam: 'level=3',
                icon: 'antd$TableOutlined',
                type: 'menu',
                openType: 'iframe',
              },
              {
                id: 'portal-nested-tree',
                title: '三级菜单 · 树形',
                path: '/data/remote-tree',
                menuParam: 'level=3',
                icon: 'antd$ShareAltOutlined',
                type: 'menu',
                openType: 'iframe',
              },
              {
                id: 'portal-nested-feedback',
                title: '三级菜单 · 反馈',
                path: '/feedback',
                menuParam: 'level=3',
                icon: 'antd$NotificationOutlined',
                type: 'menu',
                openType: 'iframe',
              },
            ],
          },
        ],
      },
      {
        id: 'group-long-menu',
        title: '长列表菜单（40 项）',
        type: 'group',
        icon: 'antd$UnorderedListOutlined',
        children: buildLongMenuItems(40),
      },
    ],
  },
];

/**
 * 根据路由路径匹配默认导航菜单 ID
 */
function findMenuIdByPath(menus: PortalMenuItem[], pathname: string): string | undefined {
  for (const item of menus) {
    if (
      item.type === 'menu'
      && item.visible !== false
      && item.openType !== 'window'
      && item.path === pathname
    ) {
      return item.id;
    }
    if (item.children?.length) {
      const matched = findMenuIdByPath(item.children, pathname);
      if (matched) {
        return matched;
      }
    }
  }
  return undefined;
}

/**
 * PortalLayout 门户导航壳与独立全屏预览页面
 */
const PortalPreviewPage: React.FC<PortalPreviewPageProps> = ({
  mode = 'preview',
  systemDark = false,
  portalThemeConfig,
  onPortalThemeConfigChange,
  onSwitchToAdminShell,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const portalRef = useRef<PortalLayoutRef>(null);
  const nextLogIdRef = useRef(1);
  const { auth, applyRolePreset, layoutSettings } = useExampleDemo();
  const [messageApi, contextHolder] = message.useMessage();

  const [theme, setTheme] = useState<PortalTheme>(() =>
    searchParams.get('theme') === 'dark' ? 'dark' : 'light'
  );
  const [enableSystemSwitch, setEnableSystemSwitch] = useState(true);
  const [showTopTabBar, setShowTopTabBar] = useState(true);
  const [showTabActionFloat, setShowTabActionFloat] = useState(true);
  const [showThemeSwitch, setShowThemeSwitch] = useState(true);
  const [homeClosable, setHomeClosable] = useState(false);
  const [persistTabs, setPersistTabs] = useState<boolean>(() => mode === 'shell');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [logs, setLogs] = useState<PortalEventLog[]>([]);

  const isEmbedded =
    searchParams.get('embed') === '1'
    || (typeof window !== 'undefined' && window.parent !== window);

  const queryMenuId = searchParams.get('menuId') || undefined;
  const queryMenuParam = searchParams.get('menuParam') || undefined;

  const initialMenuId = useMemo(() => {
    if (queryMenuId) {
      return queryMenuId;
    }
    if (mode === 'shell' && location.pathname && location.pathname !== '/') {
      return findMenuIdByPath(PORTAL_MENUS, location.pathname);
    }
    return undefined;
  }, [location.pathname, mode, queryMenuId]);

  const isAdminRole = auth.roles.includes('admin');

  const appendLog = useCallback((event: string, detail: string) => {
    const id = nextLogIdRef.current;
    nextLogIdRef.current += 1;
    const time = new Date().toLocaleTimeString('zh-CN', { hour12: false });
    setLogs((prev) => [{ id, time, event, detail }, ...prev].slice(0, 12));
  }, []);

  const buildSecurityTabOptions = useCallback(
    () => ({
      key: 'security-center',
      label: '安全中心（动态）',
      icon: <SecurityScanOutlined />,
      content: (
        <DynamicSecurityTab
          onOpenAdminOnly={() => {
            const opened = portalRef.current?.openMenu('admin-only');
            if (!opened) {
              messageApi.warning('当前角色缺少 admin:panel 权限，无法打开管理员专属页签');
            }
          }}
          onCloseSelf={() => portalRef.current?.closeTab('security-center')}
        />
      ),
    }),
    [messageApi]
  );

  const openSecurityCenterTab = useCallback(() => {
    portalRef.current?.openTab(buildSecurityTabOptions());
  }, [buildSecurityTabOptions]);

  const handleOpenHiddenMenu = useCallback(() => {
    const opened = portalRef.current?.openMenu('portal-hidden');
    if (opened) {
      messageApi.success('已穿透打开隐藏菜单「隐藏穿透报表」');
    }
  }, [messageApi]);

  const userMenuItems = useMemo<PortalHeaderUserMenuItem[]>(() => {
    const items: PortalHeaderUserMenuItem[] = [
      {
        key: 'security-center',
        label: '安全中心（动态页签）',
        icon: <SecurityScanOutlined />,
      },
      {
        key: 'open-drawer',
        label: '打开配置抽屉',
        icon: <SettingOutlined />,
      },
    ];
    if (mode === 'shell' && !isEmbedded && onSwitchToAdminShell) {
      items.push({
        key: 'switch-admin-shell',
        label: '切换 AppLayout 外壳',
        icon: <SwapOutlined />,
      });
    }
    return items;
  }, [isEmbedded, mode, onSwitchToAdminShell]);

  const renderConfigPanel = useCallback(
    () => (
      <div className="portal-preview-page__controls">
        <div className="portal-preview-page__control-row">
          <span className="portal-preview-page__control-label">外观主题（浅色/暗黑同步左侧菜单）</span>
          <Segmented<PortalTheme>
            size="small"
            value={
              portalThemeConfig
                ? portalThemeConfig.mode === 'dark'
                  || (portalThemeConfig.mode === 'system' && systemDark)
                  ? 'dark'
                  : 'light'
                : theme
            }
            onChange={(val) => {
              setTheme(val);
              if (portalThemeConfig && onPortalThemeConfigChange) {
                onPortalThemeConfigChange({
                  mode: val,
                  siderTheme: val,
                  colorPrimary: portalThemeConfig.colorPrimary ?? '#1677ff',
                  compact: portalThemeConfig.compact ?? false,
                  borderRadius: portalThemeConfig.borderRadius ?? 6,
                });
              }
              appendLog('control:theme', `受控切换外观主题 -> ${val}`);
            }}
            options={[
              { label: '深色 Dark', value: 'dark' },
              { label: '浅色 Light', value: 'light' },
            ]}
          />
        </div>

        <div className="portal-preview-page__control-row">
          <span className="portal-preview-page__control-label">当前演示角色（权限过滤联动）</span>
          <Segmented<'admin' | 'viewer'>
            size="small"
            value={isAdminRole ? 'admin' : 'viewer'}
            onChange={(val) => {
              applyRolePreset(val);
              appendLog('auth:rolePreset', `切换角色预设 -> ${val}`);
            }}
            options={[
              { label: '管理员（admin:panel）', value: 'admin' },
              { label: '只读访客（隐藏需权限项）', value: 'viewer' },
            ]}
          />
        </div>

        <div className="portal-preview-page__control-row">
          <span className="portal-preview-page__control-label">业务系统切换器（enableSystemSwitch）</span>
          <Switch
            size="small"
            checked={enableSystemSwitch}
            onChange={setEnableSystemSwitch}
          />
        </div>

        <div className="portal-preview-page__control-row">
          <span className="portal-preview-page__control-label">顶部页签栏（showTopTabBar）</span>
          <Switch
            size="small"
            checked={showTopTabBar}
            onChange={setShowTopTabBar}
          />
        </div>

        <div className="portal-preview-page__control-row">
          <span className="portal-preview-page__control-label">悬浮页签操作（showTabActionFloat）</span>
          <Switch
            size="small"
            checked={showTabActionFloat}
            onChange={setShowTabActionFloat}
          />
        </div>

        <div className="portal-preview-page__control-row">
          <span className="portal-preview-page__control-label">侧边栏主题开关（showThemeSwitch）</span>
          <Switch
            size="small"
            checked={showThemeSwitch}
            onChange={setShowThemeSwitch}
          />
        </div>

        <div className="portal-preview-page__control-row">
          <span className="portal-preview-page__control-label">首页允许关闭（homeTab.closable）</span>
          <Switch
            size="small"
            checked={homeClosable}
            onChange={setHomeClosable}
          />
        </div>

        <div className="portal-preview-page__control-row">
          <span className="portal-preview-page__control-label">本地页签持久化（persistTabs）</span>
          <Switch
            size="small"
            checked={persistTabs}
            onChange={setPersistTabs}
          />
        </div>
      </div>
    ),
    [
      appendLog,
      applyRolePreset,
      enableSystemSwitch,
      homeClosable,
      isAdminRole,
      onPortalThemeConfigChange,
      persistTabs,
      portalThemeConfig,
      showTabActionFloat,
      showThemeSwitch,
      showTopTabBar,
      systemDark,
      theme,
    ]
  );

  const renderRefActionButtons = useCallback(
    () => (
      <div className="portal-preview-page__ref-actions">
        <Button
          size="small"
          type="primary"
          icon={<TableOutlined />}
          onClick={() => portalRef.current?.openMenu('data-table')}
        >
          打开表格页
        </Button>
        <Button
          size="small"
          icon={<EyeInvisibleOutlined />}
          onClick={handleOpenHiddenMenu}
        >
          打开隐藏菜单
        </Button>
        <Button
          size="small"
          icon={<SecurityScanOutlined />}
          onClick={openSecurityCenterTab}
        >
          打开动态自定义页签
        </Button>
        <Button
          size="small"
          icon={<SwapOutlined />}
          onClick={() => portalRef.current?.setActiveSystem('sys-data')}
        >
          切换至表单与数据
        </Button>
        <Button
          size="small"
          icon={<ReloadOutlined />}
          onClick={() => portalRef.current?.refreshTab()}
        >
          刷新当前页签
        </Button>
        <Button
          size="small"
          onClick={() => portalRef.current?.closeOtherTabs()}
        >
          关闭其他
        </Button>
        <Button
          size="small"
          danger
          onClick={() => portalRef.current?.closeAllTabs()}
        >
          关闭全部
        </Button>
      </div>
    ),
    [handleOpenHiddenMenu, openSecurityCenterTab]
  );

  const renderEventLogPanel = useCallback(
    () => (
      <div>
        {logs.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="暂无事件记录，点击左侧菜单、切换系统或使用 Ref API 即可实时捕获回调"
          />
        ) : (
          <div className="portal-preview-page__log-list">
            {logs.map((item) => (
              <div key={item.id} className="portal-preview-page__log-item">
                <span className="portal-preview-page__log-time">{item.time}</span>
                <Tag color="processing">{item.event}</Tag>
                <span className="portal-preview-page__log-detail">{item.detail}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    ),
    [logs]
  );

  const renderHome = useCallback(
    (context: PortalHomeRenderContext) => {
      const quickLaunchItems = [
        {
          key: 'layout-admin',
          title: 'AppLayout 应用布局',
          desc: '查看单应用外壳配置、菜单权限过滤以及 iframe 自动去壳协同机制。',
          tag: '基础与布局',
          color: 'blue',
          icon: <LayoutOutlined style={{ color: '#2563eb' }} />,
          onClick: () => context.openMenu('layout-admin'),
        },
        {
          key: 'layout-portal',
          title: 'PortalLayout 门户布局',
          desc: '查看多系统聚合、页签保活与响应式断点说明（在门户页签内默认折叠嵌套沙箱）。',
          tag: '基础与布局',
          color: 'blue',
          icon: <AppstoreOutlined style={{ color: '#2563eb' }} />,
          onClick: () => context.openMenu('layout-portal'),
        },
        {
          key: 'layout-grid',
          title: 'Grid 与 useResponsive',
          desc: '演示栅格响应式断点、容器宽高监听与布局自适应能力。',
          tag: '基础与布局',
          color: 'blue',
          icon: <BorderOuterOutlined style={{ color: '#2563eb' }} />,
          onClick: () => context.openMenu('layout-grid'),
        },
        {
          key: 'feedback',
          title: '反馈与展示组件',
          desc: '统一演示 Loading、Empty、Result 等高频状态提示与反馈能力。',
          tag: '基础与布局',
          color: 'blue',
          icon: <NotificationOutlined style={{ color: '#2563eb' }} />,
          onClick: () => context.openMenu('feedback'),
        },
        {
          key: 'form-select',
          title: '远程下拉与级联',
          desc: '自动透传 menuParam: source=portal 与防缓存时间戳，演示远程异步选项加载。',
          tag: 'menuParam',
          color: 'cyan',
          icon: <FormOutlined style={{ color: '#0891b2' }} />,
          onClick: () => context.openMenu('form-select'),
        },
        {
          key: 'form-icon-upload',
          title: '图标选择与图片上传',
          desc: '覆盖 IconSelect 图标选择器与裁剪/远程图片上传表单组件示例。',
          tag: '表单与数据',
          color: 'geekblue',
          icon: <PictureOutlined style={{ color: '#4f46e5' }} />,
          onClick: () => context.openMenu('form-icon-upload'),
        },
        {
          key: 'data-table',
          title: '搜索栏与远程表格',
          desc: '同源 iframe 子页面演示 SearchBar + RemoteTable 联动查询、分页与操作列。',
          tag: '表单与数据',
          color: 'geekblue',
          icon: <TableOutlined style={{ color: '#4f46e5' }} />,
          onClick: () => context.openMenu('data-table'),
        },
        {
          key: 'data-tree',
          title: 'RemoteTree 远程树',
          desc: '跨系统打开远程树形控件示例，支持异步节点加载、搜索过滤与勾选联动。',
          tag: '表单与数据',
          color: 'geekblue',
          icon: <ShareAltOutlined style={{ color: '#4f46e5' }} />,
          onClick: () => context.openMenu('data-tree'),
        },
        {
          key: 'selector-all',
          title: '表格选择器全家桶',
          desc: '汇总 TableSelector、ModalSelector 等弹窗/表格数据选择器组件能力。',
          tag: '表单与数据',
          color: 'geekblue',
          icon: <SelectOutlined style={{ color: '#4f46e5' }} />,
          onClick: () => context.openMenu('selector-all'),
        },
        {
          key: 'auth-permission',
          title: '配置与权限控制',
          desc: '实时切换认证状态、角色预设与细粒度权限标识，联动控制菜单可见性。',
          tag: '权限与门户',
          color: 'purple',
          icon: <SafetyCertificateOutlined style={{ color: '#7c3aed' }} />,
          onClick: () => context.openMenu('auth-permission'),
        },
        {
          key: 'routing',
          title: '路由与异常页面',
          desc: '体验权限拦截、403 / 404 异常页以及子路由匹配演示。',
          tag: '权限与门户',
          color: 'purple',
          icon: <CompassOutlined style={{ color: '#7c3aed' }} />,
          onClick: () => context.openMenu('routing'),
        },
        {
          key: 'hoc',
          title: '高阶组件 HOC',
          desc: '演示 withAuth、withPermission 等路由守卫与高阶增强能力。',
          tag: '权限与门户',
          color: 'purple',
          icon: <ControlOutlined style={{ color: '#7c3aed' }} />,
          onClick: () => context.openMenu('hoc'),
        },
        {
          key: 'portal-custom',
          title: '自定义 React 保活页签',
          desc: '通过 renderTabContent 渲染本地组件，支持状态保活与 helpers 刷新/关闭。',
          tag: 'custom',
          color: 'magenta',
          icon: <ThunderboltOutlined style={{ color: '#c026d3' }} />,
          onClick: () => context.openMenu('portal-custom'),
        },
        {
          key: 'portal-pinned',
          title: '固定监控页（不可关闭）',
          desc: '演示 closable: false 配置，页签打开后不可被用户关闭，适合常驻看板。',
          tag: 'closable: false',
          color: 'gold',
          icon: <PushpinOutlined style={{ color: '#d97706' }} />,
          onClick: () => context.openMenu('portal-pinned'),
        },
        {
          key: 'portal-hidden',
          title: '隐藏穿透报表',
          desc: '菜单配置 visible: false，侧边栏不展示，仍可通过 openMenu 代码直达。',
          tag: 'visible: false',
          color: 'orange',
          icon: <EyeInvisibleOutlined style={{ color: '#ea580c' }} />,
          onClick: () => context.openMenu('portal-hidden'),
        },
        {
          key: 'security-center',
          title: '安全中心（动态 openTab）',
          desc: '无需预配置菜单树节点，通过 context.openTab 动态创建带交互状态的页签。',
          tag: 'openTab',
          color: 'green',
          icon: <SecurityScanOutlined style={{ color: '#16a34a' }} />,
          onClick: () => context.openTab(buildSecurityTabOptions()),
        },
        {
          key: 'layout-new-tab',
          title: '新标签打开（Grid 示例）',
          desc: "菜单配置 openType: 'window'，点击后通过浏览器新标签页打开目标地址，不占用门户页签栏。",
          tag: 'window',
          color: 'volcano',
          icon: <ExportOutlined style={{ color: '#ea580c' }} />,
          onClick: () => context.openMenu('layout-new-tab'),
        },
      ];

      return (
        <div className="portal-preview-page__workbench">
          <Card className="portal-preview-page__hero">
            <div className="portal-preview-page__hero-head">
              <div>
                <Title level={4} className="portal-preview-page__hero-title">
                  Ez-React-Antd PortalLayout 多系统门户工作台
                </Title>
                <Paragraph type="secondary" className="portal-preview-page__hero-desc">
                  当前激活系统：<Tag color="processing">{context.activeSystemId || '全部菜单'}</Tag>
                  <Tag color={mode === 'shell' ? 'purple' : 'default'}>
                    {mode === 'shell' ? '全量导航壳模式' : '沙箱预览模式'}
                  </Tag>
                  覆盖三大业务系统与全部组件演示页，支持 iframe/custom/window 打开模式、页签保活与悬浮操作。
                </Paragraph>
              </div>
              <Space wrap>
                <Tag icon={<CrownOutlined />} color={isAdminRole ? 'success' : 'default'}>
                  {isAdminRole ? '管理员视角（含 admin:panel）' : '只读访客视角'}
                </Tag>
                {mode === 'shell' && !isEmbedded && onSwitchToAdminShell && (
                  <Button
                    size="small"
                    icon={<SwapOutlined />}
                    onClick={onSwitchToAdminShell}
                  >
                    切换 AppLayout 外壳
                  </Button>
                )}
                <Button
                  size="small"
                  icon={<SlidersOutlined />}
                  onClick={() => setDrawerOpen(true)}
                >
                  抽屉控制面板
                </Button>
              </Space>
            </div>
          </Card>

          <Row gutter={[12, 12]}>
            {quickLaunchItems.map((item) => (
              <Col key={item.key} xs={24} sm={12} xl={6}>
                <Card
                  hoverable
                  size="small"
                  className="portal-preview-page__quick-card"
                  onClick={item.onClick}
                >
                  <div className="portal-preview-page__quick-head">
                    <span className="portal-preview-page__quick-title">
                      {item.icon}
                      <span>{item.title}</span>
                    </span>
                    <Tag color={item.color}>{item.tag}</Tag>
                  </div>
                  <Paragraph type="secondary" className="portal-preview-page__quick-desc">
                    {item.desc}
                  </Paragraph>
                </Card>
              </Col>
            ))}
          </Row>

          <Row gutter={[16, 16]}>
            <Col xs={24} lg={12}>
              <Card size="small" title="实时属性与权限控制">
                {renderConfigPanel()}
              </Card>
            </Col>
            <Col xs={24} lg={12}>
              <Space orientation="vertical" size={16} style={{ width: '100%' }}>
                <Card size="small" title="PortalLayoutRef 命令式 API 演示">
                  {renderRefActionButtons()}
                </Card>
                <Card
                  size="small"
                  title={
                    <Space size={8}>
                      <ApiOutlined />
                      <span>实时事件回调日志（最新 12 条）</span>
                      <Badge count={logs.length} color="var(--example-primary, #1677ff)" />
                    </Space>
                  }
                  extra={
                    <Button
                      size="small"
                      type="text"
                      icon={<ClearOutlined />}
                      onClick={() => setLogs([])}
                      disabled={logs.length === 0}
                    >
                      清空
                    </Button>
                  }
                >
                  {renderEventLogPanel()}
                </Card>
              </Space>
            </Col>
          </Row>
        </div>
      );
    },
    [
      buildSecurityTabOptions,
      isAdminRole,
      isEmbedded,
      logs.length,
      mode,
      onSwitchToAdminShell,
      renderConfigPanel,
      renderEventLogPanel,
      renderRefActionButtons,
    ]
  );

  const renderTabContent = useCallback(
    (tab: PortalTabItem, helpers: PortalTabRenderHelpers) => {
      if (tab.key === 'portal-custom') {
        return (
          <CustomWorkspaceContent
            key={tab.refreshVersion ?? 0}
            tab={tab}
            helpers={helpers}
          />
        );
      }
      if (tab.key.startsWith('long-menu-item-')) {
        return (
          <div key={tab.refreshVersion ?? 0} className="portal-preview-page__custom-tab">
            <Card
              title={
                <Space size={8}>
                  <AppstoreOutlined style={{ color: 'var(--example-primary, #1677ff)' }} />
                  <span>{tab.titleText || tab.key}</span>
                  <Tag color="processing">40 项长列表演示</Tag>
                </Space>
              }
              extra={
                <Space size={8}>
                  <Button size="small" icon={<ReloadOutlined />} onClick={helpers.refresh}>
                    刷新
                  </Button>
                  <Button size="small" danger onClick={helpers.close}>
                    关闭
                  </Button>
                </Space>
              }
            >
              <Descriptions
                bordered
                size="small"
                column={2}
                items={[
                  { key: 'menuId', label: '菜单 ID', children: tab.key },
                  { key: 'demoPath', label: '演示路径', children: tab.menu?.path || '-' },
                  {
                    key: 'openType',
                    label: '打开方式',
                    children: <Tag color="purple">{tab.menu?.openType || 'custom'}</Tag>,
                  },
                  {
                    key: 'refreshCount',
                    label: '刷新次数',
                    children: <Tag color="geekblue">{tab.refreshVersion ?? 0}</Tag>,
                  },
                ]}
              />
            </Card>
          </div>
        );
      }
      return undefined;
    },
    []
  );

  const headerExtra = (
    <div className="portal-preview-page__header-extra">
      <Badge count={logs.length} size="small" offset={[-2, 2]}>
        <Button
          size="small"
          icon={<SlidersOutlined />}
          onClick={() => setDrawerOpen(true)}
        >
          配置与日志
        </Button>
      </Badge>
      {mode === 'shell' && !isEmbedded && onSwitchToAdminShell && (
        <Button
          size="small"
          icon={<SwapOutlined />}
          onClick={onSwitchToAdminShell}
        >
          切换 AppLayout 外壳
        </Button>
      )}
      {mode === 'preview' && !isEmbedded && (
        <Button
          size="small"
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate('/layout/portal-layout')}
        >
          返回示例中心
        </Button>
      )}
    </div>
  );

  return (
    <div className="portal-preview-page">
      {contextHolder}
      <PortalLayout
        ref={portalRef}
        appName={mode === 'shell' ? 'Ez-React-Antd 门户中心' : 'Ez Portal 门户中心'}
        menus={PORTAL_MENUS}
        initialMenuId={initialMenuId}
        initialMenuParam={queryMenuParam}
        theme={portalThemeConfig ? undefined : theme}
        themeConfig={portalThemeConfig}
        applyThemeToProvider={!portalThemeConfig}
        persistTheme={false}
        syncThemeToIframe={Boolean(portalThemeConfig)}
        onThemeChange={(nextTheme) => {
          setTheme(nextTheme);
          appendLog('onThemeChange', `theme=${nextTheme}`);
        }}
        onThemeConfigChange={(nextConfig) => {
          setTheme(nextConfig.siderTheme);
          onPortalThemeConfigChange?.(nextConfig);
          appendLog(
            'onThemeConfigChange',
            `mode=${nextConfig.mode}, sider=${nextConfig.siderTheme}, primary=${nextConfig.colorPrimary}, compact=${String(nextConfig.compact)}, radius=${nextConfig.borderRadius}`
          );
        }}
        enableSystemSwitch={enableSystemSwitch}
        showTopTabBar={showTopTabBar}
        showTabActionFloat={showTabActionFloat}
        showThemeSwitch={showThemeSwitch}
        persistTabs={persistTabs}
        persistenceKey={
          mode === 'shell' ? 'ezReactAntdExamplePortalTabs' : 'ezPortalPreviewTabs'
        }
        homeTab={{
          key: 'index',
          label: '门户工作台',
          icon: <HomeOutlined />,
          closable: homeClosable,
        }}
        renderHome={renderHome}
        renderTabContent={renderTabContent}
        userInfo={{
          userName: layoutSettings.userName,
          avatar: layoutSettings.avatar,
        }}
        userGreeting={(info) => `你好，${info.userName || '体验官'}`}
        userMenuItems={userMenuItems}
        headerExtra={headerExtra}
        onUserMenuClick={(info) => {
          appendLog('onUserMenuClick', `key=${info.key}`);
          if (info.key === 'security-center') {
            openSecurityCenterTab();
          } else if (info.key === 'open-drawer') {
            setDrawerOpen(true);
          } else if (info.key === 'switch-admin-shell') {
            onSwitchToAdminShell?.();
          }
        }}
        onLogout={() => {
          appendLog('onLogout', '点击退出登录（示例模式不跳转）');
          messageApi.info('触发 onLogout 回调（示例模式不退出）');
        }}
        onSystemChange={(systemId, system) => {
          appendLog('onSystemChange', `${systemId} (${system?.title || '-'})`);
        }}
        onMenuClick={(menu, menuParam) => {
          appendLog(
            'onMenuClick',
            `${menu.id} [${menu.openType || 'iframe'}]${menuParam ? ` ?${menuParam}` : ''}`
          );
        }}
        onTabOpen={(tab) => {
          appendLog('onTabOpen', `${tab.key} (${tab.titleText || tab.key})`);
        }}
        onTabChange={(activeKey, tab) => {
          appendLog('onTabChange', `${activeKey} (${tab?.titleText || activeKey})`);
          if (mode === 'shell' && !isEmbedded) {
            setSearchParams(
              (prev) => {
                const next = new URLSearchParams(prev);
                if (!activeKey || activeKey === 'index') {
                  next.delete('menuId');
                  next.delete('menuParam');
                } else {
                  next.set('menuId', activeKey);
                  const trimmedParam = tab?.menuParam?.trim();
                  if (trimmedParam) {
                    next.set('menuParam', trimmedParam);
                  } else {
                    next.delete('menuParam');
                  }
                }
                return next;
              },
              { replace: true }
            );
          }
        }}
        onTabClose={(targetKey, nextActiveKey, nextTabs) => {
          appendLog(
            'onTabClose',
            `closed=${targetKey}, next=${nextActiveKey}, remaining=${nextTabs.length}`
          );
        }}
        onTabRefresh={(tab) => {
          appendLog('onTabRefresh', `${tab.key} (v${tab.refreshVersion ?? 0})`);
        }}
        onCollapsedChange={(collapsed) => {
          appendLog('onCollapsedChange', `collapsed=${String(collapsed)}`);
        }}
        onCopyLink={(link, success, tab) => {
          appendLog('onCopyLink', `${tab.key} success=${String(success)}`);
          if (success) {
            messageApi.success(`已复制分享链接：${link}`);
          } else {
            messageApi.error('复制失败，请手动复制浏览器地址');
          }
        }}
        onIframeLoad={(_iframe, tab) => {
          appendLog('onIframeLoad', `${tab.key} -> ${tab.url || '-'}`);
        }}
      />

      <Drawer
        title={
          <Space size={8}>
            <AppstoreOutlined />
            <span>门户实时配置、Ref 操作与事件日志</span>
          </Space>
        }
        placement="right"
        size="large"
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
      >
        <div className="portal-preview-page__drawer-body">
          <Card size="small" title="布局属性与权限开关">
            {renderConfigPanel()}
          </Card>

          <Card size="small" title="PortalLayoutRef 命令式控制">
            {renderRefActionButtons()}
          </Card>

          <Card
            size="small"
            title={
              <Space size={8}>
                <SafetyCertificateOutlined />
                <span>实时事件日志（最新 12 条）</span>
                <Badge count={logs.length} color="var(--example-primary, #1677ff)" />
              </Space>
            }
            extra={
              <Button
                size="small"
                type="text"
                icon={<ClearOutlined />}
                onClick={() => setLogs([])}
                disabled={logs.length === 0}
              >
                清空
              </Button>
            }
          >
            {renderEventLogPanel()}
          </Card>
        </div>
      </Drawer>
    </div>
  );
};

export default PortalPreviewPage;
