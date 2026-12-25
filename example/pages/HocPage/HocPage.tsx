import React from 'react';
import { Alert, Button, Col, Descriptions, Row, Segmented, Space, Tag, Typography } from 'antd';
import { Route, Routes, useLocation, useNavigate } from 'react-router';
import {
  withAuth,
  withEzAntdConfig,
  withRedux,
  withRoute,
  withRouteAuth,
  type WithEzAntdConfigProps,
  type WithReduxProps,
  type WithRouteProps,
} from 'ez-react-antd';
import DemoSection from '../../components/DemoSection';
import PageHeader from '../../components/PageHeader';
import { useExampleDemo, type RolePresetKey } from '../../context/ExampleDemoContext';
import type { RootState } from '../../store';
import './HocPage.less';

const { Text } = Typography;

/** 1. withRoute 示例：类组件接收路由属性 */
interface RouteClassDemoProps extends WithRouteProps {
  label: string;
}

class RouteClassDemoInner extends React.Component<RouteClassDemoProps> {
  render() {
    const { label, location, searchParams, setSearchParams } = this.props;
    const currentTab = searchParams.get('demoTab') || 'overview';
    return (
      <Space orientation="vertical" size={10} style={{ width: '100%' }}>
        <Descriptions
          bordered
          size="small"
          column={1}
          items={[
            { key: 'label', label: '组件标题', children: label },
            { key: 'pathname', label: 'location.pathname', children: location.pathname },
            {
              key: 'demoTab',
              label: "searchParams.get('demoTab')",
              children: <Tag color="processing">{currentTab}</Tag>,
            },
          ]}
        />
        <Space wrap>
          <Button size="small" onClick={() => setSearchParams({ demoTab: 'overview' })}>
            设置 ?demoTab=overview
          </Button>
          <Button size="small" onClick={() => setSearchParams({ demoTab: 'detail' })}>
            设置 ?demoTab=detail
          </Button>
          <Button size="small" onClick={() => setSearchParams({})}>
            清空参数
          </Button>
        </Space>
      </Space>
    );
  }
}

const RouteClassDemo = withRoute(RouteClassDemoInner);

/** 2. withRedux 示例：类组件读取 Redux 状态并派发 Action */
interface ReduxCounterProps extends WithReduxProps {
  count: number;
  lastUpdatedAt: string;
}

class ReduxCounterInner extends React.Component<ReduxCounterProps> {
  render() {
    const { count, lastUpdatedAt, dispatch } = this.props;
    return (
      <Space orientation="vertical" size={10} style={{ width: '100%' }}>
        <div className="hoc-page__counter-box">
          <span className="hoc-page__counter-value">{count}</span>
          <Text type="secondary">最近更新时间：{lastUpdatedAt}</Text>
        </div>
        <Space wrap>
          <Button
            size="small"
            type="primary"
            onClick={() => dispatch({ type: 'counter/increment', payload: { step: 1 } })}
          >
            +1
          </Button>
          <Button
            size="small"
            onClick={() => dispatch({ type: 'counter/increment', payload: { step: 5 } })}
          >
            +5
          </Button>
          <Button
            size="small"
            onClick={() => dispatch({ type: 'counter/decrement', payload: { step: 1 } })}
          >
            -1
          </Button>
          <Button size="small" danger onClick={() => dispatch({ type: 'counter/reset' })}>
            归零
          </Button>
        </Space>
      </Space>
    );
  }
}

const ReduxCounterDemo = withRedux((state: RootState) => ({
  count: state.counter.value,
  lastUpdatedAt: state.counter.lastUpdatedAt,
}))(ReduxCounterInner);

/** 3. withEzAntdConfig 示例：类组件读取与更新全局 ConfigProvider 配置 */
interface ConfigClassDemoProps extends WithEzAntdConfigProps {
  title: string;
}

class ConfigClassDemoInner extends React.Component<ConfigClassDemoProps> {
  render() {
    const { title, ezAntdConfig, updateEzAntdConfig } = this.props;
    return (
      <Space orientation="vertical" size={10} style={{ width: '100%' }}>
        <Descriptions
          bordered
          size="small"
          column={1}
          items={[
            { key: 'title', label: '组件名', children: title },
            {
              key: 'loginPath',
              label: 'loginPath',
              children: <Tag>{ezAntdConfig.loginPath || '/login'}</Tag>,
            },
            {
              key: 'forbiddenPath',
              label: 'forbiddenPath',
              children: <Tag>{ezAntdConfig.forbiddenPath || '/403'}</Tag>,
            },
            {
              key: 'isAuthenticated',
              label: 'isAuthenticated()',
              children: (
                <Tag color={ezAntdConfig.isAuthenticated?.() ? 'success' : 'error'}>
                  {String(ezAntdConfig.isAuthenticated?.() ?? false)}
                </Tag>
              ),
            },
          ]}
        />
        <Space wrap>
          <Button
            size="small"
            onClick={() =>
              updateEzAntdConfig({
                loginPath:
                  ezAntdConfig.loginPath === '/hoc/sandbox/signin'
                    ? '/hoc/sandbox/login'
                    : '/hoc/sandbox/signin',
              })
            }
          >
            切换 loginPath（/hoc/sandbox/login ⇄ /hoc/sandbox/signin）
          </Button>
        </Space>
      </Space>
    );
  }
}

const ConfigClassDemo = withEzAntdConfig(ConfigClassDemoInner);

/** 4 & 5. withAuth（@deprecated 兼容演示） / withRouteAuth 局部沙箱组件 */
// eslint-disable-next-line @typescript-eslint/no-deprecated -- 示例页保留旧版 withAuth HOC 兼容演示，推荐迁移至 withRouteAuth
const ProtectedAdminCard = withAuth(() => (
  <Alert
    type="success"
    showIcon
    title="withAuth 校验通过（兼容旧版，推荐迁移至 withRouteAuth）"
    description="当前用户已登录，且同时满足 permission='admin:panel' 与 role='admin' 要求。"
  />
));

const PublicSandboxView = withRouteAuth(() => (
  <Alert
    type="info"
    showIcon
    title="公开路由 /hoc/sandbox/public"
    description="routePermissions 配置了 requiresAuthentication: false，未登录也可访问。"
  />
));

const DashboardSandboxView = withRouteAuth(() => (
  <Alert
    type="success"
    showIcon
    title="登录路由 /hoc/sandbox/dashboard"
    description="通过 withRouteAuth 校验：仅需登录即可访问。"
  />
));

const AdminSandboxView = withRouteAuth(() => (
  <Alert
    type="success"
    showIcon
    title="权限路由 /hoc/sandbox/admin"
    description="通过 withRouteAuth 校验：已登录且拥有 admin:panel 权限。"
  />
));

const SandboxLoginView: React.FC = () => {
  const location = useLocation();
  return (
    <Alert
      type="warning"
      showIcon
      title={`已拦截并重定向至登录页 (${location.pathname})`}
      description={`携带回跳参数：${location.search || '无'}`}
    />
  );
};

const SandboxForbiddenView: React.FC = () => (
  <Alert
    type="error"
    showIcon
    title="已拦截并重定向至 403 无权限页 (/hoc/sandbox/403)"
    description="当前用户缺少目标路由或组件要求的权限/角色，可切换上方权限预设后重试。"
  />
);

const AuthHocSandboxContent: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <div className="hoc-page__sandbox">
      <div className="hoc-page__sandbox-bar">
        <Text type="secondary">当前路由：</Text>
        <Tag color="geekblue">
          {location.pathname}
          {location.search}
        </Tag>
      </div>
      <Space wrap size={8}>
        <Button size="small" onClick={() => navigate('/hoc/sandbox/public')}>
          withRouteAuth: /hoc/sandbox/public（公开）
        </Button>
        <Button size="small" onClick={() => navigate('/hoc/sandbox/dashboard')}>
          withRouteAuth: /hoc/sandbox/dashboard（需登录）
        </Button>
        <Button size="small" onClick={() => navigate('/hoc/sandbox/admin')}>
          withRouteAuth: /hoc/sandbox/admin（需 admin:panel）
        </Button>
        <Button size="small" type="primary" onClick={() => navigate('/hoc/sandbox/with-auth')}>
          withAuth: permission=&quot;admin:panel&quot; role=&quot;admin&quot;
        </Button>
      </Space>

      <Routes>
        <Route
          index
          element={
            <Alert
              type="info"
              showIcon
              title="点击上方按钮进入各受保护子路由"
              description="当前展示区域使用外层 Router 的 /hoc/* 子路由，可结合右上角权限预设测试 withAuth 与 withRouteAuth 实时拦截。"
            />
          }
        />
        <Route path="sandbox/public" element={<PublicSandboxView />} />
        <Route path="sandbox/dashboard" element={<DashboardSandboxView />} />
        <Route path="sandbox/admin" element={<AdminSandboxView />} />
        <Route
          path="sandbox/with-auth"
          element={<ProtectedAdminCard permission="admin:panel" role="admin" />}
        />
        <Route path="sandbox/login" element={<SandboxLoginView />} />
        <Route path="sandbox/signin" element={<SandboxLoginView />} />
        <Route path="sandbox/403" element={<SandboxForbiddenView />} />
      </Routes>
    </div>
  );
};

/**
 * 全部 5 个 HOC 演示页面
 */
const HocPage: React.FC = () => {
  const { auth, applyRolePreset } = useExampleDemo();

  const currentPreset: RolePresetKey = !auth.isAuthenticated
    ? 'guest'
    : auth.roles.includes('admin')
      ? 'admin'
      : auth.roles.includes('editor')
        ? 'editor'
        : 'viewer';

  return (
    <div className="hoc-page">
      <PageHeader
        title="高阶组件（HOC）集合"
        subtitle="演示为类组件或路由组件注入路由能力、Redux 状态、全局配置与登录/路径鉴权拦截。"
        components={['withRoute', 'withAuth', 'withRouteAuth', 'withRedux', 'withEzAntdConfig']}
        extra={
          <Space size={8} wrap>
            <Text type="secondary">全局权限预设：</Text>
            <Segmented<RolePresetKey>
              size="small"
              value={currentPreset}
              onChange={(val) => applyRolePreset(val)}
              options={[
                { label: '管理员', value: 'admin' },
                { label: '编辑员', value: 'editor' },
                { label: '访客', value: 'viewer' },
                { label: '未登录', value: 'guest' },
              ]}
            />
          </Space>
        }
      />

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <DemoSection
            title="1. withRoute（类组件路由注入）"
            description="自动向类组件注入 navigate、location、params、searchParams 与 setSearchParams。"
          >
            <RouteClassDemo label="RouteClassDemo（React.Component）" />
          </DemoSection>
        </Col>

        <Col xs={24} lg={12}>
          <DemoSection
            title="2. withRedux（Redux 状态映射与 dispatch 注入）"
            description="基于 useSelector + useDispatch 封装的 HOC，向类组件注入映射状态与 dispatch。"
          >
            <ReduxCounterDemo />
          </DemoSection>
        </Col>

        <Col xs={24} lg={10}>
          <DemoSection
            title="3. withEzAntdConfig（全局配置注入）"
            description="为类组件注入 ezAntdConfig 与 updateEzAntdConfig，可直接读取或更新 ConfigProvider 配置。"
          >
            <ConfigClassDemo title="ConfigClassDemo（React.Component）" />
          </DemoSection>
        </Col>

        <Col xs={24} lg={14}>
          <DemoSection
            title="4 & 5. withAuth 与 withRouteAuth（鉴权拦截沙箱）"
            description="切换右上角权限预设（管理员 / 访客 / 未登录）后，点击下方按钮体验自动放行或重定向到登录页 / 403 页。"
          >
            <AuthHocSandboxContent />
          </DemoSection>
        </Col>
      </Row>
    </div>
  );
};

export default HocPage;
