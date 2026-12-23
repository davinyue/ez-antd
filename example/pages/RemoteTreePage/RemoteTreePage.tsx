import React, { useRef, useState } from 'react';
import {
  Button,
  Col,
  Descriptions,
  Input,
  Modal,
  Row,
  Space,
  Switch,
  Tag,
  Typography,
  message,
} from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { RemoteTree } from 'ez-react-antd';
import DemoSection from '../../components/DemoSection';
import PageHeader from '../../components/PageHeader';
import type { DemoTreeNode } from '../../mock/datasets';
import './RemoteTreePage.less';

const { Text } = Typography;

/**
 * RemoteTree 远程树形控件示例页
 */
const RemoteTreePage: React.FC = () => {
  const [messageApi, contextHolder] = message.useMessage();
  const refreshRef = useRef<(() => Promise<void>) | null>(null);

  const [queryParam, setQueryParam] = useState<{ keyword?: string } | null>(null);
  const [selectedNode, setSelectedNode] = useState<DemoTreeNode | null>(null);
  const [enablePermissionCodes, setEnablePermissionCodes] = useState(false);

  const [modalMode, setModalMode] = useState<'add' | 'edit' | null>(null);
  const [modalInput, setModalInput] = useState('');
  const [pendingAction, setPendingAction] = useState<{
    node: DemoTreeNode;
    callback: (nextNode: DemoTreeNode) => void;
  } | null>(null);

  const handleOpenAddModal = (
    parentNode: DemoTreeNode,
    callback: (sourceData: DemoTreeNode) => void
  ) => {
    setModalMode('add');
    setModalInput(`${parentNode.name}-新小组`);
    setPendingAction({ node: parentNode, callback });
  };

  const handleOpenEditModal = (
    node: DemoTreeNode,
    callback: (updatedNode: DemoTreeNode) => void
  ) => {
    setModalMode('edit');
    setModalInput(node.name);
    setPendingAction({ node, callback });
  };

  const handleModalOk = () => {
    const trimmed = modalInput.trim();
    if (!trimmed || !pendingAction) {
      messageApi.warning('节点名称不能为空');
      return;
    }

    if (modalMode === 'add') {
      const created: DemoTreeNode = {
        id: `org-custom-${Date.now()}`,
        parentId: pendingAction.node.id,
        name: trimmed,
        code: `NEW-${String(Date.now()).slice(-3)}`,
        manager: '演示负责人',
        memberCount: 5,
        isLeaf: true,
      };
      pendingAction.callback(created);
      messageApi.success(`已为「${pendingAction.node.name}」添加子节点「${trimmed}」`);
    } else if (modalMode === 'edit') {
      const updated: DemoTreeNode = {
        ...pendingAction.node,
        name: trimmed,
      };
      pendingAction.callback(updated);
      if (selectedNode?.id === updated.id) {
        setSelectedNode(updated);
      }
      messageApi.success(`节点已重命名为「${trimmed}」`);
    }

    setModalMode(null);
    setPendingAction(null);
  };

  return (
    <div className="remote-tree-page">
      {contextHolder}
      <PageHeader
        title="RemoteTree 远程树形控件"
        subtitle="支持异步懒加载下级节点、关键字搜索、外部刷新（onReady）、节点增删改回调以及与 FeaturePoint 联动的按钮权限控制。"
        components={['RemoteTree', 'FeaturePoint']}
      />

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={14}>
          <DemoSection
            title="异步组织架构树"
            description="点击展开箭头懒加载下级部门；悬停节点可使用添加子级、编辑、删除图标操作。"
            extra={
              <Space size={8} wrap>
                <Switch
                  size="small"
                  checked={enablePermissionCodes}
                  onChange={setEnablePermissionCodes}
                  checkedChildren="开启权限编码校验"
                  unCheckedChildren="不限制按钮权限"
                />
                <Button
                  size="small"
                  icon={<ReloadOutlined />}
                  onClick={() => {
                    setQueryParam(null);
                    void refreshRef.current?.();
                    messageApi.info('已调用 onReady 暴露的 refresh() 刷新树数据');
                  }}
                >
                  刷新
                </Button>
              </Space>
            }
          >
            <RemoteTree
              api="/api/org-tree"
              queryParam={queryParam}
              showSearch
              showAddSon
              showEdit
              showDelete
              addSonMenuCode={enablePermissionCodes ? 'org.add' : undefined}
              editMenuCode={enablePermissionCodes ? 'org.edit' : undefined}
              deleteMenuCode={enablePermissionCodes ? 'org.delete' : undefined}
              returnSourceData
              onReady={(refresh) => {
                refreshRef.current = refresh;
              }}
              onSearch={(keyword: string) => {
                const trimmed = keyword?.trim();
                setQueryParam(trimmed ? { keyword: trimmed } : null);
              }}
              onSelect={(node: DemoTreeNode | null) => {
                setSelectedNode(node);
              }}
              onClickAddSon={(node: DemoTreeNode, cb) => handleOpenAddModal(node, cb)}
              onClickEdit={(node: DemoTreeNode, cb) => handleOpenEditModal(node, cb)}
              onClickDelete={(node: DemoTreeNode, cb) => {
                Modal.confirm({
                  title: `确认删除节点「${node.name}」？`,
                  content: '仅从当前前端树视图移除，点击“刷新”可重新加载模拟数据。',
                  okText: '删除',
                  okType: 'danger',
                  cancelText: '取消',
                  onOk: () => {
                    cb();
                    if (selectedNode?.id === node.id) {
                      setSelectedNode(null);
                    }
                    messageApi.success(`已移除节点「${node.name}」`);
                  },
                });
              }}
              titleRender={(node: DemoTreeNode) => (
                <Space size={6}>
                  <span>{node.name}</span>
                  <Tag color="default">{node.code}</Tag>
                </Space>
              )}
            />
          </DemoSection>
        </Col>

        <Col xs={24} lg={10}>
          <DemoSection
            title="选中节点详情（returnSourceData=true）"
            description="点击左侧树节点后，onSelect 返回完整原始业务对象。"
          >
            {selectedNode ? (
              <Descriptions
                bordered
                size="small"
                column={1}
                items={[
                  { key: 'id', label: '节点 ID', children: selectedNode.id },
                  { key: 'name', label: '组织名称', children: selectedNode.name },
                  {
                    key: 'code',
                    label: '组织编码',
                    children: <Tag color="processing">{selectedNode.code}</Tag>,
                  },
                  { key: 'manager', label: '负责人', children: selectedNode.manager },
                  { key: 'memberCount', label: '编制人数', children: `${selectedNode.memberCount} 人` },
                  {
                    key: 'isLeaf',
                    label: '叶子节点',
                    children: selectedNode.isLeaf ? '是' : '否（支持继续展开）',
                  },
                ]}
              />
            ) : (
              <div className="remote-tree-page__empty">
                <Text type="secondary">请点击左侧任意树节点查看详情</Text>
              </div>
            )}
          </DemoSection>
        </Col>
      </Row>

      <Modal
        open={modalMode !== null}
        title={modalMode === 'add' ? '添加子节点' : '编辑节点名称'}
        okText="确定"
        cancelText="取消"
        onOk={handleModalOk}
        onCancel={() => {
          setModalMode(null);
          setPendingAction(null);
        }}
      >
        <Input
          value={modalInput}
          onChange={(e) => setModalInput(e.target.value)}
          placeholder="请输入组织节点名称"
          onPressEnter={handleModalOk}
        />
      </Modal>
    </div>
  );
};

export default RemoteTreePage;
