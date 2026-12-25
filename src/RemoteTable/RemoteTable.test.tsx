import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { legacy_createStore as createStore } from 'redux';
import type { TableProps } from 'antd';
import RemoteTable from './RemoteTable';

let tableProps: TableProps<any> | undefined;
let dividerProps: any;
let resizeCallback: ResizeObserverCallback;
let gridOnChange: ((type: string) => void) | undefined;

vi.mock('antd', async (importOriginal) => {
  const actual = await importOriginal<typeof import('antd')>();
  return {
    ...actual,
    Table: (props: TableProps<any>) => {
      tableProps = props;
      return <div data-testid="remote-table" />;
    },
    Divider: (props: any) => {
      dividerProps = props;
      return <div />;
    },
    Card: ({
      children,
      className,
      onClick,
    }: {
      children: React.ReactNode;
      className?: string;
      onClick?: React.MouseEventHandler<HTMLDivElement>;
    }) => (
      <div className={className} onClick={onClick}>
        {children}
      </div>
    ),
    Pagination: () => <div />,
    Checkbox: ({
      children,
      checked,
      indeterminate,
      disabled,
      onChange,
    }: {
      children?: React.ReactNode;
      checked?: boolean;
      indeterminate?: boolean;
      disabled?: boolean;
      onChange?: (e: any) => void;
    }) => (
      <label className="ant-checkbox-wrapper">
        <input
          type="checkbox"
          checked={Boolean(checked)}
          data-indeterminate={String(Boolean(indeterminate))}
          disabled={disabled}
          onChange={(e) => onChange?.({ target: e.target, nativeEvent: e.nativeEvent })}
        />
        {children}
      </label>
    ),
    Radio: ({
      children,
      checked,
      disabled,
      onChange,
    }: {
      children?: React.ReactNode;
      checked?: boolean;
      disabled?: boolean;
      onChange?: (e: any) => void;
    }) => (
      <label className="ant-radio-wrapper">
        <input
          type="radio"
          checked={Boolean(checked)}
          disabled={disabled}
          onChange={(e) => onChange?.({ target: e.target, nativeEvent: e.nativeEvent })}
        />
        {children}
      </label>
    ),
    Spin: ({
      spinning,
      children,
    }: {
      spinning?: boolean;
      children?: React.ReactNode;
    }) => (
      <div data-testid="remote-table-spin" data-spinning={String(Boolean(spinning))}>
        {children}
      </div>
    ),
  };
});

vi.mock('../Grid', () => ({
  default: ({ onChange }: { onChange?: (type: string) => void }) => {
    gridOnChange = onChange;
    return null;
  },
}));

function renderRemoteTable(
  columns: TableProps<any>['columns'],
  children?: React.ReactNode,
  props?: Partial<React.ComponentProps<typeof RemoteTable>>,
  storeData?: {
    loading?: boolean;
    records?: any[];
    total?: number;
  }
) {
  const records = storeData?.records ?? [{ id: 1, name: 'Alpha', status: '启用' }];
  const store = createStore((state = {
    demo: {
      loading: storeData?.loading ?? false,
      pageData: {
        data: records,
        currentPage: 1,
        pageSize: 10,
        total: storeData?.total ?? records.length,
      },
    },
  }) => state);

  return render(
    <Provider store={store}>
      <RemoteTable modelName="demo" columns={columns || []} {...props}>
        {children}
      </RemoteTable>
    </Provider>
  );
}

describe('RemoteTable', () => {
  beforeEach(() => {
    tableProps = undefined;
    dividerProps = undefined;
    gridOnChange = undefined;
    resizeCallback = undefined as unknown as ResizeObserverCallback;
    global.ResizeObserver = class {
      constructor(callback: ResizeObserverCallback) {
        resizeCallback = callback;
      }

      observe = vi.fn();
      disconnect = vi.fn();
      unobserve = vi.fn();
    } as unknown as typeof ResizeObserver;
  });

  it('does not enable horizontal scroll when columns fit container width', async () => {
    renderRemoteTable([
      { title: '名称', dataIndex: 'name', width: 120 },
      { title: '状态', dataIndex: 'status', width: 120 },
    ]);

    act(() => {
      resizeCallback([
        { contentRect: { width: 800 } } as ResizeObserverEntry,
      ], {} as ResizeObserver);
    });

    await waitFor(() => {
      expect(tableProps?.scroll).toBeUndefined();
    });
  });

  it('keeps horizontal scroll when columns exceed container width', async () => {
    renderRemoteTable([
      { title: '名称', dataIndex: 'name', width: 500 },
      { title: '状态', dataIndex: 'status', width: 400 },
    ]);

    act(() => {
      resizeCallback([
        { contentRect: { width: 800 } } as ResizeObserverEntry,
      ], {} as ResizeObserver);
    });

    await waitFor(() => {
      expect(tableProps?.scroll).toEqual({ x: 900 });
    });
  });

  it('uses Ant Design 6 table pagination placement and divider orientation props', async () => {
    renderRemoteTable([
      { title: '名称', dataIndex: 'name', width: 120 },
    ], <button>新增</button>);

    act(() => {
      resizeCallback([
        { contentRect: { width: 800 } } as ResizeObserverEntry,
      ], {} as ResizeObserver);
    });

    await waitFor(() => {
      expect(tableProps?.pagination).toMatchObject({
        placement: ['bottomEnd'],
      });
      expect(tableProps?.pagination).not.toHaveProperty('position');
      expect(dividerProps?.orientation).toBe('vertical');
      expect(dividerProps).not.toHaveProperty('type');
    });
  });

  it('passes locale options to Ant Design table', async () => {
    renderRemoteTable([
      { title: '名称', dataIndex: 'name', width: 120 },
    ], undefined, {
      locale: {
        emptyText: '暂无机构用户',
      },
    });

    await waitFor(() => {
      expect(tableProps?.locale).toEqual({
        emptyText: '暂无机构用户',
      });
    });
  });

  it('supports mobile card checkbox selection, whole-card click, disabled state and select-all', () => {
    const onSelect = vi.fn();
    const onSelectAll = vi.fn();
    const onChange = vi.fn();
    const records = [
      { id: '1', name: '权限A', status: '启用' },
      { id: '2', name: '权限B', status: '启用' },
      { id: '3', name: '权限C', status: '禁用' },
    ];

    const { container } = renderRemoteTable(
      [
        { title: '名称', dataIndex: 'name', width: 120 },
        {
          title: '操作',
          dataIndex: 'action',
          render: () => <button type="button">查看</button>,
        },
      ],
      undefined,
      {
        rowSelection: {
          selectedRowKeys: ['prev-page-id', '1'],
          getCheckboxProps: (record) => ({ disabled: record.id === '3' }),
          onSelect,
          // eslint-disable-next-line @typescript-eslint/no-deprecated -- 兼容测试：验证移动端全选仍透传旧 rowSelection.onSelectAll 回调
          onSelectAll,
          onChange,
        },
      },
      { records }
    );

    act(() => {
      gridOnChange?.('xs');
    });

    const cards = container.querySelectorAll('.remote-table-card');
    expect(cards).toHaveLength(3);
    expect(cards[0]).toHaveClass('remote-table-card--selected');
    expect(cards[2]).toHaveClass('remote-table-card--disabled');

    // 半选态：当页可选项 2 条中已选 1 条
    const selectAllCheckbox = screen.getByLabelText('全选当页');
    expect(selectAllCheckbox).toHaveAttribute('data-indeterminate', 'true');
    expect(selectAllCheckbox).not.toBeChecked();

    // 点击卡片内部操作按钮不触发选中切换
    fireEvent.click(screen.getAllByRole('button', { name: '查看' })[1]);
    expect(onSelect).not.toHaveBeenCalled();

    // 点击整张卡片选中第 2 项
    fireEvent.click(cards[1]);
    expect(onSelect).toHaveBeenCalledWith(
      records[1],
      true,
      [records[0], records[1]],
      expect.any(Event)
    );
    expect(onChange).toHaveBeenCalledWith(
      ['prev-page-id', '1', '2'],
      [records[0], records[1]],
      { type: 'single' }
    );

    // 点击禁用卡片无效
    onSelect.mockClear();
    fireEvent.click(cards[2]);
    expect(onSelect).not.toHaveBeenCalled();

    // 点击全选当页，仅将未选且非禁用的第 2 项放入 changeRows，并保留跨页已选 key
    fireEvent.click(selectAllCheckbox);
    expect(onSelectAll).toHaveBeenCalledWith(
      true,
      [records[0], records[1]],
      [records[1]]
    );
    expect(onChange).toHaveBeenLastCalledWith(
      ['prev-page-id', '1', '2'],
      [records[0], records[1]],
      { type: 'all' }
    );
  });

  it('supports mobile radio selection and loading spin feedback', () => {
    const onSelect = vi.fn();
    const onChange = vi.fn();
    const records = [
      { id: '1', name: '角色A' },
      { id: '2', name: '角色B' },
    ];

    const { container } = renderRemoteTable(
      [{ title: '名称', dataIndex: 'name', width: 120 }],
      undefined,
      {
        rowSelection: {
          type: 'radio',
          selectedRowKeys: ['1'],
          onSelect,
          onChange,
        },
      },
      { records, loading: true }
    );

    act(() => {
      gridOnChange?.('sm');
    });

    expect(screen.getByTestId('remote-table-spin')).toHaveAttribute('data-spinning', 'true');
    expect(screen.queryByLabelText('全选当页')).not.toBeInTheDocument();

    const cards = container.querySelectorAll('.remote-table-card');
    // 重复点击已选单选项不取消
    fireEvent.click(cards[0]);
    expect(onSelect).not.toHaveBeenCalled();

    // 点击另一项切换选中
    fireEvent.click(cards[1]);
    expect(onSelect).toHaveBeenCalledWith(records[1], true, [records[1]], expect.any(Event));
    expect(onChange).toHaveBeenCalledWith(['2'], [records[1]], { type: 'single' });
  });

  it('renders display columns without dataIndex as card rows and does not duplicate DOM nodes across resize re-renders', () => {
    const records = [{ id: '1', name: '查询报文配置' }];
    const { container } = renderRemoteTable(
      [
        { title: '权限名称', dataIndex: 'name', width: 180 },
        {
          title: '授权状态',
          width: 100,
          render: () => <span>已授权</span>,
        },
        {
          title: '操作',
          width: 76,
          render: () => <button type="button">删除</button>,
        },
        {
          title: 'Actions',
          width: 76,
          render: () => <button type="button">详情</button>,
        },
      ],
      undefined,
      undefined,
      { records }
    );

    act(() => {
      gridOnChange?.('sm');
    });

    // 模拟拖动缩小浏览器窗口时连续触发多次 ResizeObserver 重渲染
    [740, 710, 680, 650, 630].forEach((width) => {
      act(() => {
        resizeCallback([{ contentRect: { width } } as ResizeObserverEntry], {} as ResizeObserver);
      });
    });

    // 「授权状态」应作为普通字段行展示且只出现 1 次，不会因重复 key 被复制到操作区
    expect(screen.getAllByText('已授权')).toHaveLength(1);
    expect(screen.getByText('授权状态:')).toBeInTheDocument();

    const actionWrappers = container.querySelectorAll('.card-actions .action-wrapper');
    expect(actionWrappers).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: '删除' })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: '详情' })).toHaveLength(1);
  });
});
