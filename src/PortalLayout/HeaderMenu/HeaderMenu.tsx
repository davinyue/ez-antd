import React, { useMemo } from 'react';
import { Avatar, Dropdown } from 'antd';
import type { MenuProps } from 'antd';
import { LogoutOutlined } from '@ant-design/icons';
import { useResponsive } from '../../Grid';
import defaultUserAvatar from '../../assets/default_user_avatar.svg';
import { PORTAL_LAYOUT_CONSTANTS } from '../constants';
import type { PortalHeaderMenuProps, PortalHeaderUserMenuItem } from '../types';
import { useHeaderMenuStyle } from './HeaderMenu.styles';

/**
 * 解析用户头像地址
 */
function resolveUserAvatar(avatar?: string, fileDownloadUrl?: string): string {
  const trimmed = avatar?.trim();
  if (!trimmed) {
    return defaultUserAvatar;
  }
  if (/^(https?:\/\/|\/|data:)/i.test(trimmed)) {
    return trimmed;
  }
  if (fileDownloadUrl) {
    const separator = fileDownloadUrl.includes('?') ? '&' : '?';
    return `${fileDownloadUrl}${separator}id=${encodeURIComponent(trimmed)}`;
  }
  return defaultUserAvatar;
}

/**
 * 门户头部右侧用户信息与菜单组件
 */
const HeaderMenu: React.FC<PortalHeaderMenuProps> = ({
  userInfo = {},
  fileDownloadUrl,
  userMenuItems,
  onUserMenuClick,
  onLogout,
  showLogout = true,
  logoutText = PORTAL_LAYOUT_CONSTANTS.DEFAULT_LOGOUT_TEXT,
  userGreeting,
  headerExtra,
}) => {
  const { isMobile } = useResponsive();
  const { hashId, cx } = useHeaderMenuStyle();

  const handleMenuClick: MenuProps['onClick'] = (info) => {
    if (info.key === 'logout') {
      onLogout?.();
      return;
    }
    onUserMenuClick?.(info);
  };

  const menuItems = useMemo<MenuProps['items']>(() => {
    const customItems = userMenuItems ?? [];
    if (!showLogout) {
      return customItems;
    }
    const logoutItem: PortalHeaderUserMenuItem = {
      label: logoutText,
      key: 'logout',
      icon: <LogoutOutlined />,
    };
    if (customItems.length > 0) {
      return [...customItems, { type: 'divider' }, logoutItem];
    }
    return [logoutItem];
  }, [userMenuItems, showLogout, logoutText]);

  const resolvedGreeting = useMemo<React.ReactNode>(() => {
    if (isMobile) {
      return null;
    }
    if (userGreeting !== undefined) {
      return typeof userGreeting === 'function' ? userGreeting(userInfo) : userGreeting;
    }
    return `您好:${userInfo.userName || ''}`;
  }, [isMobile, userGreeting, userInfo]);

  const avatarSrc = resolveUserAvatar(userInfo.avatar, fileDownloadUrl);
  const hasDropdownItems = Boolean(menuItems && menuItems.length > 0);

  return (
    <div className={cx(hashId, 'portal_header_menu_box')}>
      {headerExtra !== undefined && headerExtra !== null && (
        <div className="portal_header_menu_extra">{headerExtra}</div>
      )}
      <div className="portal_header_menu_userinfo">
        {resolvedGreeting !== null && resolvedGreeting !== false && (
          <div className="portal_header_menu_userinfo_name">{resolvedGreeting}</div>
        )}
        {hasDropdownItems ? (
          <Dropdown
            menu={{ items: menuItems, onClick: handleMenuClick }}
            placement="bottomLeft"
            classNames={
              isMobile ? { root: cx(hashId, 'portal_header_menu_dropdown_xs') } : undefined
            }
          >
            <Avatar src={avatarSrc} />
          </Dropdown>
        ) : (
          <Avatar src={avatarSrc} />
        )}
      </div>
    </div>
  );
};

export default HeaderMenu;
