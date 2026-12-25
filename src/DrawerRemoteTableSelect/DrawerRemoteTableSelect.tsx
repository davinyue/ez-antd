import React from 'react';
import { Button, ConfigProvider as AntdConfigProvider } from 'antd';
import RemoteTable, { RemoteTableProp } from '../RemoteTable';
import compare from '../utils/compare';
import SearchBar from '../SearchBar';
import Drawer from '../Drawer';
import Grid from '../Grid';
import { joinClassNames, useEzAppFeedback, type EzAppFeedback } from '../theme';
import { useDrawerRemoteTableSelectStyle } from './DrawerRemoteTableSelect.styles';

/**
 * 抽屉式远程表格选择组件属性接口
 * 继承自 RemoteTableProp，添加了选择相关的配置
 */
export interface RemoteTableSelectProp extends RemoteTableProp {
  /** 最大可选数量，默认为 Number.MAX_VALUE（无限制） */
  limit?: number;
  /**
   * 选择变化回调函数
   * @param value 选中的值数组或原始数据数组（取决于 returnSourceData）
   */
  onChange?: (value: any) => void;
  /** 当前选中的值 */
  value?: any;
  /** 是否打开抽屉 */
  open?: boolean;
  /** 是否禁用，未设置时继承 Ant Design 表单禁用状态 */
  disabled?: boolean;
  /** 抽屉关闭时的回调函数 */
  onClose?: () => void;
  /** 抽屉宽度 */
  width?: number | string | undefined;
  /** 抽屉标题 */
  title?: string | undefined;
  /** 抽屉外层自定义类名 */
  rootClassName?: string;
  /**
   * 搜索按钮点击回调
   * @param formValue 表单值
   * @returns 处理后的查询参数
   */
  onSearch?: (formValue: any) => any;
  /** 确认时是否返回原始数据对象，false 则返回主键值 */
  returnSourceData?: boolean;
}

/** 内部抽屉选择组件属性（含样式作用域与反馈实例） */
interface DrawerRemoteTableSelectInnerProps extends RemoteTableSelectProp {
  /** 主题样式作用域类名 */
  styleHashId?: string;
  /** 动态主题反馈实例 */
  feedback: EzAppFeedback;
}

/**
 * 抽屉式远程表格选择组件状态接口
 */
export interface RemoteTableSelectState {
  /** 临时选中的行主键数组（未确认） */
  selectedRowTempKeys: Array<any>;
  /** 已确认选中的行主键数组 */
  selectedRowKeys: Array<any>;
  /** 是否处于移动端视口 */
  isMobile: boolean;
}

/**
 * 抽屉式远程表格选择组件内部实现
 * 在抽屉中展示可选择的远程数据表格，支持单选/多选、搜索、分页等功能
 */
class RemoteTableSelectInner extends React.Component<
  DrawerRemoteTableSelectInnerProps,
  RemoteTableSelectState
> {
  /** 主键到行数据的映射表，用于快速查找完整行数据 */
  keyMapRow: { [key: string]: any };

  /** 默认属性配置 */
  static defaultProps = {
    primaryKey: 'id',
    limit: Number.MAX_VALUE,
    open: false,
    onClose: () => {},
    returnSourceData: false,
  };

  constructor(props: DrawerRemoteTableSelectInnerProps) {
    super(props);
    const initialIsMobile =
      typeof window !== 'undefined' &&
      (window.innerWidth || document.documentElement.clientWidth || 0) < 768;
    this.state = {
      /** 临时变更 */
      selectedRowTempKeys: [],
      /** 确认变更 */
      selectedRowKeys: [],
      isMobile: initialIsMobile,
    };
    this.handleSelectChangeOk = this.handleSelectChangeOk.bind(this);
    this.handleSelectionChange = this.handleSelectionChange.bind(this);
    this.handleDrawerClose = this.handleDrawerClose.bind(this);
    this.handleClearTempSelection = this.handleClearTempSelection.bind(this);
    this.handleGridChange = this.handleGridChange.bind(this);
    this.keyMapRow = {};
  }

  /**
   * 监听断点变化，在移动端自动铺满抽屉宽度并隐藏顶部重复关闭按钮
   * @param type 视口断点类型
   */
  handleGridChange(type: string) {
    const isMobile = type === 'xs' || type === 'sm';
    if (isMobile !== this.state.isMobile) {
      this.setState({ isMobile });
    }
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

  /**
   * 清空当前抽屉内的临时勾选状态
   */
  handleClearTempSelection() {
    if (this.props.disabled) {
      return;
    }
    this.setState({ selectedRowTempKeys: [] });
  }

  /**
   * 关闭抽屉并还原未确认的临时勾选状态
   */
  handleDrawerClose() {
    this.setState({ selectedRowTempKeys: this.state.selectedRowKeys });
    this.props.onClose?.();
  }

  /**
   * 通知父组件选择项已变化
   * @param selectedRowKeys 选中的主键数组
   */
  noticeSelectChange(selectedRowKeys: Array<any>) {
    let selected: Array<any> = [];
    if (!this.props.returnSourceData) {
      selected = selectedRowKeys;
    } else {
      selectedRowKeys.forEach((selectedRowKey) => {
        selected.push(this.keyMapRow[selectedRowKey]);
      });
    }
    this.props.onChange?.(selected);
  }

  /**
   * 处理确认按钮点击事件
   * 验证选择数量并关闭抽屉
   */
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
    this.props.onClose?.();
  }

  /**
   * 处理默认值
   * 将 value 属性转换为内部状态；未传 value 时重置为空
   */
  handleDefafultValue() {
    let value = this.props.value;
    if (!value || value instanceof Function) {
      value = [];
    } else if (!(value instanceof Array)) {
      value = [value];
    }
    const selectedRowKeys: Array<any> = [];
    const keyMapRow: { [key: string]: any } = {};
    for (let i = 0; i < value.length; i++) {
      const item = value[i];
      if (item === null || item === undefined) {
        continue;
      }
      if (typeof item === 'object') {
        const primaryKey = item[this.props.primaryKey!];
        if (primaryKey !== undefined) {
          selectedRowKeys.push(primaryKey);
          keyMapRow[primaryKey] = item;
        }
      } else {
        selectedRowKeys.push(item);
      }
    }
    this.keyMapRow = keyMapRow;
    this.setState({
      selectedRowKeys,
      selectedRowTempKeys: selectedRowKeys,
    });
  }

  componentDidMount() {
    this.handleDefafultValue();
  }

  componentDidUpdate(prevProps: DrawerRemoteTableSelectInnerProps) {
    const value = this.props.value;
    const openedNow = !prevProps.open && Boolean(this.props.open);
    if (openedNow || !compare(prevProps.value, value)) {
      this.handleDefafultValue();
    }
  }

  render() {
    const { selectedRowTempKeys, isMobile } = this.state;
    const { disabled, limit, styleHashId, rootClassName } = this.props;
    const tableProps: Partial<DrawerRemoteTableSelectInnerProps> = { ...this.props };
    delete tableProps.children;
    delete tableProps.styleHashId;
    delete tableProps.feedback;
    delete tableProps.rootClassName;

    const drawerClassName = [
      'drawer-remote-table-select',
      isMobile ? 'drawer-remote-table-select--mobile' : '',
    ]
      .filter(Boolean)
      .join(' ');
    const mergedRootClassName = joinClassNames(styleHashId, rootClassName) || undefined;

    const selectedCount = selectedRowTempKeys.length;

    return (
      <>
        <Grid onChange={this.handleGridChange} />
        <Drawer
          rootClassName={mergedRootClassName}
          className={drawerClassName}
          title={this.props.title}
          destroyOnHidden
          open={this.props.open}
          onClose={this.handleDrawerClose}
          width={isMobile ? '100%' : this.props.width}
          footer={
            <div className="drawer-remote-table-select__footer">
              <div className="drawer-remote-table-select__footer-summary">
                <span>
                  已选{' '}
                  <strong className="drawer-remote-table-select__footer-count">
                    {selectedCount}
                  </strong>{' '}
                  项
                </span>
                {selectedCount > 0 && !disabled && (
                  <Button
                    type="link"
                    size="small"
                    className="drawer-remote-table-select__clear-btn"
                    onClick={this.handleClearTempSelection}
                  >
                    清空
                  </Button>
                )}
              </div>
              <div className="drawer-remote-table-select__footer-actions">
                <Button
                  type="primary"
                  disabled={disabled}
                  onClick={this.handleSelectChangeOk}
                >
                  {selectedCount > 0 ? `确认 (${selectedCount})` : '确认'}
                </Button>
              </div>
            </div>
          }
        >
          <div className="drawer-remote-table-select__body">
            <SearchBar
              modelName={this.props.modelName}
              paramName={this.props.paramName}
              queryMethod={this.props.queryMethod}
              disabled={disabled}
              onSearch={this.props.onSearch}
            >
              {this.props.children}
            </SearchBar>
            <RemoteTable
              {...(tableProps as RemoteTableProp)}
              rowSelection={{
                fixed: true,
                preserveSelectedRowKeys: true,
                type: limit === 1 ? 'radio' : 'checkbox',
                selectedRowKeys: selectedRowTempKeys,
                getCheckboxProps: () => ({ disabled }),
                onChange: this.handleSelectionChange,
              }}
            />
          </div>
        </Drawer>
      </>
    );
  }
}

/**
 * 抽屉式远程表格选择组件入口，合并组件属性与 Ant Design 表单禁用状态并接入主题样式与反馈能力
 * @param props 抽屉式远程表格选择组件属性
 * @returns 抽屉式远程表格选择组件
 */
function RemoteTableSelect(props: RemoteTableSelectProp) {
  const { componentDisabled } = AntdConfigProvider.useConfig();
  const disabled = props.disabled ?? componentDisabled;
  const { hashId } = useDrawerRemoteTableSelectStyle();
  const feedback = useEzAppFeedback();

  return (
    <AntdConfigProvider componentDisabled={disabled}>
      <RemoteTableSelectInner
        {...props}
        disabled={disabled}
        styleHashId={hashId}
        feedback={feedback}
      />
    </AntdConfigProvider>
  );
}

export default RemoteTableSelect;
