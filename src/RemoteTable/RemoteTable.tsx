import React from 'react';
import {
  Table,
  Divider,
  Card,
  Pagination,
  Checkbox,
  Radio,
  Spin,
  type TableColumnsType,
  type TableProps,
} from 'antd';
import { useDispatch, useSelector } from 'react-redux';
import { Dispatch } from 'redux';
import { PayloadAction } from '../types';
import compare from '../utils/compare';
import Grid from '../Grid';
import { joinClassNames } from '../theme';
import { useRemoteTableStyle } from './RemoteTable.styles';

/**
 * 远程数据表格组件属性接口
 */
export interface RemoteTableProp {
  /** 是否需要查询参数才发起请求，默认 false */
  needQueryParam?: boolean;
  /** 行主键字段名，默认 'id' */
  primaryKey?: string;
  /** Redux 模块名称 */
  modelName: string;
  /** 查询参数对象 */
  queryParam?: { [key: string]: any };
  /** Redux action 中的查询方法名，默认 'getPageInfo' */
  queryMethod?: string,
  /** 查询参数在 Redux store 中的字段名，默认 'queryParam' */
  paramName?: string;
  /** 分页数据在 Redux store 中的字段名，默认 'pageData' */
  dataStore?: string;
  /** Redux dispatch 函数，由 connect HOC 注入 */
  dispatch?: Dispatch<PayloadAction>;
  /** 加载状态，由 connect HOC 注入 */
  loading?: boolean;
  /** 分页数据，由 connect HOC 注入 */
  pageData?: any;
  /** 子组件，通常是操作按钮 */
  children?: React.ReactNode | React.ReactNode[];
  /** 表格标题 */
  title?: string;
  /** 表格列配置 */
  columns: TableColumnsType<any>;
  /** 表格行选择配置 */
  rowSelection?: TableProps<any>['rowSelection'];
  /** 横向滚动条出现时减去的宽度，默认 0 */
  scrollSub?: number;
  /** 是否不显示 loading 状态，默认 false */
  notShowLoading?: boolean,
  /** 展开配置 */
  expandable?: TableProps<any>['expandable']
  /** 是否显示表头，默认 true */
  showHeader?: boolean
  /** 表格文案配置 */
  locale?: TableProps<any>['locale']
}

/**
 * 远程数据表格组件状态接口
 */
export interface RemoteTableState {
  /** 容器宽度 */
  clientWidth: number;
  /** 是否是移动端 */
  isMobile: boolean;
  /** 非受控模式下移动端选中的行主键集合 */
  innerSelectedRowKeys: React.Key[];
}

/**
 * 远程数据表格组件内部属性（含主题作用域与动态前缀）
 */
interface RemoteTableInternalProps extends RemoteTableProp {
  /** 主题样式作用域类名 */
  styleHashId?: string;
  /** Ant Design 动态类名前缀 */
  antPrefixCls?: string;
}

/**
 * 远程数据表格组件
 * 从远程 API 加载分页数据，支持响应式布局
 * 移动端显示为卡片列表，桌面端显示为表格
 * 与 Redux 集成，自动管理加载状态和分页数据
 *
 * @example
 * <RemoteTable
 *   modelName="user"
 *   columns={columns}
 *   queryParam={{ status: 'active' }}
 * />
 */
class RemoteTable extends React.Component<RemoteTableInternalProps, RemoteTableState> {
  ref: React.RefObject<HTMLDivElement | null>;
  resizeObserver: ResizeObserver | null = null;

  static defaultProps = {
    primaryKey: 'id',
    needQueryParam: false,
    paramName: 'queryParam',
    dataStore: 'pageData',
    queryMethod: 'getPageInfo',
    scrollSub: 0,
    notShowLoading: false,
    showHeader: true
  };

  constructor(props: RemoteTableInternalProps) {
    super(props);
    this.ref = React.createRef();
    this.loadingData = this.loadingData.bind(this);
    this.handleGridChange = this.handleGridChange.bind(this);
    this.handlePageChange = this.handlePageChange.bind(this);
    this.handleShowSizeChange = this.handleShowSizeChange.bind(this);
    this.getRowKey = this.getRowKey.bind(this);
    this.showTotal = this.showTotal.bind(this);
    this.handleMobileSelectAll = this.handleMobileSelectAll.bind(this);
    this.handleMobileCardClick = this.handleMobileCardClick.bind(this);
    this.handleMobileSelectRecord = this.handleMobileSelectRecord.bind(this);

    this.state = {
      clientWidth: 0,
      isMobile: false,
      innerSelectedRowKeys: [],
    };
  }

  handleGridChange(type: string) {
    const isMobile = type === 'xs' || type === 'sm';
    if (isMobile !== this.state.isMobile) {
      this.setState({ isMobile });
    }
  }

  componentDidMount() {
    this.loadingData();

    // 使用 ResizeObserver 监听容器尺寸变化
    const container = this.ref.current;
    if (container) {
      this.resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const width = entry.contentRect.width;
          if (width > 0 && width !== this.state.clientWidth) {
            this.setState({ clientWidth: width });
          }
        }
      });
      this.resizeObserver.observe(container);
    }
  }

  componentDidUpdate(prevProps: RemoteTableInternalProps) {
    const { queryParam, modelName } = this.props;
    if (
      !compare(prevProps.queryParam, queryParam) ||
      modelName !== prevProps.modelName
    ) {
      this.loadingData();
    }
  }

  componentWillUnmount() {
    // 清理 ResizeObserver
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
  }

  loadingData() {
    const { queryParam, needQueryParam, modelName, queryMethod, paramName, dataStore, dispatch } = this.props;
    if (needQueryParam && !queryParam) {
      return;
    }
    if (modelName && dispatch) {
      dispatch({
        type: `${modelName}/${queryMethod}`,
        payload: queryParam,
        queryParamName: paramName,
        dataStore: dataStore
      });
    }
  }

  handlePageChange(currentPage: number, pageSize: number) {
    const { pageData, modelName, queryMethod, paramName, dataStore, dispatch } = this.props;
    // 如果页码没变，什么都不做 (虽然Table组件应该已经处理了，但加一层保险)
    if (pageData && currentPage === pageData.currentPage) {
      return;
    }
    if (dispatch) {
      dispatch({
        type: `${modelName}/${queryMethod}`,
        payload: {
          currentPage: currentPage,
          pageSize: pageSize
        },
        queryParamName: paramName,
        dataStore: dataStore
      });
    }
  }

  handleShowSizeChange(currentPage: number, pageSize: number) {
    const { modelName, queryMethod, paramName, dataStore, dispatch } = this.props;
    if (dispatch) {
      dispatch({
        type: `${modelName}/${queryMethod}`,
        payload: {
          currentPage: currentPage,
          pageSize: pageSize,
        },
        queryParamName: paramName,
        dataStore: dataStore
      });
    }
  }

  getRowKey(record: any): React.Key {
    const { primaryKey } = this.props;
    return record[primaryKey!] as React.Key;
  }

  showTotal(total: number, range: [number, number]) {
    return `${range[0]}-${range[1]}/${total}`;
  }

  getColumnWidth(width: any): number {
    if (typeof width === 'number' && Number.isFinite(width)) {
      return width;
    }
    if (typeof width === 'string') {
      const trimmedWidth = width.trim();
      if (/^\d+(\.\d+)?(px)?$/.test(trimmedWidth)) {
        return parseFloat(trimmedWidth);
      }
    }
    return 0;
  }

  getColumnsWidth(columns: TableColumnsType<any>): number {
    return columns.reduce((total: number, column: any) => {
      if (column.children && column.children.length > 0) {
        return total + this.getColumnsWidth(column.children);
      }
      return total + this.getColumnWidth(column.width);
    }, 0);
  }

  getTableScroll() {
    const { columns, rowSelection, expandable, scrollSub } = this.props;
    const { clientWidth } = this.state;
    if (clientWidth === 0) {
      return undefined;
    }

    const extraWidth = (rowSelection ? 32 : 0) + (expandable ? 32 : 0);
    const columnsWidth = this.getColumnsWidth(columns) + extraWidth;
    const availableWidth = clientWidth - (scrollSub || 0);
    if (columnsWidth > availableWidth) {
      return { x: columnsWidth };
    }
    return undefined;
  }

  /**
   * 获取当前已选中的行主键列表（受控优先，未传时回退内部状态）
   */
  getSelectedRowKeys(): React.Key[] {
    const { rowSelection } = this.props;
    if (!rowSelection) {
      return [];
    }
    if (rowSelection.selectedRowKeys !== undefined) {
      return rowSelection.selectedRowKeys;
    }
    return this.state.innerSelectedRowKeys;
  }

  /**
   * 获取单行选择框属性（如 disabled）
   */
  getRecordCheckboxProps(record: any) {
    const { rowSelection } = this.props;
    return rowSelection?.getCheckboxProps ? rowSelection.getCheckboxProps(record) : {};
  }

  /**
   * 处理移动端单条记录的选中/取消选中
   */
  handleMobileSelectRecord(record: any, nativeEvent: Event) {
    const { rowSelection, pageData = {} } = this.props;
    if (!rowSelection) {
      return;
    }
    const checkboxProps = this.getRecordCheckboxProps(record);
    if (checkboxProps?.disabled) {
      return;
    }

    const rowKey = this.getRowKey(record);
    const currentKeys = this.getSelectedRowKeys();
    const isRadio = rowSelection.type === 'radio';
    const isCurrentlySelected = currentKeys.includes(rowKey);

    if (isRadio && isCurrentlySelected) {
      return;
    }

    const nextSelected = isRadio ? true : !isCurrentlySelected;
    let nextKeys: React.Key[];
    if (isRadio) {
      nextKeys = [rowKey];
    } else if (nextSelected) {
      nextKeys = [...currentKeys, rowKey];
    } else {
      nextKeys = currentKeys.filter((key) => key !== rowKey);
    }

    if (rowSelection.selectedRowKeys === undefined) {
      this.setState({ innerSelectedRowKeys: nextKeys });
    }

    const records: any[] = pageData.data || [];
    const nextKeySet = new Set(nextKeys);
    const selectedRows = records.filter((item) => nextKeySet.has(this.getRowKey(item)));

    rowSelection.onSelect?.(record, nextSelected, selectedRows, nativeEvent);
    rowSelection.onChange?.(nextKeys, selectedRows, { type: 'single' });
  }

  /**
   * 处理移动端整卡点击，过滤卡片内可交互子元素避免误触
   */
  handleMobileCardClick(record: any, event: React.MouseEvent<HTMLElement>) {
    const target = event.target as HTMLElement | null;
    const prefixCls = this.props.antPrefixCls || 'ant';
    if (
      target?.closest(
        `a, button, input, textarea, select, [role="button"], .card-actions, .remote-table-card__selector, .${prefixCls}-checkbox-wrapper, .${prefixCls}-radio-wrapper`
      )
    ) {
      return;
    }
    this.handleMobileSelectRecord(record, event.nativeEvent);
  }

  /**
   * 处理移动端当前页全选/取消全选
   */
  handleMobileSelectAll() {
    const { rowSelection, pageData = {} } = this.props;
    if (!rowSelection || rowSelection.type === 'radio') {
      return;
    }

    const records: any[] = pageData.data || [];
    const selectableRecords = records.filter(
      (record) => !this.getRecordCheckboxProps(record)?.disabled
    );
    if (selectableRecords.length === 0) {
      return;
    }

    const currentKeys = this.getSelectedRowKeys();
    const currentKeySet = new Set(currentKeys);
    const allSelected = selectableRecords.every((record) =>
      currentKeySet.has(this.getRowKey(record))
    );
    const nextSelected = !allSelected;

    const changeRows = selectableRecords.filter((record) => {
      const key = this.getRowKey(record);
      return nextSelected ? !currentKeySet.has(key) : currentKeySet.has(key);
    });

    const changeKeySet = new Set(changeRows.map((record) => this.getRowKey(record)));
    const nextKeys = nextSelected
      ? [...currentKeys, ...changeRows.map((record) => this.getRowKey(record))]
      : currentKeys.filter((key) => !changeKeySet.has(key));

    if (rowSelection.selectedRowKeys === undefined) {
      this.setState({ innerSelectedRowKeys: nextKeys });
    }

    const nextKeySet = new Set(nextKeys);
    const selectedRows = records.filter((item) => nextKeySet.has(this.getRowKey(item)));

    // eslint-disable-next-line @typescript-eslint/no-deprecated -- 向后兼容调用方传入的 rowSelection.onSelectAll 回调
    rowSelection.onSelectAll?.(nextSelected, selectedRows, changeRows);
    rowSelection.onChange?.(nextKeys, selectedRows, { type: 'all' });
  }

  /**
   * 渲染移动端顶部选择工具条
   */
  renderMobileSelectionBar(records: any[], selectedRowKeys: React.Key[]) {
    const { rowSelection } = this.props;
    if (!rowSelection || records.length === 0) {
      return null;
    }

    const isRadio = rowSelection.type === 'radio';
    const selectableRecords = records.filter(
      (record) => !this.getRecordCheckboxProps(record)?.disabled
    );
    const selectedKeySet = new Set(selectedRowKeys);
    const selectedOnPageCount = selectableRecords.filter((record) =>
      selectedKeySet.has(this.getRowKey(record))
    ).length;
    const allPageSelected =
      selectableRecords.length > 0 && selectedOnPageCount === selectableRecords.length;
    const somePageSelected =
      selectedOnPageCount > 0 && selectedOnPageCount < selectableRecords.length;

    return (
      <div className="remote-table-mobile-selection-bar">
        <div className="remote-table-mobile-selection-bar__left">
          {isRadio ? (
            <span className="remote-table-mobile-selection-bar__hint">点击卡片单选一项</span>
          ) : !rowSelection.hideSelectAll ? (
            <Checkbox
              checked={allPageSelected}
              indeterminate={somePageSelected}
              disabled={selectableRecords.length === 0}
              onChange={this.handleMobileSelectAll}
            >
              全选当页
            </Checkbox>
          ) : null}
        </div>
        <span className="remote-table-mobile-selection-bar__stats">
          本页 {records.length} 条 · 已选 <strong>{selectedRowKeys.length}</strong> 项
        </span>
      </div>
    );
  }

  /**
   * 判断列是否为移动端操作列，避免将未配置 dataIndex 的展示列误归入操作区
   */
  isMobileActionColumn(col: any): boolean {
    if (col.dataIndex === 'action' || col.key === 'action') {
      return true;
    }
    if (!col.dataIndex) {
      if (typeof col.title === 'string') {
        const normalizedTitle = col.title.trim();
        return normalizedTitle === '' || /^(操作|actions?)$/i.test(normalizedTitle);
      }
      return !col.title;
    }
    return false;
  }

  /**
   * 生成移动端列渲染的唯一 key，防止多列缺少 key/dataIndex 时出现重复 key 导致 React 节点残留
   */
  getMobileColumnKey(col: any, colIndex: number): string {
    if (col.key !== undefined && col.key !== null && col.key !== '') {
      return String(col.key);
    }
    if (col.dataIndex !== undefined && col.dataIndex !== null && col.dataIndex !== '') {
      const dataIndexKey = Array.isArray(col.dataIndex)
        ? col.dataIndex.join('.')
        : String(col.dataIndex);
      return `${dataIndexKey}-${colIndex}`;
    }
    return `col-${colIndex}`;
  }

  /**
   * 渲染移动端卡片
   */
  renderMobileCard(record: any, index: number, selectedKeySet: Set<React.Key>) {
    const { columns, rowSelection } = this.props;
    const rowKey = this.getRowKey(record);
    const isSelectable = Boolean(rowSelection);
    const isRadio = rowSelection?.type === 'radio';
    const checkboxProps = isSelectable ? this.getRecordCheckboxProps(record) : undefined;
    const isDisabled = Boolean(checkboxProps?.disabled);
    const isSelected = isSelectable && selectedKeySet.has(rowKey);

    const cardClassName = [
      'remote-table-card',
      isSelectable ? 'remote-table-card--selectable' : '',
      isSelected ? 'remote-table-card--selected' : '',
      isDisabled ? 'remote-table-card--disabled' : '',
    ]
      .filter(Boolean)
      .join(' ');

    const indexedColumns = columns.map((col: any, colIndex: number) => ({ col, colIndex }));
    const displayColumns = indexedColumns.filter(({ col }) => !this.isMobileActionColumn(col));
    const actionColumns = indexedColumns.filter(
      ({ col }) => this.isMobileActionColumn(col) && typeof col.render === 'function'
    );

    const cardContent = (
      <div className="remote-table-card__content">
        {displayColumns.map(({ col, colIndex }) => {
          // 获取显示值
          let value = col.dataIndex ? record[col.dataIndex] : undefined;
          if (col.render && typeof col.render === 'function') {
            value = col.render(value, record, index);
          }

          return (
            <div key={this.getMobileColumnKey(col, colIndex)} className="card-row">
              <span className="label">{col.title}:</span>
              <span className="value">{value}</span>
            </div>
          );
        })}

        {/* 操作按钮 */}
        {actionColumns.length > 0 && (
          <div className="card-actions" onClick={(e) => e.stopPropagation()}>
            {actionColumns.map(({ col, colIndex }) => (
              <div key={this.getMobileColumnKey(col, colIndex)} className="action-wrapper">
                {col.render(null, record, index)}
              </div>
            ))}
          </div>
        )}
      </div>
    );

    return (
      <Card
        key={rowKey}
        size="small"
        className={cardClassName}
        onClick={isSelectable ? (e) => this.handleMobileCardClick(record, e) : undefined}
      >
        {isSelectable ? (
          <div className="remote-table-card__selectable-body">
            <div
              className="remote-table-card__selector"
              onClick={(e) => e.stopPropagation()}
            >
              {isRadio ? (
                <Radio
                  name={checkboxProps?.name}
                  title={checkboxProps?.title}
                  className={checkboxProps?.className}
                  style={checkboxProps?.style}
                  checked={isSelected}
                  disabled={isDisabled}
                  onChange={(e) => this.handleMobileSelectRecord(record, e.nativeEvent)}
                />
              ) : (
                <Checkbox
                  {...checkboxProps}
                  checked={isSelected}
                  disabled={isDisabled}
                  onChange={(e) => this.handleMobileSelectRecord(record, e.nativeEvent)}
                />
              )}
            </div>
            {cardContent}
          </div>
        ) : (
          cardContent
        )}
      </Card>
    );
  }

  renderMobileEmpty() {
    const { locale } = this.props;
    const emptyText = locale?.emptyText || '暂无数据';
    const emptyTextContent = typeof emptyText === 'function' ? emptyText() : emptyText;
    return (
      <div className="remote-table-mobile-empty">
        {emptyTextContent}
      </div>
    );
  }

  render() {
    const {
      pageData = {},
      title,
      children,
      expandable,
      columns,
      rowSelection,
      notShowLoading,
      loading,
      showHeader,
      locale
    } = this.props;

    const { isMobile } = this.state;

    const pagination = {
      total: pageData.total || 0,
      current: pageData.currentPage || 1,
      pageSize: pageData.pageSize || 10,
    };

    const paginationConfig = {
      current: pagination.current,
      pageSize: pagination.pageSize,
      pageSizeOptions: ['16', '25', '32', '64', '128'],
      total: pagination.total,
      size: 'small' as const,
      showQuickJumper: false,
      hideOnSinglePage: true,
      showTotal: this.showTotal,
      onChange: this.handlePageChange,
      onShowSizeChange: this.handleShowSizeChange,
    };
    const tablePaginationConfig: TableProps<any>['pagination'] = {
      ...paginationConfig,
      placement: ['bottomEnd'],
    };

    const records: any[] = pageData.data || [];
    const selectedRowKeys = this.getSelectedRowKeys();
    const selectedKeySet = new Set(selectedRowKeys);
    const prefixCls = this.props.antPrefixCls || 'ant';

    return (
      <div ref={this.ref} className={joinClassNames('remote_table_box', this.props.styleHashId)}>
        <Grid onChange={this.handleGridChange} />
        {children && (
          <div className='romote_table_menu_box'>
            <div className='romote_table_title'>{title}</div>
            <div className='romote_table_menu'>
              {children}
              <Divider orientation='vertical' />
            </div>
          </div>
        )}

        {/* 移动端:卡片列表 */}
        {isMobile ? (
          <Spin spinning={!notShowLoading && Boolean(loading)}>
            <div className="remote-table-mobile">
              {this.renderMobileSelectionBar(records, selectedRowKeys)}
              {records.length > 0 ?
                records.map((record: any, index: number) =>
                  this.renderMobileCard(record, index, selectedKeySet)
                ) :
                this.renderMobileEmpty()}
              {/* 移动端分页 */}
              {pagination.total > 0 && (
                <div className="mobile-pagination">
                  <div className="pagination-info">
                    共 {pagination.total} 条
                  </div>
                  <Pagination
                    {...paginationConfig}
                    simple
                    showSizeChanger={false}
                    itemRender={(_page, type, originalElement) => {
                      if (type === 'prev') {
                        return <a className={`${prefixCls}-pagination-item-link`}>上一页</a>;
                      }
                      if (type === 'next') {
                        return <a className={`${prefixCls}-pagination-item-link`}>下一页</a>;
                      }
                      return originalElement;
                    }}
                  />
                </div>
              )}
            </div>
          </Spin>
        ) : (
          /* 桌面端:表格 */
          <Table
            expandable={expandable}
            columns={columns}
            dataSource={pageData.data || []}
            size='small'
            rowSelection={rowSelection}
            loading={!notShowLoading && loading}
            scroll={this.getTableScroll()}
            showHeader={showHeader}
            locale={locale}
            rowKey={this.getRowKey}
            pagination={tablePaginationConfig}
          />
        )}
      </div>
    );
  }
}

/**
 * 远程数据表格主题样式与 Redux 状态包装组件
 * @param props 远程数据表格属性
 * @returns 远程数据表格组件
 */
function RemoteTableWithStyle(props: RemoteTableProp) {
  const { hashId, antPrefixCls } = useRemoteTableStyle();
  const dataStore = props.dataStore || RemoteTable.defaultProps.dataStore;
  const storeLoading = useSelector((state: any) => state[props.modelName]?.loading);
  const storePageData = useSelector((state: any) => state[props.modelName]?.[dataStore]);
  const storeDispatch = useDispatch<Dispatch<PayloadAction>>();
  return (
    <RemoteTable
      {...props}
      loading={props.loading ?? storeLoading}
      pageData={props.pageData ?? storePageData}
      dispatch={props.dispatch ?? storeDispatch}
      styleHashId={hashId}
      antPrefixCls={antPrefixCls}
    />
  );
}

export default RemoteTableWithStyle;
