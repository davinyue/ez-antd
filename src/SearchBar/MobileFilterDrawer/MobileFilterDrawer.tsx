import { createPortal } from 'react-dom';
import { Button } from 'antd';
import { CloseOutlined } from '@ant-design/icons';
import { useMobileFilterDrawerStyle } from './MobileFilterDrawer.styles';

/** 移动端/窄屏底部筛选抽屉属性 */
export interface MobileFilterDrawerProps {
  /** 是否打开底部抽屉 */
  open: boolean;
  /** 是否禁用操作按钮 */
  disabled?: boolean;
  /** 抽屉外层 DOM 引用 */
  drawerRef?: (node: HTMLDivElement | null) => void;
  /** 筛选项 Portal 宿主节点引用 */
  hostRef: (node: HTMLDivElement | null) => void;
  /** 关闭抽屉 */
  onClose: () => void;
  /** 重置条件并查询 */
  onReset: () => void;
  /** 确定筛选并关闭抽屉 */
  onConfirm: () => void;
}

/**
 * 窄屏与移动端底部筛选抽屉（Bottom Sheet）。
 * 通过 createPortal 渲染到 document.body，同时常驻挂载保持内部 Form.Item 与异步控件状态不丢失。
 *
 * @param props 组件属性
 * @returns 底部抽屉节点
 */
function MobileFilterDrawer(props: MobileFilterDrawerProps) {
  const { open, disabled, drawerRef, hostRef, onClose, onReset, onConfirm } = props;
  const { hashId, cx } = useMobileFilterDrawerStyle();

  const content = (
    <div
      ref={drawerRef}
      className={cx('ez-mobile-filter-drawer', open && 'ez-mobile-filter-drawer--open', hashId)}
      role='dialog'
      aria-modal={open}
      aria-label='全部筛选条件'
      aria-hidden={!open}
    >
      <div className='ez-mobile-filter-drawer__backdrop' onClick={onClose} />
      <div className='ez-mobile-filter-drawer__sheet'>
        <div className='ez-mobile-filter-drawer__handle' aria-hidden='true' />
        <div className='ez-mobile-filter-drawer__header'>
          <span className='ez-mobile-filter-drawer__title'>全部筛选条件</span>
          <button
            type='button'
            className='ez-mobile-filter-drawer__close'
            aria-label='关闭筛选抽屉'
            onClick={onClose}
          >
            <CloseOutlined />
          </button>
        </div>
        <div className='ez-mobile-filter-drawer__body' ref={hostRef} />
        <div className='ez-mobile-filter-drawer__footer'>
          <Button block onClick={onReset} disabled={disabled}>
            重置条件
          </Button>
          <Button block type='primary' onClick={onConfirm} disabled={disabled}>
            确定筛选
          </Button>
        </div>
      </div>
    </div>
  );

  if (typeof document !== 'undefined' && document.body) {
    return createPortal(content, document.body);
  }
  return content;
}

export default MobileFilterDrawer;
