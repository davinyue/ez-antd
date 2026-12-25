import React, { useMemo, useState } from 'react';
import {
  Button,
  Input,
  message,
  Radio,
  Segmented,
  Select,
  Slider,
  Space,
  Tag,
  Typography,
} from 'antd';
import { ExportOutlined, KeyOutlined } from '@ant-design/icons';
import {
  ModalAvatar,
  RemoteSelect,
  RemoteTable,
  SearchBar,
  TableActions,
  type ActionConfig,
  type ColumnsType,
} from 'ez-react-antd';
import DemoSection from '../../components/DemoSection';
import PageHeader from '../../components/PageHeader';
import { useExampleDemo, type RolePresetKey } from '../../context/ExampleDemoContext';
import type { DemoUser } from '../../mock/datasets';
import './TableShowcasePage.less';

const { Text } = Typography;

/**
 * SearchBar + RemoteTable + TableActions 综合与特性示例页
 */
const TableShowcasePage: React.FC = () => {
  const { auth, applyRolePreset } = useExampleDemo();
  const [messageApi, contextHolder] = message.useMessage();

  const [selectionType, setSelectionType] = useState<'checkbox' | 'radio'>('checkbox');
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);

  const [searchBarPreviewPreset, setSearchBarPreviewPreset] = useState<
    'wide' | 'medium' | 'narrowDesktop' | 'mobile'
  >('wide');
  const [mobileActionsWidth, setMobileActionsWidth] = useState<number>(300);

  const searchBarContainerWidth =
    searchBarPreviewPreset === 'wide'
      ? '100%'
      : searchBarPreviewPreset === 'medium'
        ? '700px'
        : '460px';
  const searchBarMobileMode = searchBarPreviewPreset === 'mobile' ? 'mobile' : 'auto';

  const buildRowActions = (record: DemoUser): ActionConfig[] => [
    {
      type: 'view',
      onClick: () => {
        messageApi.info(`查看用户：${record.name}（${record.account}）`);
      },
    },
    {
      type: 'edit',
      featurePointCode: 'user.edit',
      onClick: () => {
        messageApi.success(`打开编辑弹窗：${record.name}`);
      },
    },
    {
      type: 'permission',
      onClick: () => {
        messageApi.info(`配置用户权限：${record.name}`);
      },
    },
    {
      type: 'reset',
      confirm: {
        title: `确认重置 ${record.name} 的密码？`,
        content: '重置后将通过邮件发送临时初始密码。',
      },
      onClick: () => {
        messageApi.success(`已重置 ${record.name} 的登录密码`);
      },
    },
    {
      type: 'delete',
      featurePointCode: 'user.delete',
      confirm: {
        title: `确认删除用户 ${record.name}？`,
        content: '删除后不可恢复，仅演示交互不会改动内存数据源。',
        okType: 'danger',
      },
      onClick: () => {
        messageApi.warning(`触发删除操作：${record.name}`);
      },
    },
  ];

  const columns: ColumnsType<DemoUser> = useMemo(
    () => [
      {
        title: '头像',
        dataIndex: 'avatar',
        width: 64,
        render: (src: string) => <ModalAvatar src={src} />,
      },
      {
        title: '姓名',
        dataIndex: 'name',
        width: 110,
      },
      {
        title: '账号',
        dataIndex: 'account',
        width: 120,
      },
      {
        title: '所属部门',
        dataIndex: 'department',
        width: 130,
      },
      {
        title: '角色',
        dataIndex: 'role',
        width: 120,
        render: (role: string) => <Tag color="processing">{role}</Tag>,
      },
      {
        title: '状态',
        dataIndex: 'status',
        width: 90,
        render: (status: DemoUser['status']) => (
          <Tag color={status === 'active' ? 'success' : 'default'}>
            {status === 'active' ? '启用' : '停用'}
          </Tag>
        ),
      },
      {
        title: '邮箱',
        dataIndex: 'email',
        width: 190,
      },
      {
        title: '创建时间',
        dataIndex: 'createdAt',
        width: 120,
      },
      {
        title: '操作',
        key: 'action',
        width: 190,
        render: (_: unknown, record: DemoUser) => (
          <TableActions
            record={record}
            actions={buildRowActions(record)}
            mobileSheetTitle={`${record.name} · 更多操作`}
          />
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const allPresetActions: ActionConfig[] = [
    { type: 'view', onClick: () => { messageApi.info('点击：查看 (view)'); } },
    { type: 'edit', onClick: () => { messageApi.info('点击：修改 (edit)'); } },
    { type: 'permission', onClick: () => { messageApi.info('点击：权限 (permission)'); } },
    { type: 'authorisation', onClick: () => { messageApi.info('点击：授权 (authorisation)'); } },
    { type: 'session', onClick: () => { messageApi.info('点击：记录 (session)'); } },
    { type: 'reset', onClick: () => { messageApi.info('点击：重置 (reset)'); } },
    { type: 'setting', onClick: () => { messageApi.info('点击：设置 (setting)'); } },
    {
      type: 'custom',
      icon: <KeyOutlined />,
      tooltip: '密钥',
      mobileLabel: '重置密钥',
      onClick: () => { messageApi.info('点击：自定义操作 (custom)'); },
    },
    {
      type: 'delete',
      confirm: {
        title: '确认执行删除操作？',
        content: '危险操作在移动端自动标红并支持二次确认弹窗。',
        okType: 'danger',
      },
      onClick: () => { messageApi.error('点击：删除 (delete)'); },
    },
  ];

  const currentPreset: RolePresetKey = !auth.isAuthenticated
    ? 'guest'
    : auth.roles.includes('admin')
      ? 'admin'
      : auth.roles.includes('editor')
        ? 'editor'
        : 'viewer';

  return (
    <div className="table-showcase-page">
      {contextHolder}
      <PageHeader
        title="SearchBar、RemoteTable 与 TableActions"
        subtitle="完整演示 Redux 驱动的查询列表：桌面端单行 LightFilter + 更多筛选浮层、移动端底部筛选抽屉、分页表格/移动卡片响应式切换及自适应操作列。"
        components={['SearchBar', 'SearchBar.Item', 'RemoteTable', 'TableActions']}
        extra={
          <Space size={8} wrap>
            <Text type="secondary">权限预设：</Text>
            <Segmented<RolePresetKey>
              size="small"
              value={currentPreset}
              onChange={(val) => applyRolePreset(val)}
              options={[
                { label: '管理员', value: 'admin' },
                { label: '编辑员', value: 'editor' },
                { label: '访客', value: 'viewer' },
              ]}
            />
          </Space>
        }
      />

      <Space orientation="vertical" size={16} style={{ width: '100%' }}>
        <DemoSection
          title="1. SearchBar + RemoteTable + TableActions 联合列表"
          description="输入姓名回车、选择部门/状态立即筛选；点击新增/删除按钮受 FeaturePoint 权限（user.create / user.delete）控制；缩小浏览器宽度 <768px 可体验移动端卡片与勾选条。"
          extra={
            <Space size={12} wrap>
              <Radio.Group
                size="small"
                optionType="button"
                value={selectionType}
                onChange={(e) => {
                  setSelectionType(e.target.value);
                  setSelectedRowKeys([]);
                }}
                options={[
                  { label: '多选 Checkbox', value: 'checkbox' },
                  { label: '单选 Radio', value: 'radio' },
                ]}
              />
              <Tag color="processing">已选 {selectedRowKeys.length} 项</Tag>
            </Space>
          }
        >
          <SearchBar
            modelName="users"
            showAddMenu
            addMenuCode="user.create"
            onClickAdd={() => messageApi.success('点击了新增用户按钮')}
            showDeleteMenu
            deleteMenuCode="user.delete"
            onClickDelete={() => {
              if (selectedRowKeys.length === 0) {
                messageApi.warning('请先在下方表格勾选至少一条记录');
                return;
              }
              messageApi.success(`模拟批量删除 ${selectedRowKeys.length} 条记录`);
              setSelectedRowKeys([]);
            }}
          >
            <SearchBar.Item label="姓名" name="name">
              <Input placeholder="姓名或账号" />
            </SearchBar.Item>
            <SearchBar.Item label="部门" name="departmentId">
              <RemoteSelect api="/api/departments" placeholder="全部部门" />
            </SearchBar.Item>
            <SearchBar.Item label="状态" name="status">
              <Select
                allowClear
                placeholder="全部状态"
                options={[
                  { label: '启用', value: 'active' },
                  { label: '停用', value: 'disabled' },
                ]}
              />
            </SearchBar.Item>
            <SearchBar.Item label="角色" name="role">
              <Select
                allowClear
                placeholder="全部角色"
                options={[
                  { label: '超级管理员', value: '超级管理员' },
                  { label: '运营编辑', value: '运营编辑' },
                  { label: '安全审计员', value: '安全审计员' },
                  { label: '只读访客', value: '只读访客' },
                ]}
              />
            </SearchBar.Item>
            <SearchBar.Item label="邮箱" name="email">
              <Input placeholder="输入邮箱关键字" />
            </SearchBar.Item>
          </SearchBar>

          <RemoteTable
            modelName="users"
            title="用户列表（共 24 条模拟数据，每页 6 条）"
            columns={columns}
            rowSelection={{
              type: selectionType,
              selectedRowKeys,
              onChange: (keys) => setSelectedRowKeys(keys),
            }}
            expandable={{
              expandedRowRender: (record: DemoUser) => (
                <Space size={16} wrap>
                  <Text>联系电话：{record.phone}</Text>
                  <Text>部门编号：{record.departmentId}</Text>
                  <Text>创建日期：{record.createdAt}</Text>
                </Space>
              ),
            }}
          >
            <Button
              size="small"
              icon={<ExportOutlined />}
              onClick={() => messageApi.info('触发自定义表格工具栏按钮：导出当前页')}
            >
              导出
            </Button>
          </RemoteTable>
        </DemoSection>

        <DemoSection
          title="2. SearchBar 响应式容器与模式模拟"
          description="SearchBar 按视口宽度（<600px）判定移动端底部筛选抽屉，按 ResizeObserver 监听容器宽度计算桌面端内联项与浮层折叠；桌面窄容器保持浮层形态，也可通过 mobileMode 显式预览移动端抽屉。"
          extra={
            <Radio.Group
              size="small"
              optionType="button"
              value={searchBarPreviewPreset}
              onChange={(e) => setSearchBarPreviewPreset(e.target.value)}
              options={[
                { label: '桌面宽屏 (100%)', value: 'wide' },
                { label: '中屏浮层 (700px)', value: 'medium' },
                { label: '桌面窄面板 (460px)', value: 'narrowDesktop' },
                { label: '移动端抽屉 (460px)', value: 'mobile' },
              ]}
            />
          }
        >
          <div
            className="table-showcase-page__resizable-box"
            style={{ width: searchBarContainerWidth, maxWidth: '100%' }}
          >
            <SearchBar
              modelName="searchDemo"
              mobileMode={searchBarMobileMode}
              showAddMenu
              addMenuName="新建条目"
              onClickAdd={() => messageApi.info('触发新建条目')}
            >
              <SearchBar.Item label="关键词" name="name">
                <Input placeholder="输入姓名搜索" />
              </SearchBar.Item>
              <SearchBar.Item label="部门" name="departmentId">
                <RemoteSelect api="/api/departments" placeholder="选择部门" />
              </SearchBar.Item>
              <SearchBar.Item label="状态" name="status">
                <Select
                  allowClear
                  placeholder="状态"
                  options={[
                    { label: '启用', value: 'active' },
                    { label: '停用', value: 'disabled' },
                  ]}
                />
              </SearchBar.Item>
              <SearchBar.Item label="邮箱" name="email">
                <Input placeholder="邮箱过滤" />
              </SearchBar.Item>
            </SearchBar>
          </div>
        </DemoSection>

        <DemoSection
          title="3. TableActions 全部预设与移动端 Priority+ 自适应折叠"
          description="涵盖全部 8 个预设操作 + custom 自定义操作；下方同时展示桌面图标栏与强制移动端模式（拖动滑块改变容器宽度可观察按钮动态折叠进底部「更多」ActionSheet）。"
        >
          <Space orientation="vertical" size={16} style={{ width: '100%' }}>
            <div className="table-showcase-page__actions-row">
              <Text strong>桌面端图标栏（mobileMode=&quot;desktop&quot;）：</Text>
              <TableActions actions={allPresetActions} mobileMode="desktop" />
            </div>

            <div className="table-showcase-page__actions-mobile-demo">
              <div className="table-showcase-page__slider-bar">
                <Text strong>移动端胶囊栏宽度模拟（{mobileActionsWidth}px）：</Text>
                <Slider
                  min={180}
                  max={560}
                  value={mobileActionsWidth}
                  onChange={setMobileActionsWidth}
                  style={{ width: 220 }}
                />
              </div>
              <div
                className="table-showcase-page__mobile-preview"
                style={{ width: mobileActionsWidth, maxWidth: '100%' }}
              >
                <TableActions
                  actions={allPresetActions}
                  mobileMode="mobile"
                  mobileSheetTitle="移动端全部操作面板"
                />
              </div>
            </div>
          </Space>
        </DemoSection>
      </Space>
    </div>
  );
};

export default TableShowcasePage;
