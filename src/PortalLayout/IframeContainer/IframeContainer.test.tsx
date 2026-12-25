import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { ConfigProvider, theme } from 'antd';
import IframeContainer from './IframeContainer';

describe('PortalLayout IframeContainer', () => {
  beforeEach(() => {
    vi.useRealTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it.each([
    [undefined],
    [''],
    ['   '],
    ['http://[invalid'],
  ])('renders invalid state without iframe for invalid or malformed src: %s', (src) => {
    const { container } = render(
      <IframeContainer
        src={src}
        invalidTitle="无效地址"
        invalidDescription="请检查菜单配置"
      />
    );

    expect(container.querySelector('iframe')).toBeNull();
    expect(container.querySelector('.portal_iframe_container_error')).not.toBeNull();
    expect(screen.getByText('无效地址')).toBeInTheDocument();
    expect(screen.getByText('请检查菜单配置')).toBeInTheDocument();
  });

  it('renders iframe without deprecated scrolling attribute, shows loading initially, and clears loading on load', () => {
    const onLoad = vi.fn();
    const { container } = render(
      <IframeContainer
        title="用户管理"
        src="/app/users"
        loadingText="正在加载..."
        onLoad={onLoad}
      />
    );

    const iframe = container.querySelector('iframe') as HTMLIFrameElement;
    expect(iframe).not.toBeNull();
    expect(iframe).toHaveAttribute('title', '用户管理');
    expect(iframe).toHaveAttribute('src', '/app/users');
    expect(iframe.hasAttribute('scrolling')).toBe(false);
    expect(screen.getByText('正在加载...')).toBeInTheDocument();

    fireEvent.load(iframe);

    expect(screen.queryByText('正在加载...')).toBeNull();
    expect(onLoad).toHaveBeenCalledWith(iframe);
  });

  it('shows timeout overlay after timeoutMs and reloads with __t= when reload button is clicked', () => {
    vi.useFakeTimers();
    vi.spyOn(Date, 'now').mockReturnValue(1700000000000);

    const { container } = render(
      <IframeContainer
        title="报表中心"
        src="/reports?type=day"
        timeoutMs={3000}
        timeoutTitle="加载超时"
        reloadButtonText="重试加载"
      />
    );

    expect(container.querySelector('.portal_iframe_container_loading')).not.toBeNull();

    act(() => {
      vi.advanceTimersByTime(3000);
    });

    expect(container.querySelector('.portal_iframe_container_timeout')).not.toBeNull();
    expect(screen.getByText('加载超时')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '重新加载' }));

    expect(container.querySelector('.portal_iframe_container_timeout')).toBeNull();
    expect(container.querySelector('.portal_iframe_container_loading')).not.toBeNull();
    const iframe = container.querySelector('iframe') as HTMLIFrameElement;
    expect(iframe.getAttribute('src')).toBe('/reports?type=day&__t=1700000000000');
  });

  it('reloads iframe with __r= when reloadToken changes', () => {
    const { container, rerender } = render(
      <IframeContainer title="订单" src="/orders" reloadToken={0} />
    );

    let iframe = container.querySelector('iframe') as HTMLIFrameElement;
    expect(iframe).toHaveAttribute('src', '/orders?__r=0');
    fireEvent.load(iframe);
    expect(container.querySelector('.portal_iframe_container_loading')).toBeNull();

    rerender(<IframeContainer title="订单" src="/orders" reloadToken={1} />);

    iframe = container.querySelector('iframe') as HTMLIFrameElement;
    expect(iframe).toHaveAttribute('src', '/orders?__r=1');
    expect(container.querySelector('.portal_iframe_container_loading')).not.toBeNull();
  });

  it('preserves host/origin for protocol-relative and leading-space absolute URLs on reloadToken change and reload click', () => {
    vi.useFakeTimers();
    vi.spyOn(Date, 'now').mockReturnValue(1700000000123);

    const { container, rerender } = render(
      <IframeContainer
        title="CDN应用"
        src="//cdn.example.com/app"
        timeoutMs={1000}
      />
    );

    let iframe = container.querySelector('iframe') as HTMLIFrameElement;
    expect(iframe).toHaveAttribute('src', '//cdn.example.com/app');

    rerender(
      <IframeContainer
        title="CDN应用"
        src="//cdn.example.com/app"
        reloadToken={1}
        timeoutMs={1000}
      />
    );
    iframe = container.querySelector('iframe') as HTMLIFrameElement;
    const reloadedSrc = iframe.getAttribute('src') || '';
    expect(reloadedSrc).toContain('cdn.example.com/app');
    expect(reloadedSrc).toContain('__r=1');
    expect(reloadedSrc).not.toBe('/app?__r=1');

    // 带前后空白的绝对地址也应保留 origin，且超时点击重新加载后追加 __t=
    rerender(
      <IframeContainer
        title="外链应用"
        src="  https://cdn.example.com/app  "
        timeoutMs={1000}
      />
    );
    iframe = container.querySelector('iframe') as HTMLIFrameElement;
    expect(iframe).toHaveAttribute('src', 'https://cdn.example.com/app');

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    fireEvent.click(screen.getByRole('button', { name: '重新加载' }));

    iframe = container.querySelector('iframe') as HTMLIFrameElement;
    expect(iframe.getAttribute('src')).toBe('https://cdn.example.com/app?__t=1700000000123');
  });

  it('clears timeout timer cleanly on unmount while loading', () => {
    vi.useFakeTimers();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const { unmount } = render(
      <IframeContainer title="待卸载" src="/slow" timeoutMs={2000} />
    );

    expect(vi.getTimerCount()).toBeGreaterThan(0);
    unmount();

    act(() => {
      vi.advanceTimersByTime(5000);
    });

    expect(vi.getTimerCount()).toBe(0);
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it('hides iframe via loading modifier class while loading and reveals it on load or timeout', () => {
    vi.useFakeTimers();
    const { container, rerender } = render(
      <ConfigProvider theme={{ algorithm: theme.darkAlgorithm }}>
        <IframeContainer title="服务注册" src="/eureka-fe/admin/application/list" timeoutMs={2000} />
      </ConfigProvider>
    );

    const iframe = container.querySelector('iframe') as HTMLIFrameElement;
    const loadingOverlay = container.querySelector('.portal_iframe_container_loading') as HTMLElement;
    expect(iframe).toHaveClass('portal_iframe_container_frame_loading');
    expect(loadingOverlay).not.toBeNull();
    expect(getComputedStyle(loadingOverlay).backgroundColor).toBe('rgb(0, 0, 0)');
    expect(getComputedStyle(iframe).opacity).toBe('0');

    fireEvent.load(iframe);
    expect(iframe).not.toHaveClass('portal_iframe_container_frame_loading');
    expect(container.querySelector('.portal_iframe_container_loading')).toBeNull();

    rerender(
      <ConfigProvider theme={{ algorithm: theme.darkAlgorithm }}>
        <IframeContainer
          title="服务注册"
          src="/eureka-fe/admin/application/list"
          reloadToken={1}
          timeoutMs={2000}
        />
      </ConfigProvider>
    );
    expect(iframe).toHaveClass('portal_iframe_container_frame_loading');

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(iframe).not.toHaveClass('portal_iframe_container_frame_loading');
    expect(container.querySelector('.portal_iframe_container_timeout')).not.toBeNull();
  });
});
