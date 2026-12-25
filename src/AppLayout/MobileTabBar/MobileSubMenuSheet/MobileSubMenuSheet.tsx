import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { CloseOutlined, RightOutlined } from '@ant-design/icons';
import type { MenuDef } from '../../SiderMenu';
import { getMenuStableKey, hasVisibleChildren } from '../../menuUtils';
import { useMobileSubMenuSheetStyle } from './MobileSubMenuSheet.styles';

/**
 * 移动端多级子菜单上拉面板属性接口
 */
export interface MobileSubMenuSheetProp {
  /** 当前打开的一级父菜单，为空时不渲染面板 */
  parentMenu: MenuDef | null;
  /** 当前激活的叶子菜单对象（传入时优先并仅按引用匹配） */
  activeLeafMenu?: MenuDef;
  /** 当前激活路径的祖先菜单对象列表（传入时优先并仅按引用匹配） */
  activeAncestors?: MenuDef[];
  /** 当前激活的叶子菜单 ID（未传 activeLeafMenu 时降级匹配） */
  activeLeafId?: string;
  /** 当前激活路径的祖先菜单 ID 列表（未传 activeAncestors 时降级匹配） */
  activeAncestorIds: string[];
  /** 面板距离底部的偏移量（px），未传时默认贴合父容器顶部 */
  bottomOffset?: number;
  /** 关闭面板回调 */
  onClose: () => void;
  /** 选择叶子菜单回调 */
  onSelectLeaf: (menu: MenuDef) => void;
}

/**
 * 生成包含层级前缀与序号的作用域节点 Key，避免跨分支重复 id/path 串台
 * @param node 菜单节点
 * @param keyPrefix 父级作用域前缀
 * @param index 同级序号
 * @returns 作用域唯一 Key
 */
function buildScopedMenuKey(
  node: MenuDef,
  keyPrefix: string,
  index: number,
): string {
  return `${keyPrefix}/${index}:${getMenuStableKey(node, '')}`;
}

/**
 * 判断节点是否为当前激活路径的祖先分支
 * - 传入 activeAncestors 时仅按对象引用匹配
 * - 未传 activeAncestors 时降级按 activeAncestorIds 匹配
 */
function isMatchingAncestor(
  node: MenuDef,
  activeAncestors: MenuDef[] | undefined,
  activeAncestorIds: string[],
): boolean {
  if (activeAncestors !== undefined) {
    return activeAncestors.includes(node);
  }
  return Boolean(node.id) && activeAncestorIds.includes(node.id);
}

/**
 * 判断叶子节点是否为当前激活菜单
 * - 传入 activeLeafMenu 时仅按对象引用匹配
 * - 未传 activeLeafMenu 时降级按 activeLeafId 匹配
 */
function isMatchingActiveLeaf(
  node: MenuDef,
  activeLeafMenu: MenuDef | undefined,
  activeLeafId: string | undefined,
): boolean {
  if (activeLeafMenu !== undefined) {
    return node === activeLeafMenu;
  }
  return activeLeafId !== undefined && activeLeafId !== '' && node.id === activeLeafId;
}

/**
 * 收集当前子树中位于激活祖先链路上的可展开节点 Key
 * @param nodes 子菜单节点数组
 * @param activeAncestors 激活路径祖先菜单对象列表
 * @param activeAncestorIds 激活路径祖先 ID 集合
 * @param keyPrefix 层级 Key 前缀
 * @returns 默认需要展开的节点 Key 列表
 */
function collectDefaultExpandedKeys(
  nodes: MenuDef[],
  activeAncestors: MenuDef[] | undefined,
  activeAncestorIds: string[],
  keyPrefix: string,
): string[] {
  const expanded: string[] = [];

  nodes.forEach((node, index) => {
    if (!hasVisibleChildren(node) || !node.childrens) {
      return;
    }
    const nodeKey = buildScopedMenuKey(node, keyPrefix, index);
    if (isMatchingAncestor(node, activeAncestors, activeAncestorIds)) {
      expanded.push(nodeKey);
    }
    expanded.push(
      ...collectDefaultExpandedKeys(
        node.childrens,
        activeAncestors,
        activeAncestorIds,
        nodeKey,
      ),
    );
  });

  return expanded;
}

/**
 * 移动端多级子菜单上拉面板组件
 * 支持 2 级、3 级及更深层级的树形菜单展开与叶子项选择
 */
const MobileSubMenuSheet: React.FC<MobileSubMenuSheetProp> = ({
  parentMenu,
  activeLeafMenu,
  activeAncestors,
  activeLeafId,
  activeAncestorIds,
  bottomOffset,
  onClose,
  onSelectLeaf,
}) => {
  const { hashId, cx } = useMobileSubMenuSheetStyle();
  const ancestorSignature =
    activeAncestors !== undefined
      ? activeAncestors
          .map((item, index) => `${index}:${getMenuStableKey(item, item.title ?? '')}`)
          .join('|')
      : activeAncestorIds.join('|');
  const leafSignature =
    activeLeafMenu !== undefined
      ? getMenuStableKey(activeLeafMenu, activeLeafMenu.title ?? '')
      : (activeLeafId ?? '');

  const sheetIdentity = parentMenu
    ? `${getMenuStableKey(parentMenu, `root-${parentMenu.title}`)}::${ancestorSignature}::${leafSignature}`
    : '';

  const defaultExpandedKeys = useMemo(() => {
    if (!parentMenu || !parentMenu.childrens) {
      return [];
    }
    const parentPrefix = getMenuStableKey(parentMenu, 'root');
    return collectDefaultExpandedKeys(
      parentMenu.childrens,
      activeAncestors,
      activeAncestorIds,
      parentPrefix,
    );
  }, [parentMenu, activeAncestors, activeAncestorIds]);

  const [prevSheetIdentity, setPrevSheetIdentity] = useState(sheetIdentity);
  const [expandedKeys, setExpandedKeys] = useState<string[]>(() => defaultExpandedKeys);

  if (prevSheetIdentity !== sheetIdentity) {
    setPrevSheetIdentity(sheetIdentity);
    setExpandedKeys(defaultExpandedKeys);
  }

  // 监听 Escape 键关闭面板
  useEffect(() => {
    if (!parentMenu) {
      return undefined;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [parentMenu, onClose]);

  const toggleExpandKey = useCallback((nodeKey: string) => {
    setExpandedKeys((prev) =>
      prev.includes(nodeKey)
        ? prev.filter((key) => key !== nodeKey)
        : [...prev, nodeKey],
    );
  }, []);

  if (!parentMenu || !hasVisibleChildren(parentMenu) || !parentMenu.childrens) {
    return null;
  }

  const rootKeyPrefix = getMenuStableKey(parentMenu, 'root');

  const renderMenuNodes = (
    nodes: MenuDef[],
    level: number,
    keyPrefix: string,
  ): React.ReactNode => (
    <ul
      className={`app_mobile_submenu_sheet__list app_mobile_submenu_sheet__list--level-${level}`}
      role={level === 0 ? 'menu' : 'group'}
    >
      {nodes.map((node, index) => {
        const nodeKey = buildScopedMenuKey(node, keyPrefix, index);
        const isBranch = hasVisibleChildren(node);
        const isExpanded = isBranch && expandedKeys.includes(nodeKey);
        const isActiveLeaf =
          !isBranch && isMatchingActiveLeaf(node, activeLeafMenu, activeLeafId);
        const isActiveBranch =
          isBranch && isMatchingAncestor(node, activeAncestors, activeAncestorIds);

        const itemClassNames = [
          'app_mobile_submenu_sheet__item',
          isBranch
            ? 'app_mobile_submenu_sheet__item--branch'
            : 'app_mobile_submenu_sheet__item--leaf',
          isExpanded ? 'app_mobile_submenu_sheet__item--expanded' : '',
          isActiveLeaf ? 'app_mobile_submenu_sheet__item--active' : '',
          isActiveBranch ? 'app_mobile_submenu_sheet__item--active-branch' : '',
        ]
          .filter(Boolean)
          .join(' ');

        return (
          <li key={nodeKey} className='app_mobile_submenu_sheet__node'>
            <button
              type='button'
              role='menuitem'
              aria-expanded={isBranch ? isExpanded : undefined}
              aria-current={isActiveLeaf ? 'page' : undefined}
              className={itemClassNames}
              style={{ paddingLeft: `${16 + level * 16}px` }}
              onClick={() => {
                if (isBranch) {
                  toggleExpandKey(nodeKey);
                } else {
                  onSelectLeaf(node);
                }
              }}
            >
              <span className='app_mobile_submenu_sheet__item_main'>
                {node.icon && (
                  <span className='app_mobile_submenu_sheet__item_icon'>
                    {node.icon}
                  </span>
                )}
                <span className='app_mobile_submenu_sheet__item_title'>
                  {node.title}
                </span>
              </span>
              {isBranch && (
                <span
                  className={`app_mobile_submenu_sheet__item_arrow${
                    isExpanded
                      ? ' app_mobile_submenu_sheet__item_arrow--expanded'
                      : ''
                  }`}
                  aria-hidden='true'
                >
                  <RightOutlined />
                </span>
              )}
            </button>
            {isBranch && isExpanded && node.childrens && (
              renderMenuNodes(node.childrens, level + 1, nodeKey)
            )}
          </li>
        );
      })}
    </ul>
  );

  const panelStyle =
    bottomOffset !== undefined
      ? { position: 'fixed' as const, bottom: `${bottomOffset}px` }
      : undefined;

  return (
    <div className={cx(hashId, 'app_mobile_submenu_sheet')}>
      <div
        className='app_mobile_submenu_sheet__mask'
        aria-hidden='true'
        onClick={onClose}
      />
      <div
        className='app_mobile_submenu_sheet__panel'
        role='dialog'
        aria-modal='true'
        aria-label={parentMenu.title}
        style={panelStyle}
      >
        <div className='app_mobile_submenu_sheet__handle_wrap' aria-hidden='true'>
          <span className='app_mobile_submenu_sheet__handle' />
        </div>
        <div className='app_mobile_submenu_sheet__header'>
          <div className='app_mobile_submenu_sheet__header_title'>
            {parentMenu.icon && (
              <span className='app_mobile_submenu_sheet__header_icon'>
                {parentMenu.icon}
              </span>
            )}
            <span className='app_mobile_submenu_sheet__header_text'>
              {parentMenu.title}
            </span>
          </div>
          <button
            type='button'
            className='app_mobile_submenu_sheet__close'
            aria-label='关闭子菜单'
            onClick={onClose}
          >
            <CloseOutlined />
          </button>
        </div>
        <div className='app_mobile_submenu_sheet__body'>
          {renderMenuNodes(parentMenu.childrens, 0, rootKeyPrefix)}
        </div>
      </div>
    </div>
  );
};

export default MobileSubMenuSheet;
