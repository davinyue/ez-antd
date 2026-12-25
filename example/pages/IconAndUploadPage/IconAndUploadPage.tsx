import React, { useState } from 'react';
import { Col, Form, Row, Switch, Tag, Typography } from 'antd';
import { IconSelect, IconShow, ImageUpload } from 'ez-react-antd';
import DemoSection from '../../components/DemoSection';
import PageHeader from '../../components/PageHeader';
import { DEMO_AVATARS, DEMO_BANNERS } from '../../mock/datasets';
import './IconAndUploadPage.less';

const { Text } = Typography;

const PRESET_ICON_VALUES = [
  'antd$RocketOutlined',
  'antd$SafetyCertificateOutlined',
  'antd$ClusterOutlined',
  'fs$faBolt',
  'fs$faShieldHalved',
  'fr$faCompass',
];

/**
 * IconSelect / IconShow 与 ImageUpload 示例页
 */
const IconAndUploadPage: React.FC = () => {
  const [selectedIcon, setSelectedIcon] = useState<string | undefined>('antd$RocketOutlined');
  const [iconFormDisabled, setIconFormDisabled] = useState(false);

  const [cropImage, setCropImage] = useState<string>(DEMO_BANNERS.defaultCover);
  const [roundAvatar, setRoundAvatar] = useState<string>(DEMO_AVATARS.designer);
  const [wideImage, setWideImage] = useState<string>('');
  const [noCropImage, setNoCropImage] = useState<string>('');
  const [base64Image, setBase64Image] = useState<string>('');

  return (
    <div className="icon-upload-page">
      <PageHeader
        title="图标选择与图片上传"
        subtitle="展示虚拟滚动图标选择器（Antd + FontAwesome）、图标渲染组件，以及支持裁剪/旋转/Base64/自定义上传的图片上传组件。"
        components={['IconSelect', 'IconShow', 'ImageUpload']}
      />

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <DemoSection
            title="IconSelect 虚拟滚动图标选择器"
            description="内置 Antd Icons、FontAwesome Solid 与 FontAwesome Regular 三套图标库，支持关键词检索与 Form 禁用态继承。"
            extra={
              <Switch
                checked={iconFormDisabled}
                onChange={setIconFormDisabled}
                checkedChildren="禁用"
                unCheckedChildren="可编辑"
              />
            }
          >
            <Form layout="vertical" disabled={iconFormDisabled}>
              <Form.Item label="选择菜单图标（可输入 rocket / user / faBolt 等检索）">
                <IconSelect value={selectedIcon} onChange={setSelectedIcon} />
              </Form.Item>
            </Form>
            <div className="icon-upload-page__icon-result">
              <Text type="secondary">选中编码：</Text>
              <Tag color="processing">{selectedIcon || '未选择'}</Tag>
              {selectedIcon && (
                <span className="icon-upload-page__icon-preview">
                  <IconShow iconValue={selectedIcon} style={{ fontSize: 24, width: 24, height: 24 }} />
                </span>
              )}
            </div>
          </DemoSection>
        </Col>

        <Col xs={24} lg={12}>
          <DemoSection
            title="IconShow 图标展示"
            description="根据编码前缀（antd$ / fs$ / fr$）按需渲染对应图标库图标，点击下方预设可同步回填左侧选择器。"
          >
            <div className="icon-upload-page__icon-grid">
              {PRESET_ICON_VALUES.map((code) => (
                <button
                  key={code}
                  type="button"
                  className={`icon-upload-page__icon-chip${selectedIcon === code ? ' icon-upload-page__icon-chip--active' : ''}`}
                  onClick={() => setSelectedIcon(code)}
                >
                  <IconShow iconValue={code} style={{ fontSize: 20, width: 20, height: 20 }} />
                  <span>{code}</span>
                </button>
              ))}
            </div>
          </DemoSection>
        </Col>

        <Col xs={24}>
          <DemoSection
            title="ImageUpload 图片上传与裁剪"
            description="已接入本地 Mock upload 方法，选择任意本地图片进行裁切后即可即时回显，无需真实服务端。"
          >
            <Row gutter={[16, 16]}>
              <Col xs={24} sm={12} xl={8}>
                <div className="icon-upload-page__upload-card">
                  <Text strong>1. 默认方形裁剪上传</Text>
                  <Text type="secondary">enabledUpload=true，带预设封面图</Text>
                  <ImageUpload
                    uploadUrl="/api/upload"
                    value={cropImage}
                    onChange={setCropImage}
                  />
                </div>
              </Col>

              <Col xs={24} sm={12} xl={8}>
                <div className="icon-upload-page__upload-card">
                  <Text strong>2. 圆形头像裁剪 + 旋转滑块</Text>
                  <Text type="secondary">cropShape=&quot;round&quot;, rotationSlider=true</Text>
                  <ImageUpload
                    uploadUrl="/api/upload"
                    cropShape="round"
                    aspect={1}
                    rotationSlider
                    value={roundAvatar}
                    onChange={setRoundAvatar}
                  />
                </div>
              </Col>

              <Col xs={24} sm={12} xl={8}>
                <div className="icon-upload-page__upload-card">
                  <Text strong>3. 16:9 横幅裁剪</Text>
                  <Text type="secondary">aspect=16/9, quality=0.8</Text>
                  <ImageUpload
                    uploadUrl="/api/upload"
                    aspect={16 / 9}
                    quality={0.8}
                    value={wideImage}
                    onChange={setWideImage}
                  />
                </div>
              </Col>

              <Col xs={24} sm={12} xl={8}>
                <div className="icon-upload-page__upload-card">
                  <Text strong>4. 直接上传不裁剪</Text>
                  <Text type="secondary">needCrop=false</Text>
                  <ImageUpload
                    uploadUrl="/api/upload"
                    needCrop={false}
                    value={noCropImage}
                    onChange={setNoCropImage}
                  />
                </div>
              </Col>

              <Col xs={24} sm={12} xl={8}>
                <div className="icon-upload-page__upload-card">
                  <Text strong>5. Base64 本地模式</Text>
                  <Text type="secondary">enabledUpload=false，直接输出 Data URL</Text>
                  <ImageUpload
                    enabledUpload={false}
                    needCrop={false}
                    value={base64Image}
                    onChange={setBase64Image}
                  />
                  {base64Image && (
                    <Text type="secondary" ellipsis style={{ maxWidth: '100%' }}>
                      长度：{base64Image.length} 字符
                    </Text>
                  )}
                </div>
              </Col>

              <Col xs={24} sm={12} xl={8}>
                <div className="icon-upload-page__upload-card">
                  <Text strong>6. 禁用只读状态</Text>
                  <Text type="secondary">disabled=true</Text>
                  <ImageUpload
                    disabled
                    value={DEMO_BANNERS.disabledCover}
                  />
                </div>
              </Col>
            </Row>
          </DemoSection>
        </Col>
      </Row>
    </div>
  );
};

export default IconAndUploadPage;
