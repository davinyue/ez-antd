import React, { useMemo, useState } from 'react';
import { Button, Card, Col, Input, Row, Segmented, Space, Tag, Typography } from 'antd';
import {
  AppstoreOutlined,
  ArrowRightOutlined,
  CheckCircleOutlined,
  ControlOutlined,
  FormOutlined,
  LayoutOutlined,
  NotificationOutlined,
  SafetyCertificateOutlined,
  SearchOutlined,
  SelectOutlined,
  ShareAltOutlined,
  TableOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router';
import { useResponsive } from 'ez-react-antd';
import PageHeader from '../../components/PageHeader';
import { useExampleDemo, type RolePresetKey } from '../../context/ExampleDemoContext';
import './OverviewPage.less';

const { Text, Paragraph } = Typography;

interface CatalogItem {
  title: string;
  path: string;
  category: string;
  icon: React.ReactNode;
  description: string;
  exports: string[];
}

const CATALOG_ITEMS: CatalogItem[] = [
  {
    title: 'AppLayout 应用布局',
    path: '/layout/app-layout',
    category: '布局与响应式',
    icon: <LayoutOutlined />,
    description: '完整单应用壳层：侧边栏折叠、主题与主色切换、用户下拉菜单、顶部扩展区与移动端底部导航栏（原 AdminLayout 仍兼容导出）。',
    exports: ['AppLayout', 'AdminLayout'],
  },
  {
    title: 'PortalLayout 门户布局',
    path: '/layout/portal-layout',
    category: '布局与响应式',
    icon: <LayoutOutlined />,
    description: '多系统聚合门户外壳：业务系统切换、多页签保活、Iframe 容错加载、悬浮页签操作、受控主题与命令式 Ref API。',
    exports: ['PortalLayout', 'PortalTopTabBar', 'PortalIframeContainer', 'PortalTabActionFloat'],
  },
  {
    title: 'Grid 与 useResponsive',
    path: '/layout/grid',
    category: '布局与响应式',
    icon: <AppstoreOutlined />,
    description: '实时监听窗口尺寸与 Ant Design 断点，支持组件级按断点显隐与 Hook 响应式判断。',
    exports: ['Grid', 'useResponsive'],
  },
  {
    title: '反馈与展示组件',
    path: '/feedback',
    category: '反馈与展示',
    icon: <NotificationOutlined />,
    description: '局部加载遮罩、增强抽屉（返回按钮与弹性底栏）、错误通知内容块以及头像点击放大预览。',
    exports: ['Loading', 'Drawer', 'ErrorNotification', 'ModalAvatar'],
  },
  {
    title: '远程下拉与级联选择',
    path: '/form/remote-select',
    category: '表单与录入',
    icon: <FormOutlined />,
    description: '基于 ConfigProvider 统一请求器的远程选项加载、多选、元数据回传、自定义渲染与级联懒加载。',
    exports: ['RemoteSelect', 'RemoteCascader'],
  },
  {
    title: '图标选择与图片上传',
    path: '/form/icon-upload',
    category: '表单与录入',
    icon: <ControlOutlined />,
    description: '支持 Antd 与 FontAwesome 虚拟滚动的图标选择器，以及支持裁剪/旋转/Base64/自定义上传的图片组件。',
    exports: ['IconSelect', 'IconShow', 'ImageUpload'],
  },
  {
    title: '搜索栏、远程表格与操作列',
    path: '/data/table',
    category: '数据展示',
    icon: <TableOutlined />,
    description: 'LightFilter 响应式搜索栏、Redux 驱动的分页表格（桌面表格/移动卡片）与自适应操作列。',
    exports: ['SearchBar', 'RemoteTable', 'TableActions'],
  },
  {
    title: '远程树形控件',
    path: '/data/remote-tree',
    category: '数据展示',
    icon: <ShareAltOutlined />,
    description: '支持异步懒加载子节点、关键字搜索、节点增删改回调以及基于 FeaturePoint 的按钮权限控制。',
    exports: ['RemoteTree'],
  },
  {
    title: '远程表格选择器全家桶',
    path: '/selector/all',
    category: '复杂选择器',
    icon: <SelectOutlined />,
    description: '弹窗标签排序选择、轻量弹窗选择与抽屉式搜索选择三种远程表格选人/选品方案。',
    exports: ['RemoteTableSelect', 'RemoteModalSelect', 'DrawerRemoteTableSelect'],
  },
  {
    title: '全局配置与权限控制',
    path: '/auth/permission',
    category: '权限与配置',
    icon: <SafetyCertificateOutlined />,
    description: 'ConfigProvider 动态更新、Auth 角色/权限控制、FeaturePoint 功能点控制及全部权限辅助函数。',
    exports: ['ConfigProvider', 'useConfig', 'useUpdateConfig', 'Auth', 'FeaturePoint'],
  },
  {
    title: '路由导航与状态页面',
    path: '/routing',
    category: '路由与异常页',
    icon: <CheckCircleOutlined />,
    description: '行内 Link 跳转、条件重定向 Redirect，以及 403 / 404 / 500 三个开箱即用的结果页面。',
    exports: ['Link', 'Redirect', 'ErrorPage', 'NoFoundPage', 'NotAuthorizedPage'],
  },
  {
    title: '高阶组件（HOC）集合',
    path: '/hoc',
    category: '高阶组件',
    icon: <ControlOutlined />,
    description: '为类组件或路由页面注入路由、Redux、全局配置与登录/路径鉴权拦截能力。',
    exports: ['withRoute', 'withAuth', 'withRouteAuth', 'withRedux', 'withEzAntdConfig'],
  },
];

/**
 * 示例中心概览首页
 */
const OverviewPage: React.FC = () => {
  const navigate = useNavigate();
  const responsive = useResponsive();
  const { auth, applyRolePreset } = useExampleDemo();
  const [keyword, setKeyword] = useState('');

  const filteredItems = useMemo(() => {
    const trimmed = keyword.trim().toLowerCase();
    if (!trimmed) {
      return CATALOG_ITEMS;
    }
    return CATALOG_ITEMS.filter(
      (item) =>
        item.title.toLowerCase().includes(trimmed) ||
        item.category.toLowerCase().includes(trimmed) ||
        item.description.toLowerCase().includes(trimmed) ||
        item.exports.some((name) => name.toLowerCase().includes(trimmed))
    );
  }, [keyword]);

  const currentPreset: RolePresetKey = !auth.isAuthenticated
    ? 'guest'
    : auth.roles.includes('admin')
      ? 'admin'
      : auth.roles.includes('editor')
        ? 'editor'
        : 'viewer';

  return (
    <div className="overview-page">
      <PageHeader
        title="Ez-React-Antd 全组件示例中心"
        subtitle="直接挂载 src/index.ts 源码运行，支持热更新、本地 Mock 请求与权限实时联动，覆盖组件库导出的全部组件、Hook 与高阶组件。"
        components={['React 19', 'Ant Design 6', 'Vite 8', '热更新']}
        extra={
          <Space size={8} wrap>
            <Tag color="processing">
              当前断点：{responsive.type.toUpperCase()} ({responsive.width}px)
            </Tag>
            <Tag color={auth.isAuthenticated ? 'success' : 'error'}>
              {auth.isAuthenticated ? `已登录 · ${auth.permissions.length} 项权限` : '未登录'}
            </Tag>
          </Space>
        }
      />

      <Card size="small" className="overview-page__toolbar">
        <div className="overview-page__toolbar-inner">
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder="输入组件名或关键词筛选，如 RemoteTable、Auth、withRedux..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            className="overview-page__search"
          />
          <Space size={8} wrap>
            <Text type="secondary">全局权限预设：</Text>
            <Segmented<RolePresetKey>
              size="small"
              value={currentPreset}
              onChange={(val) => applyRolePreset(val)}
              options={[
                { label: '管理员', value: 'admin' },
                { label: '运营编辑', value: 'editor' },
                { label: '只读访客', value: 'viewer' },
                { label: '未登录', value: 'guest' },
              ]}
            />
          </Space>
        </div>
      </Card>

      <Row gutter={[16, 16]}>
        {filteredItems.map((item) => (
          <Col key={item.path} xs={24} md={12} xl={8}>
            <Card
              hoverable
              className="overview-page__card"
              onClick={() => navigate(item.path)}
            >
              <div className="overview-page__card-head">
                <span className="overview-page__card-icon">{item.icon}</span>
                <div className="overview-page__card-meta">
                  <Text strong className="overview-page__card-title">
                    {item.title}
                  </Text>
                  <Tag>{item.category}</Tag>
                </div>
              </div>
              <Paragraph type="secondary" className="overview-page__card-desc">
                {item.description}
              </Paragraph>
              <div className="overview-page__card-footer">
                <Space size={[4, 4]} wrap>
                  {item.exports.map((exportName) => (
                    <Tag key={exportName} color="processing">
                      {exportName}
                    </Tag>
                  ))}
                </Space>
                <Button
                  type="link"
                  size="small"
                  icon={<ArrowRightOutlined />}
                  iconPlacement="end"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(item.path);
                  }}
                >
                  进入示例
                </Button>
              </div>
            </Card>
          </Col>
        ))}
      </Row>
    </div>
  );
};

export default OverviewPage;
