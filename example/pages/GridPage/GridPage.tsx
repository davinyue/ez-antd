import React, { useCallback, useState } from 'react';
import { Alert, Col, Descriptions, Row, Space, Tag, Typography } from 'antd';
import { Grid, useResponsive, type WidthType } from 'ez-react-antd';
import DemoSection from '../../components/DemoSection';
import PageHeader from '../../components/PageHeader';
import './GridPage.less';

const { Text } = Typography;

interface ResizeLog {
  id: number;
  time: string;
  type: WidthType;
  width: number;
}

const BREAKPOINT_META: Array<{ key: WidthType; range: string; label: string }> = [
  { key: 'xs', range: '< 576px', label: '超小屏（手机）' },
  { key: 'sm', range: '576px ~ 767px', label: '小屏（大屏手机）' },
  { key: 'md', range: '768px ~ 991px', label: '中屏（平板）' },
  { key: 'lg', range: '992px ~ 1199px', label: '大屏（小笔记本）' },
  { key: 'xl', range: '1200px ~ 1599px', label: '超大屏（桌面）' },
  { key: 'xxl', range: '>= 1600px', label: '宽屏显示器' },
];

/**
 * Grid 与 useResponsive 响应式示例页
 */
const GridPage: React.FC = () => {
  const responsive = useResponsive(100);
  const [logs, setLogs] = useState<ResizeLog[]>([]);

  const handleGridChange = useCallback((type: WidthType, width: number) => {
    setLogs((prev) => [
      {
        id: Date.now() + Math.random(),
        time: new Date().toLocaleTimeString(),
        type,
        width,
      },
      ...prev.slice(0, 5),
    ]);
  }, []);

  return (
    <div className="grid-page">
      <PageHeader
        title="Grid 与 useResponsive"
        subtitle="基于 Ant Design 标准断点的响应式工具，拖动改变浏览器窗口宽度即可实时观察断点切换与内容显隐。"
        components={['Grid', 'useResponsive']}
      />

      <Grid onChange={handleGridChange} debounceDelay={120} />

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <DemoSection
            title="useResponsive() 实时状态"
            description="返回当前窗口宽度、断点枚举、设备类型布尔值及全部 6 个断点的匹配表。"
          >
            <Descriptions
              bordered
              size="small"
              column={2}
              items={[
                { key: 'width', label: 'width', children: `${responsive.width}px` },
                {
                  key: 'type',
                  label: 'type',
                  children: <Tag color="processing">{responsive.type.toUpperCase()}</Tag>,
                },
                {
                  key: 'isMobile',
                  label: 'isMobile',
                  children: (
                    <Tag color={responsive.isMobile ? 'green' : 'default'}>
                      {String(responsive.isMobile)}
                    </Tag>
                  ),
                },
                {
                  key: 'isTablet',
                  label: 'isTablet',
                  children: (
                    <Tag color={responsive.isTablet ? 'green' : 'default'}>
                      {String(responsive.isTablet)}
                    </Tag>
                  ),
                },
                {
                  key: 'isDesktop',
                  label: 'isDesktop',
                  span: 2,
                  children: (
                    <Tag color={responsive.isDesktop ? 'green' : 'default'}>
                      {String(responsive.isDesktop)}
                    </Tag>
                  ),
                },
              ]}
            />

            <div className="grid-page__breakpoints">
              {BREAKPOINT_META.map((bp) => {
                const matched = responsive.breakpoints[bp.key];
                return (
                  <div
                    key={bp.key}
                    className={`grid-page__bp-item${matched ? ' grid-page__bp-item--active' : ''}`}
                  >
                    <Space size={6}>
                      <Tag color={matched ? 'processing' : 'default'}>{bp.key.toUpperCase()}</Tag>
                      <Text strong={matched}>{bp.label}</Text>
                    </Space>
                    <Text type="secondary">{bp.range}</Text>
                  </div>
                );
              })}
            </div>
          </DemoSection>
        </Col>

        <Col xs={24} lg={12}>
          <Space orientation="vertical" size={16} style={{ width: '100%' }}>
            <DemoSection
              title="Grid 组件按断点条件渲染"
              description="通过 responsive 属性指定在单个断点或断点数组下才渲染 children。"
            >
              <Space orientation="vertical" size={10} style={{ width: '100%' }}>
                <Grid responsive={['xs', 'sm']}>
                  <Alert type="warning" showIcon title="仅移动端（xs / sm）可见区块" />
                </Grid>
                <Grid responsive="md">
                  <Alert type="info" showIcon title="仅平板端（md）可见区块" />
                </Grid>
                <Grid responsive={['lg', 'xl', 'xxl']}>
                  <Alert type="success" showIcon title="仅桌面端（lg / xl / xxl）可见区块" />
                </Grid>
                <Grid>
                  <Alert
                    type="info"
                    title="未传 responsive 时：所有尺寸下始终渲染"
                  />
                </Grid>
              </Space>
            </DemoSection>

            <DemoSection
              title="Grid onChange 回调记录"
              description="缩放浏览器窗口可查看防抖触发的断点变化日志（最多保留最近 6 条）。"
            >
              <div className="grid-page__logs">
                {logs.map((log) => (
                  <div key={log.id} className="grid-page__log-item">
                    <Text type="secondary">{log.time}</Text>
                    <Tag color="processing">{log.type.toUpperCase()}</Tag>
                    <Text>{log.width}px</Text>
                  </div>
                ))}
              </div>
            </DemoSection>
          </Space>
        </Col>
      </Row>
    </div>
  );
};

export default GridPage;
