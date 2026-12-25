import React from 'react';
import { Alert, Button, Col, Descriptions, Input, Radio, Row, Space, Switch, Tag } from 'antd';
import { useResponsive } from 'ez-react-antd';
import DemoSection from '../../components/DemoSection';
import PageHeader from '../../components/PageHeader';
import { useExampleDemo } from '../../context/ExampleDemoContext';
import { DEMO_AVATARS } from '../../mock/datasets';
import './AppLayoutPage.less';

/**
 * AppLayout 布局组件实时配置演示页
 */
const AppLayoutPage: React.FC = () => {
  const responsive = useResponsive();
  const { layoutSettings, updateLayoutSettings, auth, applyRolePreset } = useExampleDemo();

  return (
    <div className="app-layout-page">
      <PageHeader
        title="AppLayout 应用布局"
        subtitle="当前整个示例中心即运行在真实的 AppLayout 壳层中。修改下方配置会立即作用于外层侧边栏、顶部栏、用户菜单与移动端底部导航栏（原 AdminLayout 仍保留为向后兼容别名导出）。"
        components={['AppLayout', 'SiderMenu', 'HeaderMenu', 'MobileTabBar']}
      />

      <Alert
        type="info"
        showIcon
        className="app-layout-page__alert"
        title="实时壳层提示"
        description="左侧底部已集成与 PortalLayout 共用的全功能主题切换器：可直接点击主色点或明暗按钮快切（浅色时左侧菜单栏同步切换为浅色），也可向上展开完整面板定制系统模式、自定义主色、紧凑密度与圆角；收起侧边栏后可通过底部主色徽章弹出主题面板；将浏览器窗口宽度缩小至 768px 以下可体验 MobileTabBar 底部滑动导航与多级子菜单上拉面板。"
      />

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={14}>
          <DemoSection
            title="实时属性控制面板"
            description="动态调整 AppLayout 的品牌名称、头像、顶部扩展区与用户下拉菜单配置。"
          >
            <div className="app-layout-page__form">
              <div className="app-layout-page__row">
                <span className="app-layout-page__label">系统名称（appName）</span>
                <Input
                  value={layoutSettings.appName}
                  onChange={(e) => updateLayoutSettings({ appName: e.target.value })}
                  placeholder="输入系统名称"
                  style={{ maxWidth: 280 }}
                />
              </div>

              <div className="app-layout-page__row">
                <span className="app-layout-page__label">当前用户名（userInfo.userName）</span>
                <Input
                  value={layoutSettings.userName}
                  onChange={(e) => updateLayoutSettings({ userName: e.target.value })}
                  placeholder="输入用户名"
                  style={{ maxWidth: 280 }}
                />
              </div>

              <div className="app-layout-page__row">
                <span className="app-layout-page__label">头像预设（userInfo.avatar）</span>
                <Radio.Group
                  value={layoutSettings.avatar}
                  onChange={(e) => updateLayoutSettings({ avatar: e.target.value })}
                  optionType="button"
                  options={[
                    { label: '管理员蓝', value: DEMO_AVATARS.admin },
                    { label: '设计紫', value: DEMO_AVATARS.designer },
                    { label: '研发青', value: DEMO_AVATARS.engineer },
                    { label: '产品橙', value: DEMO_AVATARS.product },
                  ]}
                />
              </div>

              <div className="app-layout-page__row">
                <span className="app-layout-page__label">顶部扩展内容（headerExtra）</span>
                <Switch
                  checked={layoutSettings.showHeaderExtra}
                  onChange={(checked) => updateLayoutSettings({ showHeaderExtra: checked })}
                  checkedChildren="显示"
                  unCheckedChildren="隐藏"
                />
              </div>

              <div className="app-layout-page__row">
                <span className="app-layout-page__label">自定义用户下拉项（userMenuItems）</span>
                <Switch
                  checked={layoutSettings.showCustomUserMenu}
                  onChange={(checked) => updateLayoutSettings({ showCustomUserMenu: checked })}
                  checkedChildren="开启"
                  unCheckedChildren="仅退出"
                />
              </div>

              <div className="app-layout-page__row">
                <span className="app-layout-page__label">演示权限菜单过滤</span>
                <Space wrap>
                  <Switch
                    checked={layoutSettings.showPermissionMenu}
                    onChange={(checked) => updateLayoutSettings({ showPermissionMenu: checked })}
                    checkedChildren="启用菜单权限演示项"
                    unCheckedChildren="关闭"
                  />
                  <Button
                    size="small"
                    onClick={() => applyRolePreset(auth.roles.includes('admin') ? 'viewer' : 'admin')}
                  >
                    切换为{auth.roles.includes('admin') ? '只读访客（隐藏需权限菜单）' : '管理员（显示全部菜单）'}
                  </Button>
                </Space>
              </div>
            </div>
          </DemoSection>
        </Col>

        <Col xs={24} lg={10}>
          <DemoSection
            title="当前布局运行态"
            description="AppLayout 内部基于 useResponsive 自动切换桌面侧边栏与移动端底部导航。"
          >
            <Descriptions
              bordered
              column={1}
              size="small"
              items={[
                {
                  key: 'viewport',
                  label: '视口尺寸',
                  children: `${responsive.width}px（断点：${responsive.type.toUpperCase()}）`,
                },
                {
                  key: 'mode',
                  label: '当前模式',
                  children: responsive.isMobile ? (
                    <Tag color="magenta">移动端（底部 MobileTabBar 模式）</Tag>
                  ) : responsive.isTablet ? (
                    <Tag color="orange">平板端（默认收起侧边栏）</Tag>
                  ) : (
                    <Tag color="processing">桌面端（展开侧边栏）</Tag>
                  ),
                },
                {
                  key: 'iframe',
                  label: 'iframe 兼容',
                  children: '当处于 iframe 内时自动隐藏外层壳层，仅渲染 children',
                },
                {
                  key: 'auth',
                  label: '登录与权限态',
                  children: auth.isAuthenticated
                    ? `已登录（角色：${auth.roles.join(', ') || '无'}）`
                    : '未登录',
                },
              ]}
            />
          </DemoSection>
        </Col>
      </Row>
    </div>
  );
};

export default AppLayoutPage;
