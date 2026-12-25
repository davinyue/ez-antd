import React, { useState } from 'react';
import {
  Button,
  Col,
  Descriptions,
  Form,
  Input,
  notification,
  Radio,
  Row,
  Space,
  Switch,
  Typography,
} from 'antd';
import { Drawer, ErrorNotification, Loading, ModalAvatar } from 'ez-react-antd';
import DemoSection from '../../components/DemoSection';
import PageHeader from '../../components/PageHeader';
import { DEMO_AVATARS, DEMO_BANNERS } from '../../mock/datasets';
import './FeedbackPage.less';

const { Paragraph, Text } = Typography;

/**
 * 反馈与基础展示组件示例页：Loading / Drawer / ErrorNotification / ModalAvatar
 */
const FeedbackPage: React.FC = () => {
  const [loading, setLoading] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerPlacement, setDrawerPlacement] = useState<'right' | 'left' | 'top' | 'bottom'>('right');
  const [showCloseButton, setShowCloseButton] = useState(true);
  const [withFooter, setWithFooter] = useState(true);
  const [closeTxt, setCloseTxt] = useState('返回');

  const [api, contextHolder] = notification.useNotification();

  const triggerSimulatedLoading = () => {
    setLoading(true);
    setTimeout(() => setLoading(false), 1200);
  };

  const openErrorNotification = (variant: 'data' | 'message' | 'custom') => {
    if (variant === 'data') {
      api.error({
        title: '接口调用失败 (500)',
        description: (
          <ErrorNotification
            data={{
              code: 500,
              msg: '数据库连接池已满，请求超时（traceId: ez-20261130-001）',
            }}
          />
        ),
      });
      return;
    }

    if (variant === 'message') {
      api.error({
        title: '参数校验未通过',
        description: <ErrorNotification message="用户名长度必须在 4~20 个字符之间" />,
      });
      return;
    }

    api.warning({
      title: '自定义错误样式',
      description: (
        <ErrorNotification
          title="诊断提示："
          message="当前账号缺少导出权限，请联系系统管理员开通 user.export 功能点。"
          titleStyle={{ color: '#cf1322' }}
          contentStyle={{ color: '#595959' }}
        />
      ),
    });
  };

  return (
    <div className="feedback-page">
      {contextHolder}
      <PageHeader
        title="反馈与展示组件"
        subtitle="覆盖局部加载遮罩、自定义返回头抽屉、格式化错误通知以及点击弹窗预览头像。"
        components={['Loading', 'Drawer', 'ErrorNotification', 'ModalAvatar']}
      />

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <DemoSection
            title="Loading 局部加载遮罩"
            description="在业务卡片区域上方叠加半透明加载层，不阻塞页面其余区域操作。"
            extra={
              <Space size={8}>
                <Switch
                  checked={loading}
                  onChange={setLoading}
                  checkedChildren="加载中"
                  unCheckedChildren="空闲"
                />
                <Button size="small" type="primary" onClick={triggerSimulatedLoading}>
                  模拟加载 1.2s
                </Button>
              </Space>
            }
          >
            <Loading loading={loading}>
              <div className="feedback-page__loading-box">
                <Descriptions
                  title="订单摘要"
                  size="small"
                  column={2}
                  bordered
                  items={[
                    { key: 'orderNo', label: '订单号', children: 'ORD-20261130-8891' },
                    { key: 'customer', label: '客户', children: '星云科技集团' },
                    { key: 'status', label: '状态', children: '待审核' },
                    { key: 'amount', label: '金额', children: '¥ 12,800.00' },
                  ]}
                />
              </div>
            </Loading>
          </DemoSection>
        </Col>

        <Col xs={24} lg={12}>
          <DemoSection
            title="Drawer 增强抽屉"
            description="基于 Ant Design Drawer 封装，内置头部返回关闭按钮，并在传入 footer 时自动启用弹性高度避免底栏被顶出视口。"
          >
            <Space orientation="vertical" size={12} style={{ width: '100%' }}>
              <Space wrap>
                <Text>弹出方向：</Text>
                <Radio.Group
                  value={drawerPlacement}
                  onChange={(e) => setDrawerPlacement(e.target.value)}
                  optionType="button"
                  size="small"
                  options={[
                    { label: '右侧', value: 'right' },
                    { label: '左侧', value: 'left' },
                    { label: '顶部', value: 'top' },
                    { label: '底部', value: 'bottom' },
                  ]}
                />
              </Space>
              <Space wrap>
                <Text>关闭按钮文案：</Text>
                <Input
                  size="small"
                  value={closeTxt}
                  onChange={(e) => setCloseTxt(e.target.value)}
                  style={{ width: 120 }}
                />
                <Switch
                  checked={showCloseButton}
                  onChange={setShowCloseButton}
                  checkedChildren="显示返回按钮"
                  unCheckedChildren="隐藏返回按钮"
                />
                <Switch
                  checked={withFooter}
                  onChange={setWithFooter}
                  checkedChildren="带底部栏"
                  unCheckedChildren="无底部栏"
                />
              </Space>
              <Button type="primary" onClick={() => setDrawerOpen(true)}>
                打开 Drawer 抽屉
              </Button>
            </Space>

            <Drawer
              open={drawerOpen}
              title="新建工单详情"
              placement={drawerPlacement}
              width={480}
              height={320}
              closeTxt={closeTxt || '关闭'}
              showCloseButton={showCloseButton}
              onClose={() => setDrawerOpen(false)}
              footer={
                withFooter ? (
                  <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
                    <Button onClick={() => setDrawerOpen(false)}>取消</Button>
                    <Button type="primary" onClick={() => setDrawerOpen(false)}>
                      提交保存
                    </Button>
                  </Space>
                ) : undefined
              }
            >
              <Form layout="vertical">
                <Form.Item label="工单标题">
                  <Input defaultValue="优化远程表格移动端体验" />
                </Form.Item>
                <Form.Item label="问题描述">
                  <Input.TextArea
                    rows={4}
                    defaultValue="当传入 footer 时，Drawer 主体区域自动弹性滚动，确保底部操作区始终固定可见。"
                  />
                </Form.Item>
              </Form>
              <Paragraph type="secondary">
                可点击头部“{closeTxt || '关闭'}”按钮、遮罩层或底栏按钮关闭抽屉。
              </Paragraph>
            </Drawer>
          </DemoSection>
        </Col>

        <Col xs={24} lg={12}>
          <DemoSection
            title="ErrorNotification 错误通知"
            description="用于格式化展示错误详情，支持直接内联渲染或嵌入 Ant Design notification.error 的 description 中。"
          >
            <Space orientation="vertical" size={12} style={{ width: '100%' }}>
              <div className="feedback-page__error-preview">
                <ErrorNotification
                  data={{ code: 500, msg: '内联预览：服务端返回错误码 500，请检查上游依赖状态。' }}
                />
              </div>
              <Space wrap>
                <Button danger onClick={() => openErrorNotification('data')}>
                  弹出 data.msg 通知
                </Button>
                <Button onClick={() => openErrorNotification('message')}>
                  弹出 message 通知
                </Button>
                <Button type="dashed" onClick={() => openErrorNotification('custom')}>
                  弹出自定义样式通知
                </Button>
              </Space>
            </Space>
          </DemoSection>
        </Col>

        <Col xs={24} lg={12}>
          <DemoSection
            title="ModalAvatar 点击预览头像"
            description="基于 Avatar 与 Modal 封装，悬停提示“点击预览”，点击后弹出大图模态框。"
          >
            <Space size={24} wrap align="center">
              <div className="feedback-page__avatar-item">
                <ModalAvatar src={DEMO_AVATARS.admin} />
                <Text type="secondary">管理员头像</Text>
              </div>
              <div className="feedback-page__avatar-item">
                <ModalAvatar src={DEMO_AVATARS.designer} />
                <Text type="secondary">设计师头像</Text>
              </div>
              <div className="feedback-page__avatar-item">
                <ModalAvatar src={DEMO_AVATARS.engineer} />
                <Text type="secondary">工程师头像</Text>
              </div>
              <div className="feedback-page__avatar-item">
                <ModalAvatar src={DEMO_BANNERS.defaultCover} />
                <Text type="secondary">封面缩略图</Text>
              </div>
            </Space>
          </DemoSection>
        </Col>
      </Row>
    </div>
  );
};

export default FeedbackPage;
