import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { PortalTabItem } from '../types';
import TopTabBar from './TopTabBar';

describe('PortalLayout TopTabBar', () => {
  const sampleTabs: PortalTabItem[] = [
    { key: 'index', label: '首页', isHome: true },
    { key: 'pinned', label: '固定页签', closable: false },
    { key: 'users', label: '用户管理', icon: <span data-testid="tab-icon">U</span> },
  ];

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('returns null when tabs array is empty', () => {
    const { container } = render(
      <TopTabBar tabs={[]} activeKey="" onClick={vi.fn()} onClose={vi.fn()} />
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders tabs, active highlight, and hides close icon for home or non-closable tabs', () => {
    const { container } = render(
      <TopTabBar tabs={sampleTabs} activeKey="users" onClick={vi.fn()} onClose={vi.fn()} />
    );

    const items = container.querySelectorAll('.portal_top_tab_bar_item');
    expect(items).toHaveLength(3);
    expect(items[0]).not.toHaveClass('portal_top_tab_bar_item_active');
    expect(items[2]).toHaveClass('portal_top_tab_bar_item_active');

    expect(screen.getByTestId('tab-icon')).toHaveTextContent('U');
    expect(items[0].querySelector('.portal_top_tab_bar_close')).toBeNull();
    expect(items[1].querySelector('.portal_top_tab_bar_close')).toBeNull();
    expect(items[2].querySelector('.portal_top_tab_bar_close')).not.toBeNull();
  });

  it('calls onClick when tab is clicked and calls onClose with stopPropagation when close icon is clicked', () => {
    const onClick = vi.fn();
    const onClose = vi.fn();

    const { container } = render(
      <TopTabBar tabs={sampleTabs} activeKey="index" onClick={onClick} onClose={onClose} />
    );

    fireEvent.click(screen.getByText('用户管理'));
    expect(onClick).toHaveBeenCalledWith('users');
    expect(onClose).not.toHaveBeenCalled();

    onClick.mockClear();
    const closeBtn = container.querySelector('.portal_top_tab_bar_close') as HTMLElement;
    fireEvent.click(closeBtn);
    expect(onClose).toHaveBeenCalledWith('users');
    expect(onClick).not.toHaveBeenCalled();
  });

  it('suppresses accidental tab click after horizontal drag exceeding threshold (5px)', () => {
    const onClick = vi.fn();

    const { container } = render(
      <TopTabBar tabs={sampleTabs} activeKey="index" onClick={onClick} onClose={vi.fn()} />
    );

    const bar = container.querySelector('.portal_top_tab_bar') as HTMLElement;
    const usersTab = screen.getByText('用户管理');

    // 拖拽超过 5px 阈值，应屏蔽随后的 click
    fireEvent.mouseDown(bar, { button: 0, clientX: 100 });
    fireEvent.mouseMove(bar, { clientX: 120 });
    fireEvent.mouseUp(bar);
    fireEvent.click(usersTab);

    expect(onClick).not.toHaveBeenCalled();

    // 轻微移动未超过阈值（<= 5px），应正常触发点击
    fireEvent.mouseDown(bar, { button: 0, clientX: 100 });
    fireEvent.mouseMove(bar, { clientX: 103 });
    fireEvent.mouseUp(bar);
    fireEvent.click(usersTab);

    expect(onClick).toHaveBeenCalledWith('users');
  });

  it('ends drag cleanly on window mouseup or window blur without getting stuck', () => {
    const { container } = render(
      <TopTabBar tabs={sampleTabs} activeKey="index" onClick={vi.fn()} onClose={vi.fn()} />
    );

    const bar = container.querySelector('.portal_top_tab_bar') as HTMLElement;
    bar.scrollLeft = 10;

    // 开始拖拽并在 window 上触发 mouseup
    fireEvent.mouseDown(bar, { button: 0, clientX: 100 });
    fireEvent.mouseMove(window, { clientX: 80 });
    expect(bar.scrollLeft).toBe(40); // 10 - (-20 * 1.5) = 40

    fireEvent.mouseUp(window);
    fireEvent.mouseMove(window, { clientX: 20 });
    expect(bar.scrollLeft).toBe(40); // 拖拽已结束，不再滚动

    // 开始拖拽并在 window 上触发 blur
    fireEvent.mouseDown(bar, { button: 0, clientX: 100 });
    fireEvent.mouseMove(window, { clientX: 80 });
    expect(bar.scrollLeft).toBe(70); // 40 - (-20 * 1.5) = 70

    fireEvent.blur(window);
    fireEvent.mouseMove(window, { clientX: 10 });
    expect(bar.scrollLeft).toBe(70); // blur 后拖拽结束，不再滚动
  });

  it('renders close button when home tab has closable: true', () => {
    const { container } = render(
      <TopTabBar
        tabs={[{ key: 'index', label: '可关首页', isHome: true, closable: true }]}
        activeKey="index"
        onClick={vi.fn()}
        onClose={vi.fn()}
      />
    );

    expect(container.querySelector('.portal_top_tab_bar_close')).not.toBeNull();
  });

  it('opens per-tab right-click context menu and invokes actions for the clicked tab', () => {
    const onClose = vi.fn();
    const onRefreshTab = vi.fn();
    const onCloseOthers = vi.fn();
    const onCloseAll = vi.fn();
    const onCopyTabLink = vi.fn();

    render(
      <TopTabBar
        tabs={[
          ...sampleTabs,
          { key: 'roles', label: '角色管理' },
        ]}
        activeKey="index"
        onClick={vi.fn()}
        onClose={onClose}
        onRefreshTab={onRefreshTab}
        onCloseOthers={onCloseOthers}
        onCloseAll={onCloseAll}
        onCopyTabLink={onCopyTabLink}
      />
    );

    // 右键非激活页签「用户管理」
    fireEvent.contextMenu(screen.getByText('用户管理'), { clientX: 240, clientY: 48 });
    expect(screen.getByRole('menu', { name: '页签右键菜单' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '刷新此页' }));
    expect(onRefreshTab).toHaveBeenCalledWith('users');
    expect(screen.queryByRole('menu', { name: '页签右键菜单' })).toBeNull();

    fireEvent.contextMenu(screen.getByText('用户管理'), { clientX: 240, clientY: 48 });
    fireEvent.click(screen.getByRole('button', { name: '复制链接' }));
    expect(onCopyTabLink).toHaveBeenCalledWith('users');

    fireEvent.contextMenu(screen.getByText('用户管理'), { clientX: 240, clientY: 48 });
    fireEvent.click(screen.getByRole('button', { name: '关闭其他' }));
    expect(onCloseOthers).toHaveBeenCalledWith('users');

    // 右键首页页签时，刷新、复制链接与关闭当前均应禁用
    fireEvent.contextMenu(screen.getByText('首页'), { clientX: 120, clientY: 48 });
    expect(screen.getByRole('button', { name: '刷新此页' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '复制链接' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '关闭当前' })).toBeDisabled();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu', { name: '页签右键菜单' })).toBeNull();
  });
});
