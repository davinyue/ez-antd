import React, { useMemo, useState } from 'react';
import { Col, Form, Row, Space, Switch, Tag, Typography } from 'antd';
import { RemoteCascader, RemoteSelect } from 'ez-react-antd';
import DemoSection from '../../components/DemoSection';
import PageHeader from '../../components/PageHeader';
import './RemoteSelectPage.less';

const { Text } = Typography;

/**
 * RemoteSelect 与 RemoteCascader 远程选择示例页
 */
const RemoteSelectPage: React.FC = () => {
  const [basicUser, setBasicUser] = useState<string | undefined>();
  const [countryCode, setCountryCode] = useState<string | undefined>();
  const [multiDepts, setMultiDepts] = useState<string[]>([]);
  const [metaRole, setMetaRole] = useState<Record<string, unknown> | undefined>();
  const [firstDept, setFirstDept] = useState<string | undefined>();
  const [customRole, setCustomRole] = useState<string | undefined>();

  const [selectedDeptId, setSelectedDeptId] = useState<string | undefined>();
  const [selectedTeamId, setSelectedTeamId] = useState<string | undefined>();
  const [formDisabled, setFormDisabled] = useState(false);

  const [regionValue, setRegionValue] = useState<string[]>([]);
  const [initRegionValue, setInitRegionValue] = useState<string[]>([
    'zhejiang',
    'hangzhou',
    'xihu',
  ]);

  const teamQueryParam = useMemo(
    () => (selectedDeptId ? { departmentId: selectedDeptId } : undefined),
    [selectedDeptId]
  );

  return (
    <div className="remote-select-page">
      <PageHeader
        title="远程下拉与级联选择"
        subtitle="通过 ConfigProvider 注入的 request.getRequest 自动拉取远程选项，支持联动查询、多选、元数据回传、自定义渲染与异步级联加载。"
        components={['RemoteSelect', 'RemoteCascader']}
      />

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <DemoSection
            title="RemoteSelect 基础与字段映射"
            description="支持默认 name/id 映射，也支持通过 labelKey/valueKey 指定自定义字段与多选模式。"
          >
            <Space orientation="vertical" size={14} style={{ width: '100%' }}>
              <div className="remote-select-page__field">
                <Text strong>1. 基础远程用户选择</Text>
                <RemoteSelect
                  api="/api/users"
                  placeholder="请选择用户"
                  value={basicUser}
                  onChange={(val) => setBasicUser(val)}
                  style={{ width: '100%' }}
                />
                <Text type="secondary">当前选中值：{basicUser ?? '未选择'}</Text>
              </div>

              <div className="remote-select-page__field">
                <Text strong>2. 自定义 labelKey / valueKey（国家代码）</Text>
                <RemoteSelect
                  api="/api/countries"
                  labelKey="name"
                  valueKey="code"
                  placeholder="选择国家/地区"
                  value={countryCode}
                  onChange={(val) => setCountryCode(val)}
                  style={{ width: '100%' }}
                />
                <Text type="secondary">当前选中 code：{countryCode ?? '未选择'}</Text>
              </div>

              <div className="remote-select-page__field">
                <Text strong>3. 多选模式（mode=&quot;multiple&quot;）</Text>
                <RemoteSelect
                  api="/api/departments"
                  mode="multiple"
                  placeholder="选择多个部门"
                  value={multiDepts}
                  onChange={(val) => setMultiDepts(val || [])}
                  style={{ width: '100%' }}
                />
                <Text type="secondary">
                  已选部门：{multiDepts.length > 0 ? multiDepts.join(', ') : '无'}
                </Text>
              </div>
            </Space>
          </DemoSection>
        </Col>

        <Col xs={24} lg={12}>
          <DemoSection
            title="RemoteSelect 高级能力"
            description="演示 metaDataInValue 返回原始对象、selectedFirst 自动选中首项与 labelBuilder 自定义选项渲染。"
          >
            <Space orientation="vertical" size={14} style={{ width: '100%' }}>
              <div className="remote-select-page__field">
                <Text strong>1. metaDataInValue（返回完整对象）</Text>
                <RemoteSelect
                  api="/api/roles"
                  metaDataInValue
                  placeholder="选择角色查看完整元数据"
                  value={metaRole}
                  onChange={(val) => setMetaRole(val)}
                  style={{ width: '100%' }}
                />
                <pre className="remote-select-page__json">
                  {metaRole ? JSON.stringify(metaRole, null, 2) : '// 未选择'}
                </pre>
              </div>

              <div className="remote-select-page__field">
                <Text strong>2. selectedFirst（加载完成后自动选中首项）</Text>
                <RemoteSelect
                  api="/api/departments"
                  selectedFirst
                  value={firstDept}
                  onChange={(val) => setFirstDept(val)}
                  style={{ width: '100%' }}
                />
                <Text type="secondary">当前值：{firstDept ?? '加载中...'}</Text>
              </div>

              <div className="remote-select-page__field">
                <Text strong>3. labelBuilder 自定义选项内容</Text>
                <RemoteSelect
                  api="/api/roles"
                  placeholder="自定义双行选项渲染"
                  value={customRole}
                  onChange={(val) => setCustomRole(val)}
                  style={{ width: '100%' }}
                  labelBuilder={(item: { name: string; code: string; description?: string }) => (
                    <Space size={8}>
                      <Tag color="processing">{item.code}</Tag>
                      <span>{item.name}</span>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        {item.description}
                      </Text>
                    </Space>
                  )}
                />
              </div>
            </Space>
          </DemoSection>
        </Col>

        <Col xs={24} lg={12}>
          <DemoSection
            title="参数联动（needQueryParam）与表单禁用继承"
            description="先选择部门后，下级小组 RemoteSelect 才会携参发起请求；切换表单 disabled 可测试 Antd Form 禁用态继承。"
            extra={
              <Switch
                checked={formDisabled}
                onChange={setFormDisabled}
                checkedChildren="表单禁用"
                unCheckedChildren="表单可编辑"
              />
            }
          >
            <Form layout="vertical" disabled={formDisabled}>
              <Form.Item label="所属部门">
                <RemoteSelect
                  api="/api/departments"
                  placeholder="请先选择部门"
                  value={selectedDeptId}
                  onChange={(val) => {
                    setSelectedDeptId(val);
                    setSelectedTeamId(undefined);
                  }}
                />
              </Form.Item>
              <Form.Item
                label="研发小组（needQueryParam=true）"
                extra={selectedDeptId ? `当前请求参数：departmentId=${selectedDeptId}` : '未选部门时不会发起请求'}
              >
                <RemoteSelect
                  api="/api/teams"
                  needQueryParam
                  queryParam={teamQueryParam}
                  placeholder={selectedDeptId ? '请选择小组' : '请先选择上方部门'}
                  value={selectedTeamId}
                  onChange={(val) => setSelectedTeamId(val)}
                />
              </Form.Item>
            </Form>
          </DemoSection>
        </Col>

        <Col xs={24} lg={12}>
          <DemoSection
            title="RemoteCascader 远程级联选择"
            description="按层级动态懒加载省 / 市 / 区数据，支持 initValue 自动逐级回显与 disabledValue 禁用指定节点。"
          >
            <Space orientation="vertical" size={16} style={{ width: '100%' }}>
              <div className="remote-select-page__field">
                <Text strong>1. 动态懒加载（禁用“宁波市”）</Text>
                <RemoteCascader
                  api="/api/regions"
                  placeholder="请选择省 / 市 / 区"
                  disabledValue="ningbo"
                  allowClear
                  value={regionValue}
                  onChange={(val) => setRegionValue((val as string[]) || [])}
                />
                <Text type="secondary">
                  选中路径：{regionValue.length > 0 ? regionValue.join(' / ') : '未选择'}
                </Text>
              </div>

              <div className="remote-select-page__field">
                <Text strong>2. 带 initValue 逐级自动回显</Text>
                <RemoteCascader
                  api="/api/regions"
                  placeholder="自动加载预设级联路径"
                  initValue={['zhejiang', 'hangzhou', 'xihu']}
                  allowClear
                  value={initRegionValue}
                  onChange={(val) => setInitRegionValue((val as string[]) || [])}
                />
                <Text type="secondary">
                  当前路径：{initRegionValue.length > 0 ? initRegionValue.join(' / ') : '已清空'}
                </Text>
              </div>
            </Space>
          </DemoSection>
        </Col>
      </Row>
    </div>
  );
};

export default RemoteSelectPage;
