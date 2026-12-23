import React from 'react';
import {
  Alert,
  Button,
  Checkbox,
  Col,
  Descriptions,
  Row,
  Segmented,
  Space,
  Switch,
  Tag,
  Typography,
} from 'antd';
import {
  Auth,
  FeaturePoint,
  getFeaturePointPermission,
  getFirstAccessibleRoute,
  getRoutePermission,
  hasAuthPermission,
  hasFeaturePointPermission,
  hasRoutePermission,
  useConfig,
} from 'ez-react-antd';
import DemoSection from '../../components/DemoSection';
import PageHeader from '../../components/PageHeader';
import { useExampleDemo, type RolePresetKey } from '../../context/ExampleDemoContext';
import { ALL_DEMO_PERMISSIONS, ALL_DEMO_ROLES, DEMO_ROUTE_PERMISSIONS } from '../../mock/datasets';
import './PermissionPage.less';

const { Text } = Typography;

const CANDIDATE_ROUTES = [
  '/hoc/sandbox/admin',
  '/hoc/sandbox/users',
  '/hoc/sandbox/dashboard',
  '/hoc/sandbox/public',
];

/**
 * ConfigProvider、Auth、FeaturePoint 与权限辅助函数示例页
 */
const PermissionPage: React.FC = () => {
  const config = useConfig();
  const { auth, setIsAuthenticated, setPermissions, setRoles, applyRolePreset } = useExampleDemo();

  const currentPreset: RolePresetKey = !auth.isAuthenticated
    ? 'guest'
    : auth.roles.includes('admin')
      ? 'admin'
      : auth.roles.includes('editor')
        ? 'editor'
        : 'viewer';

  const firstAccessible = getFirstAccessibleRoute(CANDIDATE_ROUTES, config, {
    fallback: '/403',
  });

  const routeCheckItems = [
    '/hoc/sandbox/public',
    '/hoc/sandbox/dashboard',
    '/hoc/sandbox/admin',
    '/hoc/sandbox/users',
    '/hoc/sandbox/unknown',
  ];

  const featureCodes = [
    { code: 'public.notice', label: '公开公告（requiresAuthentication: false）' },
    { code: 'user.export', label: '导出数据（需登录，不限权限）' },
    { code: 'user.create', label: '新增用户（需 user:create）' },
    { code: 'user.delete', label: '删除用户（需 user:delete 或 user:manage）' },
    { code: 'unconfigured.code', label: '未配置功能点（默认需登录）' },
  ];

  return (
    <div className="permission-page">
      <PageHeader
        title="全局配置与权限控制"
        subtitle="通过 ConfigProvider 与 useUpdateConfig 动态更新登录态、权限与角色，实时驱动 Auth、FeaturePoint 及全部权限辅助函数。"
        components={[
          'ConfigProvider',
          'useConfig',
          'useUpdateConfig',
          'Auth',
          'FeaturePoint',
          'hasRoutePermission',
          'hasFeaturePointPermission',
          'hasAuthPermission',
          'getFirstAccessibleRoute',
        ]}
      />

      <Space orientation="vertical" size={16} style={{ width: '100%' }}>
        <DemoSection
          title="全局权限模拟控制台（联动 useUpdateConfig）"
          description="下方变更会通过 useUpdateConfig() 同步写入 ConfigProvider，同时影响左侧菜单、表格按钮、远程树按钮与本页所有权限示例。"
          extra={
            <Segmented<RolePresetKey>
              size="small"
              value={currentPreset}
              onChange={(val) => applyRolePreset(val)}
              options={[
                { label: '超级管理员', value: 'admin' },
                { label: '运营编辑', value: 'editor' },
                { label: '只读访客', value: 'viewer' },
                { label: '未登录', value: 'guest' },
              ]}
            />
          }
        >
          <div className="permission-page__controls">
            <div className="permission-page__control-row">
              <Text strong className="permission-page__control-label">
                登录状态（isAuthenticated）：
              </Text>
              <Switch
                checked={auth.isAuthenticated}
                onChange={setIsAuthenticated}
                checkedChildren="已登录"
                unCheckedChildren="未登录"
              />
            </div>

            <div className="permission-page__control-row">
              <Text strong className="permission-page__control-label">
                当前角色（hasRole）：
              </Text>
              <Checkbox.Group
                options={ALL_DEMO_ROLES}
                value={auth.roles}
                onChange={(vals) => setRoles(vals as string[])}
              />
            </div>

            <div className="permission-page__control-row">
              <Text strong className="permission-page__control-label">
                当前权限（hasPermission）：
              </Text>
              <Checkbox.Group
                options={ALL_DEMO_PERMISSIONS}
                value={auth.permissions}
                onChange={(vals) => setPermissions(vals as string[])}
              />
            </div>
          </div>
        </DemoSection>

        <Row gutter={[16, 16]}>
          <Col xs={24} lg={12}>
            <DemoSection
              title="Auth 权限/角色控制组件"
              description="根据 requireAuth、permission 和 role 决定是否渲染子元素，不满足条件时返回 null。"
            >
              <Space orientation="vertical" size={10} style={{ width: '100%' }}>
                <div className="permission-page__guard-slot">
                  <Text type="secondary">requireAuth=false（公开可见）：</Text>
                  <Auth requireAuth={false}>
                    <Tag color="green">公开区块已渲染</Tag>
                  </Auth>
                </div>

                <div className="permission-page__guard-slot">
                  <Text type="secondary">仅需登录（requireAuth=true）：</Text>
                  <Auth requireAuth>
                    <Button size="small" type="primary">
                      已登录用户个人中心
                    </Button>
                  </Auth>
                  {!hasAuthPermission({ requireAuth: true }, config) && (
                    <Tag color="default">未满足条件（已隐藏）</Tag>
                  )}
                </div>

                <div className="permission-page__guard-slot">
                  <Text type="secondary">单权限（permission=&quot;user:edit&quot;）：</Text>
                  <Auth permission="user:edit">
                    <Button size="small">编辑用户按钮</Button>
                  </Auth>
                  {!hasAuthPermission({ permission: 'user:edit' }, config) && (
                    <Tag color="default">缺少 user:edit（已隐藏）</Tag>
                  )}
                </div>

                <div className="permission-page__guard-slot">
                  <Text type="secondary">多权限任一（user:delete / user:manage）：</Text>
                  <Auth permission={['user:delete', 'user:manage']}>
                    <Button size="small" danger>
                      删除用户按钮
                    </Button>
                  </Auth>
                  {!hasAuthPermission({ permission: ['user:delete', 'user:manage'] }, config) && (
                    <Tag color="default">缺少删除/管理权限（已隐藏）</Tag>
                  )}
                </div>

                <div className="permission-page__guard-slot">
                  <Text type="secondary">角色校验（role=&quot;admin&quot;）：</Text>
                  <Auth role="admin">
                    <Tag color="gold">仅 admin 角色可见的高级配置</Tag>
                  </Auth>
                  {!hasAuthPermission({ role: 'admin' }, config) && (
                    <Tag color="default">非 admin 角色（已隐藏）</Tag>
                  )}
                </div>
              </Space>
            </DemoSection>
          </Col>

          <Col xs={24} lg={12}>
            <DemoSection
              title="FeaturePoint 功能点权限组件"
              description="通过功能点编码 code 从 ConfigProvider.getFeaturePointPermissions() 动态读取规则并判定显隐。"
            >
              <Space orientation="vertical" size={10} style={{ width: '100%' }}>
                {featureCodes.map((item) => {
                  const allowed = hasFeaturePointPermission(item.code, config);
                  const rule = getFeaturePointPermission(
                    item.code,
                    config.getFeaturePointPermissions?.()
                  );
                  return (
                    <div key={item.code} className="permission-page__guard-slot">
                      <Space orientation="vertical" size={2}>
                        <Text strong>{item.code}</Text>
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          {item.label}
                          {rule ? ` · 配置项存在` : ' · 未配置'}
                        </Text>
                      </Space>
                      <div>
                        <FeaturePoint code={item.code}>
                          <Tag color="success">FeaturePoint 放行</Tag>
                        </FeaturePoint>
                        {!allowed && <Tag color="error">已隐藏</Tag>}
                      </div>
                    </div>
                  );
                })}
              </Space>
            </DemoSection>
          </Col>

          <Col xs={24}>
            <DemoSection
              title="路由权限与辅助工具函数实时计算结果"
              description="展示 getRoutePermission、hasRoutePermission 与 getFirstAccessibleRoute 在当前配置下的输出结果。"
            >
              <Alert
                type="info"
                showIcon
                style={{ marginBottom: 12 }}
                title={`getFirstAccessibleRoute 命中首条可访问路由：${firstAccessible}`}
                description={`优先级候选列表：${CANDIDATE_ROUTES.join(' → ')}（无匹配时回退 /403）`}
              />
              <Descriptions
                bordered
                size="small"
                column={{ xs: 1, md: 2 }}
                items={routeCheckItems.map((path) => {
                  const routeRule = getRoutePermission(path, DEMO_ROUTE_PERMISSIONS);
                  const canVisit = hasRoutePermission(path, config);
                  return {
                    key: path,
                    label: path,
                    children: (
                      <Space wrap>
                        <Tag color={canVisit ? 'success' : 'error'}>
                          {canVisit ? '可访问' : '无权访问'}
                        </Tag>
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          {routeRule
                            ? `requiresAuth=${String(routeRule.requiresAuthentication)}, perm=${JSON.stringify(routeRule.permissionIds ?? '无')}`
                            : '未配置（默认需登录）'}
                        </Text>
                      </Space>
                    ),
                  };
                })}
              />
            </DemoSection>
          </Col>
        </Row>
      </Space>
    </div>
  );
};

export default PermissionPage;
