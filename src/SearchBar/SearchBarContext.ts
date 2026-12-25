import React, { createContext, useContext, useEffect } from 'react';
import { DatePicker, Input, Select } from 'antd';
import RemoteSelect from '../RemoteSelect';
import RemoteCascader from '../RemoteCascader';

/** 筛选项控件类型 */
export type SearchItemControlKind = 'input' | 'select' | 'date' | 'range' | 'other';

/** 筛选项渲染区域 */
export type SearchItemZone = 'inline' | 'popover' | 'drawer';

/** 选项显示映射项 */
export interface SearchOptionItem {
  /** 展示文案 */
  label?: React.ReactNode;
  /** 选项值 */
  value?: any;
}

/** 已注册的搜索项元信息 */
export interface RegisteredSearchItem {
  /** 唯一标识 */
  id: string;
  /** 表单字段名 */
  name: string;
  /** 标签名称 */
  label: string;
  /** 控件分类 */
  controlKind: SearchItemControlKind;
  /** 是否来自 moreItem */
  isMoreItem: boolean;
  /** 桌面端内联预估宽度（px） */
  preferredWidth: number;
  /** 静态下拉选项 */
  staticOptions?: SearchOptionItem[];
  /** 日期格式 */
  dateFormat?: string;
}

/** SearchBar 内部上下文契约 */
export interface SearchBarContextValue {
  /** 是否处于移动端交互模式（默认由视口宽 < 600px 或 mobileMode 决定） */
  isNarrow: boolean;
  /** 注册搜索项 */
  registerItem: (item: RegisteredSearchItem) => void;
  /** 注销搜索项 */
  unregisterItem: (id: string) => void;
  /** 上报动态选项映射（如 RemoteSelect 加载完成后） */
  reportItemOptions: (name: string, options: SearchOptionItem[]) => void;
  /** 获取指定搜索项的渲染目标区域，未就绪时返回 null */
  getItemZone: (id: string) => SearchItemZone | null;
  /** 判断某字段是否为当前首个内联/快捷搜索文本项 */
  isPrimaryInput: (id: string) => boolean;
  /** 判断某字段当前是否存在生效值 */
  hasFieldValue: (name: string) => boolean;
  /** 浮层 DOM 宿主节点 */
  popoverHost: HTMLDivElement | null;
  /** 移动端抽屉 DOM 宿主节点 */
  drawerHost: HTMLDivElement | null;
  /** 触发提交当前表单值 */
  submitNow: () => void;
  /** 清空指定字段并立即查询 */
  clearFieldAndSearch: (name: string) => void;
}

/** 标识子节点是否位于 moreItem 区域 */
export const MoreItemScopeContext = createContext<boolean>(false);

/** SearchBar 主上下文 */
export const SearchBarContext = createContext<SearchBarContextValue | null>(null);

/** 单个搜索项向下传递选项上报回调的上下文 */
export const SearchItemLabelContext = createContext<{
  reportOptions: (options: SearchOptionItem[]) => void;
} | null>(null);

/**
 * 递归提取 ReactNode 中的纯文本内容，用于将复杂选项 label 规范化为纯字符串。
 *
 * @param node React 节点
 * @returns 提取的纯文本
 */
export function extractNodeText(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractNodeText).filter(Boolean).join('');
  }
  if (React.isValidElement(node)) {
    const element = node as React.ReactElement<Record<string, any>>;
    if (element.props && element.props.children !== undefined) {
      return extractNodeText(element.props.children);
    }
  }
  return '';
}

/**
 * 将选项列表规范化为纯字符串 label，避免 JSX/ReactNode 进入 compare() 递归对比。
 *
 * @param options 原始选项数组
 * @returns 规范化后的选项数组
 */
export function normalizeOptions(
  options?: SearchOptionItem[]
): Array<{ label: string; value: any }> | undefined {
  if (!Array.isArray(options) || options.length === 0) {
    return undefined;
  }
  return options.map(option => ({
    value: option.value,
    label: extractNodeText(option.label),
  }));
}

/**
 * 递归收集 Select.Option / Select.OptGroup 子元素中的静态选项映射。
 *
 * @param children Select 子节点
 * @returns 规范化后的选项数组
 */
function extractSelectChildrenOptions(
  children: React.ReactNode
): Array<{ label: string; value: any }> {
  const collected: Array<{ label: string; value: any }> = [];
  React.Children.forEach(children, child => {
    if (!React.isValidElement(child)) {
      return;
    }
    const childElement = child as React.ReactElement<Record<string, any>>;
    const childProps = childElement.props || {};
    if (childProps.value !== undefined) {
      const rawLabel =
        childProps.children !== undefined ? childProps.children : childProps.label;
      collected.push({
        value: childProps.value,
        label: extractNodeText(rawLabel),
      });
    } else if (childProps.children !== undefined) {
      collected.push(...extractSelectChildrenOptions(childProps.children));
    }
  });
  return collected;
}

/**
 * 选项上报辅助组件，用于 RemoteSelect 等异步选项组件向所属 SearchBar.Item 上报可读选项文案。
 *
 * @param props 组件属性
 * @returns 空节点
 */
export function SearchOptionReporter(props: { options: SearchOptionItem[] }) {
  const labelContext = useContext(SearchItemLabelContext);

  useEffect(() => {
    if (labelContext && props.options.length > 0) {
      const normalized = normalizeOptions(props.options);
      if (normalized && normalized.length > 0) {
        labelContext.reportOptions(normalized);
      }
    }
  }, [labelContext, props.options]);

  return null;
}

/**
 * 判断字段值是否视为已填写的生效筛选条件。
 *
 * @param value 表单字段值
 * @returns 是否生效
 */
export function isActiveFilterValue(value: any): boolean {
  if (value === undefined || value === null) {
    return false;
  }
  if (typeof value === 'string') {
    return value.trim().length > 0;
  }
  if (Array.isArray(value)) {
    return value.some(item => item !== undefined && item !== null && item !== '');
  }
  return true;
}

/**
 * 尝试将单个表单项元素分类为标准控件类型，并提取展示辅助信息。
 *
 * @param child SearchBar.Item 的子节点
 * @param label 标签名
 * @param customStyle 自定义样式
 * @returns 控件元信息
 */
export function inspectSearchControl(
  child: React.ReactNode,
  label: string,
  customStyle?: React.CSSProperties
): {
  controlKind: SearchItemControlKind;
  preferredWidth: number;
  staticOptions?: SearchOptionItem[];
  dateFormat?: string;
} {
  const element = React.isValidElement(child)
    ? (child as React.ReactElement<Record<string, any>>)
    : null;
  const elementType = element?.type as any;
  const typeName = typeof elementType === 'string'
    ? elementType
    : (elementType?.displayName || elementType?.name || '');

  let controlKind: SearchItemControlKind = 'other';
  let staticOptions: SearchOptionItem[] | undefined;
  let dateFormat: string | undefined;

  if (
    elementType === Input ||
    elementType === Input.Search ||
    typeName === 'Input' ||
    typeName === 'Search'
  ) {
    controlKind = 'input';
  } else if (elementType === DatePicker.RangePicker || typeName.includes('RangePicker')) {
    controlKind = 'range';
    dateFormat = typeof element?.props?.format === 'string' ? element.props.format : 'YYYY-MM-DD';
  } else if (elementType === DatePicker || typeName.includes('DatePicker')) {
    controlKind = 'date';
    dateFormat = typeof element?.props?.format === 'string' ? element.props.format : 'YYYY-MM-DD';
  } else if (
    elementType === Select ||
    elementType === RemoteSelect ||
    elementType === RemoteCascader ||
    typeName.includes('Select') ||
    typeName.includes('Cascader')
  ) {
    controlKind = 'select';
    if (Array.isArray(element?.props?.options)) {
      staticOptions = normalizeOptions(element.props.options);
    } else if (element?.props?.children !== undefined) {
      const childOptions = extractSelectChildrenOptions(element.props.children);
      if (childOptions.length > 0) {
        staticOptions = childOptions;
      }
    }
  }

  const labelBonus = Math.min(Math.max(label.length - 2, 0) * 12, 60);
  let preferredWidth = 192 + labelBonus;

  if (controlKind === 'range') {
    preferredWidth = 276 + labelBonus;
  } else if (controlKind === 'date') {
    preferredWidth = 204 + labelBonus;
  } else if (controlKind === 'select') {
    preferredWidth = 200 + labelBonus;
  } else if (controlKind === 'input') {
    preferredWidth = 186 + labelBonus;
  }

  const maxWidth = controlKind === 'range' ? 420 : 320;
  if (customStyle?.width && typeof customStyle.width === 'number') {
    preferredWidth = Math.min(Math.max(customStyle.width, 168), maxWidth);
  } else if (customStyle?.width && typeof customStyle.width === 'string') {
    const parsed = Number.parseInt(customStyle.width, 10);
    if (!Number.isNaN(parsed) && customStyle.width.endsWith('px')) {
      preferredWidth = Math.min(Math.max(parsed, 168), maxWidth);
    }
  }

  return {
    controlKind,
    preferredWidth,
    staticOptions,
    dateFormat,
  };
}

/**
 * 将单个值转换为可读文本。
 *
 * @param value 单项值
 * @param options 可选的选项映射
 * @param dateFormat 日期格式化字符串
 * @returns 可读文本
 */
function formatSingleValue(
  value: any,
  options?: SearchOptionItem[],
  dateFormat = 'YYYY-MM-DD'
): string {
  if (value === undefined || value === null || value === '') {
    return '';
  }
  if (typeof value === 'object' && typeof value.format === 'function') {
    return value.format(dateFormat);
  }
  if (options && options.length > 0) {
    const matched = options.find(option => option.value === value);
    if (matched && matched.label !== undefined && matched.label !== null && matched.label !== '') {
      if (typeof matched.label === 'string' || typeof matched.label === 'number') {
        return String(matched.label);
      }
    }
  }
  if (typeof value === 'object') {
    if (typeof value.name === 'string') {
      return value.name;
    }
    if (typeof value.label === 'string') {
      return value.label;
    }
  }
  return String(value);
}

/**
 * 将筛选项当前值格式化为用于 ActiveFilterBar 的可读文案。
 *
 * @param value 字段值
 * @param item 筛选项元信息
 * @param dynamicOptions 动态上报的选项列表
 * @returns 可读展示文本
 */
export function formatFilterChipValue(
  value: any,
  item: RegisteredSearchItem,
  dynamicOptions?: SearchOptionItem[]
): string {
  const options = dynamicOptions && dynamicOptions.length > 0
    ? dynamicOptions
    : item.staticOptions;
  const dateFormat = item.dateFormat || 'YYYY-MM-DD';

  if (Array.isArray(value)) {
    if (item.controlKind === 'range') {
      const start = formatSingleValue(value[0], options, dateFormat);
      const end = formatSingleValue(value[1], options, dateFormat);
      if (start && end) {
        return `${start} ~ ${end}`;
      }
      if (start) {
        return `${start} 起`;
      }
      if (end) {
        return `截至 ${end}`;
      }
      return '';
    }
    return value
      .map(entry => formatSingleValue(entry, options, dateFormat))
      .filter(Boolean)
      .join('、');
  }

  return formatSingleValue(value, options, dateFormat);
}
