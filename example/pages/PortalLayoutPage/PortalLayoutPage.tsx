import React, { useState } from 'react';
import { Alert, Button, Descriptions, Segmented, Space, Tag } from 'antd';
import {
  DesktopOutlined,
  ExportOutlined,
  FullscreenOutlined,
  MobileOutlined,
  SwapOutlined,
  TabletOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router';
import type { PortalTheme } from 'ez-react-antd';
import DemoSection from '../../components/DemoSection';
import PageHeader from '../../components/PageHeader';
import './PortalLayoutPage.less';

type ViewportPreset = 'desktop' | 'tablet' | 'mobile';

export interface PortalLayoutPageProps {
  /** 切换当前示例中心为 PortalLayout 主导航壳回调 */
  onSwitchToPortalShell?: () => void;
}

/**
 * PortalLayout 门户布局演示说明与多端视口沙箱页
 */
const PortalLayoutPage: React.FC<PortalLayoutPageProps> = ({ onSwitchToPortalShell }) => {
  const navigate = useNavigate();
  const isInIframe = typeof window !== 'undefined' && window.parent !== window;
  const [viewport, setViewport] = useState<ViewportPreset>('desktop');
  const [previewTheme, setPreviewTheme] = useState<PortalTheme>('dark');
  const [sandboxExpanded, setSandboxExpanded] = useState<boolean>(() => !isInIframe);

  const frameClassName = [
    'portal-layout-page__preview-frame',
    `portal-layout-page__preview-frame--${viewport}`,
  ].join(' ');

  const handleSwitchToPortalShell = () => {
    if (onSwitchToPortalShell) {
      onSwitchToPortalShell();
      return;
    }
    if (isInIframe) {
      if (window.top && window.top !== window) {
        window.top.location.assign('/?shell=portal');
        return;
      }
      window.open('/?shell=portal', '_blank', 'noopener,noreferrer');
      return;
    }
    navigate('/?shell=portal');
  };

  return (
    <div className="portal-layout-page">
      <PageHeader
        title="PortalLayout 门户布局"
        subtitle="PortalLayout 面向多业务系统聚合门户场景（支持业务系统切换、多页签保活、iframe 子应用容器与悬浮页签操作）；AppLayout 则面向单应用壳层，并在处于 iframe 内时自动隐藏外层导航。可直接在当前示例中心一键切换为 PortalLayout 主导航壳。"
        components={[
          'PortalLayout',
          'PortalSiderMenu',
          'PortalTopTabBar',
          'PortalIframeContainer',
          'PortalTabActionFloat',
          'PortalHeaderMenu',
        ]}
        extra={
          <Space size={8} wrap>
            <Button
              type="primary"
              icon={<SwapOutlined />}
              onClick={handleSwitchToPortalShell}
            >
              切换当前示例中心为 PortalLayout 外壳
            </Button>
            <Button
              icon={<FullscreenOutlined />}
              onClick={() => navigate('/portal-preview')}
            >
              进入全屏门户体验
            </Button>
            <Button
              icon={<ExportOutlined />}
              onClick={() => window.open('/portal-preview', '_blank', 'noopener,noreferrer')}
            >
              新窗口全屏打开
            </Button>
          </Space>
        }
      />

      {isInIframe ? (
        <Alert
          type="success"
          showIcon
          title="当前页面正运行在 PortalLayout 的 iframe 页签中"
          description="外层 PortalLayout 正在通过同源 iframe 加载本页面，内部 AppLayout 已自动隐藏外层导航壳。下方沙箱预览已默认收起，避免多层门户嵌套带来视觉干扰；如需调试多端视口，可按需展开。"
        />
      ) : (
        <Alert
          type="info"
          showIcon
          title="支持全量 PortalLayout 导航壳模式"
          description="当前示例中心默认使用 AppLayout 导航壳；点击上方或右上角「切换当前示例中心为 PortalLayout 外壳」（或访问 /?shell=portal），即可直接使用 PortalLayout 管理全部组件演示页签。"
        />
      )}

      <DemoSection
        title="实时多端视口沙箱预览"
        description="通过独立 iframe 沙箱隔离运行 /portal-preview，可直接在当前页面内体验桌面端、平板端自动折叠（< 1300px）以及移动端抽屉导航（< 768px），并可点击顶部与侧边菜单测试同源子页面自动去壳效果。"
        extra={
          <div className="portal-layout-page__toolbar">
            {isInIframe && (
              <Button
                size="small"
                type={sandboxExpanded ? 'default' : 'primary'}
                onClick={() => setSandboxExpanded((prev) => !prev)}
              >
                {sandboxExpanded ? '收起嵌套沙箱预览' : '展开嵌套沙箱预览'}
              </Button>
            )}
            {sandboxExpanded && (
              <>
                <Segmented<ViewportPreset>
                  size="small"
                  value={viewport}
                  onChange={setViewport}
                  options={[
                    { label: '桌面端 (100%)', value: 'desktop', icon: <DesktopOutlined /> },
                    { label: '平板窄屏 (960px)', value: 'tablet', icon: <TabletOutlined /> },
                    { label: '移动端抽屉 (390px)', value: 'mobile', icon: <MobileOutlined /> },
                  ]}
                />
                <Segmented<PortalTheme>
                  size="small"
                  value={previewTheme}
                  onChange={setPreviewTheme}
                  options={[
                    { label: '默认暗色主题', value: 'dark' },
                    { label: '默认亮色主题', value: 'light' },
                  ]}
                />
              </>
            )}
          </div>
        }
      >
        {sandboxExpanded ? (
          <div className="portal-layout-page__viewport-stage">
            <div className={frameClassName}>
              <iframe
                key={previewTheme}
                title="PortalLayout 实时预览"
                src={`/portal-preview?embed=1&theme=${previewTheme}`}
                className="portal-layout-page__iframe"
              />
            </div>
          </div>
        ) : (
          <Alert
            type="info"
            showIcon
            title="已收起嵌套沙箱预览"
            description="由于当前页面本身已运行在 PortalLayout 的 iframe 页签内，默认折叠嵌套门户沙箱。点击右上角或下方按钮即可按需展开。"
            action={
              <Button size="small" type="primary" onClick={() => setSandboxExpanded(true)}>
                展开嵌套沙箱预览
              </Button>
            }
          />
        )}
      </DemoSection>

      <DemoSection
        title="核心能力与属性说明"
        description="汇总 PortalLayout 的多系统聚合、页签生命周期、子应用协同与命令式控制能力。"
      >
        <Descriptions
          bordered
          size="small"
          column={{ xs: 1, lg: 2 }}
          items={[
            {
              key: 'system-switch',
              label: '多业务系统切换',
              children: (
                <>
                  通过顶级 <Tag>type: &apos;business&apos;</Tag> 菜单与{' '}
                  <Tag>enableSystemSwitch</Tag> / <Tag>activeSystemId</Tag> /{' '}
                  <Tag>onSystemChange</Tag> 切换不同业务系统的导航树，打开跨系统页签时自动同步激活所属系统。
                </>
              ),
            },
            {
              key: 'tab-keepalive',
              label: '多页签保活与持久化',
              children: (
                <>
                  内置 <Tag>PortalTopTabBar</Tag> 与 <Tag>destroyOnHidden=&#123;false&#125;</Tag>{' '}
                  保活已打开页签，支持拖拽排序、<Tag>closable: false</Tag> 固定页签与{' '}
                  <Tag>persistTabs</Tag> 本地持久化恢复。
                </>
              ),
            },
            {
              key: 'iframe-strip',
              label: 'AppLayout iframe 自动去壳',
              children: (
                <>
                  使用 <Tag>openType: &apos;iframe&apos;</Tag> 加载同源业务页面时，内部{' '}
                  <Tag>AppLayout</Tag> 自动检测 iframe 环境并隐藏外层壳层，避免出现双层导航栏；配合{' '}
                  <Tag>PortalIframeContainer</Tag> 提供加载态、超时重试与时间戳防缓存。
                </>
              ),
            },
            {
              key: 'custom-home',
              label: '自定义首页与本地页签',
              children: (
                <>
                  通过 <Tag>renderHome</Tag> 定制门户工作台（提供 <Tag>openMenu</Tag> /{' '}
                  <Tag>openTab</Tag> 上下文），通过 <Tag>renderTabContent</Tag> 为{' '}
                  <Tag>openType: &apos;custom&apos;</Tag> 菜单渲染 React 组件并注入{' '}
                  <Tag>helpers.refresh / close</Tag>。
                </>
              ),
            },
            {
              key: 'ref-api',
              label: 'PortalLayoutRef 命令式 API',
              children: (
                <>
                  暴露 <Tag>openMenu</Tag>、<Tag>openTab</Tag>、<Tag>activateTab</Tag>、
                  <Tag>closeTab</Tag>、<Tag>closeOtherTabs</Tag>、<Tag>closeAllTabs</Tag>、
                  <Tag>refreshTab</Tag>、<Tag>setActiveSystem</Tag>、<Tag>setCollapsed</Tag>、
                  <Tag>setTheme</Tag> 等方法，支持穿透打开 <Tag>visible: false</Tag> 隐藏菜单。
                </>
              ),
            },
            {
              key: 'permission-sync',
              label: '全局权限联动',
              children: (
                <>
                  自动读取 <Tag>ConfigProvider</Tag> 的 <Tag>hasPermission</Tag> / <Tag>hasRole</Tag>
                  （亦支持 <Tag>checkMenuPermission</Tag> 覆盖），在侧边导航、持久化恢复与{' '}
                  <Tag>openMenu</Tag> 调用时实时过滤无权限菜单。
                </>
              ),
            },
          ]}
        />
      </DemoSection>
    </div>
  );
};

export default PortalLayoutPage;
