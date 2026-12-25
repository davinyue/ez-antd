import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Empty, Input, Popover, Spin, Tooltip } from 'antd';
import type { InputRef } from 'antd';
import {
  CheckOutlined,
  CloseCircleFilled,
  CloseOutlined,
  DownOutlined,
  EyeOutlined,
  LoadingOutlined,
  SearchOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { filterRolesByKeyword } from '../../routeMatcher';
import type { RoleOptionItem } from '../../types';
import { useRolePreviewPickerStyle } from './RolePreviewPicker.styles';

/** 恢复真实登录身份的保留选项值 */
export const SELF_ROLE_ID = '__self__';

/**
 * 可搜索的角色视角选择器属性接口
 */
export interface RolePreviewPickerProps {
  /** 当前选中的预览角色 ID（`'__self__'` 表示当前真实登录身份） */
  selectedRoleId: string;
  /** 已加载的角色选项列表 */
  roles: RoleOptionItem[];
  /** 是否正在切换加载目标角色权限 */
  loading?: boolean;
  /** 是否正在远程检索角色列表 */
  searching?: boolean;
  /** 是否为手机端视口（< 768px） */
  isMobile?: boolean;
  /** 选中目标角色回调 */
  onChange: (roleId: string) => void;
  /** 关键词远程检索角色回调 */
  onSearchRoles: (keyword: string) => void;
}

/**
 * 功能点巡检角色视角选择器
 * 桌面/平板端弹出带内置搜索框的宽面板，手机端切换为底部搜索弹窗，支持名称/编码/应用模糊过滤与远程兜底查询
 *
 * @param props 选择器属性
 * @returns 角色视角选择器组件
 */
const RolePreviewPicker: React.FC<RolePreviewPickerProps> = ({
  selectedRoleId,
  roles,
  loading = false,
  searching = false,
  isMobile = false,
  onChange,
  onSearchRoles,
}) => {
  const { hashId, cx } = useRolePreviewPickerStyle();
  const [open, setOpen] = useState(false);
  const [keyword, setKeyword] = useState('');
  const searchInputRef = useRef<InputRef | null>(null);
  const lastRemoteKeywordRef = useRef('');

  const isPreviewingRole = selectedRoleId !== SELF_ROLE_ID;

  const selectedRole = useMemo(
    () => (isPreviewingRole ? roles.find((item) => item.id === selectedRoleId) || null : null),
    [isPreviewingRole, roles, selectedRoleId],
  );

  const filteredRoles = useMemo(
    () => filterRolesByKeyword(roles, keyword),
    [roles, keyword],
  );

  // 打开面板时聚焦搜索框
  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const focusTimer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 60);
    return () => {
      window.clearTimeout(focusTimer);
    };
  }, [open]);

  // 输入关键词后防抖触发远程角色检索，确保角色总数超首屏分页时仍能命中
  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const trimmed = keyword.trim();
    if (!trimmed || trimmed === lastRemoteKeywordRef.current) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      lastRemoteKeywordRef.current = trimmed;
      onSearchRoles(trimmed);
    }, 260);
    return () => {
      window.clearTimeout(timer);
    };
  }, [keyword, onSearchRoles, open]);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      setKeyword('');
      lastRemoteKeywordRef.current = '';
    }
  };

  const handleSelectRole = (roleId: string) => {
    onChange(roleId);
    handleOpenChange(false);
  };

  const handleClearPreview = (event: React.MouseEvent<HTMLSpanElement>) => {
    event.stopPropagation();
    event.preventDefault();
    onChange(SELF_ROLE_ID);
  };

  const displayLabel = selectedRole ? selectedRole.name : '当前身份';
  const fullTooltipTitle = selectedRole
    ? selectedRole.appSystemName
      ? `正在预览角色：${selectedRole.name}（${selectedRole.appSystemName}）`
      : `正在预览角色：${selectedRole.name}`
    : '切换角色视角预览功能点显隐';

  const normalizedKeyword = keyword.trim().toLowerCase();
  const showSelfOption = !normalizedKeyword || '当前身份真实权限恢复'.includes(normalizedKeyword);

  const panelBody = (
    <div className={cx(hashId, 'role-preview-picker__panel')}>
      <div className="role-preview-picker__panel-header">
        <div className="role-preview-picker__panel-title">切换视角预览</div>
        {isMobile && (
          <button
            type="button"
            className="role-preview-picker__sheet-close"
            aria-label="关闭角色选择"
            onClick={() => handleOpenChange(false)}
          >
            <CloseOutlined />
          </button>
        )}
      </div>

      <div className="role-preview-picker__search-box">
        <Input
          ref={searchInputRef}
          value={keyword}
          size="middle"
          allowClear
          prefix={<SearchOutlined className="role-preview-picker__search-icon" />}
          placeholder="搜索角色名称、编码或所属应用..."
          aria-label="搜索预览角色"
          onChange={(e) => setKeyword(e.target.value)}
        />
      </div>

      <div className="role-preview-picker__list" role="listbox" aria-label="预览角色列表">
        {showSelfOption && (
          <button
            type="button"
            role="option"
            aria-selected={!isPreviewingRole}
            className={cx(
              'role-preview-picker__option',
              'role-preview-picker__option--self',
              !isPreviewingRole && 'role-preview-picker__option--active',
            )}
            onClick={() => handleSelectRole(SELF_ROLE_ID)}
          >
            <span className="role-preview-picker__option-icon">
              <UserOutlined />
            </span>
            <span className="role-preview-picker__option-info">
              <span className="role-preview-picker__option-name">当前身份</span>
              <span className="role-preview-picker__option-sub">恢复当前登录账号真实权限</span>
            </span>
            {!isPreviewingRole && (
              <CheckOutlined className="role-preview-picker__option-check" />
            )}
          </button>
        )}

        {showSelfOption && filteredRoles.length > 0 && (
          <div className="role-preview-picker__section-label">
            <span>系统角色</span>
            <span className="role-preview-picker__section-count">
              {filteredRoles.length}
              {searching ? ' · 检索中...' : ''}
            </span>
          </div>
        )}

        {filteredRoles.length > 0 ? (
          filteredRoles.map((role) => {
            const active = selectedRoleId === role.id;
            return (
              <button
                key={role.id}
                type="button"
                role="option"
                aria-selected={active}
                className={cx(
                  'role-preview-picker__option',
                  active && 'role-preview-picker__option--active',
                )}
                onClick={() => handleSelectRole(role.id)}
              >
                <span className="role-preview-picker__option-info">
                  <span className="role-preview-picker__option-title-row">
                    <span className="role-preview-picker__option-name" title={role.name}>
                      {role.name}
                    </span>
                    {role.appSystemName && (
                      <span className="role-preview-picker__option-app">
                        {role.appSystemName}
                      </span>
                    )}
                  </span>
                  {role.code && (
                    <span className="role-preview-picker__option-sub" title={role.code}>
                      {role.code}
                    </span>
                  )}
                </span>
                {active && <CheckOutlined className="role-preview-picker__option-check" />}
              </button>
            );
          })
        ) : searching ? (
          <div className="role-preview-picker__empty">
            <Spin size="small" />
            <span>正在检索角色...</span>
          </div>
        ) : (
          <div className="role-preview-picker__empty">
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={keyword.trim() ? `未找到匹配「${keyword.trim()}」的角色` : '暂无可选角色'}
            />
          </div>
        )}
      </div>
    </div>
  );

  const triggerButton = (
    <button
      type="button"
      className={cx(
        'role-preview-picker__trigger',
        isPreviewingRole && 'role-preview-picker__trigger--previewing',
        open && 'role-preview-picker__trigger--open',
        isMobile && 'role-preview-picker__trigger--mobile',
      )}
      aria-haspopup="listbox"
      aria-expanded={open}
      aria-label="切换预览角色视角"
      onClick={isMobile ? () => handleOpenChange(!open) : undefined}
    >
      <span className="role-preview-picker__trigger-prefix">
        {loading ? (
          <LoadingOutlined spin />
        ) : (
          <EyeOutlined />
        )}
      </span>
      <span className="role-preview-picker__trigger-text">{displayLabel}</span>
      {isPreviewingRole && (
        <span
          role="button"
          tabIndex={0}
          className="role-preview-picker__trigger-clear"
          title="恢复当前身份"
          aria-label="恢复当前身份"
          onClick={handleClearPreview}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.stopPropagation();
              e.preventDefault();
              onChange(SELF_ROLE_ID);
            }
          }}
        >
          <CloseCircleFilled />
        </span>
      )}
      <DownOutlined
        className={cx(
          'role-preview-picker__trigger-arrow',
          open && 'role-preview-picker__trigger-arrow--open',
        )}
      />
    </button>
  );

  if (isMobile) {
    const mobileSheetContent = open ? (
      <>
        <div
          className={cx(hashId, 'role-preview-picker__backdrop')}
          aria-hidden="true"
          onClick={() => handleOpenChange(false)}
        />
        <div
          className={cx(hashId, 'role-preview-picker__sheet')}
          role="dialog"
          aria-label="切换预览角色"
        >
          <div className="role-preview-picker__grabber" aria-hidden="true">
            <span className="role-preview-picker__grabber-bar" />
          </div>
          {panelBody}
        </div>
      </>
    ) : null;

    return (
      <div className={cx(hashId, 'role-preview-picker', 'role-preview-picker--mobile')}>
        {triggerButton}
        {mobileSheetContent
          ? typeof document !== 'undefined' && document.body
            ? createPortal(mobileSheetContent, document.body)
            : mobileSheetContent
          : null}
      </div>
    );
  }

  return (
    <div className={cx(hashId, 'role-preview-picker')}>
      <Popover
        trigger="click"
        placement="top"
        arrow={false}
        open={open}
        onOpenChange={handleOpenChange}
        content={panelBody}
        classNames={{
          root: cx(hashId, 'role-preview-picker__popover'),
        }}
        styles={{
          root: { zIndex: 1055 },
          container: { padding: 0, overflow: 'hidden', borderRadius: 12 },
        }}
      >
        <Tooltip title={open ? undefined : fullTooltipTitle} mouseEnterDelay={0.5}>
          {triggerButton}
        </Tooltip>
      </Popover>
    </div>
  );
};

export default RolePreviewPicker;
