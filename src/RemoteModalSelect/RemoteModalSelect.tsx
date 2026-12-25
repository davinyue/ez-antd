import React from 'react';
import { Button, ConfigProvider as AntdConfigProvider, Modal } from 'antd';
import RemoteTable, { RemoteTableProp } from '../RemoteTable';
import compare from '../utils/compare';
import { joinClassNames, useEzAppFeedback, type EzAppFeedback } from '../theme';
import { useRemoteModalSelectStyle } from './RemoteModalSelect.styles';

export interface RemoteModalSelectProp {
  /** 行标识 */
  primaryKey?: string;
  limit?: number;
  /** 是否禁用，未设置时继承 Ant Design 表单禁用状态 */
  disabled?: boolean;
  /** 选中变更时 */
  onSubmit?: (value: Array<any>) => void;
  /** @deprecated use onSubmit instead */
  onSubment?: (value: Array<any>) => void;
  /** 选中值 */
  value?: any;
  /** 下级 */
  children?: any;
  /** 表格参数 */
  tableProp: RemoteTableProp;
}

/** 内部弹窗选择组件属性（含样式作用域与反馈 API） */
interface RemoteModalSelectInnerProps extends RemoteModalSelectProp {
  /** 主题样式作用域类名 */
  styleHashId?: string;
  /** 动态主题反馈实例 */
  feedback: EzAppFeedback;
}

interface RemoteModalSelectState {
  /** 临时选中key */
  selectedRowTempKeys: Array<any>;
  /** 确认选中key */
  selectedRowKeys: Array<any>;
  /** 是否展示表 */
  showTable: boolean;
}

class RemoteModalSelectInner extends React.Component<
  RemoteModalSelectInnerProps,
  RemoteModalSelectState
> {
  static defaultProps = {
    primaryKey: 'id',
    limit: Number.MAX_VALUE,
    queryParam: {},
    paramName: 'queryParam',
    dataStore: 'pageData',
  };

  /** 选项key和原始数据映射 */
  keyMapRow: {
    [key: string]: any;
  };

  constructor(props: RemoteModalSelectInnerProps) {
    super(props);
    this.state = {
      showTable: false,
      /** 临时变更 */
      selectedRowTempKeys: [],
      /** 确认变更 */
      selectedRowKeys: [],
    };
    this.handleSelectChangeOk = this.handleSelectChangeOk.bind(this);
    this.handleSelectionChange = this.handleSelectionChange.bind(this);
    this.handleDelete = this.handleDelete.bind(this);
    this.keyMapRow = {};
  }

  /**
   * 处理表格行选择变化（配合 preserveSelectedRowKeys 保留跨页选中项）
   * @param selectedRowKeys 当前已选中的主键数组
   * @param selectedRows 当前可获取到的已选行数据数组（跨页未访问项可能为 undefined）
   */
  handleSelectionChange(selectedRowKeys: React.Key[], selectedRows: any[]) {
    if (this.props.disabled) {
      return;
    }
    const primaryKey = this.props.primaryKey!;
    for (let i = 0; i < selectedRows.length; i++) {
      const row = selectedRows[i];
      if (row && row[primaryKey] !== undefined) {
        this.keyMapRow[row[primaryKey]] = row;
      }
    }
    if (this.props.limit === 1) {
      const nextKeys =
        selectedRowKeys.length > 0 ? [selectedRowKeys[selectedRowKeys.length - 1]] : [];
      this.setState({ selectedRowTempKeys: nextKeys });
      return;
    }
    this.setState({ selectedRowTempKeys: [...selectedRowKeys] });
  }

  /** 通知选择项改变 */
  noticeSelectChange(selectedRowKeys: Array<any>) {
    const selected: Array<any> = [];

    selectedRowKeys.forEach((selectedRowKey) => {
      selected.push(this.keyMapRow[selectedRowKey]);
    });
    if (this.props.onSubmit instanceof Function) {
      this.props.onSubmit(selected);
      // eslint-disable-next-line @typescript-eslint/no-deprecated -- 向后兼容历史拼写回调 onSubment
    } else if (this.props.onSubment instanceof Function) {
      // eslint-disable-next-line @typescript-eslint/no-deprecated -- 向后兼容历史拼写回调 onSubment
      this.props.onSubment(selected);
    }
  }

  handleSelectChangeOk() {
    if (this.props.disabled) {
      return;
    }
    if (this.state.selectedRowTempKeys.length > this.props.limit!) {
      this.props.feedback.message.error(`最多只能选择${this.props.limit}条`);
      return;
    }
    this.setState({
      selectedRowTempKeys: this.state.selectedRowTempKeys,
    });
    this.noticeSelectChange(this.state.selectedRowTempKeys);
    this.setState({
      showTable: false,
    });
  }

  handleDelete(e: any) {
    if (this.props.disabled) {
      return;
    }
    const id = e.target.getAttribute('id');
    const selectedRowKeys = this.state.selectedRowKeys;
    for (let i = 0; i < selectedRowKeys.length; i++) {
      if (selectedRowKeys[i] === id) {
        selectedRowKeys.splice(i, 1);
        break;
      }
    }
    delete this.keyMapRow[id];
    this.setState({
      selectedRowKeys: selectedRowKeys,
      selectedRowTempKeys: selectedRowKeys,
    });
    this.noticeSelectChange(selectedRowKeys);
  }

  /** 处理默认值 */
  handleDefafultValue() {
    let value = this.props.value;
    if (!value || value instanceof Function) {
      value = [];
    } else if (!(value instanceof Array)) {
      value = [value];
    }
    const selectedRowKeys: Array<any> = [];
    const keyMapRow: any = {};
    for (let i = 0; i < value.length; i++) {
      const item = value[i];
      if (!item) {
        continue;
      }
      const primaryKey = item[this.props.primaryKey!];
      selectedRowKeys.push(primaryKey);
      keyMapRow[primaryKey] = item;
    }
    this.keyMapRow = keyMapRow;
    this.setState({
      selectedRowKeys: selectedRowKeys,
      selectedRowTempKeys: selectedRowKeys,
    });
  }

  componentDidMount() {
    this.handleDefafultValue();
  }

  componentDidUpdate(prevProps: RemoteModalSelectInnerProps) {
    const value = this.props.value;
    if (!compare(prevProps.value, value)) {
      this.handleDefafultValue();
    }
  }

  render() {
    const selectedRowKeys = this.state.selectedRowKeys;
    const selectedRowTempKeys = this.state.selectedRowTempKeys;
    const { disabled, limit, styleHashId } = this.props;
    return (
      <>
        <div className={joinClassNames('davinyu_RemoteTableSelect_box', styleHashId)}>
          <Modal
            title="添加选项"
            centered
            cancelText="取消"
            destroyOnHidden
            okText="确定"
            rootClassName={styleHashId || undefined}
            className="davinyu_RemoteTableSelect_add_modal"
            open={this.state.showTable}
            width="100%"
            style={{ height: '100%' }}
            okButtonProps={{ disabled }}
            onOk={this.handleSelectChangeOk}
            onCancel={() =>
              this.setState({ showTable: false, selectedRowTempKeys: selectedRowKeys })
            }
          >
            {this.props.children}
            <RemoteTable
              {...{
                ...this.props.tableProp,
                rowSelection: {
                  fixed: true,
                  preserveSelectedRowKeys: true,
                  type: limit === 1 ? 'radio' : 'checkbox',
                  selectedRowKeys: selectedRowTempKeys,
                  getCheckboxProps: () => ({ disabled }),
                  onChange: this.handleSelectionChange,
                },
              }}
            />
          </Modal>
        </div>
        {!disabled && selectedRowKeys.length < this.props.limit! && (
          <Button
            disabled={disabled}
            type="primary"
            onClick={() => this.setState({ showTable: true })}
          >
            添加
          </Button>
        )}
      </>
    );
  }
}

/**
 * 远程弹窗选择组件入口，合并组件属性与 Ant Design 表单禁用状态并接入主题样式与反馈能力
 * @param props 远程弹窗选择组件属性
 * @returns 远程弹窗选择组件
 */
function RemoteModalSelect(props: RemoteModalSelectProp) {
  const { componentDisabled } = AntdConfigProvider.useConfig();
  const disabled = props.disabled ?? componentDisabled;
  const { hashId } = useRemoteModalSelectStyle();
  const feedback = useEzAppFeedback();

  return (
    <AntdConfigProvider componentDisabled={disabled}>
      <RemoteModalSelectInner
        {...props}
        disabled={disabled}
        styleHashId={hashId}
        feedback={feedback}
      />
    </AntdConfigProvider>
  );
}

export default RemoteModalSelect;
