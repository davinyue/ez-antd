import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { AvatarProps, DropdownProps, MenuProps } from 'antd';
import defaultUserAvatar from '../../assets/default_user_avatar.svg';
import HeaderMenu from './HeaderMenu';

let dropdownProps: DropdownProps | undefined;

const responsiveState = vi.hoisted(() => ({
  isMobile: false,
}));

vi.mock('antd', async (importOriginal) => {
  const actual = await importOriginal<typeof import('antd')>();
  return {
    ...actual,
    Dropdown: (props: DropdownProps) => {
      dropdownProps = props;
      return <div data-testid="user-dropdown">{props.children}</div>;
    },
    Avatar: (props: AvatarProps) => (
      <div data-testid="avatar" data-src={String(props.src ?? '')} />
    ),
  };
});

vi.mock('../../Grid', () => ({
  useResponsive: () => ({ isMobile: responsiveState.isMobile }),
}));

describe('PortalLayout HeaderMenu', () => {
  beforeEach(() => {
    dropdownProps = undefined;
    responsiveState.isMobile = false;
  });

  it.each([
    ['https://cdn.example.com/avatar.png'],
    ['http://cdn.example.com/avatar.png'],
    ['/assets/avatar.png'],
    ['data:image/png;base64,AAAA'],
  ])('uses direct avatar url when avatar is %s', (avatar) => {
    render(
      <HeaderMenu
        userInfo={{ userName: 'admin', avatar }}
        fileDownloadUrl="/api/file/download"
      />
    );

    expect(screen.getByTestId('avatar')).toHaveAttribute('data-src', avatar);
  });

  it('builds avatar url with fileDownloadUrl?id= (supporting existing query and encoding special chars)', () => {
    const { rerender } = render(
      <HeaderMenu
        userInfo={{ userName: 'admin', avatar: 'file-123' }}
        fileDownloadUrl="/api/file/download"
      />
    );

    expect(screen.getByTestId('avatar')).toHaveAttribute(
      'data-src',
      '/api/file/download?id=file-123'
    );

    rerender(
      <HeaderMenu
        userInfo={{ userName: 'admin', avatar: 'a&b#c' }}
        fileDownloadUrl="/api/file/download?tenant=t1"
      />
    );
    expect(screen.getByTestId('avatar')).toHaveAttribute(
      'data-src',
      '/api/file/download?tenant=t1&id=a%26b%23c'
    );
  });

  it('falls back to default user avatar when avatar is empty, whitespace-only, or fileDownloadUrl is absent', () => {
    const { rerender } = render(<HeaderMenu userInfo={{ userName: 'admin' }} />);
    expect(screen.getByTestId('avatar')).toHaveAttribute('data-src', defaultUserAvatar);

    rerender(<HeaderMenu userInfo={{ userName: 'admin', avatar: '   ' }} fileDownloadUrl="/dl" />);
    expect(screen.getByTestId('avatar')).toHaveAttribute('data-src', defaultUserAvatar);

    rerender(<HeaderMenu userInfo={{ userName: 'admin', avatar: 'file-only' }} />);
    expect(screen.getByTestId('avatar')).toHaveAttribute('data-src', defaultUserAvatar);
  });

  it('renders headerExtra before user info', () => {
    render(
      <HeaderMenu
        userInfo={{ userName: 'admin' }}
        headerExtra={<span data-testid="header-extra">租户切换</span>}
      />
    );

    expect(screen.getByTestId('header-extra')).toHaveTextContent('租户切换');
  });

  it('renders userGreeting on desktop (default, custom node, and function) and hides on mobile', () => {
    const { container, rerender } = render(<HeaderMenu userInfo={{ userName: '张三' }} />);
    expect(container.querySelector('.portal_header_menu_userinfo_name')).toHaveTextContent(
      '您好:张三'
    );

    rerender(
      <HeaderMenu
        userInfo={{ userName: '张三' }}
        userGreeting={(info) => `Hi, ${info.userName}`}
      />
    );
    expect(container.querySelector('.portal_header_menu_userinfo_name')).toHaveTextContent(
      'Hi, 张三'
    );

    rerender(<HeaderMenu userInfo={{ userName: '张三' }} userGreeting={<span>欢迎光临</span>} />);
    expect(container.querySelector('.portal_header_menu_userinfo_name')).toHaveTextContent(
      '欢迎光临'
    );

    responsiveState.isMobile = true;
    rerender(<HeaderMenu userInfo={{ userName: '张三' }} />);
    expect(container.querySelector('.portal_header_menu_userinfo_name')).toBeNull();
    const dropdownRoot = (dropdownProps?.classNames as { root?: string } | undefined)?.root ?? '';
    expect(dropdownRoot.split(/\s+/)).toContain('portal_header_menu_dropdown_xs');
  });

  it('triggers onUserMenuClick for custom items and onLogout for logout item', () => {
    const onUserMenuClick = vi.fn();
    const onLogout = vi.fn();

    render(
      <HeaderMenu
        userInfo={{ userName: 'admin' }}
        userMenuItems={[
          { key: 'profile', label: '个人中心' },
          { key: 'password', label: '修改密码' },
        ]}
        onUserMenuClick={onUserMenuClick}
        onLogout={onLogout}
        logoutText="退出登录"
      />
    );

    expect(dropdownProps?.menu?.items).toEqual([
      { key: 'profile', label: '个人中心' },
      { key: 'password', label: '修改密码' },
      { type: 'divider' },
      expect.objectContaining({ key: 'logout', label: '退出登录' }),
    ]);

    dropdownProps?.menu?.onClick?.({
      key: 'password',
    } as Parameters<NonNullable<MenuProps['onClick']>>[0]);
    expect(onUserMenuClick).toHaveBeenCalledWith(expect.objectContaining({ key: 'password' }));
    expect(onLogout).not.toHaveBeenCalled();

    dropdownProps?.menu?.onClick?.({
      key: 'logout',
    } as Parameters<NonNullable<MenuProps['onClick']>>[0]);
    expect(onLogout).toHaveBeenCalledTimes(1);
    expect(onUserMenuClick).toHaveBeenCalledTimes(1);
  });

  it('hides logout item when showLogout={false} and omits Dropdown when no menu items remain', () => {
    const { rerender } = render(
      <HeaderMenu
        userInfo={{ userName: 'admin' }}
        userMenuItems={[{ key: 'profile', label: '个人资料' }]}
        showLogout={false}
      />
    );

    expect(dropdownProps?.menu?.items).toEqual([{ key: 'profile', label: '个人资料' }]);
    expect(screen.getByTestId('user-dropdown')).toBeInTheDocument();

    dropdownProps = undefined;
    rerender(<HeaderMenu userInfo={{ userName: 'admin' }} showLogout={false} />);
    expect(screen.queryByTestId('user-dropdown')).toBeNull();
    expect(screen.getByTestId('avatar')).toBeInTheDocument();
  });
});
