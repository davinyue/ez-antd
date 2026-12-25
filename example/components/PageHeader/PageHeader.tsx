import React from 'react';
import { Space, Tag, Typography } from 'antd';
import './PageHeader.less';

const { Title, Paragraph } = Typography;

export interface PageHeaderProps {
  /** 页面标题 */
  title: string;
  /** 页面简介 */
  subtitle: string;
  /** 覆盖的导出组件标签 */
  components?: string[];
  /** 右侧附加操作 */
  extra?: React.ReactNode;
}

/**
 * 示例页面顶部标题组件
 */
const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  components = [],
  extra,
}) => {
  return (
    <div className="page-header">
      <div className="page-header__main">
        <div className="page-header__title-row">
          <Title level={4} className="page-header__title">
            {title}
          </Title>
          {components.length > 0 && (
            <Space size={[6, 6]} wrap>
              {components.map((name) => (
                <Tag key={name} color="processing">
                  {name}
                </Tag>
              ))}
            </Space>
          )}
        </div>
        <Paragraph type="secondary" className="page-header__subtitle">
          {subtitle}
        </Paragraph>
      </div>
      {extra && <div className="page-header__extra">{extra}</div>}
    </div>
  );
};

export default PageHeader;
