import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { ConfigProvider as AntdConfigProvider, theme as antdTheme } from 'antd';
import ThemeSwitcher from './ThemeSwitcher';
import { DEFAULT_LAYOUT_THEME_COLORS, DEFAULT_LAYOUT_THEME_CONFIG } from './constants';
import type { LayoutThemeConfig } from './types';

const createValue = (overrides: Partial<LayoutThemeConfig> = {}): Required<LayoutThemeConfig> => ({
  ...DEFAULT_LAYOUT_THEME_CONFIG,
  ...overrides,
});

describe('ThemeSwitcher', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders 5 exposed primary color dots in expanded bar and updates colorPrimary on click', () => {
    const onChange = vi.fn();
    const extraPresets = [
      ...DEFAULT_LAYOUT_THEME_COLORS,
      { label: '樱花粉', value: '#eb2f96' },
    ];

    const { container } = render(
      <ThemeSwitcher
        value={createValue({ colorPrimary: '#00b96b' })}
        resolvedDark={false}
        colorPresets={extraPresets}
        onChange={onChange}
        onReset={vi.fn()}
      />
    );

    const barDots = container.querySelectorAll('.portal_theme_switcher__bar_swatches .portal_theme_switcher__dot');
    expect(barDots).toHaveLength(5);

    const activeDot = screen.getByRole('button', { name: '切换全局主色为翡翠绿' });
    expect(activeDot).toHaveClass('portal_theme_switcher__dot--active');
    expect(activeDot).toHaveAttribute('aria-pressed', 'true');

    const blueDot = screen.getByRole('button', { name: '切换全局主色为拂晓蓝' });
    expect(blueDot).not.toHaveClass('portal_theme_switcher__dot--active');
    expect(blueDot).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(screen.getByRole('button', { name: '切换全局主色为火山橙' }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith({ colorPrimary: '#fa541c' });
  });

  it('toggles between dark and light mode via quick toggle button based on resolvedDark', () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <ThemeSwitcher
        value={createValue({ mode: 'light' })}
        resolvedDark={false}
        onChange={onChange}
        onReset={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: '切换为暗黑外观' }));
    expect(onChange).toHaveBeenCalledWith({ mode: 'dark' });

    onChange.mockClear();
    rerender(
      <ThemeSwitcher
        value={createValue({ mode: 'dark' })}
        resolvedDark
        onChange={onChange}
        onReset={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: '切换为浅色外观' }));
    expect(onChange).toHaveBeenCalledWith({ mode: 'light' });
  });

  it('expands advanced panel upward and triggers mode, normalized custom color, compact, radius, and reset', () => {
    const onChange = vi.fn();
    const onReset = vi.fn();

    const { container } = render(
      <ThemeSwitcher
        value={createValue({ colorPrimary: '#0f0' })}
        resolvedDark={false}
        onChange={onChange}
        onReset={onReset}
      />
    );

    expect(container.querySelector('.portal_theme_switcher__panel')).toBeNull();

    const expandBtn = screen.getByRole('button', { name: '展开更多主题设置' });
    fireEvent.click(expandBtn);

    const panel = container.querySelector('.portal_theme_switcher__panel') as HTMLElement;
    expect(panel).not.toBeNull();
    expect(screen.getByRole('button', { name: '收起主题面板' })).toHaveAttribute('aria-expanded', 'true');

    // 外观模式（同步联动全局与侧栏明暗）
    fireEvent.click(screen.getByRole('button', { name: '浅色' }));
    expect(onChange).toHaveBeenCalledWith({ mode: 'light' });
    fireEvent.click(screen.getByRole('button', { name: '暗黑' }));
    expect(onChange).toHaveBeenCalledWith({ mode: 'dark' });
    fireEvent.click(screen.getByRole('button', { name: '系统' }));
    expect(onChange).toHaveBeenCalledWith({ mode: 'system' });

    // 自定义取色器（3 位 #0f0 应归一化为 #00ff00）
    const colorInput = screen.getByLabelText('自定义全局主色') as HTMLInputElement;
    expect(colorInput.value).toBe('#00ff00');
    fireEvent.change(colorInput, { target: { value: '#ff00aa' } });
    expect(onChange).toHaveBeenCalledWith({ colorPrimary: '#ff00aa' });

    // 界面密度
    fireEvent.click(screen.getByRole('button', { name: '紧凑' }));
    expect(onChange).toHaveBeenCalledWith({ compact: true });
    fireEvent.click(screen.getByRole('button', { name: '标准' }));
    expect(onChange).toHaveBeenCalledWith({ compact: false });

    // 圆角大小
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    expect(onChange).toHaveBeenCalledWith({ borderRadius: 2 });
    fireEvent.click(screen.getByRole('button', { name: '10' }));
    expect(onChange).toHaveBeenCalledWith({ borderRadius: 10 });

    // 一键重置
    fireEvent.click(screen.getByRole('button', { name: '恢复默认主题' }));
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it('auto-closes expanded panel on outside mousedown and Escape keydown', () => {
    const { container } = render(
      <div>
        <div data-testid="outside-area">外部区域</div>
        <ThemeSwitcher
          value={createValue()}
          resolvedDark={false}
          onChange={vi.fn()}
          onReset={vi.fn()}
        />
      </div>
    );

    // 展开后点击内部不关闭
    fireEvent.click(screen.getByRole('button', { name: '展开更多主题设置' }));
    const panel = container.querySelector('.portal_theme_switcher__panel') as HTMLElement;
    expect(panel).not.toBeNull();
    fireEvent.mouseDown(panel);
    expect(container.querySelector('.portal_theme_switcher__panel')).not.toBeNull();

    // 点击外部区域自动关闭
    fireEvent.mouseDown(screen.getByTestId('outside-area'));
    expect(container.querySelector('.portal_theme_switcher__panel')).toBeNull();

    // 再次展开后按 Escape 自动关闭
    fireEvent.click(screen.getByRole('button', { name: '展开更多主题设置' }));
    expect(container.querySelector('.portal_theme_switcher__panel')).not.toBeNull();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(container.querySelector('.portal_theme_switcher__panel')).toBeNull();
  });

  it('injects real CSS-in-JS styles with hashId and applies absolute positioning to panel', () => {
    const { container } = render(
      <ThemeSwitcher
        value={createValue()}
        resolvedDark={false}
        onChange={vi.fn()}
        onReset={vi.fn()}
      />
    );

    const root = container.querySelector('.portal_theme_switcher') as HTMLElement;
    expect(root).not.toBeNull();
    const hashId = Array.from(root.classList).find((cls) => cls.startsWith('ez-css-'));
    expect(hashId).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '展开更多主题设置' }));
    const panel = container.querySelector('.portal_theme_switcher__panel') as HTMLElement;
    expect(panel).not.toBeNull();

    const scopedStyles = Array.from(document.head.querySelectorAll('style'))
      .map((el) => el.textContent || '')
      .filter((text) => text.includes(hashId as string))
      .join('\n');

    expect(scopedStyles).toMatch(/\.portal_theme_switcher[^{]*\.portal_theme_switcher__panel/);
    expect(getComputedStyle(panel).position).toBe('absolute');
  });

  it('renders compact badge in collapsed mode, opens Popover with matching hashId, and closes panel on collapse transition', () => {
    const onChange = vi.fn();
    const onReset = vi.fn();

    const { container, rerender } = render(
      <ThemeSwitcher
        value={createValue()}
        resolvedDark={false}
        collapsed={false}
        onChange={onChange}
        onReset={onReset}
      />
    );

    // 展开态先打开面板
    fireEvent.click(screen.getByRole('button', { name: '展开更多主题设置' }));
    expect(container.querySelector('.portal_theme_switcher__panel')).not.toBeNull();

    // 切到收起态后应自动关闭展开面板，渲染徽章按钮且不渲染快捷条
    rerender(
      <ThemeSwitcher
        value={createValue()}
        resolvedDark={false}
        collapsed
        onChange={onChange}
        onReset={onReset}
      />
    );

    expect(container.querySelector('.portal_theme_switcher__panel')).toBeNull();
    expect(container.querySelector('.portal_theme_switcher__bar')).toBeNull();

    const root = container.querySelector('.portal_theme_switcher') as HTMLElement;
    const rootHashId = Array.from(root.classList).find((cls) => cls.startsWith('ez-css-'));
    expect(rootHashId).toBeTruthy();

    const compactBtn = container.querySelector('.portal_theme_switcher__compact_btn') as HTMLElement;
    expect(compactBtn).not.toBeNull();
    fireEvent.click(compactBtn);

    const popover = document.querySelector('.portal_theme_switcher_popover') as HTMLElement;
    expect(popover).not.toBeNull();
    expect(popover).toHaveClass(rootHashId as string);
    expect(popover.querySelectorAll('.portal_theme_switcher__dot')).toHaveLength(5);

    fireEvent.click(screen.getByRole('button', { name: '切换全局主色为极客靛' }));
    expect(onChange).toHaveBeenCalledWith({ colorPrimary: '#4c6fff' });

    fireEvent.click(screen.getByRole('button', { name: '紧凑' }));
    expect(onChange).toHaveBeenCalledWith({ compact: true });

    fireEvent.click(screen.getByRole('button', { name: '恢复默认主题' }));
    expect(onReset).toHaveBeenCalledTimes(1);

    // 从收起态切回展开态后，此前展开面板应保持关闭
    rerender(
      <ThemeSwitcher
        value={createValue()}
        resolvedDark={false}
        collapsed={false}
        onChange={onChange}
        onReset={onReset}
      />
    );
    expect(container.querySelector('.portal_theme_switcher__panel')).toBeNull();
  });

  it('uses opaque light panel background and valid token fallbacks when rendered standalone (H1 regression)', () => {
    const { container } = render(
      <ThemeSwitcher
        value={createValue()}
        resolvedDark={false}
        onChange={vi.fn()}
        onReset={vi.fn()}
      />
    );

    const root = container.querySelector('.portal_theme_switcher') as HTMLElement;
    const hashId = Array.from(root.classList).find((cls) => cls.startsWith('ez-css-'));
    expect(hashId).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '展开更多主题设置' }));
    const panel = container.querySelector('.portal_theme_switcher__panel') as HTMLElement;
    expect(panel).not.toBeNull();

    // 校验面板使用不透明亮色背景（非 rgba(0, 0, 0, 0.04)）及独立渲染 Token fallback 均非空
    const rootStyle = getComputedStyle(root);
    const panelStyle = getComputedStyle(panel);
    const floatingBgVar = rootStyle.getPropertyValue('--pts-floating-bg').trim();
    const textVar = rootStyle.getPropertyValue('--pts-text').trim();
    const borderVar = rootStyle.getPropertyValue('--pts-panel-border').trim();

    expect(textVar).toBeTruthy();
    expect(borderVar).toBeTruthy();
    expect(floatingBgVar).toBeTruthy();
    expect(floatingBgVar).not.toContain('rgba(0, 0, 0, 0.04)');

    const scopedStyles = Array.from(document.head.querySelectorAll('style'))
      .map((el) => el.textContent || '')
      .filter((text) => text.includes(hashId as string))
      .join('\n');
    expect(scopedStyles).toContain('--pts-floating-bg:var(--ez-theme-switcher-panel-bg, #ffffff)');
    expect(panelStyle.backgroundColor).not.toBe('rgba(0, 0, 0, 0.04)');
    expect(['rgb(255, 255, 255)', 'var(--pts-floating-bg)', '']).toContain(
      panelStyle.backgroundColor,
    );
  });

  it('shows all presets inside expanded panel when colorPresets has more than 5 items and normalizes rgb() colorPrimary (M2/M4 regression)', () => {
    const onChange = vi.fn();
    const sixPresets = [
      ...DEFAULT_LAYOUT_THEME_COLORS,
      { label: '樱花粉', value: '#eb2f96' },
    ];

    const { container } = render(
      <ThemeSwitcher
        value={createValue({ colorPrimary: 'rgb(22, 119, 255)' })}
        resolvedDark={false}
        colorPresets={sixPresets}
        onChange={onChange}
        onReset={vi.fn()}
      />
    );

    // 快捷条仍只展示前 5 项，且 rgb(22, 119, 255) 能等价命中 #1677ff（拂晓蓝）
    const barDots = container.querySelectorAll('.portal_theme_switcher__bar_swatches .portal_theme_switcher__dot');
    expect(barDots).toHaveLength(5);
    const blueBarDot = container.querySelector(
      '.portal_theme_switcher__bar_swatches [data-color-value="#1677ff"]'
    ) as HTMLElement;
    expect(blueBarDot).toHaveClass('portal_theme_switcher__dot--active');
    expect(blueBarDot).toHaveAttribute('aria-pressed', 'true');

    // 展开高级面板后，面板内应展示全部 6 项并显示归一化后的 #1677FF
    fireEvent.click(screen.getByRole('button', { name: '展开更多主题设置' }));
    expect(container.querySelector('.portal_theme_switcher__hex')).toHaveTextContent('#1677FF');

    const panelDots = container.querySelectorAll('.portal_theme_switcher__panel .portal_theme_switcher__dot');
    expect(panelDots).toHaveLength(6);

    const sixthPanelDot = container.querySelector(
      '.portal_theme_switcher__panel [data-color-value="#eb2f96"]'
    ) as HTMLElement;
    expect(sixthPanelDot).not.toBeNull();
    fireEvent.click(sixthPanelDot);
    expect(onChange).toHaveBeenCalledWith({ colorPrimary: '#eb2f96' });
  });

  it('renders both ez_theme_switcher and portal_theme_switcher root classes and provides dark CSS variable fallbacks when resolvedDark=true under default light Antd theme', () => {
    const { container, rerender } = render(
      <ThemeSwitcher
        value={createValue({ mode: 'dark', siderTheme: 'dark' })}
        resolvedDark
        collapsed={false}
        onChange={vi.fn()}
        onReset={vi.fn()}
      />
    );

    const expandedRoot = container.querySelector('.ez_theme_switcher') as HTMLElement;
    expect(expandedRoot).not.toBeNull();
    expect(expandedRoot).toHaveClass('ez_theme_switcher');
    expect(expandedRoot).toHaveClass('portal_theme_switcher');
    expect(expandedRoot).toHaveClass('portal_theme_switcher--dark');
    expect(expandedRoot).not.toHaveClass('portal_theme_switcher--collapsed');

    const hashId = Array.from(expandedRoot.classList).find((cls) => cls.startsWith('ez-css-'));
    expect(hashId).toBeTruthy();

    const scopedStyles = Array.from(document.head.querySelectorAll('style'))
      .map((el) => el.textContent || '')
      .filter((text) => text.includes(hashId as string))
      .join('\n');

    expect(scopedStyles).toContain('portal_theme_switcher--dark');
    expect(scopedStyles).toContain('--pts-text:var(--ez-theme-switcher-text, var(--portal-sidebar-text, #e5edff))');
    expect(scopedStyles).toContain('--pts-muted:var(--ez-theme-switcher-muted, var(--portal-sidebar-text-muted, #92a0bf))');
    expect(scopedStyles).toContain('--pts-bar-bg:var(--ez-theme-switcher-bar-bg, var(--portal-sidebar-panel, #151f35))');
    expect(scopedStyles).toContain('--pts-floating-bg:var(--ez-theme-switcher-panel-bg, var(--portal-sidebar-panel, #151f35))');
    expect(scopedStyles).toContain('--pts-panel-border:var(--ez-theme-switcher-border, var(--portal-sidebar-panel-border, #233153))');

    const expandedStyle = getComputedStyle(expandedRoot);
    expect(expandedStyle.getPropertyValue('--pts-text')).toContain('#e5edff');
    expect(expandedStyle.getPropertyValue('--pts-bar-bg')).toContain('#151f35');
    expect(expandedStyle.getPropertyValue('--pts-floating-bg')).toContain('#151f35');
    expect(expandedStyle.getPropertyValue('--pts-panel-border')).toContain('#233153');

    rerender(
      <ThemeSwitcher
        value={createValue({ mode: 'dark', siderTheme: 'dark' })}
        resolvedDark
        collapsed
        onChange={vi.fn()}
        onReset={vi.fn()}
      />
    );

    const collapsedRoot = container.querySelector('.ez_theme_switcher') as HTMLElement;
    expect(collapsedRoot).not.toBeNull();
    expect(collapsedRoot).toHaveClass('ez_theme_switcher');
    expect(collapsedRoot).toHaveClass('portal_theme_switcher');
    expect(collapsedRoot).toHaveClass('portal_theme_switcher--collapsed');
    expect(collapsedRoot).toHaveClass('portal_theme_switcher--dark');
  });

  it('uses dark-mode surface and text tokens when resolvedDark=false under dark outer AntdConfigProvider', () => {
    const darkTokens = antdTheme.getDesignToken({
      algorithm: antdTheme.darkAlgorithm,
    });

    const { container } = render(
      <AntdConfigProvider theme={{ algorithm: antdTheme.darkAlgorithm }}>
        <ThemeSwitcher
          value={createValue({ mode: 'light', siderTheme: 'light' })}
          resolvedDark={false}
          onChange={vi.fn()}
          onReset={vi.fn()}
        />
      </AntdConfigProvider>
    );

    const root = container.querySelector('.portal_theme_switcher') as HTMLElement;
    expect(root).not.toBeNull();
    expect(root).not.toHaveClass('portal_theme_switcher--dark');

    const hashId = Array.from(root.classList).find((cls) => cls.startsWith('ez-css-'));
    expect(hashId).toBeTruthy();

    const scopedStyles = Array.from(document.head.querySelectorAll('style'))
      .map((el) => el.textContent || '')
      .filter((text) => text.includes(hashId as string))
      .join('\n');

    expect(scopedStyles).toContain(`--pts-floating-bg:var(--ez-theme-switcher-panel-bg, ${darkTokens.colorBgElevated})`);
    expect(scopedStyles).not.toContain('--pts-floating-bg:var(--ez-theme-switcher-panel-bg, #ffffff)');
    expect(scopedStyles).toContain(`--pts-text:var(--ez-theme-switcher-text, var(--portal-sidebar-text, ${darkTokens.colorText}))`);

    const rootStyle = getComputedStyle(root);
    expect(rootStyle.getPropertyValue('--pts-floating-bg')).toContain(darkTokens.colorBgElevated);
    expect(rootStyle.getPropertyValue('--pts-text')).toContain(darkTokens.colorText);
  });

  it('throttles custom color picker trailing edge to 80ms with latest onChange and cancels pending call on preset or reset', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));

    const onChange1 = vi.fn();
    const onChange2 = vi.fn();
    const onReset = vi.fn();

    const { rerender } = render(
      <ThemeSwitcher
        value={createValue()}
        resolvedDark={false}
        onChange={onChange1}
        onReset={onReset}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: '展开更多主题设置' }));
    const colorInput = screen.getByLabelText('自定义全局主色') as HTMLInputElement;

    // 首次拖动立即触发
    fireEvent.change(colorInput, { target: { value: '#112233' } });
    expect(onChange1).toHaveBeenCalledTimes(1);
    expect(onChange1).toHaveBeenCalledWith({ colorPrimary: '#112233' });

    // 80ms 内连续拖动并替换 onChange prop，尾沿回调应使用最新的 onChange2
    act(() => {
      vi.advanceTimersByTime(20);
    });
    fireEvent.change(colorInput, { target: { value: '#223344' } });

    rerender(
      <ThemeSwitcher
        value={createValue({ colorPrimary: '#112233' })}
        resolvedDark={false}
        onChange={onChange2}
        onReset={onReset}
      />
    );

    act(() => {
      vi.advanceTimersByTime(20);
    });
    fireEvent.change(colorInput, { target: { value: '#334455' } });
    expect(onChange1).toHaveBeenCalledTimes(1);
    expect(onChange2).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(40);
    });
    expect(onChange1).toHaveBeenCalledTimes(1);
    expect(onChange2).toHaveBeenCalledTimes(1);
    expect(onChange2).toHaveBeenCalledWith({ colorPrimary: '#334455' });

    // 点击预设色点应取消尚未执行的尾沿节流
    onChange2.mockClear();
    act(() => {
      vi.advanceTimersByTime(100);
    });
    fireEvent.change(colorInput, { target: { value: '#445566' } });
    expect(onChange2).toHaveBeenCalledWith({ colorPrimary: '#445566' });

    act(() => {
      vi.advanceTimersByTime(10);
    });
    fireEvent.change(colorInput, { target: { value: '#556677' } });
    fireEvent.click(screen.getByRole('button', { name: '切换全局主色为翡翠绿' }));
    expect(onChange2).toHaveBeenLastCalledWith({ colorPrimary: '#00b96b' });

    onChange2.mockClear();
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(onChange2).not.toHaveBeenCalled();

    // 点击重置同样应取消尚未执行的尾沿节流
    fireEvent.change(colorInput, { target: { value: '#667788' } });
    expect(onChange2).toHaveBeenCalledWith({ colorPrimary: '#667788' });

    act(() => {
      vi.advanceTimersByTime(10);
    });
    fireEvent.change(colorInput, { target: { value: '#778899' } });
    fireEvent.click(screen.getByRole('button', { name: '恢复默认主题' }));
    expect(onReset).toHaveBeenCalledTimes(1);

    onChange2.mockClear();
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(onChange2).not.toHaveBeenCalled();
  });
});
