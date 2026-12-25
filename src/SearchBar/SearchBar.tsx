/**
 * SearchBar 搜索栏组件
 *
 * 提供表格数据搜索功能的组件,支持:
 * - Plan 3 桌面/中屏（视口 >= 600px）LightFilter 单行筛选条 + 更多筛选浮层（按容器宽度自动折叠，桌面窄容器保持浮层）
 * - Plan 4 窄屏/移动端（视口 < 600px）紧凑快捷搜索条 + 底部筛选抽屉
 * - 已生效隐藏筛选条件 ActiveFilterBar 透明展示与一键清除
 * - 新增/删除操作按钮及 FeaturePoint 权限控制
 * - 与 Redux 的自动状态同步
 *
 * @example
 * ```tsx
 * <SearchBar modelName="user">
 *   <SearchBar.Item label="用户名" name="username">
 *     <Input placeholder="请输入用户名" />
 *   </SearchBar.Item>
 * </SearchBar>
 * ```
 */

import React, { CSSProperties, useContext, useEffect, useId, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Form, Button, Input, Tooltip, type ColProps, type FormInstance } from 'antd';
import { useDispatch, useSelector } from 'react-redux';
import {
  DeleteOutlined,
  FilterOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { Dispatch } from 'redux';
import { PayloadAction } from '../types';
import compare from '../utils/compare';
import { joinClassNames } from '../theme';
import {
  evaluateAccess,
  useConfig,
  type EzAntdConfig,
} from '../ConfigProvider';
import {
  buildFeaturePointDataAttrs,
  useFeaturePointInspect,
} from '../FeaturePointInspect';
import FeaturePoint from '../FeaturePoint';
import ActiveFilterBar, { ActiveFilterChip } from './ActiveFilterBar';
import FilterPopoverPanel from './FilterPopoverPanel';
import MobileFilterDrawer from './MobileFilterDrawer';
import {
  formatFilterChipValue,
  inspectSearchControl,
  isActiveFilterValue,
  MoreItemScopeContext,
  RegisteredSearchItem,
  SearchBarContext,
  SearchBarContextValue,
  SearchItemControlKind,
  SearchItemLabelContext,
  SearchItemZone,
  SearchOptionItem,
} from './SearchBarContext';
import { useSearchBarStyle } from './SearchBar.styles';

/** 桌面端与移动端交互模式切换的视口宽度阈值（px） */
const NARROW_BREAKPOINT = 600;
/** 移动端超窄屏操作按钮转紧凑图标的容器宽度阈值（px） */
const COMPACT_ACTION_BREAKPOINT = 420;

/**
 * 获取当前浏览器视口宽度（SSR 或无有效宽度时回退 1200px）
 *
 * @returns 视口宽度（px）
 */
function getViewportWidth(): number {
  if (typeof window === 'undefined') {
    return 1200;
  }
  if (window.innerWidth > 0) {
    return window.innerWidth;
  }
  const docWidth =
    typeof document !== 'undefined' ? document.documentElement?.clientWidth || 0 : 0;
  return docWidth > 0 ? docWidth : 1200;
}
/** 桌面端更多筛选浮层面板宽度（px） */
const POPOVER_PANEL_WIDTH = 300;
/** 桌面端内联项预算中为 [筛选] 按钮及左侧间距预留的宽度（px，含计数徽标） */
const FILTER_BUTTON_RESERVE = 104;
/** 桌面端允许扩展操作与搜索栏单行共存时，为左侧搜索区预留的最小宽度（px） */
const MIN_LEFT_BUDGET_FOR_INLINE_EXTRA = 260;
/** 桌面端各控件类型内联 Pill 的最小宽度映射（px，与 SearchBar.styles.ts 保持一致） */
const INLINE_PILL_MIN_WIDTH: Record<SearchItemControlKind, number> = {
  input: 148,
  select: 148,
  date: 168,
  range: 220,
  other: 148,
};

/**
 * SearchBar.Item 组件的属性接口
 */
export interface SearchBarItemProps {
  /** 表单项标签文本 */
  label: string;
  /** 表单项字段名,对应查询参数的 key */
  name: string;
  /** 表单项内容,通常是 Input、Select 等表单控件 */
  children?: React.ReactNode | React.ReactNode[];
  /** 表单项内容区域的布局配置 */
  wrapperCol?: ColProps;
  /** 自定义样式,可覆盖默认宽度等样式 */
  style?: CSSProperties;
}

/**
 * SearchBar.Item 搜索项组件
 *
 * 通过 SearchBarContext 向父级 SearchBar 注册元信息，并根据容器宽度自动归位到：
 * 桌面内联 Pill、桌面更多筛选浮层，或移动端快捷搜索/底部筛选抽屉。
 *
 * @param props 搜索项属性
 * @returns 搜索项节点
 */
function SearchBarItem(props: SearchBarItemProps) {
  const { label, name, children, wrapperCol, style } = props;
  const id = useId();
  const searchBar = useContext(SearchBarContext);
  const isMoreItem = useContext(MoreItemScopeContext);

  const inspected = inspectSearchControl(children, label, style);
  const registerItem = searchBar?.registerItem;
  const unregisterItem = searchBar?.unregisterItem;
  const reportItemOptions = searchBar?.reportItemOptions;

  useEffect(() => {
    if (!registerItem) {
      return;
    }
    registerItem({
      id,
      name,
      label,
      controlKind: inspected.controlKind,
      isMoreItem,
      preferredWidth: inspected.preferredWidth,
      staticOptions: inspected.staticOptions,
      dateFormat: inspected.dateFormat,
    });
  }, [
    registerItem,
    id,
    name,
    label,
    inspected.controlKind,
    isMoreItem,
    inspected.preferredWidth,
    inspected.staticOptions,
    inspected.dateFormat,
  ]);

  useEffect(() => {
    if (!unregisterItem) {
      return undefined;
    }
    return () => {
      unregisterItem(id);
    };
  }, [unregisterItem, id]);

  const labelContextValue = useMemo(() => {
    if (!reportItemOptions) {
      return null;
    }
    return {
      reportOptions: (options: SearchOptionItem[]) => {
        reportItemOptions(name, options);
      },
    };
  }, [reportItemOptions, name]);

  // 脱离 SearchBar 上下文独立使用时降级为标准 Form.Item
  if (!searchBar) {
    return (
      <div className='table_search_item' style={style}>
        <Form.Item
          label={label}
          name={name}
          style={{ width: '100%' }}
          wrapperCol={wrapperCol}
        >
          {children}
        </Form.Item>
      </div>
    );
  }

  const zone = searchBar.getItemZone(id);
  if (!zone) {
    return null;
  }

  const isNarrow = searchBar.isNarrow;
  const isPrimary = searchBar.isPrimaryInput(id);
  const active = searchBar.hasFieldValue(name);

  if (zone === 'inline') {
    let renderedChild = children;
    if (inspected.controlKind === 'input' && React.isValidElement(children)) {
      const childElement = children as React.ReactElement<Record<string, any>>;
      const childProps: Record<string, any> = childElement.props || {};
      const isSearchInput = childElement.type === Input.Search;
      const injectedProps: Record<string, any> = {
        placeholder:
          childProps.placeholder !== undefined
            ? childProps.placeholder
            : `${isNarrow && isPrimary ? '搜索' : '请输入'}${label}`,
        allowClear: childProps.allowClear !== undefined ? childProps.allowClear : true,
        onPressEnter: (e: React.KeyboardEvent<HTMLInputElement>) => {
          if (typeof childProps.onPressEnter === 'function') {
            childProps.onPressEnter(e);
          }
          e.preventDefault();
          if (!isSearchInput) {
            searchBar.submitNow();
          }
        },
        onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
          if (typeof childProps.onChange === 'function') {
            childProps.onChange(e);
          }
          if (
            e &&
            e.type === 'click' &&
            (e.target?.value === '' || e.target?.value === undefined)
          ) {
            searchBar.submitNow();
          }
        },
      };

      if (isNarrow && isPrimary) {
        injectedProps.prefix =
          childProps.prefix !== undefined ? (
            childProps.prefix
          ) : (
            <SearchOutlined className='ez-search-bar__quick-icon' />
          );
        if (childProps['aria-label'] === undefined) {
          injectedProps['aria-label'] = label;
        }
      }

      if (isSearchInput) {
        injectedProps.onSearch = (
          value: string,
          event?:
            | React.ChangeEvent<HTMLInputElement>
            | React.MouseEvent<HTMLElement>
            | React.KeyboardEvent<HTMLInputElement>,
          info?: { source?: 'clear' | 'input' }
        ) => {
          if (typeof childProps.onSearch === 'function') {
            childProps.onSearch(value, event, info);
          }
          if (info?.source !== 'clear') {
            searchBar.submitNow();
          }
        };
      }

      renderedChild = React.cloneElement(childElement, injectedProps);
    }

    if (isNarrow && isPrimary) {
      return (
        <SearchItemLabelContext.Provider value={labelContextValue}>
          <div className='ez-search-bar__quick-search'>
            <Form.Item
              name={name}
              className='ez-search-bar__quick-form-item'
              wrapperCol={wrapperCol}
            >
              {renderedChild}
            </Form.Item>
          </div>
        </SearchItemLabelContext.Provider>
      );
    }

    let pillStyle: CSSProperties = { width: `${inspected.preferredWidth}px` };
    if (style) {
      const restStyle = { ...style };
      delete restStyle.width;
      pillStyle = { ...restStyle, width: `${inspected.preferredWidth}px` };
    }

    return (
      <SearchItemLabelContext.Provider value={labelContextValue}>
        <div
          className={`ez-search-bar__pill ez-search-bar__pill--${inspected.controlKind}${active ? ' ez-search-bar__pill--active' : ''}`}
          style={pillStyle}
        >
          <span className='ez-search-bar__pill-label'>{label}：</span>
          <Form.Item
            name={name}
            className='ez-search-bar__inline-form-item'
            wrapperCol={wrapperCol}
          >
            {renderedChild}
          </Form.Item>
        </div>
      </SearchItemLabelContext.Provider>
    );
  }

  const targetHost = zone === 'popover' ? searchBar.popoverHost : searchBar.drawerHost;
  if (!targetHost) {
    return null;
  }

  return createPortal(
    <SearchItemLabelContext.Provider value={labelContextValue}>
      <div className='ez-search-bar__panel-item'>
        <Form.Item
          layout='vertical'
          label={label}
          name={name}
          style={{ width: '100%' }}
          wrapperCol={wrapperCol}
        >
          {children}
        </Form.Item>
      </div>
    </SearchItemLabelContext.Provider>,
    targetHost
  );
}

/**
 * SearchBar 扩展操作按钮语义配色类型
 */
export type SearchBarExtraActionTone =
  | 'default'
  | 'primary'
  | 'geekblue'
  | 'cyan'
  | 'danger';

/**
 * SearchBar 扩展操作按钮配置接口
 */
export interface SearchBarExtraAction {
  /** 操作项唯一标识 */
  key: string;
  /** 按钮显示文案 */
  label: React.ReactNode;
  /** 按钮图标 */
  icon?: React.ReactNode;
  /** 点击回调 */
  onClick?: () => void;
  /** 功能点权限编码（传入后自动按 ConfigProvider 权限规则校验，无权时隐藏） */
  featurePointCode?: string;
  /** 是否隐藏当前按钮 */
  hidden?: boolean;
  /** 是否禁用当前按钮（与 SearchBar.disabled 取并集） */
  disabled?: boolean;
  /** 是否处于加载态 */
  loading?: boolean;
  /** 悬停提示文案（仅桌面未换行态展示 Tooltip，避免移动端粘滞浮层） */
  tooltip?: React.ReactNode;
  /** 按钮语义配色风格，默认 'default' */
  tone?: SearchBarExtraActionTone;
  /** 是否危险样式（为 true 时等价于 tone='danger'） */
  danger?: boolean;
  /** 按钮自定义样式类名 */
  className?: string;
}

/**
 * SearchBar 组件的属性接口
 */
export interface SearchBarProps {
  /** Redux 模块名称,用于 dispatch action 和读取 state */
  modelName: string;
  /**
   * 更多搜索条件,点击筛选按钮后在浮层或抽屉中展示
   * @deprecated 即将废弃，请直接将所有 SearchBar.Item 按优先级写在 children 中，组件会根据容器宽度自动折叠到筛选浮层或移动端抽屉
   */
  moreItem?: React.ReactNode;
  /** 是否禁用所有按钮 */
  disabled?: boolean;
  /** 查询参数在 Redux store 中的字段名,默认为 'queryParam' */
  paramName?: string;
  /** 分页数据在 Redux store 中的字段名,默认为 'pageData' */
  dataStore?: string;
  /** 表单值变化时的回调函数 */
  onValuesChange?: (changedValues: any, allValues?: any) => void;
  /** 搜索前的数据处理函数,可用于转换或验证搜索参数 */
  onSearch?: (value: any) => any;
  /** Redux dispatch 函数,由 connect HOC 自动注入 */
  dispatch?: Dispatch<PayloadAction>;
  /** 查询参数对象,由 connect HOC 从 Redux store 中读取 */
  queryParam?: {
    [key: string]: any;
  };
  /** 是否显示"新增"按钮（主开关，为 true 时才渲染按钮） */
  showAddMenu?: boolean;
  /** 新增按钮权限编码（可选，有值时使用 FeaturePoint 进行权限验证） */
  addMenuCode?: string;
  /** 是否显示"删除"按钮（主开关，为 true 时才渲染按钮） */
  showDeleteMenu?: boolean;
  /** 删除按钮权限编码（可选，有值时使用 FeaturePoint 进行权限验证） */
  deleteMenuCode?: string;
  /** "新增"按钮的文本,默认为"新增" */
  addMenuName?: string;
  /** "新增"按钮自定义图标,未传时默认使用 PlusOutlined */
  addMenuIcon?: React.ReactNode;
  /** 是否显示"新增"按钮图标,默认为 true */
  showAddMenuIcon?: boolean;
  /** "删除"按钮的文本,默认为"删除" */
  deleteMenuName?: string;
  /** 搜索条件子组件,通常是 SearchBar.Item */
  children?: React.ReactNode | React.ReactNode[];
  /** 点击"新增"按钮时的回调函数 */
  onClickAdd?: () => void;
  /** 点击"删除"按钮时的回调函数 */
  onClickDelete?: () => void;
  /** Redux action 中的查询方法名,默认为 'getPageInfo' */
  queryMethod?: string;
  /** 扩展操作按钮列表（桌面宽屏融入右侧操作区，中窄屏及移动端自动落至同卡第二行） */
  extraActions?: SearchBarExtraAction[];
  /** 扩展辅助内容（如当前 Host 标签、状态徽章等；桌面端位于扩展按钮前，窄屏位于扩展按钮行上方） */
  extraContent?: React.ReactNode;
  /** 展示模式（auto 按视口宽度自适应、desktop 强制桌面端、mobile 强制移动端），默认 'auto' */
  mobileMode?: 'auto' | 'desktop' | 'mobile';
  /** 根容器自定义样式类名 */
  className?: string;
  /** 根容器自定义内联样式 */
  style?: CSSProperties;
}

/**
 * SearchBar 类组件内部扩展属性接口（供外层样式包装组件注入主题与权限上下文）
 */
interface SearchBarInternalProps extends SearchBarProps {
  /** 样式作用域类名，由外层样式包装组件自动注入 */
  styleHashId?: string;
  /** Ant Design 类名前缀，由外层样式包装组件自动注入 */
  antPrefixCls?: string;
  /** 全局权限配置上下文，由外层包装组件自动注入 */
  ezAntdConfig?: EzAntdConfig;
  /** 功能点巡检探针是否激活，由外层包装组件自动注入 */
  inspectActive?: boolean;
  /** 功能点巡检探针当前选中的编码，由外层包装组件自动注入 */
  inspectSelectedCode?: string | null;
}

/** SearchBar 内部布局计算结果 */
interface SearchBarLayout {
  /** 是否处于窄屏/移动端模式 */
  isNarrow: boolean;
  /** 各搜索项 id 到目标渲染区域的映射 */
  zones: Record<string, SearchItemZone>;
  /** 当前主快捷输入项 id */
  primaryInputId: string | null;
  /** 位于顶栏内联区域的搜索项 */
  inlineItems: RegisteredSearchItem[];
  /** 位于桌面端浮层面板的搜索项 */
  popoverItems: RegisteredSearchItem[];
  /** 位于移动端底部抽屉的搜索项 */
  drawerItems: RegisteredSearchItem[];
  /** 位于折叠区域（浮层或抽屉）的搜索项 */
  hiddenItems: RegisteredSearchItem[];
}

/** SearchBar 组件内部状态接口 */
interface SearchBarState {
  /** 根容器实时宽度（px） */
  containerWidth: number;
  /** 当前浏览器视口实时宽度（px） */
  viewportWidth: number;
  /** 右侧操作区实时宽度（px） */
  rightWidth: number;
  /** 已注册的搜索项列表（按声明顺序） */
  registeredItems: RegisteredSearchItem[];
  /** 各字段动态上报的下拉选项映射 */
  dynamicOptions: Record<string, SearchOptionItem[]>;
  /** 当前表单值快照 */
  formValues: Record<string, any>;
  /** 桌面端更多筛选浮层是否打开 */
  popoverOpen: boolean;
  /** 移动端底部筛选抽屉是否打开 */
  drawerOpen: boolean;
  /** 桌面端浮层顶部固定定位偏移量（px） */
  popoverTopOffset: number;
  /** 桌面端浮层左偏移量（px） */
  popoverLeftOffset: number;
  /** 桌面端浮层箭头相对偏移量（px） */
  popoverArrowOffset: number;
  /** 浮层 Portal 宿主 DOM 节点 */
  popoverHost: HTMLDivElement | null;
  /** 移动端抽屉 Portal 宿主 DOM 节点 */
  drawerHost: HTMLDivElement | null;
}

/**
 * SearchBar 搜索栏组件
 *
 * 提供表格数据搜索功能,集成了:
 * - 基于容器宽度的自适应双模式布局（Plan 3 桌面单行 LightFilter + Plan 4 移动紧凑条）
 * - 常驻挂载的筛选浮层与底部抽屉（避免异步控件切换显隐时卸载重请求）
 * - 已生效折叠条件 ActiveFilterBar 透明展示
 * - 新增/删除操作按钮与权限控制
 * - 与 Redux 的自动状态同步
 */
export class SearchBar extends React.Component<SearchBarInternalProps, SearchBarState> {
  /** 表单实例引用,用于获取/设置表单值 */
  formRef: React.RefObject<FormInstance | null>;
  /** 静态属性:搜索项子组件 */
  static Item: typeof SearchBarItem = SearchBarItem;
  /** 默认属性值 */
  static defaultProps: SearchBarInternalProps = {
    disabled: false,
    paramName: 'queryParam',
    dataStore: 'pageData',
    showAddMenu: false,
    showDeleteMenu: false,
    addMenuName: '新增',
    showAddMenuIcon: true,
    deleteMenuName: '删除',
    queryMethod: 'getPageInfo',
    modelName: '',
    mobileMode: 'auto',
  };

  private rootRef = React.createRef<HTMLDivElement>();
  private rightRef = React.createRef<HTMLDivElement>();
  private filterBtnRef = React.createRef<HTMLButtonElement>();
  private popoverPanelNode: HTMLDivElement | null = null;
  private drawerPanelNode: HTMLDivElement | null = null;
  private resizeObserver: ResizeObserver | null = null;

  constructor(props: SearchBarInternalProps) {
    super(props);
    this.handleSearch = this.handleSearch.bind(this);
    this.resetForm = this.resetForm.bind(this);
    this.setFormValues = this.setFormValues.bind(this);
    this.formRef = React.createRef<FormInstance>();

    const initialWidth = getViewportWidth();

    this.state = {
      containerWidth: initialWidth,
      viewportWidth: initialWidth,
      rightWidth: 0,
      registeredItems: [],
      dynamicOptions: {},
      formValues: props.queryParam ? { ...props.queryParam } : {},
      popoverOpen: false,
      drawerOpen: false,
      popoverTopOffset: 48,
      popoverLeftOffset: 8,
      popoverArrowOffset: 24,
      popoverHost: null,
      drawerHost: null,
    };
  }

  /**
   * 绑定桌面浮层外层 DOM 节点引用
   *
   * @param node 浮层外层 DOM 节点
   */
  private setPopoverPanelRef = (node: HTMLDivElement | null) => {
    this.popoverPanelNode = node;
  };

  /**
   * 绑定移动端抽屉外层 DOM 节点引用
   *
   * @param node 抽屉外层 DOM 节点
   */
  private setDrawerPanelRef = (node: HTMLDivElement | null) => {
    this.drawerPanelNode = node;
  };

  /**
   * 绑定桌面浮层 Portal 宿主节点
   *
   * @param node 浮层体部 DOM 节点
   */
  private setPopoverHostRef = (node: HTMLDivElement | null) => {
    if (this.state.popoverHost !== node) {
      this.setState({ popoverHost: node });
    }
  };

  /**
   * 绑定移动端抽屉 Portal 宿主节点
   *
   * @param node 抽屉体部 DOM 节点
   */
  private setDrawerHostRef = (node: HTMLDivElement | null) => {
    if (this.state.drawerHost !== node) {
      this.setState({ drawerHost: node });
    }
  };

  /**
   * 在关闭浮层或抽屉前失焦内部仍持有焦点的元素，避免触发 aria-hidden 焦点告警
   *
   * @param panelNode 即将隐藏的面板节点
   * @param restoreFocusToTrigger 是否将焦点返还给触发按钮
   */
  private blurActiveInPanel(panelNode: HTMLElement | null, restoreFocusToTrigger = false) {
    if (typeof document === 'undefined') {
      return;
    }
    const activeEl = document.activeElement as HTMLElement | null;
    if (activeEl && panelNode && panelNode.contains(activeEl)) {
      activeEl.blur();
      if (restoreFocusToTrigger) {
        this.filterBtnRef.current?.focus();
      }
    }
  }

  /**
   * 解析新增按钮图标展示配置，确保图标显隐与超窄屏紧凑模式判定一致
   *
   * @returns 图标节点及是否存在可渲染图标
   */
  private resolveAddIconConfig(): {
    resolvedAddIcon: React.ReactNode;
    hasRenderedAddIcon: boolean;
  } {
    const { addMenuIcon, showAddMenuIcon } = this.props;
    const shouldShowAddIcon = showAddMenuIcon !== false;
    const resolvedAddIcon = shouldShowAddIcon
      ? addMenuIcon !== undefined
        ? addMenuIcon
        : <PlusOutlined />
      : undefined;
    const hasRenderedAddIcon =
      resolvedAddIcon !== undefined && resolvedAddIcon !== null && resolvedAddIcon !== false;
    return { resolvedAddIcon, hasRenderedAddIcon };
  }

  /**
   * 过滤出当前可见且具备功能点权限的扩展操作项
   *
   * @returns 可见扩展操作按钮列表
   */
  private getVisibleExtraActions(): SearchBarExtraAction[] {
    const { extraActions, ezAntdConfig, inspectActive } = this.props;
    if (!Array.isArray(extraActions) || extraActions.length === 0) {
      return [];
    }
    const config = ezAntdConfig || {};
    return extraActions.filter(action => {
      if (!action || action.hidden) {
        return false;
      }
      if (action.featurePointCode && !inspectActive) {
        return evaluateAccess(
          { type: 'featurePoint', code: action.featurePointCode },
          config,
          { skipInspectRecord: true },
        ).allowed;
      }
      return true;
    });
  }

  /**
   * 估算扩展内容与扩展操作按钮在桌面端单行排布时的宽度（确定性估算，避免引发 ResizeObserver 震荡）
   *
   * @param visibleExtraActions 可见扩展操作列表
   * @param hasExtraContent 是否存在扩展辅助内容
   * @returns 预估扩展区宽度（px）
   */
  private estimateExtraWidth(
    visibleExtraActions: SearchBarExtraAction[],
    hasExtraContent: boolean
  ): number {
    if (!hasExtraContent && visibleExtraActions.length === 0) {
      return 0;
    }
    let width = 0;
    if (hasExtraContent) {
      width += 176;
    }
    visibleExtraActions.forEach((action, index) => {
      const textLen = typeof action.label === 'string' ? action.label.length : 4;
      const iconWidth = action.icon ? 20 : 0;
      width += Math.max(76, textLen * 14 + 28 + iconWidth);
      if (index > 0 || hasExtraContent) {
        width += 8;
      }
    });
    // 包含与内置主操作区之间的分隔线及左右间距
    return width + 18;
  }

  /**
   * 判断扩展内容与扩展操作按钮是否需要折行至同卡第二行
   * 仅基于容器宽度与确定性预估宽度判定，避免因修改 rightRef 子节点导致测量抖动
   *
   * @param isNarrow 是否处于移动端窄屏模式
   * @param visibleExtraActions 可见扩展操作列表
   * @param hasExtraContent 是否存在扩展辅助内容
   * @returns 是否折行至同卡第二行
   */
  private shouldStackExtraRow(
    isNarrow: boolean,
    visibleExtraActions: SearchBarExtraAction[],
    hasExtraContent: boolean
  ): boolean {
    if (!hasExtraContent && visibleExtraActions.length === 0) {
      return false;
    }
    if (isNarrow) {
      return true;
    }
    const baseRightWidth = this.estimateBaseRightWidth(false);
    const extraWidth = this.estimateExtraWidth(visibleExtraActions, hasExtraContent);
    const remainingLeft = this.state.containerWidth - 24 - baseRightWidth - extraWidth - 10;
    return remainingLeft < MIN_LEFT_BUDGET_FOR_INLINE_EXTRA;
  }

  /**
   * 估算内置右侧操作区（新增、删除、搜索、重置）的宽度
   *
   * @param isNarrow 是否处于窄屏模式
   * @returns 预估内置右侧宽度（px）
   */
  private estimateBaseRightWidth(isNarrow: boolean): number {
    const { showAddMenu, showDeleteMenu, addMenuName, deleteMenuName } = this.props;
    const { hasRenderedAddIcon } = this.resolveAddIconConfig();
    const hasSearchBtn = !isNarrow && this.state.registeredItems.length > 0;
    let width = isNarrow ? 0 : 32 + (hasSearchBtn ? 32 : 0);
    let buttonCount = isNarrow ? 0 : 1 + (hasSearchBtn ? 1 : 0);

    if (showAddMenu) {
      buttonCount += 1;
      const label = addMenuName || '新增';
      const compactAdd =
        isNarrow &&
        this.state.containerWidth < COMPACT_ACTION_BREAKPOINT &&
        label.length > 2 &&
        hasRenderedAddIcon;
      width += compactAdd ? 34 : Math.max(76, label.length * 14 + 44);
    }

    if (showDeleteMenu) {
      buttonCount += 1;
      const label = deleteMenuName || '删除';
      const compactDelete = isNarrow && this.state.containerWidth < COMPACT_ACTION_BREAKPOINT;
      width += compactDelete ? 34 : Math.max(76, label.length * 14 + 44);
    }

    if (buttonCount > 1) {
      width += (buttonCount - 1) * 8;
    }
    return width;
  }

  /**
   * 估算右侧操作区在未获得真实 DOM 宽度（如 jsdom）时的宽度
   *
   * @param isNarrow 是否处于窄屏模式
   * @returns 预估右侧宽度（px）
   */
  private estimateRightWidth(isNarrow: boolean): number {
    const baseWidth = this.estimateBaseRightWidth(isNarrow);
    const visibleExtraActions = this.getVisibleExtraActions();
    const hasExtraContent =
      this.props.extraContent !== undefined &&
      this.props.extraContent !== null &&
      this.props.extraContent !== false;
    if (this.shouldStackExtraRow(isNarrow, visibleExtraActions, hasExtraContent)) {
      return baseWidth;
    }
    return baseWidth + this.estimateExtraWidth(visibleExtraActions, hasExtraContent);
  }

  /**
   * 渲染单个扩展操作按钮
   *
   * @param action 扩展操作按钮配置
   * @param isNarrow 是否处于移动端窄屏模式
   * @returns 按钮节点
   */
  private renderExtraActionButton(action: SearchBarExtraAction, isNarrow: boolean): React.ReactNode {
    const tone: SearchBarExtraActionTone = action.danger ? 'danger' : action.tone || 'default';
    const inspectActive = Boolean(this.props.inspectActive);
    const config = this.props.ezAntdConfig || {};

    const fpDataAttrs = action.featurePointCode
      ? buildFeaturePointDataAttrs({
          code: action.featurePointCode,
          inspectActive,
          selectedCode: this.props.inspectSelectedCode,
          evaluation: inspectActive
            ? evaluateAccess(
                { type: 'featurePoint', code: action.featurePointCode },
                config,
                { skipInspectRecord: true },
              )
            : undefined,
          componentHint: 'SearchBar.extraAction',
        })
      : undefined;

    const button = (
      <Button
        key={action.key}
        className={joinClassNames(
          'ez-search-bar__btn-extra',
          `ez-search-bar__btn-extra--${tone}`,
          action.className
        )}
        icon={action.icon}
        loading={action.loading}
        disabled={Boolean(this.props.disabled || action.disabled)}
        onClick={action.onClick}
        {...fpDataAttrs}
      >
        {action.label}
      </Button>
    );

    const renderedNode = !isNarrow && action.tooltip ? (
      <Tooltip key={action.key} title={action.tooltip}>
        {button}
      </Tooltip>
    ) : (
      button
    );

    if (action.featurePointCode) {
      return (
        <FeaturePoint
          key={action.key}
          code={action.featurePointCode}
          componentHint="SearchBar.extraAction"
        >
          {renderedNode}
        </FeaturePoint>
      );
    }

    return renderedNode;
  }

  /**
   * 根据 mobileMode 与当前视口宽度判定是否进入移动端交互模式
   *
   * @param viewportWidth 视口宽度（px）
   * @param mobileMode 展示模式配置
   * @returns 是否处于移动端交互模式
   */
  private resolveIsNarrow(
    viewportWidth: number = this.state.viewportWidth,
    mobileMode: SearchBarProps['mobileMode'] = this.props.mobileMode
  ): boolean {
    if (mobileMode === 'mobile') {
      return true;
    }
    if (mobileMode === 'desktop') {
      return false;
    }
    return viewportWidth < NARROW_BREAKPOINT;
  }

  /**
   * 测量根容器、视口与右侧操作区宽度，同步更新响应式状态
   */
  private measureWidths = () => {
    const rootNode = this.rootRef.current;
    const rightNode = this.rightRef.current;

    const nextViewportWidth = Math.round(getViewportWidth());
    const rawContainerWidth =
      rootNode?.getBoundingClientRect().width || rootNode?.clientWidth || 0;
    const nextContainerWidth =
      rawContainerWidth > 0 ? Math.round(rawContainerWidth) : nextViewportWidth;

    const rawRightWidth =
      rightNode?.getBoundingClientRect().width || rightNode?.clientWidth || 0;
    const nextRightWidth = rawRightWidth > 0 ? Math.round(rawRightWidth) : 0;

    const wasNarrowBefore = this.resolveIsNarrow(this.state.viewportWidth);
    const willBeNarrowNext = this.resolveIsNarrow(nextViewportWidth);
    if (wasNarrowBefore !== willBeNarrowNext) {
      if (this.state.popoverOpen) {
        this.blurActiveInPanel(this.popoverPanelNode);
      }
      if (this.state.drawerOpen) {
        this.blurActiveInPanel(this.drawerPanelNode);
      }
    }

    this.setState(
      (prevState: SearchBarState) => {
        if (
          prevState.containerWidth === nextContainerWidth &&
          prevState.viewportWidth === nextViewportWidth &&
          prevState.rightWidth === nextRightWidth
        ) {
          return null;
        }
        const wasNarrow = this.resolveIsNarrow(prevState.viewportWidth);
        const willBeNarrow = this.resolveIsNarrow(nextViewportWidth);
        const modeChanged = wasNarrow !== willBeNarrow;
        return {
          containerWidth: nextContainerWidth,
          viewportWidth: nextViewportWidth,
          rightWidth: nextRightWidth,
          popoverOpen: modeChanged ? false : prevState.popoverOpen,
          drawerOpen: modeChanged ? false : prevState.drawerOpen,
        };
      },
      () => {
        if (this.state.popoverOpen) {
          this.updatePopoverPosition();
        }
      }
    );
  };

  /**
   * 计算桌面端更多筛选浮层相对视口固定定位的坐标及箭头偏移
   */
  private updatePopoverPosition = () => {
    const btnNode = this.filterBtnRef.current;
    if (!btnNode) {
      return;
    }

    const btnRect = btnNode.getBoundingClientRect();
    const viewportWidth =
      (typeof window !== 'undefined' && window.innerWidth) ||
      this.state.containerWidth ||
      1200;

    const topOffset = btnRect.bottom > 0 ? Math.round(btnRect.bottom + 6) : 48;
    const minLeft = 8;
    const maxLeft = Math.max(minLeft, viewportWidth - POPOVER_PANEL_WIDTH - 8);
    const leftOffset = Math.round(Math.min(Math.max(btnRect.left, minLeft), maxLeft));

    const rawArrow = btnRect.left + btnRect.width / 2 - leftOffset - 5;
    const arrowOffset = Math.round(
      Math.min(Math.max(rawArrow, 16), POPOVER_PANEL_WIDTH - 26)
    );

    this.setState((prevState: SearchBarState) => {
      if (
        prevState.popoverTopOffset === topOffset &&
        prevState.popoverLeftOffset === leftOffset &&
        prevState.popoverArrowOffset === arrowOffset
      ) {
        return null;
      }
      return {
        popoverTopOffset: topOffset,
        popoverLeftOffset: leftOffset,
        popoverArrowOffset: arrowOffset,
      };
    });
  };

  /**
   * 处理窗口尺寸变化，同步容器测量与浮层定位
   */
  private handleWindowResize = () => {
    this.measureWidths();
  };

  /**
   * 处理窗口滚动（捕获阶段），浮层展开时同步刷新固定定位坐标
   */
  private handleWindowScroll = () => {
    if (this.state.popoverOpen) {
      this.updatePopoverPosition();
    }
  };

  /**
   * 处理文档级鼠标按下事件，用于点击外部关闭桌面筛选浮层
   *
   * @param event 鼠标事件
   */
  private handleDocumentMouseDown = (event: MouseEvent) => {
    if (!this.state.popoverOpen) {
      return;
    }
    const target = event.target as HTMLElement | null;
    if (!target) {
      return;
    }
    if (
      this.popoverPanelNode?.contains(target) ||
      this.filterBtnRef.current?.contains(target) ||
      target.closest(`.${this.props.antPrefixCls || 'ant'}-select-dropdown`) ||
      target.closest(`.${this.props.antPrefixCls || 'ant'}-picker-dropdown`) ||
      target.closest(`.${this.props.antPrefixCls || 'ant'}-cascader-dropdown`)
    ) {
      return;
    }
    this.blurActiveInPanel(this.popoverPanelNode);
    this.setState({ popoverOpen: false });
  };

  /**
   * 处理文档级键盘事件，按下 Escape 时关闭已打开的浮层或抽屉
   *
   * @param event 键盘事件
   */
  private handleDocumentKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.defaultPrevented) {
      return;
    }
    if (!this.state.popoverOpen && !this.state.drawerOpen) {
      return;
    }
    if (typeof document !== 'undefined') {
      const prefixCls = this.props.antPrefixCls || 'ant';
      const openDropdown = document.querySelector(
        `.${prefixCls}-select-dropdown:not(.${prefixCls}-select-dropdown-hidden), .${prefixCls}-picker-dropdown:not(.${prefixCls}-picker-dropdown-hidden), .${prefixCls}-cascader-dropdown:not(.${prefixCls}-cascader-dropdown-hidden)`
      );
      if (openDropdown) {
        return;
      }
    }
    event.stopPropagation();
    if (this.state.popoverOpen) {
      this.blurActiveInPanel(this.popoverPanelNode, true);
    }
    if (this.state.drawerOpen) {
      this.blurActiveInPanel(this.drawerPanelNode);
    }
    this.setState({ popoverOpen: false, drawerOpen: false });
  };

  /**
   * 注册或更新 SearchBar.Item 元信息
   *
   * @param item 搜索项元信息
   */
  registerItem = (item: RegisteredSearchItem) => {
    this.setState((prevState: SearchBarState) => {
      const idx = prevState.registeredItems.findIndex(existing => existing.id === item.id);
      if (idx === -1) {
        return {
          registeredItems: [...prevState.registeredItems, item],
        };
      }
      const existing = prevState.registeredItems[idx];
      if (
        existing.name === item.name &&
        existing.label === item.label &&
        existing.controlKind === item.controlKind &&
        existing.isMoreItem === item.isMoreItem &&
        existing.preferredWidth === item.preferredWidth &&
        existing.dateFormat === item.dateFormat &&
        compare(existing.staticOptions, item.staticOptions)
      ) {
        return null;
      }
      const nextItems = [...prevState.registeredItems];
      nextItems[idx] = item;
      return {
        registeredItems: nextItems,
      };
    });
  };

  /**
   * 注销已卸载的 SearchBar.Item
   *
   * @param id 搜索项唯一标识
   */
  unregisterItem = (id: string) => {
    this.setState((prevState: SearchBarState) => {
      if (!prevState.registeredItems.some(item => item.id === id)) {
        return null;
      }
      return {
        registeredItems: prevState.registeredItems.filter(item => item.id !== id),
      };
    });
  };

  /**
   * 记录异步下拉组件上报的可读选项映射
   *
   * @param name 字段名
   * @param options 选项列表
   */
  reportItemOptions = (name: string, options: SearchOptionItem[]) => {
    this.setState((prevState: SearchBarState) => {
      if (compare(prevState.dynamicOptions[name], options)) {
        return null;
      }
      return {
        dynamicOptions: {
          ...prevState.dynamicOptions,
          [name]: options,
        },
      };
    });
  };

  /**
   * 计算当前容器宽度下各搜索项的布局分布
   *
   * @returns 布局计算结果
   */
  private computeLayout(): SearchBarLayout {
    const { containerWidth, viewportWidth, rightWidth, registeredItems } = this.state;
    const isNarrow = this.resolveIsNarrow(viewportWidth);
    const zones: Record<string, SearchItemZone> = {};
    const inlineItems: RegisteredSearchItem[] = [];
    const popoverItems: RegisteredSearchItem[] = [];
    const drawerItems: RegisteredSearchItem[] = [];
    let primaryInputId: string | null = null;

    if (isNarrow) {
      const primaryItem = registeredItems.find(
        item => !item.isMoreItem && item.controlKind === 'input'
      );
      primaryInputId = primaryItem ? primaryItem.id : null;
      registeredItems.forEach(item => {
        if (primaryInputId && item.id === primaryInputId) {
          zones[item.id] = 'inline';
          inlineItems.push(item);
        } else {
          zones[item.id] = 'drawer';
          drawerItems.push(item);
        }
      });
      return {
        isNarrow,
        zones,
        primaryInputId,
        inlineItems,
        popoverItems,
        drawerItems,
        hiddenItems: drawerItems,
      };
    }

    const regularItems = registeredItems.filter(item => !item.isMoreItem);
    const moreItems = registeredItems.filter(item => item.isMoreItem);
    const effectiveRightWidth = rightWidth > 0 ? rightWidth : this.estimateRightWidth(false);
    const leftBudget = containerWidth - 24 - effectiveRightWidth - 10;

    const hasMoreItems = moreItems.length > 0;
    const allRegularWidth = regularItems.reduce(
      (sum, item, idx) => sum + item.preferredWidth + (idx > 0 ? 8 : 0),
      0
    );
    const allMoreReserve = hasMoreItems ? FILTER_BUTTON_RESERVE : 0;

    let inlineCount = 0;
    if (regularItems.length > 0 && allRegularWidth + allMoreReserve <= leftBudget) {
      inlineCount = regularItems.length;
    } else if (regularItems.length > 0) {
      const available = leftBudget - FILTER_BUTTON_RESERVE;
      let used = 0;
      for (let i = 0; i < regularItems.length; i++) {
        const needed = regularItems[i].preferredWidth + (inlineCount > 0 ? 8 : 0);
        if (used + needed <= available) {
          used += needed;
          inlineCount += 1;
        } else {
          break;
        }
      }
      if (inlineCount === 0) {
        const firstMinWidth = INLINE_PILL_MIN_WIDTH[regularItems[0].controlKind];
        const needsFilterBtn = regularItems.length > 1 || hasMoreItems;
        const minRequired = firstMinWidth + (needsFilterBtn ? FILTER_BUTTON_RESERVE : 0);
        if (leftBudget >= minRequired) {
          inlineCount = 1;
        }
      }
    }

    regularItems.forEach((item, index) => {
      if (index < inlineCount) {
        zones[item.id] = 'inline';
        inlineItems.push(item);
        if (!primaryInputId && item.controlKind === 'input') {
          primaryInputId = item.id;
        }
      } else {
        zones[item.id] = 'popover';
        popoverItems.push(item);
      }
    });

    moreItems.forEach(item => {
      zones[item.id] = 'popover';
      popoverItems.push(item);
    });

    return {
      isNarrow,
      zones,
      primaryInputId,
      inlineItems,
      popoverItems,
      drawerItems,
      hiddenItems: popoverItems,
    };
  }

  /**
   * 设置表单值并同步内部表单值快照
   *
   * @param values 要设置的表单值对象
   */
  setFormValues(values: any) {
    this.formRef.current?.setFieldsValue(values);
    const baseValues = values && typeof values === 'object' ? { ...values } : {};
    const formFields = this.formRef.current ? this.formRef.current.getFieldsValue() : {};
    const syncedValues = { ...baseValues, ...formFields };
    this.setState((prevState: SearchBarState) =>
      compare(prevState.formValues, syncedValues) ? null : { formValues: syncedValues }
    );
  }

  /**
   * 使用 setFieldsValue 将指定字段置为 undefined，避免 resetFields() 导致受控子组件卸载重建
   *
   * @param fieldNames 待清空的字段名列表
   */
  private clearFieldValues(fieldNames: string[]) {
    if (fieldNames.length === 0) {
      return;
    }
    const cleared: Record<string, undefined> = {};
    fieldNames.forEach(name => {
      cleared[name] = undefined;
    });
    this.formRef.current?.setFieldsValue(cleared);
  }

  /**
   * 处理搜索提交
   *
   * @param values 表单提交的值
   */
  handleSearch(values: any) {
    if (this.props.disabled) {
      return;
    }
    let searchValues = values && typeof values === 'object' ? { ...values } : values;
    if (searchValues && typeof searchValues === 'object' && 'currentPage' in searchValues) {
      delete searchValues.currentPage;
    }
    if (this.state.popoverOpen) {
      this.blurActiveInPanel(this.popoverPanelNode);
      this.setState({ popoverOpen: false });
    }
    // 如果提供了 onSearch 回调,先进行数据转换（浅拷贝避免调用方原地 delete 污染状态）
    if (this.props.onSearch instanceof Function) {
      searchValues = this.props.onSearch(searchValues);
    }
    const { queryMethod, dispatch } = this.props;
    // 发起 Redux action,重置到第一页并应用搜索条件
    dispatch?.({
      type: `${this.props.modelName}/${queryMethod}`,
      payload: {
        currentPage: 1,
        ...searchValues,
      },
      queryParamName: this.props.paramName,
      dataStore: this.props.dataStore,
    });
  }

  /**
   * 立即提交当前表单值触发查询
   */
  submitNow = () => {
    if (this.props.disabled) {
      return;
    }
    const values = this.formRef.current
      ? this.formRef.current.getFieldsValue()
      : this.state.formValues;
    this.handleSearch(values);
  };

  /**
   * 重置表单到初始状态并同步状态快照
   */
  resetForm() {
    const registeredNames = this.state.registeredItems.map(item => item.name);
    const formKeys = this.formRef.current
      ? Object.keys(this.formRef.current.getFieldsValue() || {})
      : [];
    const allNames = Array.from(new Set([...registeredNames, ...formKeys]));
    this.clearFieldValues(allNames);
    const nextValues = this.formRef.current
      ? { ...this.formRef.current.getFieldsValue() }
      : {};
    allNames.forEach(name => {
      nextValues[name] = undefined;
    });
    this.setState((prevState: SearchBarState) =>
      compare(prevState.formValues, nextValues) ? null : { formValues: nextValues }
    );
  }

  /**
   * 重置全部筛选条件并立即查询
   */
  private handleResetAll = () => {
    if (this.props.disabled) {
      return;
    }
    this.resetForm();
    const nextValues = this.formRef.current ? this.formRef.current.getFieldsValue() : {};
    this.handleSearch(nextValues);
  };

  /**
   * 清空指定字段并立即触发查询
   *
   * @param name 字段名
   */
  clearFieldAndSearch = (name: string) => {
    if (this.props.disabled) {
      return;
    }
    this.formRef.current?.setFieldsValue({ [name]: undefined });
    const nextValues = this.formRef.current
      ? { ...this.formRef.current.getFieldsValue(), [name]: undefined }
      : { ...this.state.formValues, [name]: undefined };
    this.setState({ formValues: nextValues });
    this.handleSearch(nextValues);
  };

  /**
   * 清空所有已注册筛选字段并立即触发查询
   */
  private handleClearAllFilters = () => {
    if (this.props.disabled) {
      return;
    }
    const registeredNames = this.state.registeredItems.map(item => item.name);
    const formKeys = this.formRef.current
      ? Object.keys(this.formRef.current.getFieldsValue() || {})
      : [];
    const allNames = Array.from(new Set([...registeredNames, ...formKeys]));
    this.clearFieldValues(allNames);
    const nextValues = this.formRef.current
      ? { ...this.formRef.current.getFieldsValue() }
      : {};
    allNames.forEach(name => {
      nextValues[name] = undefined;
    });
    this.setState({ formValues: nextValues });
    this.handleSearch(nextValues);
  };

  /**
   * 处理表单值变更，同步快照并按控件与区域规则触发桌面内联非文本控件即时查询
   *
   * @param changedValues 本次变更的字段键值对
   * @param allValues 当前全部表单值
   */
  private handleFormValuesChange = (changedValues: any, allValues: any) => {
    const nextValues = allValues && typeof allValues === 'object' ? { ...allValues } : {};
    this.setState({ formValues: nextValues });

    if (this.props.onValuesChange) {
      this.props.onValuesChange(changedValues, allValues);
    }

    if (this.props.disabled || !changedValues || typeof changedValues !== 'object') {
      return;
    }

    const layout = this.computeLayout();
    const shouldAutoSubmit = Object.keys(changedValues).some(fieldName => {
      const matched = this.state.registeredItems.find(item => item.name === fieldName);
      if (!matched) {
        return false;
      }
      return (
        layout.zones[matched.id] === 'inline' &&
        (matched.controlKind === 'select' ||
          matched.controlKind === 'date' ||
          matched.controlKind === 'range')
      );
    });

    if (shouldAutoSubmit) {
      this.handleSearch(nextValues);
    }
  };

  /**
   * 切换桌面端更多筛选浮层显隐
   */
  private togglePopover = () => {
    if (this.props.disabled) {
      return;
    }
    if (this.state.popoverOpen) {
      this.blurActiveInPanel(this.popoverPanelNode, true);
    }
    this.setState(
      (prevState: SearchBarState) => ({ popoverOpen: !prevState.popoverOpen }),
      () => {
        if (this.state.popoverOpen) {
          this.updatePopoverPosition();
        }
      }
    );
  };

  /**
   * 关闭桌面端更多筛选浮层
   */
  private closePopover = () => {
    this.blurActiveInPanel(this.popoverPanelNode, true);
    this.setState({ popoverOpen: false });
  };

  /**
   * 应用桌面端浮层内筛选条件并关闭浮层
   */
  private handleApplyPopover = () => {
    this.blurActiveInPanel(this.popoverPanelNode);
    this.setState({ popoverOpen: false });
    this.submitNow();
  };

  /**
   * 重置桌面端浮层内的筛选字段并立即查询
   *
   * @param popoverItems 当前位于浮层中的搜索项
   */
  private handleResetPopover = (popoverItems: RegisteredSearchItem[]) => {
    if (this.props.disabled) {
      return;
    }
    const fieldNames = popoverItems.map(item => item.name);
    this.clearFieldValues(fieldNames);
    const nextValues = this.formRef.current
      ? { ...this.formRef.current.getFieldsValue() }
      : { ...this.state.formValues };
    fieldNames.forEach(name => {
      nextValues[name] = undefined;
    });
    this.setState({ formValues: nextValues });
    this.handleSearch(nextValues);
  };

  /**
   * 打开移动端底部筛选抽屉
   */
  private openDrawer = () => {
    if (this.props.disabled) {
      return;
    }
    this.setState({ drawerOpen: true });
  };

  /**
   * 关闭移动端底部筛选抽屉
   */
  private closeDrawer = () => {
    this.blurActiveInPanel(this.drawerPanelNode);
    this.setState({ drawerOpen: false });
  };

  /**
   * 确定移动端底部抽屉筛选条件并关闭抽屉
   */
  private handleConfirmDrawer = () => {
    this.blurActiveInPanel(this.drawerPanelNode);
    this.setState({ drawerOpen: false });
    this.submitNow();
  };

  /**
   * 重置移动端底部抽屉全部筛选条件并立即查询
   */
  private handleResetDrawer = () => {
    this.handleResetAll();
  };

  /**
   * 组件挂载时初始化表单值并监听容器尺寸及全局关闭事件
   */
  componentDidMount(): void {
    this.setFormValues(this.props.queryParam);
    this.measureWidths();

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.measureWidths();
      });
      if (this.rootRef.current) {
        this.resizeObserver.observe(this.rootRef.current);
      }
      if (this.rightRef.current) {
        this.resizeObserver.observe(this.rightRef.current);
      }
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('mousedown', this.handleDocumentMouseDown);
      document.addEventListener('keydown', this.handleDocumentKeyDown);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', this.handleWindowResize);
      window.addEventListener('scroll', this.handleWindowScroll, true);
    }
  }

  /**
   * 组件更新时同步 Redux store 中的查询参数到表单
   *
   * @param prevProps 上一次的属性
   */
  componentDidUpdate(prevProps: SearchBarProps) {
    if (!compare(this.props.queryParam, prevProps.queryParam)) {
      const value = this.props.queryParam;
      this.setFormValues(value);
      if (this.props.onValuesChange) {
        this.props.onValuesChange(value);
      }
    }
    if (prevProps.mobileMode !== this.props.mobileMode) {
      const prevNarrow = this.resolveIsNarrow(this.state.viewportWidth, prevProps.mobileMode);
      const nextNarrow = this.resolveIsNarrow(this.state.viewportWidth, this.props.mobileMode);
      if (prevNarrow !== nextNarrow && (this.state.popoverOpen || this.state.drawerOpen)) {
        if (this.state.popoverOpen) {
          this.blurActiveInPanel(this.popoverPanelNode);
        }
        if (this.state.drawerOpen) {
          this.blurActiveInPanel(this.drawerPanelNode);
        }
        this.setState({ popoverOpen: false, drawerOpen: false });
      }
    }
  }

  /**
   * 组件卸载时释放 ResizeObserver 与文档/窗口事件监听
   */
  componentWillUnmount(): void {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('mousedown', this.handleDocumentMouseDown);
      document.removeEventListener('keydown', this.handleDocumentKeyDown);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', this.handleWindowResize);
      window.removeEventListener('scroll', this.handleWindowScroll, true);
    }
  }

  /**
   * 根据隐藏区域筛选项与当前表单值计算 ActiveFilterBar 展示标签
   *
   * @param hiddenItems 折叠在浮层或抽屉中的搜索项列表
   * @returns 已生效筛选标签数组
   */
  private buildActiveChips(hiddenItems: RegisteredSearchItem[]): ActiveFilterChip[] {
    const { formValues, dynamicOptions } = this.state;
    const seenNames = new Set<string>();
    const chips: ActiveFilterChip[] = [];

    hiddenItems.forEach(item => {
      if (seenNames.has(item.name)) {
        return;
      }
      const value = formValues[item.name];
      if (!isActiveFilterValue(value)) {
        return;
      }
      const displayValue = formatFilterChipValue(value, item, dynamicOptions[item.name]);
      if (!displayValue) {
        return;
      }
      seenNames.add(item.name);
      chips.push({
        name: item.name,
        label: item.label,
        displayValue,
      });
    });

    return chips;
  }

  render() {
    const {
      showAddMenu,
      addMenuCode,
      addMenuName,
      showDeleteMenu,
      deleteMenuCode,
      onClickAdd,
      onClickDelete,
      deleteMenuName,
      disabled,
    } = this.props;
    const {
      containerWidth,
      registeredItems,
      formValues,
      popoverOpen,
      drawerOpen,
      popoverTopOffset,
      popoverLeftOffset,
      popoverArrowOffset,
      popoverHost,
      drawerHost,
    } = this.state;

    const layout = this.computeLayout();
    const { isNarrow, zones, primaryInputId, inlineItems, popoverItems, drawerItems, hiddenItems } =
      layout;

    const activeChips = this.buildActiveChips(hiddenItems);
    const hiddenActiveCount = activeChips.length;

    const contextValue: SearchBarContextValue = {
      isNarrow,
      registerItem: this.registerItem,
      unregisterItem: this.unregisterItem,
      reportItemOptions: this.reportItemOptions,
      getItemZone: (id: string) => zones[id] || null,
      isPrimaryInput: (id: string) => primaryInputId === id,
      hasFieldValue: (name: string) => isActiveFilterValue(formValues[name]),
      popoverHost,
      drawerHost,
      submitNow: this.submitNow,
      clearFieldAndSearch: this.clearFieldAndSearch,
    };

    const resolvedAddName = addMenuName || '新增';
    const resolvedDeleteName = deleteMenuName || '删除';
    const { resolvedAddIcon, hasRenderedAddIcon } = this.resolveAddIconConfig();
    const compactAdd =
      isNarrow &&
      containerWidth < COMPACT_ACTION_BREAKPOINT &&
      resolvedAddName.length > 2 &&
      hasRenderedAddIcon;
    const compactDelete = isNarrow && containerWidth < COMPACT_ACTION_BREAKPOINT;

    const addButton = showAddMenu ? (
      <Button
        className={`ez-search-bar__btn-add${compactAdd ? ' ez-search-bar__btn-icon-only' : ''}`}
        icon={resolvedAddIcon}
        type='primary'
        disabled={disabled}
        title={resolvedAddName}
        aria-label={resolvedAddName}
        onClick={onClickAdd}
      >
        {compactAdd ? null : resolvedAddName}
      </Button>
    ) : null;

    const deleteButton = showDeleteMenu ? (
      <Button
        className={`ez-search-bar__btn-delete${compactDelete ? ' ez-search-bar__btn-icon-only' : ''}`}
        danger
        icon={<DeleteOutlined />}
        type='primary'
        disabled={disabled}
        title={resolvedDeleteName}
        aria-label={resolvedDeleteName}
        onClick={onClickDelete}
      >
        {compactDelete ? null : resolvedDeleteName}
      </Button>
    ) : null;

    const effectivePopoverOpen = !isNarrow && popoverOpen && popoverItems.length > 0;
    const effectiveDrawerOpen = isNarrow && drawerOpen && drawerItems.length > 0;

    const visibleExtraActions = this.getVisibleExtraActions();
    const hasExtraContent =
      this.props.extraContent !== undefined &&
      this.props.extraContent !== null &&
      this.props.extraContent !== false;
    const hasExtra = hasExtraContent || visibleExtraActions.length > 0;
    const shouldStackExtra = this.shouldStackExtraRow(
      isNarrow,
      visibleExtraActions,
      hasExtraContent
    );
    const hasPrimaryRightControls = Boolean(addButton || deleteButton || !isNarrow);

    return (
      <SearchBarContext.Provider value={contextValue}>
        <Form
          ref={this.formRef}
          layout='horizontal'
          onFinish={this.handleSearch}
          onValuesChange={this.handleFormValuesChange}
        >
          <div
            ref={this.rootRef}
            className={joinClassNames(
              'table_search_bar',
              this.props.className,
              this.props.styleHashId
            )}
            style={this.props.style}
          >
            <div className={`ez-search-bar__main-row${isNarrow ? ' ez-search-bar__main-row--narrow' : ''}`}>
              <div className='ez-search-bar__left'>
                <div
                  className={`ez-search-bar__inline-host${isNarrow ? ' ez-search-bar__inline-host--narrow' : ''}`}
                >
                  {this.props.children}
                  {/* eslint-disable-next-line @typescript-eslint/no-deprecated -- 向后兼容已废弃的 moreItem 属性 */}
                  {this.props.moreItem ? (
                    <MoreItemScopeContext.Provider value={true}>
                      {/* eslint-disable-next-line @typescript-eslint/no-deprecated -- 向后兼容已废弃的 moreItem 属性 */}
                      {this.props.moreItem}
                    </MoreItemScopeContext.Provider>
                  ) : null}
                </div>

                {!isNarrow && popoverItems.length > 0 && (
                  <button
                    ref={this.filterBtnRef}
                    type='button'
                    disabled={disabled}
                    aria-expanded={effectivePopoverOpen}
                    className={`ez-search-bar__filter-btn${effectivePopoverOpen ? ' ez-search-bar__filter-btn--open' : ''}${hiddenActiveCount > 0 ? ' ez-search-bar__filter-btn--active' : ''}`}
                    onClick={this.togglePopover}
                  >
                    <FilterOutlined />
                    <span>筛选</span>
                    {hiddenActiveCount > 0 && (
                      <span className='ez-search-bar__filter-badge'>{hiddenActiveCount}</span>
                    )}
                  </button>
                )}

                {isNarrow && drawerItems.length > 0 && (
                  <button
                    type='button'
                    disabled={disabled}
                    aria-expanded={effectiveDrawerOpen}
                    className={`ez-search-bar__filter-btn${inlineItems.length === 0 ? ' ez-search-bar__filter-btn--wide' : ''}${effectiveDrawerOpen ? ' ez-search-bar__filter-btn--open' : ''}${hiddenActiveCount > 0 ? ' ez-search-bar__filter-btn--active' : ''}`}
                    onClick={this.openDrawer}
                  >
                    <FilterOutlined />
                    <span>{inlineItems.length === 0 ? '筛选条件' : '筛选'}</span>
                    {hiddenActiveCount > 0 && (
                      <span className='ez-search-bar__filter-badge'>{hiddenActiveCount}</span>
                    )}
                  </button>
                )}
              </div>

              <div ref={this.rightRef} className='ez-search-bar__right'>
                {!shouldStackExtra && hasExtra && (
                  <>
                    {hasExtraContent && (
                      <div className='ez-search-bar__extra-content'>{this.props.extraContent}</div>
                    )}
                    {visibleExtraActions.map(action => this.renderExtraActionButton(action, false))}
                    {hasPrimaryRightControls && (
                      <span className='ez-search-bar__divider' aria-hidden='true' />
                    )}
                  </>
                )}

                {addButton &&
                  (addMenuCode ? (
                    <FeaturePoint code={addMenuCode} componentHint="SearchBar.addMenu">
                      {addButton}
                    </FeaturePoint>
                  ) : (
                    addButton
                  ))}

                {deleteButton &&
                  (deleteMenuCode ? (
                    <FeaturePoint code={deleteMenuCode} componentHint="SearchBar.deleteMenu">
                      {deleteButton}
                    </FeaturePoint>
                  ) : (
                    deleteButton
                  ))}

                {!isNarrow && registeredItems.length > 0 && (
                  <Button
                    className='ez-search-bar__btn-search'
                    icon={<SearchOutlined />}
                    htmlType='submit'
                    title='搜索'
                    aria-label='搜索'
                    disabled={disabled}
                  />
                )}

                {!isNarrow && (
                  <Button
                    className='ez-search-bar__btn-reset'
                    icon={<ReloadOutlined />}
                    title='重置筛选'
                    aria-label='重置'
                    disabled={disabled}
                    onClick={this.handleResetAll}
                  />
                )}
              </div>
            </div>

            {shouldStackExtra && hasExtra && (
              <div
                className={`ez-search-bar__extra-row${isNarrow ? ' ez-search-bar__extra-row--narrow' : ''}`}
              >
                {hasExtraContent && (
                  <div className='ez-search-bar__extra-content'>{this.props.extraContent}</div>
                )}
                {visibleExtraActions.length > 0 && (
                  <div
                    className={`ez-search-bar__extra-actions${isNarrow && visibleExtraActions.length > 2 ? ' ez-search-bar__extra-actions--grid' : ''}`}
                  >
                    {visibleExtraActions.map(action =>
                      this.renderExtraActionButton(action, isNarrow)
                    )}
                  </div>
                )}
              </div>
            )}

            <ActiveFilterBar
              chips={activeChips}
              disabled={disabled}
              onRemove={this.clearFieldAndSearch}
              onClearAll={this.handleClearAllFilters}
            />

            <FilterPopoverPanel
              open={effectivePopoverOpen}
              topOffset={popoverTopOffset}
              leftOffset={popoverLeftOffset}
              arrowOffset={popoverArrowOffset}
              disabled={disabled}
              panelRef={this.setPopoverPanelRef}
              hostRef={this.setPopoverHostRef}
              onClose={this.closePopover}
              onReset={() => this.handleResetPopover(popoverItems)}
              onApply={this.handleApplyPopover}
            />

            <MobileFilterDrawer
              open={effectiveDrawerOpen}
              disabled={disabled}
              drawerRef={this.setDrawerPanelRef}
              hostRef={this.setDrawerHostRef}
              onClose={this.closeDrawer}
              onReset={this.handleResetDrawer}
              onConfirm={this.handleConfirmDrawer}
            />
          </div>
        </Form>
      </SearchBarContext.Provider>
    );
  }
}

/**
 * SearchBar 样式与 Redux 状态包装壳，注入动态主题作用域 hashId、Ant Design 前缀及查询状态
 *
 * @param props SearchBar 组件属性
 * @returns 注入样式与 Redux 上下文后的 SearchBar 组件
 */
function SearchBarWithStyle(props: SearchBarProps) {
  const { hashId, antPrefixCls } = useSearchBarStyle();
  const ezAntdConfig = useConfig();
  const inspect = useFeaturePointInspect();
  const paramName = props.paramName || SearchBar.defaultProps.paramName || 'queryParam';
  const storeQueryParam = useSelector((state: any) => state[props.modelName]?.[paramName]);
  const storeDispatch = useDispatch<Dispatch<PayloadAction>>();
  return (
    <SearchBar
      {...props}
      queryParam={props.queryParam ?? storeQueryParam}
      dispatch={props.dispatch ?? storeDispatch}
      styleHashId={hashId}
      antPrefixCls={antPrefixCls}
      ezAntdConfig={ezAntdConfig}
      inspectActive={inspect.active}
      inspectSelectedCode={inspect.selectedCode}
    />
  );
}

const NewSearchBar = Object.assign(SearchBarWithStyle, {
  /** 静态属性:搜索项子组件 */
  Item: SearchBarItem,
});
export default NewSearchBar;
