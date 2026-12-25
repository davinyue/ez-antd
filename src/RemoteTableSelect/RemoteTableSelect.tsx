import React from 'react';
import { Button, ConfigProvider as AntdConfigProvider, Modal } from 'antd';
import RemoteTable, { RemoteTableProp } from '../RemoteTable';
import compare from '../utils/compare';
import { v1 as uuidV1 } from '../utils/uuid';
import { joinClassNames, useEzAppFeedback, type EzAppFeedback } from '../theme';
import { useRemoteModalSelectStyle } from '../RemoteModalSelect/RemoteModalSelect.styles';

/**
 * 远程表格选择组件属性接口
 * 继承自 RemoteTableProp
 */
export interface RemoteTableSelectProp extends RemoteTableProp {
  /** 占位提示文本 */
  placeholder?: string;
  /** 最大可选数量，默认无限制 */
  limit?: number;
  /** 显示的属性名，如果 labelRender 被传入则该配置失效，默认 'name' */
  labelKey?: string;
  /**
   * 自定义标签渲染函数
   * @param item 数据项
   * @returns 显示文本
   */
  labelRender?: (item: any) => string;
  /** 是否显示排序按钮，默认 false */
  showSort?: boolean;
  /** 是否禁用，未设置时继承 Ant Design 表单禁用状态 */
  disabled?: boolean;
  /**
   * 选中值改变事件
   * @param value 选中的数据数组
   */
  onChange?: (any: any) => void;
  /** 当前选中值 */
  value?: any;
}

/** 内部表格选择组件属性（含样式作用域、Token 色板与反馈实例） */
interface RemoteTableSelectInnerProps extends RemoteTableSelectProp {
  /** 主题样式作用域类名 */
  styleHashId?: string;
  /** 动态主题反馈实例 */
  feedback: EzAppFeedback;
  /** 由当前主题 Token 派生的标签背景色列表 */
  optionColors: string[];
}

/**
 * 远程表格选择组件状态接口
 */
export interface RemoteTableSelectState {
  /** 是否显示选择表格模态框 */
  showTable: boolean;
  /** 临时选中的行主键数组（未确认） */
  selectedRowTempKeys: Array<any>;
  /** 已确认选中的行主键数组 */
  selectedRowKeys: Array<any>;
}

/**
 * 远程表格选择组件内部实现
 * 在模态框中显示远程表格，支持多选、排序、删除等功能
 * 选中的项以彩色标签形式显示
 */
class RemoteTableSelectInner extends React.Component<
  RemoteTableSelectInnerProps,
  RemoteTableSelectState
> {
  optionColorIndex: { [key: string]: number };
  keyMapRow: { [key: string]: any };

  static defaultProps = {
    primaryKey: 'id',
    needQueryParam: false,
    paramName: 'queryParam',
    dataStore: 'pageData',
    queryMethod: 'getPageInfo',
    scrollSub: 0,
    limit: Number.MAX_VALUE,
    labelKey: 'name',
    showSort: false,
  };

  constructor(props: RemoteTableSelectInnerProps) {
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
    this.handleUp = this.handleUp.bind(this);
    this.handleDown = this.handleDown.bind(this);
    this.handleDelete = this.handleDelete.bind(this);
    this.optionColorIndex = {};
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
    if (this.props.onChange instanceof Function) {
      this.props.onChange(selected);
    }
  }

  /** 获取由当前主题 Token 派生的选项背景色 */
  getOptionColor(optionId: string): string | undefined {
    const palette = this.props.optionColors;
    if (!palette || palette.length === 0) {
      return undefined;
    }
    let index = this.optionColorIndex[optionId];
    if (index === undefined) {
      index = Math.floor(Math.random() * palette.length);
      this.optionColorIndex[optionId] = index;
    }
    return palette[index % palette.length];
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
      selectedRowKeys: this.state.selectedRowTempKeys,
    });
    this.noticeSelectChange(this.state.selectedRowTempKeys);
    this.setState({
      showTable: false,
    });
  }

  handleUp(e: any) {
    if (this.props.disabled) {
      return;
    }
    const id = e.target.getAttribute('id');
    const selectedRowKeys = this.state.selectedRowKeys;
    for (let i = 0; i < selectedRowKeys.length; i++) {
      if (selectedRowKeys[i] === id) {
        const temp = selectedRowKeys[i];
        selectedRowKeys[i] = selectedRowKeys[i - 1];
        selectedRowKeys[i - 1] = temp;
        break;
      }
    }
    this.setState({
      selectedRowKeys: selectedRowKeys,
      selectedRowTempKeys: selectedRowKeys,
    });
    this.noticeSelectChange(selectedRowKeys);
  }

  handleDown(e: any) {
    if (this.props.disabled) {
      return;
    }
    const id = e.target.getAttribute('id');
    const selectedRowKeys = this.state.selectedRowKeys;
    for (let i = 0; i < selectedRowKeys.length; i++) {
      if (selectedRowKeys[i] === id) {
        const temp = selectedRowKeys[i];
        selectedRowKeys[i] = selectedRowKeys[i + 1];
        selectedRowKeys[i + 1] = temp;
        break;
      }
    }
    this.setState({
      selectedRowKeys: selectedRowKeys,
      selectedRowTempKeys: selectedRowKeys,
    });
    this.noticeSelectChange(selectedRowKeys);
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
    delete this.optionColorIndex[id];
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
    const selectedRowKeys: Array<string> = [];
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

  componentDidUpdate(prevProps: RemoteTableSelectInnerProps) {
    const value = this.props.value;
    if (!compare(prevProps.value, value)) {
      this.handleDefafultValue();
    }
  }

  render() {
    const selectedRowKeys = this.state.selectedRowKeys;
    const selectedRowTempKeys = this.state.selectedRowTempKeys;
    const { showSort, disabled, limit, styleHashId } = this.props;
    return (
      <div className={joinClassNames('davinyu_RemoteTableSelect_box', styleHashId)}>
        <div className="davinyu_RemoteTableSelect_wrap">
          {(!selectedRowKeys || selectedRowKeys.length === 0) && (
            <div className="davinyu_RemoteTableSelect_placeholder">{this.props.placeholder}</div>
          )}
          {selectedRowKeys.map((selectedRowKey, index) => {
            const item = this.keyMapRow[selectedRowKey];
            const id = item[this.props.primaryKey!];
            const color = this.getOptionColor(id);
            let name = item[this.props.labelKey!];
            if (this.props.labelRender instanceof Function) {
              name = this.props.labelRender(item);
            }
            return (
              <div
                className="lochlan_RemoteTableSelect_option"
                key={uuidV1()}
                style={{ backgroundColor: color }}
              >
                <span className="lochlan_RemoteTableSelect_option_content">{name}</span>
                <span className="lochlan_RemoteTableSelect_option_action">
                  {index !== 0 && selectedRowKeys.length > 1 && showSort && !disabled && (
                    <span
                      onClick={this.handleUp}
                      id={id}
                      className="lochlan_RemoteTableSelect_option_action_item"
                    >
                      &#8593;
                    </span>
                  )}
                  {index !== selectedRowKeys.length - 1 &&
                    selectedRowKeys.length > 1 &&
                    showSort &&
                    !disabled && (
                      <span
                        onClick={this.handleDown}
                        id={id}
                        className="lochlan_RemoteTableSelect_option_action_item"
                      >
                        &#8595;
                      </span>
                    )}
                  {!disabled && (
                    <span
                      onClick={this.handleDelete}
                      id={id}
                      className="lochlan_RemoteTableSelect_option_action_item"
                    >
                      &times;
                    </span>
                  )}
                </span>
              </div>
            );
          })}
        </div>
        {!disabled && selectedRowKeys.length < this.props.limit! && (
          <div className="davinyu_RemoteTableSelect_add_menu">
            <Button
              disabled={disabled}
              type="primary"
              onClick={() => this.setState({ showTable: true })}
            >
              添加
            </Button>
          </div>
        )}
        <Modal
          title="添加选项"
          centered
          rootClassName={styleHashId || undefined}
          className="davinyu_RemoteTableSelect_add_modal"
          open={this.state.showTable}
          width="100%"
          style={{ height: '100%' }}
          cancelText="取消"
          okText="确定"
          okButtonProps={{ disabled }}
          onOk={this.handleSelectChangeOk}
          onCancel={() =>
            this.setState({ showTable: false, selectedRowTempKeys: selectedRowKeys })
          }
        >
          {this.props.children}
          <RemoteTable
            columns={this.props.columns}
            modelName={this.props.modelName}
            queryParam={this.props.queryParam}
            paramName={this.props.paramName}
            dataStore={this.props.dataStore}
            scrollSub={this.props.scrollSub}
            rowSelection={{
              fixed: true,
              preserveSelectedRowKeys: true,
              type: limit === 1 ? 'radio' : 'checkbox',
              selectedRowKeys: selectedRowTempKeys,
              getCheckboxProps: () => ({ disabled }),
              onChange: this.handleSelectionChange,
            }}
          />
        </Modal>
      </div>
    );
  }
}

/**
 * 远程表格选择组件入口，合并组件属性与 Ant Design 表单禁用状态并接入主题样式与反馈能力
 * @param props 远程表格选择组件属性
 * @returns 远程表格选择组件
 */
function RemoteTableSelect(props: RemoteTableSelectProp) {
  const { componentDisabled } = AntdConfigProvider.useConfig();
  const disabled = props.disabled ?? componentDisabled;
  const { hashId, token } = useRemoteModalSelectStyle();
  const feedback = useEzAppFeedback();
  const optionColors = [
    token.cyan6,
    token.blue6,
    token.geekblue6,
    token.purple6,
    token.magenta6,
    token.volcano6,
    token.gold6,
    token.green6,
    token.red6,
    token.lime6,
  ];

  return (
    <AntdConfigProvider componentDisabled={disabled}>
      <RemoteTableSelectInner
        {...props}
        disabled={disabled}
        styleHashId={hashId}
        feedback={feedback}
        optionColors={optionColors}
      />
    </AntdConfigProvider>
  );
}

export default RemoteTableSelect;
