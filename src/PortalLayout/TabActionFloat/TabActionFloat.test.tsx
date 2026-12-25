import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import TabActionFloat from './TabActionFloat';

describe('PortalLayout TabActionFloat', () => {
  it('opens action menu on hover and click, and invokes all base action callbacks', () => {
    const onRefresh = vi.fn();
    const onCloseCurrent = vi.fn();
    const onCloseOthers = vi.fn();
    const onCloseAll = vi.fn();
    const onCopyLink = vi.fn();

    const { container } = render(
      <TabActionFloat
        hasActiveTab
        canCloseCurrent
        onRefresh={onRefresh}
        onCloseCurrent={onCloseCurrent}
        onCloseOthers={onCloseOthers}
        onCloseAll={onCloseAll}
        onCopyLink={onCopyLink}
      />
    );

    const root = container.querySelector('.portal_tab_action_float') as HTMLElement;
    expect(container.querySelector('.portal_tab_action_float_menu')).toBeNull();

    // 悬停展开
    fireEvent.mouseEnter(root);
    expect(container.querySelector('.portal_tab_action_float_menu')).not.toBeNull();

    fireEvent.mouseLeave(root);
    expect(container.querySelector('.portal_tab_action_float_menu')).toBeNull();

    // 点击按钮切换展开并触发各操作
    const trigger = screen.getByRole('button', { name: '页签操作' });
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('button', { name: '刷新当前' }));
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(container.querySelector('.portal_tab_action_float_menu')).toBeNull();

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('button', { name: '关闭当前' }));
    expect(onCloseCurrent).toHaveBeenCalledTimes(1);

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('button', { name: '关闭其他' }));
    expect(onCloseOthers).toHaveBeenCalledTimes(1);

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('button', { name: '关闭全部' }));
    expect(onCloseAll).toHaveBeenCalledTimes(1);

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('button', { name: '复制链接' }));
    expect(onCopyLink).toHaveBeenCalledTimes(1);
  });

  it('respects disabled state guards for each action and when hasActiveTab is false', () => {
    const onRefresh = vi.fn();
    const onCloseCurrent = vi.fn();

    const { rerender } = render(
      <TabActionFloat
        hasActiveTab
        canRefreshCurrent={false}
        canCloseCurrent={false}
        canCloseOthers={false}
        canCloseAll={false}
        canCopyLink={false}
        onRefresh={onRefresh}
        onCloseCurrent={onCloseCurrent}
        onCloseOthers={vi.fn()}
        onCloseAll={vi.fn()}
        onCopyLink={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: '页签操作' }));

    expect(screen.getByRole('button', { name: '刷新当前' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '关闭当前' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '关闭其他' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '关闭全部' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '复制链接' })).toBeDisabled();

    rerender(
      <TabActionFloat
        hasActiveTab={false}
        canRefreshCurrent
        canCloseCurrent
        canCloseOthers
        canCloseAll
        canCopyLink
        onRefresh={onRefresh}
        onCloseCurrent={onCloseCurrent}
        onCloseOthers={vi.fn()}
        onCloseAll={vi.fn()}
        onCopyLink={vi.fn()}
      />
    );

    expect(screen.getByRole('button', { name: '刷新当前' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '关闭当前' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '关闭其他' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '关闭全部' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '复制链接' })).toBeDisabled();
  });

  it('renders and invokes extraActions', () => {
    const onExtra = vi.fn();

    render(
      <TabActionFloat
        hasActiveTab
        canCloseCurrent
        onRefresh={vi.fn()}
        onCloseCurrent={vi.fn()}
        onCloseOthers={vi.fn()}
        onCloseAll={vi.fn()}
        onCopyLink={vi.fn()}
        extraActions={[
          { key: 'pin', label: '固定页签', onClick: onExtra },
          { key: 'disabled-extra', label: '禁用操作', disabled: true, onClick: vi.fn() },
        ]}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: '页签操作' }));

    expect(screen.getByRole('button', { name: '禁用操作' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '固定页签' }));
    expect(onExtra).toHaveBeenCalledTimes(1);
  });

  it('supports compact header placement with quick refresh, click-only dropdown, and Escape/outside/blur dismiss', () => {
    const onRefresh = vi.fn();
    const onCloseCurrent = vi.fn();
    const onCloseOthers = vi.fn();
    const onCloseAll = vi.fn();
    const onCopyLink = vi.fn();

    const { container } = render(
      <TabActionFloat
        placement="header"
        hasActiveTab
        canRefreshCurrent
        canCloseCurrent
        onRefresh={onRefresh}
        onCloseCurrent={onCloseCurrent}
        onCloseOthers={onCloseOthers}
        onCloseAll={onCloseAll}
        onCopyLink={onCopyLink}
      />
    );

    const headerRoot = container.querySelector('.portal_tab_action_header') as HTMLElement;
    expect(headerRoot).not.toBeNull();
    expect(container.querySelector('.portal_tab_action_float')).toBeNull();

    // 顶栏模式不支持悬停误触展开
    fireEvent.mouseEnter(headerRoot);
    expect(container.querySelector('.portal_tab_action_float_menu')).toBeNull();

    // 一键刷新按钮直接触发刷新
    fireEvent.click(screen.getByRole('button', { name: '刷新当前' }));
    expect(onRefresh).toHaveBeenCalledTimes(1);

    // 点击更多触发器展开分组菜单，且菜单内不重复展示「刷新当前」
    const trigger = screen.getByRole('button', { name: '页签操作' });
    fireEvent.click(trigger);
    const menu = container.querySelector('.portal_tab_action_float_menu') as HTMLElement;
    expect(menu).not.toBeNull();
    expect(menu.querySelector('[aria-label="刷新当前"]')).toBeNull();
    expect(menu.querySelector('[aria-label="复制链接"]')).not.toBeNull();

    // Escape 自动关闭
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(container.querySelector('.portal_tab_action_float_menu')).toBeNull();

    // window blur（焦点切入 iframe）自动关闭
    fireEvent.click(trigger);
    expect(container.querySelector('.portal_tab_action_float_menu')).not.toBeNull();
    fireEvent.blur(window);
    expect(container.querySelector('.portal_tab_action_float_menu')).toBeNull();

    // 点击菜单外部自动关闭
    fireEvent.click(trigger);
    fireEvent.mouseDown(document.body);
    expect(container.querySelector('.portal_tab_action_float_menu')).toBeNull();

    // 移动端（<= 767.98px）应随 TopTabBar 一并隐藏
    const allStyles = Array.from(document.head.querySelectorAll('style'))
      .map((el) => el.textContent || '')
      .join('\n');
    expect(allStyles).toMatch(
      /@media\s*\(max-width:\s*767\.98px\)\{[^}]*\.portal_tab_action_header\{[^}]*display:none/,
    );
  });
});
