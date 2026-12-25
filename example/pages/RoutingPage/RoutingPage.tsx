import React, { useState } from 'react';
import { Alert, Button, Col, Row, Space, Tabs, Tag, Typography, message } from 'antd';
import { Route, Routes, useLocation, useNavigate } from 'react-router';
import { ErrorPage, Link, NoFoundPage, NotAuthorizedPage, Redirect } from 'ez-react-antd';
import DemoSection from '../../components/DemoSection';
import PageHeader from '../../components/PageHeader';
import './RoutingPage.less';

const { Text, Paragraph } = Typography;

/** 子路由沙箱内容，基于外层 BrowserRouter 演示 Redirect 组件 */
const RedirectSandboxInner: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <div className="routing-page__sandbox">
      <div className="routing-page__url-bar">
        <Text type="secondary">当前地址：</Text>
        <Tag color="processing">
          {location.pathname}
          {location.search}
        </Tag>
        {location.state && (
          <Tag color="purple">state: {JSON.stringify(location.state)}</Tag>
        )}
      </div>

      <Space wrap style={{ marginBottom: 12 }}>
        <Button size="small" onClick={() => navigate('/routing')}>
          访问 /routing
        </Button>
        <Button
          size="small"
          type="primary"
          onClick={() => navigate('/routing/legacy?tab=users')}
        >
          访问 /routing/legacy?tab=users（触发条件 Redirect）
        </Button>
        <Button size="small" onClick={() => navigate('/routing/instant')}>
          访问 /routing/instant（触发无条件 Redirect）
        </Button>
      </Space>

      <Routes>
        <Route
          index
          element={
            <Alert
              type="info"
              title="当前停留在 /routing"
              description="点击上方按钮测试从旧路径条件重定向并自动保留查询参数与 state。"
            />
          }
        />
        <Route
          path="legacy"
          element={
            <Redirect
              from="/routing/legacy"
              to="/routing/new-dashboard"
              state={{ source: 'redirect-from-legacy' }}
            />
          }
        />
        <Route
          path="instant"
          element={<Redirect to="/routing/new-dashboard" state={{ source: 'unconditional' }} />}
        />
        <Route
          path="new-dashboard"
          element={
            <Alert
              type="success"
              showIcon
              title="重定向成功：已到达 /routing/new-dashboard"
              description={`已保留 query="${location.search || '无'}"，state=${JSON.stringify(location.state)}`}
            />
          }
        />
      </Routes>
    </div>
  );
};

/**
 * 路由导航与状态页面示例页：Link / Redirect / ErrorPage / NoFoundPage / NotAuthorizedPage
 */
const RoutingPage: React.FC = () => {
  const [messageApi, contextHolder] = message.useMessage();
  const [activeStatusTab, setActiveStatusTab] = useState('404');

  return (
    <div className="routing-page">
      {contextHolder}
      <PageHeader
        title="路由导航与状态页面"
        subtitle="展示行内 Link 组件、支持条件判断与查询参数保留的 Redirect 组件，以及内置路由返回能力的 403 / 404 / 500 状态页。"
        components={['Link', 'Redirect', 'NoFoundPage', 'NotAuthorizedPage', 'ErrorPage']}
      />

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={10}>
          <DemoSection
            title="Link 行内路由链接"
            description="基于 react-router Link 封装并固定为 display: inline，适合直接嵌入句子或提示文案中使用。"
          >
            <Paragraph>
              你可以直接点击行内链接前往{' '}
              <Link to="/data/table">搜索栏与远程表格示例</Link>、
              <Link to="/auth/permission">权限控制中心</Link> 或返回{' '}
              <Link to="/">组件概览首页</Link>，不会破坏段落行内排版。
            </Paragraph>
          </DemoSection>
        </Col>

        <Col xs={24} lg={14}>
          <DemoSection
            title="Redirect 条件/无条件路由重定向"
            description="基于当前页面的子路由运行，自动规范化尾斜杠并保留 query 与 state。"
          >
            <RedirectSandboxInner />
          </DemoSection>
        </Col>

        <Col xs={24}>
          <DemoSection
            title="异常状态页（NoFoundPage / NotAuthorizedPage / ErrorPage）"
            description="内置 withRoute 包装，点击“Back Home”默认跳转 '/'，也可传入自定义 onBackHome 回调拦截。"
          >
            <Tabs
              activeKey={activeStatusTab}
              onChange={setActiveStatusTab}
              items={[
                {
                  key: '404',
                  label: 'NoFoundPage (404)',
                  children: (
                    <NoFoundPage
                      subTitle="抱歉，您访问的示例页面不存在（自定义副标题）。"
                      onBackHome={() => messageApi.info('触发 NoFoundPage onBackHome 回调')}
                    />
                  ),
                },
                {
                  key: '403',
                  label: 'NotAuthorizedPage (403)',
                  children: (
                    <NotAuthorizedPage
                      subTitle="抱歉，当前角色暂无权访问此资源。"
                      onBackHome={() => messageApi.warning('触发 NotAuthorizedPage onBackHome 回调')}
                    />
                  ),
                },
                {
                  key: '500',
                  label: 'ErrorPage (500)',
                  children: (
                    <ErrorPage
                      subTitle="服务器发生异常，请稍后重试。"
                      onBackHome={() => messageApi.error('触发 ErrorPage onBackHome 回调')}
                    />
                  ),
                },
              ]}
            />
          </DemoSection>
        </Col>
      </Row>
    </div>
  );
};

export default RoutingPage;
