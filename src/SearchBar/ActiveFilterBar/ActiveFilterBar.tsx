import { CloseOutlined } from '@ant-design/icons';
import { useActiveFilterBarStyle } from './ActiveFilterBar.styles';

/** 单个已生效的筛选条件标签 */
export interface ActiveFilterChip {
  /** 字段名 */
  name: string;
  /** 字段标签 */
  label: string;
  /** 可读值文案 */
  displayValue: string;
}

/** ActiveFilterBar 组件属性 */
export interface ActiveFilterBarProps {
  /** 已生效的条件列表 */
  chips: ActiveFilterChip[];
  /** 是否禁用交互 */
  disabled?: boolean;
  /** 移除单个筛选条件 */
  onRemove: (name: string) => void;
  /** 清空全部筛选条件 */
  onClearAll: () => void;
}

/**
 * 已生效筛选条件标签栏，用于透明展示折叠在浮层或抽屉中的激活条件并支持一键移除。
 *
 * @param props 组件属性
 * @returns 标签栏节点
 */
function ActiveFilterBar(props: ActiveFilterBarProps) {
  const { chips, disabled, onRemove, onClearAll } = props;
  const { hashId, cx } = useActiveFilterBarStyle();

  if (chips.length === 0) {
    return null;
  }

  return (
    <div className={cx('ez-active-filter-bar', hashId)}>
      <span className='ez-active-filter-bar__label'>当前筛选：</span>
      <div className='ez-active-filter-bar__chips'>
        {chips.map(chip => (
          <span className='ez-active-filter-bar__chip' key={chip.name}>
            <span className='ez-active-filter-bar__chip-text' title={`${chip.label}：${chip.displayValue}`}>
              {chip.label}：{chip.displayValue}
            </span>
            <button
              type='button'
              className='ez-active-filter-bar__chip-close'
              disabled={disabled}
              aria-label={`移除${chip.label}筛选`}
              onClick={() => onRemove(chip.name)}
            >
              <CloseOutlined />
            </button>
          </span>
        ))}
        <button
          type='button'
          className='ez-active-filter-bar__clear'
          disabled={disabled}
          onClick={onClearAll}
        >
          清空筛选
        </button>
      </div>
    </div>
  );
}

export default ActiveFilterBar;
