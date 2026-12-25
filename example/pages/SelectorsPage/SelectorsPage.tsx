import React, { useState } from 'react';
import {
  Button,
  Col,
  Form,
  Input,
  Radio,
  Row,
  Select,
  Space,
  Switch,
  Tag,
  Typography,
  message,
} from 'antd';
import {
  DrawerRemoteTableSelect,
  RemoteModalSelect,
  RemoteTableSelect,
  SearchBar,
  type ColumnsType,
} from 'ez-react-antd';
import DemoSection from '../../components/DemoSection';
import PageHeader from '../../components/PageHeader';
import { DEMO_PRODUCTS, DEMO_USERS, type DemoProduct, type DemoUser } from '../../mock/datasets';
import './SelectorsPage.less';

const { Text } = Typography;

const userColumns: ColumnsType<DemoUser> = [
  { title: '姓名', dataIndex: 'name', width: 120 },
  { title: '账号', dataIndex: 'account', width: 120 },
  { title: '部门', dataIndex: 'department', width: 130 },
  { title: '角色', dataIndex: 'role', width: 130 },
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
];

const productColumns: ColumnsType<DemoProduct> = [
  { title: '编码', dataIndex: 'code', width: 100 },
  { title: '产品名称', dataIndex: 'name', width: 200 },
  { title: '分类', dataIndex: 'category', width: 120 },
  {
    title: '单价',
    dataIndex: 'price',
    width: 110,
    render: (price: number) => `¥ ${price}`,
  },
  { title: '库存', dataIndex: 'stock', width: 80 },
];

/**
 * 三类远程表格选择器示例页：
 * RemoteTableSelect / RemoteModalSelect / DrawerRemoteTableSelect
 */
const SelectorsPage: React.FC = () => {
  const [messageApi, contextHolder] = message.useMessage();

  const [tableSelectedUsers, setTableSelectedUsers] = useState<DemoUser[]>([
    DEMO_USERS[0],
    DEMO_USERS[1],
  ]);
  const [tableSelectDisabled, setTableSelectDisabled] = useState(false);

  const [modalSelectedProducts, setModalSelectedProducts] = useState<DemoProduct[]>([
    DEMO_PRODUCTS[0],
  ]);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<'multiple' | 'single'>('multiple');
  const [drawerReturnSource, setDrawerReturnSource] = useState(true);
  const [drawerSelected, setDrawerSelected] = useState<Array<DemoUser | string>>([DEMO_USERS[2]]);

  return (
    <div className="selectors-page">
      {contextHolder}
      <PageHeader
        title="远程表格选择器全家桶"
        subtitle="提供弹窗标签排序选择、轻量弹窗选择以及抽屉式带搜索栏远程表格选择三种交互形态，均支持单选/多选限制与表单禁用态继承。"
        components={['RemoteTableSelect', 'RemoteModalSelect', 'DrawerRemoteTableSelect']}
      />

      <Row gutter={[16, 16]}>
        <Col xs={24}>
          <DemoSection
            title="1. RemoteTableSelect（弹窗表格 + 彩色标签 + 上下排序）"
            description="已选数据以标签卡片直接呈现在表单内，支持 showSort 调整顺序、点击 × 删除、limit 限制上限，并可内嵌 SearchBar 作为弹窗搜索栏。"
            extra={
              <Switch
                size="small"
                checked={tableSelectDisabled}
                onChange={setTableSelectDisabled}
                checkedChildren="表单禁用态"
                unCheckedChildren="可编辑"
              />
            }
          >
            <Form layout="vertical" disabled={tableSelectDisabled}>
              <Form.Item label="审批成员（最多选 5 人，支持上下排序）">
                <RemoteTableSelect
                  modelName="tableSelectUsers"
                  columns={userColumns}
                  placeholder="点击右侧添加按钮从远程表格选择成员"
                  limit={5}
                  showSort
                  value={tableSelectedUsers}
                  labelRender={(item: DemoUser) => `${item.name}（${item.department}）`}
                  onChange={(list: DemoUser[]) => {
                    setTableSelectedUsers(list);
                    messageApi.success(`当前已选 ${list.length} 位成员`);
                  }}
                >
                  <SearchBar modelName="tableSelectUsers">
                    <SearchBar.Item label="姓名" name="name">
                      <Input placeholder="搜索姓名或账号" />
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
                  </SearchBar>
                </RemoteTableSelect>
              </Form.Item>
            </Form>
            <Text type="secondary">
              当前排序顺序：
              {tableSelectedUsers.length > 0
                ? tableSelectedUsers.map((u) => u.name).join(' → ')
                : '暂无'}
            </Text>
          </DemoSection>
        </Col>

        <Col xs={24} lg={12}>
          <DemoSection
            title="2. RemoteModalSelect（轻量触发按钮 + 弹窗选择）"
            description="仅渲染“添加”触发按钮与全屏居中表格弹窗，选中结果由业务侧通过 onSubmit 自主展示，适合自定义展示区域的场景。"
          >
            <Space orientation="vertical" size={12} style={{ width: '100%' }}>
              <RemoteModalSelect
                limit={4}
                value={modalSelectedProducts}
                onSubmit={(selected: DemoProduct[]) => {
                  setModalSelectedProducts(selected);
                  messageApi.success(`已选择 ${selected.length} 款产品`);
                }}
                tableProp={{
                  modelName: 'modalSelectProducts',
                  columns: productColumns,
                }}
              >
                <SearchBar modelName="modalSelectProducts">
                  <SearchBar.Item label="产品名" name="name">
                    <Input placeholder="按名称或编码搜索" />
                  </SearchBar.Item>
                  <SearchBar.Item label="分类" name="category">
                    <Select
                      allowClear
                      placeholder="全部分类"
                      options={[
                        { label: '安全组件', value: '安全组件' },
                        { label: '研发效能', value: '研发效能' },
                        { label: '前端方案', value: '前端方案' },
                        { label: '基础设施', value: '基础设施' },
                      ]}
                    />
                  </SearchBar.Item>
                </SearchBar>
              </RemoteModalSelect>

              <div className="selectors-page__result-box">
                <Text strong>业务侧自主渲染已选产品（上限 4 项）：</Text>
                <div className="selectors-page__tag-list">
                  {modalSelectedProducts.length > 0 ? (
                    modalSelectedProducts.map((item) => (
                      <Tag
                        key={item.id}
                        color="processing"
                        closable
                        onClose={() =>
                          setModalSelectedProducts((prev) => prev.filter((p) => p.id !== item.id))
                        }
                      >
                        {item.code} · {item.name}（¥{item.price}）
                      </Tag>
                    ))
                  ) : (
                    <Text type="secondary">尚未选择产品</Text>
                  )}
                </div>
              </div>
            </Space>
          </DemoSection>
        </Col>

        <Col xs={24} lg={12}>
          <DemoSection
            title="3. DrawerRemoteTableSelect（抽屉式表格选择器）"
            description="内置 Drawer + SearchBar + RemoteTable，底部常驻“已选 N 项 / 清空 / 确认”工具栏；在移动端自动铺满宽度并切换为卡片勾选。"
          >
            <Space orientation="vertical" size={12} style={{ width: '100%' }}>
              <Space wrap>
                <Radio.Group
                  size="small"
                  optionType="button"
                  value={drawerMode}
                  onChange={(e) => {
                    setDrawerMode(e.target.value);
                    setDrawerSelected([]);
                  }}
                  options={[
                    { label: '多选（limit=5）', value: 'multiple' },
                    { label: '单选（limit=1）', value: 'single' },
                  ]}
                />
                <Switch
                  size="small"
                  checked={drawerReturnSource}
                  onChange={(checked) => {
                    setDrawerReturnSource(checked);
                    setDrawerSelected([]);
                  }}
                  checkedChildren="返回原始对象"
                  unCheckedChildren="仅返回主键 ID"
                />
              </Space>

              <Button type="primary" onClick={() => setDrawerOpen(true)}>
                打开抽屉选择成员
              </Button>

              <div className="selectors-page__result-box">
                <Text strong>当前选择结果：</Text>
                <div className="selectors-page__tag-list">
                  {drawerSelected.length > 0 ? (
                    drawerSelected.map((item) => {
                      const key = typeof item === 'string' ? item : item.id;
                      const label =
                        typeof item === 'string'
                          ? `ID: ${item}`
                          : `${item.name}（${item.account}）`;
                      return (
                        <Tag key={key} color="purple">
                          {label}
                        </Tag>
                      );
                    })
                  ) : (
                    <Text type="secondary">尚未选择</Text>
                  )}
                </div>
              </div>
            </Space>

            <DrawerRemoteTableSelect
              title={drawerMode === 'single' ? '单选负责人' : '批量选择协作成员'}
              open={drawerOpen}
              width={780}
              modelName="drawerSelectUsers"
              columns={userColumns}
              limit={drawerMode === 'single' ? 1 : 5}
              returnSourceData={drawerReturnSource}
              value={drawerSelected}
              onClose={() => setDrawerOpen(false)}
              onChange={(values: Array<DemoUser | string>) => {
                setDrawerSelected(values);
                messageApi.success(`抽屉确认选择 ${values.length} 项`);
              }}
            >
              <SearchBar.Item label="姓名" name="name">
                <Input placeholder="输入姓名筛选" />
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
            </DrawerRemoteTableSelect>
          </DemoSection>
        </Col>
      </Row>
    </div>
  );
};

export default SelectorsPage;
