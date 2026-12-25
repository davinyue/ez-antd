import { createPortal } from 'react-dom';
import { Button } from 'antd';
import { CloseOutlined } from '@ant-design/icons';
import { useFilterPopoverPanelStyle } from './FilterPopoverPanel.styles';

/** 桌面/中屏更多筛选浮层面板属性 */
export interface FilterPopoverPanelProps {
  /** 是否展开浮层 */
  open: boolean;
  /** 面板顶部固定定位偏移（px） */
  topOffset: number;
  /** 面板左侧固定定位偏移（px） */
  leftOffset: number;
  /** 箭头相对面板左侧的偏移（px） */
  arrowOffset: number;
  /** 是否禁用操作按钮 */
  disabled?: boolean;
  /** 面板外层 DOM 引用 */
  panelRef: (node: HTMLDivElement | null) => void;
  /** 筛选项 Portal 宿主节点引用 */
  hostRef: (node: HTMLDivElement | null) => void;
  /** 关闭浮层 */
  onClose: () => void;
  /** 重置浮层内条件并查询 */
  onReset: () => void;
  /** 应用筛选条件并关闭浮层 */
  onApply: () => void;
}

/**
 * 桌面与中屏端「更多筛选条件」常驻挂载浮层面板。
 * 通过 createPortal 渲染到 document.body 并使用 CSS 显隐切换，避免被外层滚动/抽屉容器裁剪，同时防止关闭时卸载内部异步控件。
 *
 * @param props 组件属性
 * @returns 浮层面板节点
 */
function FilterPopoverPanel(props: FilterPopoverPanelProps) {
  const {
    open,
    topOffset,
    leftOffset,
    arrowOffset,
    disabled,
    panelRef,
    hostRef,
    onClose,
    onReset,
    onApply,
  } = props;
  const { hashId, cx } = useFilterPopoverPanelStyle();

  const content = (
    <div
      ref={panelRef}
      className={cx('ez-filter-popover', open && 'ez-filter-popover--open', hashId)}
      style={{ top: `${topOffset}px`, left: `${leftOffset}px` }}
      role='dialog'
      aria-label='更多筛选条件'
      aria-hidden={!open}
    >
      <span
        className='ez-filter-popover__arrow'
        style={{ left: `${arrowOffset}px` }}
        aria-hidden='true'
      />
      <div className='ez-filter-popover__header'>
        <span className='ez-filter-popover__title'>更多筛选条件</span>
        <button
          type='button'
          className='ez-filter-popover__close'
          aria-label='关闭筛选面板'
          onClick={onClose}
        >
          <CloseOutlined />
        </button>
      </div>
      <div className='ez-filter-popover__body' ref={hostRef} />
      <div className='ez-filter-popover__footer'>
        <Button size='small' onClick={onReset} disabled={disabled}>
          重置
        </Button>
        <Button size='small' type='primary' onClick={onApply} disabled={disabled}>
          应用筛选
        </Button>
      </div>
    </div>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(content, document.body);
  }
  return content;
}

export default FilterPopoverPanel;
