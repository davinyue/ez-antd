import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { theme as antdTheme } from 'antd';
import { parseColorToRgba } from '../theme';
import { DEFAULT_LAYOUT_THEME_CONFIG } from './constants';
import {
  EZ_THEME_SYNC_MESSAGE_TYPE,
  EZ_THEME_SYNC_REQUEST_TYPE,
  EZ_THEME_SYNC_STORAGE_KEY,
  broadcastThemeToIframe,
  buildAntdThemeFromLayoutConfig,
  createThemeSyncMessage,
  getSafeSameOrigin,
  normalizeSyncComparableColor,
  parseLayoutThemeSyncPayload,
  readPersistedLayoutTheme,
  readSyncedLayoutTheme,
  writeSyncedLayoutTheme,
  type LayoutThemeSyncPayload,
} from './themeSync';
import { useSyncedLayoutTheme } from './useSyncedLayoutTheme';

describe('themeSync & useSyncedLayoutTheme', () => {
  const originalParentDescriptor = Object.getOwnPropertyDescriptor(window, 'parent');
  const originalMatchMediaDescriptor = Object.getOwnPropertyDescriptor(window, 'matchMedia');
  let originalBodyBg = '';
  let originalBodyColor = '';

  beforeEach(() => {
    window.localStorage.clear();
    originalBodyBg = document.body.style.backgroundColor;
    originalBodyColor = document.body.style.color;
    vi.restoreAllMocks();
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  });

  afterEach(() => {
    window.localStorage.clear();
    document.body.style.backgroundColor = originalBodyBg;
    document.body.style.color = originalBodyColor;
    if (originalParentDescriptor) {
      Object.defineProperty(window, 'parent', originalParentDescriptor);
    } else {
      Object.defineProperty(window, 'parent', {
        configurable: true,
        value: window,
      });
    }
    if (originalMatchMediaDescriptor) {
      Object.defineProperty(window, 'matchMedia', originalMatchMediaDescriptor);
    } else {
      delete (window as Partial<Window>).matchMedia;
    }
    vi.restoreAllMocks();
  });

  it('parseLayoutThemeSyncPayload validates light/dark/system and falls back invalid fields safely', () => {
    expect(
      parseLayoutThemeSyncPayload({
        mode: 'light',
        colorPrimary: '#00b96b',
        compact: true,
        borderRadius: 10,
      }),
    ).toEqual({
      mode: 'light',
      siderTheme: 'light',
      resolvedDark: false,
      colorPrimary: '#00b96b',
      compact: true,
      borderRadius: 10,
    });

    expect(
      parseLayoutThemeSyncPayload({
        mode: 'dark',
        colorPrimary: '  #722ed1  ',
        compact: false,
        borderRadius: 2,
      }),
    ).toEqual({
      mode: 'dark',
      siderTheme: 'dark',
      resolvedDark: true,
      colorPrimary: '#722ed1',
      compact: false,
      borderRadius: 2,
    });

    expect(parseLayoutThemeSyncPayload({ mode: 'system' }, true)).toEqual({
      mode: 'system',
      siderTheme: 'dark',
      resolvedDark: true,
      colorPrimary: DEFAULT_LAYOUT_THEME_CONFIG.colorPrimary,
      compact: DEFAULT_LAYOUT_THEME_CONFIG.compact,
      borderRadius: DEFAULT_LAYOUT_THEME_CONFIG.borderRadius,
    });

    expect(parseLayoutThemeSyncPayload({ mode: 'system', resolvedDark: false }, true)).toEqual({
      mode: 'system',
      siderTheme: 'light',
      resolvedDark: false,
      colorPrimary: DEFAULT_LAYOUT_THEME_CONFIG.colorPrimary,
      compact: DEFAULT_LAYOUT_THEME_CONFIG.compact,
      borderRadius: DEFAULT_LAYOUT_THEME_CONFIG.borderRadius,
    });

    // 无效输入返回 null
    expect(parseLayoutThemeSyncPayload(null)).toBeNull();
    expect(parseLayoutThemeSyncPayload(undefined)).toBeNull();
    expect(parseLayoutThemeSyncPayload('dark')).toBeNull();
    expect(parseLayoutThemeSyncPayload(123)).toBeNull();
    expect(parseLayoutThemeSyncPayload({})).toBeNull();
    expect(parseLayoutThemeSyncPayload({ mode: 'invalid' })).toBeNull();

    // borderRadius 越界或非法值回退默认值；边界值 0 / 32 保留
    expect(parseLayoutThemeSyncPayload({ mode: 'light', borderRadius: -1 })?.borderRadius).toBe(
      DEFAULT_LAYOUT_THEME_CONFIG.borderRadius,
    );
    expect(parseLayoutThemeSyncPayload({ mode: 'light', borderRadius: 33 })?.borderRadius).toBe(
      DEFAULT_LAYOUT_THEME_CONFIG.borderRadius,
    );
    expect(parseLayoutThemeSyncPayload({ mode: 'light', borderRadius: Number.NaN })?.borderRadius).toBe(
      DEFAULT_LAYOUT_THEME_CONFIG.borderRadius,
    );
    expect(parseLayoutThemeSyncPayload({ mode: 'light', borderRadius: '10' })?.borderRadius).toBe(
      DEFAULT_LAYOUT_THEME_CONFIG.borderRadius,
    );
    expect(parseLayoutThemeSyncPayload({ mode: 'light', borderRadius: 0 })?.borderRadius).toBe(0);
    expect(parseLayoutThemeSyncPayload({ mode: 'light', borderRadius: 32 })?.borderRadius).toBe(32);

    // 空 colorPrimary 回退默认值
    expect(parseLayoutThemeSyncPayload({ mode: 'light', colorPrimary: '' })?.colorPrimary).toBe(
      DEFAULT_LAYOUT_THEME_CONFIG.colorPrimary,
    );
    expect(parseLayoutThemeSyncPayload({ mode: 'light', colorPrimary: '   ' })?.colorPrimary).toBe(
      DEFAULT_LAYOUT_THEME_CONFIG.colorPrimary,
    );
    expect(parseLayoutThemeSyncPayload({ mode: 'light', colorPrimary: 42 })?.colorPrimary).toBe(
      DEFAULT_LAYOUT_THEME_CONFIG.colorPrimary,
    );
  });

  it('readSyncedLayoutTheme and writeSyncedLayoutTheme handle round-trip, corrupted JSON, and storage errors', () => {
    const payload: LayoutThemeSyncPayload = {
      mode: 'dark',
      siderTheme: 'dark',
      resolvedDark: true,
      colorPrimary: '#00b96b',
      compact: true,
      borderRadius: 10,
    };

    expect(readSyncedLayoutTheme()).toBeNull();
    expect(writeSyncedLayoutTheme(payload)).toBe(true);
    expect(readSyncedLayoutTheme()).toEqual(payload);
    // 幂等重复写入仍返回 true
    expect(writeSyncedLayoutTheme(payload)).toBe(true);

    // 自定义 storageKey 隔离
    expect(readSyncedLayoutTheme('custom:theme-key')).toBeNull();
    expect(writeSyncedLayoutTheme({ ...payload, mode: 'light', siderTheme: 'light', resolvedDark: false }, 'custom:theme-key')).toBe(true);
    expect(readSyncedLayoutTheme('custom:theme-key')?.mode).toBe('light');
    expect(readSyncedLayoutTheme()?.mode).toBe('dark');

    // 损坏 JSON 或非法结构返回 null
    window.localStorage.setItem(EZ_THEME_SYNC_STORAGE_KEY, '{not-valid-json');
    expect(readSyncedLayoutTheme()).toBeNull();
    window.localStorage.setItem(EZ_THEME_SYNC_STORAGE_KEY, JSON.stringify({ mode: 'broken' }));
    expect(readSyncedLayoutTheme()).toBeNull();

    // localStorage 抛异常时优雅降级返回 null / false
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    expect(readSyncedLayoutTheme()).toBeNull();
    expect(writeSyncedLayoutTheme(payload)).toBe(false);
  });

  it('broadcastThemeToIframe posts EZ_THEME_SYNC_MESSAGE_TYPE with same-origin targetOrigin and handles missing contentWindow', () => {
    const payload: LayoutThemeSyncPayload = {
      mode: 'dark',
      siderTheme: 'dark',
      resolvedDark: true,
      colorPrimary: '#00b96b',
      compact: true,
      borderRadius: 8,
    };

    const postMessageSpy = vi.fn();
    const mockIframe = {
      contentWindow: {
        postMessage: postMessageSpy,
      },
    } as unknown as HTMLIFrameElement;

    broadcastThemeToIframe(mockIframe, payload);
    expect(postMessageSpy).toHaveBeenCalledTimes(1);
    expect(postMessageSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        type: EZ_THEME_SYNC_MESSAGE_TYPE,
        storageKey: EZ_THEME_SYNC_STORAGE_KEY,
        payload,
        timestamp: expect.any(Number),
      }),
      window.location.origin,
    );

    // 自定义 channelKey
    postMessageSpy.mockClear();
    broadcastThemeToIframe(mockIframe, payload, 'custom:channel');
    expect(postMessageSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        type: EZ_THEME_SYNC_MESSAGE_TYPE,
        storageKey: 'custom:channel',
        payload,
      }),
      window.location.origin,
    );

    // null / 缺失 contentWindow / postMessage 抛异常时不崩溃
    expect(() => broadcastThemeToIframe(null, payload)).not.toThrow();
    expect(() => broadcastThemeToIframe(undefined, payload)).not.toThrow();
    expect(() =>
      broadcastThemeToIframe({ contentWindow: null } as unknown as HTMLIFrameElement, payload),
    ).not.toThrow();
    expect(() =>
      broadcastThemeToIframe(
        {
          contentWindow: {
            postMessage: () => {
              throw new Error('Blocked');
            },
          },
        } as unknown as HTMLIFrameElement,
        payload,
      ),
    ).not.toThrow();
  });

  it('buildAntdThemeFromLayoutConfig constructs light/dark, compact, and token config accurately', () => {
    const lightTheme = buildAntdThemeFromLayoutConfig({
      resolvedDark: false,
      colorPrimary: '#1677ff',
      compact: false,
      borderRadius: 6,
    });
    expect(lightTheme.algorithm).toEqual([antdTheme.defaultAlgorithm]);
    expect(lightTheme.token).toEqual({
      colorPrimary: '#1677ff',
      colorInfo: '#1677ff',
      colorLink: '#1677ff',
      borderRadius: 6,
    });

    const darkCompactTheme = buildAntdThemeFromLayoutConfig({
      resolvedDark: true,
      colorPrimary: '#00b96b',
      compact: true,
      borderRadius: 10,
    });
    expect(darkCompactTheme.algorithm).toEqual([
      antdTheme.darkAlgorithm,
      antdTheme.compactAlgorithm,
    ]);
    expect(darkCompactTheme.token).toEqual({
      colorPrimary: '#00b96b',
      colorInfo: '#00b96b',
      colorLink: '#00b96b',
      borderRadius: 10,
    });
  });

  it('useSyncedLayoutTheme reads initial localStorage synchronously and reacts to StorageEvent', () => {
    const initialPayload: LayoutThemeSyncPayload = {
      mode: 'dark',
      siderTheme: 'dark',
      resolvedDark: true,
      colorPrimary: '#00b96b',
      compact: true,
      borderRadius: 10,
    };
    writeSyncedLayoutTheme(initialPayload);

    const { result } = renderHook(() => useSyncedLayoutTheme());

    // 首次渲染即同步读到缓存
    expect(result.current.hasSyncedTheme).toBe(true);
    expect(result.current.syncedTheme).toEqual(initialPayload);
    expect(result.current.resolvedDark).toBe(true);
    expect(result.current.themeConfig).toEqual({
      mode: 'dark',
      siderTheme: 'dark',
      colorPrimary: '#00b96b',
      compact: true,
      borderRadius: 10,
    });

    // 无关 key 的 StorageEvent 忽略
    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: 'unrelated-key',
          newValue: JSON.stringify({
            mode: 'light',
            colorPrimary: '#fa541c',
          }),
        }),
      );
    });
    expect(result.current.themeConfig.colorPrimary).toBe('#00b96b');
    expect(result.current.resolvedDark).toBe(true);

    // 匹配 key 的 StorageEvent 立即更新
    const updatedPayload: LayoutThemeSyncPayload = {
      mode: 'light',
      siderTheme: 'light',
      resolvedDark: false,
      colorPrimary: '#722ed1',
      compact: false,
      borderRadius: 2,
    };
    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: EZ_THEME_SYNC_STORAGE_KEY,
          newValue: JSON.stringify(updatedPayload),
        }),
      );
    });
    expect(result.current.hasSyncedTheme).toBe(true);
    expect(result.current.syncedTheme).toEqual(updatedPayload);
    expect(result.current.resolvedDark).toBe(false);
    expect(result.current.themeConfig.colorPrimary).toBe('#722ed1');
    expect(result.current.themeConfig.borderRadius).toBe(2);

    // key 被移除时重置为未同步状态（回退默认配置）
    act(() => {
      window.localStorage.removeItem(EZ_THEME_SYNC_STORAGE_KEY);
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: EZ_THEME_SYNC_STORAGE_KEY,
          newValue: null,
        }),
      );
    });
    expect(result.current.hasSyncedTheme).toBe(false);
    expect(result.current.syncedTheme).toBeNull();
    expect(result.current.themeConfig).toEqual(DEFAULT_LAYOUT_THEME_CONFIG);
  });

  it('useSyncedLayoutTheme accepts same-origin MessageEvent, rejects cross-origin & mismatched storageKey, and sends handshake to parent', () => {
    const parentPostMessage = vi.fn();
    Object.defineProperty(window, 'parent', {
      configurable: true,
      value: { postMessage: parentPostMessage },
    });

    const { result } = renderHook(() => useSyncedLayoutTheme());

    // 处于 iframe 时挂载即发送握手请求
    expect(parentPostMessage).toHaveBeenCalledTimes(1);
    expect(parentPostMessage).toHaveBeenCalledWith(
      {
        type: EZ_THEME_SYNC_REQUEST_TYPE,
        storageKey: EZ_THEME_SYNC_STORAGE_KEY,
      },
      window.location.origin,
    );

    const maliciousPayload: LayoutThemeSyncPayload = {
      mode: 'dark',
      siderTheme: 'dark',
      resolvedDark: true,
      colorPrimary: '#ff0000',
      compact: true,
      borderRadius: 2,
    };

    // 严格拒绝跨域 MessageEvent
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: 'https://evil.example',
          data: createThemeSyncMessage(maliciousPayload, EZ_THEME_SYNC_STORAGE_KEY),
        }),
      );
    });
    expect(result.current.hasSyncedTheme).toBe(false);
    expect(result.current.themeConfig.colorPrimary).toBe('#1677ff');

    // 严格拒绝通道 storageKey 不一致的同源消息
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          data: createThemeSyncMessage(maliciousPayload, 'other-channel-key'),
        }),
      );
    });
    expect(result.current.hasSyncedTheme).toBe(false);

    // 接受合法同源、同通道 MessageEvent
    const validPayload: LayoutThemeSyncPayload = {
      mode: 'dark',
      siderTheme: 'dark',
      resolvedDark: true,
      colorPrimary: '#00b96b',
      compact: true,
      borderRadius: 10,
    };
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          data: createThemeSyncMessage(validPayload, EZ_THEME_SYNC_STORAGE_KEY),
        }),
      );
    });
    expect(result.current.hasSyncedTheme).toBe(true);
    expect(result.current.syncedTheme).toEqual(validPayload);
    expect(result.current.antdThemeConfig.algorithm).toEqual([
      antdTheme.darkAlgorithm,
      antdTheme.compactAlgorithm,
    ]);
  });

  it('useSyncedLayoutTheme responds dynamically to matchMedia change events when mode="system"', () => {
    let systemMatches = false;
    const listeners = new Set<(event: MediaQueryListEvent) => void>();
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        get matches() {
          return query === '(prefers-color-scheme: dark)' ? systemMatches : false;
        },
        media: query,
        onchange: null,
        addListener: vi.fn((cb: (event: MediaQueryListEvent) => void) => listeners.add(cb)),
        removeListener: vi.fn((cb: (event: MediaQueryListEvent) => void) => listeners.delete(cb)),
        addEventListener: vi.fn((_type: string, cb: (event: MediaQueryListEvent) => void) =>
          listeners.add(cb),
        ),
        removeEventListener: vi.fn((_type: string, cb: (event: MediaQueryListEvent) => void) =>
          listeners.delete(cb),
        ),
        dispatchEvent: vi.fn(),
      })),
    });

    const { result } = renderHook(() =>
      useSyncedLayoutTheme({
        fallbackConfig: { mode: 'system', colorPrimary: '#4c6fff' },
      }),
    );

    expect(result.current.systemDark).toBe(false);
    expect(result.current.resolvedDark).toBe(false);
    expect(result.current.themeConfig.siderTheme).toBe('light');
    expect(result.current.antdThemeConfig.algorithm).toEqual([antdTheme.defaultAlgorithm]);

    act(() => {
      systemMatches = true;
      listeners.forEach((cb) =>
        cb({ matches: true, media: '(prefers-color-scheme: dark)' } as MediaQueryListEvent),
      );
    });

    expect(result.current.systemDark).toBe(true);
    expect(result.current.resolvedDark).toBe(true);
    expect(result.current.themeConfig.siderTheme).toBe('dark');
    expect(result.current.antdThemeConfig.algorithm).toEqual([antdTheme.darkAlgorithm]);

    act(() => {
      systemMatches = false;
      listeners.forEach((cb) =>
        cb({ matches: false, media: '(prefers-color-scheme: dark)' } as MediaQueryListEvent),
      );
    });

    expect(result.current.systemDark).toBe(false);
    expect(result.current.resolvedDark).toBe(false);
    expect(result.current.themeConfig.siderTheme).toBe('light');
  });

  it('useSyncedLayoutTheme updateSyncedTheme & resetSyncedTheme update state and respect persist option', () => {
    const { result } = renderHook(() => useSyncedLayoutTheme());

    // 默认持久化写入 localStorage
    act(() => {
      result.current.updateSyncedTheme({
        mode: 'dark',
        colorPrimary: '#00b96b',
        compact: true,
        borderRadius: 10,
      });
    });

    expect(result.current.hasSyncedTheme).toBe(true);
    expect(result.current.resolvedDark).toBe(true);
    expect(readSyncedLayoutTheme()).toEqual({
      mode: 'dark',
      siderTheme: 'dark',
      resolvedDark: true,
      colorPrimary: '#00b96b',
      compact: true,
      borderRadius: 10,
    });

    // persist: false 仅更新状态而不改写 localStorage
    act(() => {
      result.current.updateSyncedTheme({ colorPrimary: '#fa541c' }, { persist: false });
    });
    expect(result.current.themeConfig.colorPrimary).toBe('#fa541c');
    expect(readSyncedLayoutTheme()?.colorPrimary).toBe('#00b96b');

    // resetSyncedTheme 默认重置并持久化
    act(() => {
      result.current.resetSyncedTheme();
    });
    expect(result.current.themeConfig).toEqual(DEFAULT_LAYOUT_THEME_CONFIG);
    expect(readSyncedLayoutTheme()).toEqual({
      ...DEFAULT_LAYOUT_THEME_CONFIG,
      resolvedDark: false,
    });

    // resetSyncedTheme({ persist: false }) 仅重置状态
    act(() => {
      result.current.updateSyncedTheme({ mode: 'dark', colorPrimary: '#722ed1' });
    });
    act(() => {
      result.current.resetSyncedTheme({ persist: false });
    });
    expect(result.current.themeConfig).toEqual(DEFAULT_LAYOUT_THEME_CONFIG);
    expect(readSyncedLayoutTheme()?.colorPrimary).toBe('#722ed1');
  });

  it('useSyncedLayoutTheme syncBodyBackground updates document.body styles and restores originals on unmount', () => {
    document.documentElement.style.backgroundColor = 'rgb(1, 2, 3)';
    document.body.style.backgroundColor = 'rgb(12, 34, 56)';
    document.body.style.color = 'rgb(78, 90, 123)';

    const darkPayload: LayoutThemeSyncPayload = {
      mode: 'dark',
      siderTheme: 'dark',
      resolvedDark: true,
      colorPrimary: '#00b96b',
      compact: false,
      borderRadius: 6,
    };
    writeSyncedLayoutTheme(darkPayload);

    const expectedDarkTokens = antdTheme.getDesignToken(
      buildAntdThemeFromLayoutConfig({
        resolvedDark: true,
        colorPrimary: '#00b96b',
        compact: false,
        borderRadius: 6,
      }),
    );

    const { unmount } = renderHook(() => useSyncedLayoutTheme({ syncBodyBackground: true }));

    expect(normalizeSyncComparableColor(document.documentElement.style.backgroundColor)).toBe(
      normalizeSyncComparableColor(expectedDarkTokens.colorBgLayout),
    );
    expect(normalizeSyncComparableColor(document.body.style.backgroundColor)).toBe(
      normalizeSyncComparableColor(expectedDarkTokens.colorBgLayout),
    );
    expect(normalizeSyncComparableColor(document.body.style.color)).toBe(
      normalizeSyncComparableColor(expectedDarkTokens.colorText),
    );

    unmount();

    expect(document.documentElement.style.backgroundColor).toBe('rgb(1, 2, 3)');
    expect(document.body.style.backgroundColor).toBe('rgb(12, 34, 56)');
    expect(document.body.style.color).toBe('rgb(78, 90, 123)');
  });

  it('rejects CSS-injection and malformed colorPrimary values while allowing valid HEX/RGB(A)/HSL(A) colors', () => {
    expect(parseColorToRgba('#1;2;3;')).toBeNull();

    const maliciousColors = [
      'red; } body { background: url(https://evil.example/x); }',
      '#1;2;3;',
      'not-a-color',
    ];
    for (const color of maliciousColors) {
      expect(
        parseLayoutThemeSyncPayload({
          mode: 'light',
          colorPrimary: color,
        })?.colorPrimary,
      ).toBe('#1677ff');
    }

    const validColors = [
      '#0f0',
      '#00b96b80',
      'rgb(22, 119, 255)',
      'rgba(22, 119, 255, 0.5)',
      'hsl(215, 100%, 54%)',
    ];
    for (const color of validColors) {
      expect(
        parseLayoutThemeSyncPayload({
          mode: 'light',
          colorPrimary: `  ${color}  `,
        })?.colorPrimary,
      ).toBe(color);
    }
  });

  it('guards against opaque "null" origin in getSafeSameOrigin, broadcastThemeToIframe, and useSyncedLayoutTheme', () => {
    const jsdomInstance = (
      globalThis as { jsdom?: { reconfigure: (options: { url: string }) => void } }
    ).jsdom;
    expect(jsdomInstance).toBeDefined();

    const originalHref = window.location.href;
    const parentPostMessage = vi.fn();
    Object.defineProperty(window, 'parent', {
      configurable: true,
      value: { postMessage: parentPostMessage },
    });

    try {
      jsdomInstance?.reconfigure({ url: 'data:text/html,opaque' });
      expect(window.location.origin).toBe('null');
      expect(getSafeSameOrigin()).toBeNull();

      const payload: LayoutThemeSyncPayload = {
        mode: 'dark',
        siderTheme: 'dark',
        resolvedDark: true,
        colorPrimary: '#00b96b',
        compact: false,
        borderRadius: 6,
      };
      const iframePostMessage = vi.fn();
      broadcastThemeToIframe(
        { contentWindow: { postMessage: iframePostMessage } } as unknown as HTMLIFrameElement,
        payload,
      );
      expect(iframePostMessage).not.toHaveBeenCalled();

      const { result } = renderHook(() => useSyncedLayoutTheme());
      expect(parentPostMessage).not.toHaveBeenCalled();

      act(() => {
        window.dispatchEvent(
          new MessageEvent('message', {
            origin: 'null',
            data: createThemeSyncMessage(payload),
          }),
        );
      });
      expect(result.current.hasSyncedTheme).toBe(false);
    } finally {
      jsdomInstance?.reconfigure({ url: originalHref });
    }
  });

  it('ignores StorageEvent from sessionStorage and preserves postMessage-synced theme', () => {
    const { result } = renderHook(() => useSyncedLayoutTheme());

    const syncedPayload: LayoutThemeSyncPayload = {
      mode: 'dark',
      siderTheme: 'dark',
      resolvedDark: true,
      colorPrimary: '#00b96b',
      compact: true,
      borderRadius: 10,
    };

    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          data: createThemeSyncMessage(syncedPayload),
        }),
      );
    });
    expect(result.current.hasSyncedTheme).toBe(true);
    expect(result.current.syncedTheme).toEqual(syncedPayload);

    // sessionStorage clear (key: null) 与同 key 删除/修改均应被忽略
    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: null,
          storageArea: window.sessionStorage,
        }),
      );
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: EZ_THEME_SYNC_STORAGE_KEY,
          newValue: null,
          storageArea: window.sessionStorage,
        }),
      );
      window.dispatchEvent(
        new StorageEvent('storage', {
          key: EZ_THEME_SYNC_STORAGE_KEY,
          newValue: JSON.stringify({
            mode: 'light',
            colorPrimary: '#fa541c',
          }),
          storageArea: window.sessionStorage,
        }),
      );
    });

    expect(result.current.hasSyncedTheme).toBe(true);
    expect(result.current.syncedTheme).toEqual(syncedPayload);
    expect(result.current.themeConfig.colorPrimary).toBe('#00b96b');
  });

  it('handles dynamic enabled and storageKey transitions (resets state, restores body styles, switches channel, re-requests handshake)', () => {
    document.body.style.backgroundColor = 'rgb(12, 34, 56)';
    document.body.style.color = 'rgb(78, 90, 123)';

    const parentPostMessage = vi.fn();
    Object.defineProperty(window, 'parent', {
      configurable: true,
      value: { postMessage: parentPostMessage },
    });

    writeSyncedLayoutTheme(
      {
        mode: 'dark',
        siderTheme: 'dark',
        resolvedDark: true,
        colorPrimary: '#00b96b',
        compact: true,
        borderRadius: 10,
      },
      'channel-A',
    );
    writeSyncedLayoutTheme(
      {
        mode: 'light',
        siderTheme: 'light',
        resolvedDark: false,
        colorPrimary: '#722ed1',
        compact: false,
        borderRadius: 4,
      },
      'channel-B',
    );

    const expectedDarkTokens = antdTheme.getDesignToken(
      buildAntdThemeFromLayoutConfig({
        resolvedDark: true,
        colorPrimary: '#00b96b',
        compact: true,
        borderRadius: 10,
      }),
    );
    const expectedLightTokens = antdTheme.getDesignToken(
      buildAntdThemeFromLayoutConfig({
        resolvedDark: false,
        colorPrimary: '#722ed1',
        compact: false,
        borderRadius: 4,
      }),
    );

    const { result, rerender } = renderHook(
      ({ enabled, storageKey }: { enabled: boolean; storageKey: string }) =>
        useSyncedLayoutTheme({ enabled, storageKey, syncBodyBackground: true }),
      { initialProps: { enabled: true, storageKey: 'channel-A' } },
    );

    expect(result.current.hasSyncedTheme).toBe(true);
    expect(result.current.themeConfig.colorPrimary).toBe('#00b96b');
    expect(normalizeSyncComparableColor(document.body.style.backgroundColor)).toBe(
      normalizeSyncComparableColor(expectedDarkTokens.colorBgLayout),
    );
    expect(parentPostMessage).toHaveBeenLastCalledWith(
      { type: EZ_THEME_SYNC_REQUEST_TYPE, storageKey: 'channel-A' },
      window.location.origin,
    );

    // enabled: true -> false 重置状态并恢复原始 body 样式
    parentPostMessage.mockClear();
    rerender({ enabled: false, storageKey: 'channel-A' });
    expect(result.current.hasSyncedTheme).toBe(false);
    expect(result.current.syncedTheme).toBeNull();
    expect(document.body.style.backgroundColor).toBe('rgb(12, 34, 56)');
    expect(document.body.style.color).toBe('rgb(78, 90, 123)');
    expect(parentPostMessage).not.toHaveBeenCalled();

    // enabled: false -> true 重新读取缓存、同步 body 并重新发送握手
    rerender({ enabled: true, storageKey: 'channel-A' });
    expect(result.current.hasSyncedTheme).toBe(true);
    expect(result.current.themeConfig.colorPrimary).toBe('#00b96b');
    expect(normalizeSyncComparableColor(document.body.style.backgroundColor)).toBe(
      normalizeSyncComparableColor(expectedDarkTokens.colorBgLayout),
    );
    expect(parentPostMessage).toHaveBeenLastCalledWith(
      { type: EZ_THEME_SYNC_REQUEST_TYPE, storageKey: 'channel-A' },
      window.location.origin,
    );

    // 切换 storageKey 到 channel-B，切换缓存、更新 body 并为新通道发起握手
    parentPostMessage.mockClear();
    rerender({ enabled: true, storageKey: 'channel-B' });
    expect(result.current.hasSyncedTheme).toBe(true);
    expect(result.current.themeConfig.colorPrimary).toBe('#722ed1');
    expect(result.current.resolvedDark).toBe(false);
    expect(normalizeSyncComparableColor(document.body.style.backgroundColor)).toBe(
      normalizeSyncComparableColor(expectedLightTokens.colorBgLayout),
    );
    expect(parentPostMessage).toHaveBeenLastCalledWith(
      { type: EZ_THEME_SYNC_REQUEST_TYPE, storageKey: 'channel-B' },
      window.location.origin,
    );
  });

  it('keeps syncedTheme.resolvedDark and syncedTheme.siderTheme aligned live when mode="system" and matchMedia toggles', () => {
    let systemMatches = false;
    const listeners = new Set<(event: MediaQueryListEvent) => void>();
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        get matches() {
          return query === '(prefers-color-scheme: dark)' ? systemMatches : false;
        },
        media: query,
        onchange: null,
        addListener: vi.fn((cb: (event: MediaQueryListEvent) => void) => listeners.add(cb)),
        removeListener: vi.fn((cb: (event: MediaQueryListEvent) => void) => listeners.delete(cb)),
        addEventListener: vi.fn((_type: string, cb: (event: MediaQueryListEvent) => void) =>
          listeners.add(cb),
        ),
        removeEventListener: vi.fn((_type: string, cb: (event: MediaQueryListEvent) => void) =>
          listeners.delete(cb),
        ),
        dispatchEvent: vi.fn(),
      })),
    });

    writeSyncedLayoutTheme({
      mode: 'system',
      siderTheme: 'light',
      resolvedDark: false,
      colorPrimary: '#4c6fff',
      compact: false,
      borderRadius: 6,
    });

    const { result } = renderHook(() => useSyncedLayoutTheme());
    expect(result.current.resolvedDark).toBe(false);
    expect(result.current.syncedTheme?.resolvedDark).toBe(false);
    expect(result.current.syncedTheme?.siderTheme).toBe('light');

    // 系统切换为暗色后，resolvedDark 与 syncedTheme.resolvedDark/siderTheme 同步更新
    act(() => {
      systemMatches = true;
      listeners.forEach((cb) =>
        cb({ matches: true, media: '(prefers-color-scheme: dark)' } as MediaQueryListEvent),
      );
    });
    expect(result.current.resolvedDark).toBe(true);
    expect(result.current.syncedTheme?.resolvedDark).toBe(true);
    expect(result.current.syncedTheme?.siderTheme).toBe('dark');

    // 通过 postMessage 接收 mode='system' 载荷后再切换回浅色
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', {
          origin: window.location.origin,
          data: createThemeSyncMessage({
            mode: 'system',
            siderTheme: 'dark',
            resolvedDark: true,
            colorPrimary: '#00b96b',
            compact: true,
            borderRadius: 10,
          }),
        }),
      );
    });
    expect(result.current.syncedTheme?.resolvedDark).toBe(true);
    expect(result.current.syncedTheme?.siderTheme).toBe('dark');

    act(() => {
      systemMatches = false;
      listeners.forEach((cb) =>
        cb({ matches: false, media: '(prefers-color-scheme: dark)' } as MediaQueryListEvent),
      );
    });
    expect(result.current.resolvedDark).toBe(false);
    expect(result.current.syncedTheme?.resolvedDark).toBe(false);
    expect(result.current.syncedTheme?.siderTheme).toBe('light');
  });

  it('protects persisted records from transient overwrites, cleans dirty persisted fields, and aligns mode="system" in readPersistedLayoutTheme', () => {
    const persistedKey = 'test-persist-flag:persisted';
    const transientKey = 'test-persist-flag:transient';
    const darkPayload: LayoutThemeSyncPayload = {
      mode: 'dark',
      siderTheme: 'dark',
      resolvedDark: true,
      colorPrimary: '#00b96b',
      compact: true,
      borderRadius: 10,
    };
    const lightPayload: LayoutThemeSyncPayload = {
      mode: 'light',
      siderTheme: 'light',
      resolvedDark: false,
      colorPrimary: '#1677ff',
      compact: false,
      borderRadius: 6,
    };

    // 1. 瞬时镜像（persisted: false）：readSyncedLayoutTheme 返回标准 6 字段，readPersistedLayoutTheme 返回 null；
    //    对原本就是 persisted: false 的瞬时镜像写入不同载荷且 { persisted: false } 时正常更新镜像并返回 true
    expect(writeSyncedLayoutTheme(lightPayload, transientKey, { persisted: false })).toBe(true);
    const transientSynced = readSyncedLayoutTheme(transientKey);
    expect(transientSynced).toEqual(lightPayload);
    expect(Object.keys(transientSynced as LayoutThemeSyncPayload).sort()).toEqual([
      'borderRadius',
      'colorPrimary',
      'compact',
      'mode',
      'resolvedDark',
      'siderTheme',
    ]);
    expect('persisted' in (transientSynced as object)).toBe(false);
    expect(readPersistedLayoutTheme(transientKey)).toBeNull();

    expect(writeSyncedLayoutTheme(darkPayload, transientKey, { persisted: false })).toBe(true);
    expect(readSyncedLayoutTheme(transientKey)).toEqual(darkPayload);
    expect(readPersistedLayoutTheme(transientKey)).toBeNull();

    // 2. 已有持久化记录时：对等价载荷调用 { persisted: false } 返回 true 且保持持久化记录不变
    expect(writeSyncedLayoutTheme(darkPayload, persistedKey)).toBe(true);
    const persistedSynced = readSyncedLayoutTheme(persistedKey);
    const persistedRead = readPersistedLayoutTheme(persistedKey);
    expect(persistedSynced).toEqual(darkPayload);
    expect(persistedRead).toEqual(darkPayload);
    expect('persisted' in (persistedRead as object)).toBe(false);

    expect(
      writeSyncedLayoutTheme(
        { ...darkPayload, colorPrimary: '#00B96B' },
        persistedKey,
        { persisted: false },
      ),
    ).toBe(true);
    expect(readPersistedLayoutTheme(persistedKey)).toEqual(darkPayload);
    expect(JSON.parse(window.localStorage.getItem(persistedKey) as string).persisted).toBeUndefined();

    // 3. 已有持久化记录时：对不同载荷调用 { persisted: false } 返回 false 且绝不覆写既有持久化记录
    expect(writeSyncedLayoutTheme(lightPayload, persistedKey, { persisted: false })).toBe(false);
    expect(readSyncedLayoutTheme(persistedKey)).toEqual(darkPayload);
    expect(readPersistedLayoutTheme(persistedKey)).toEqual(darkPayload);

    // 4. 调用方传入携带 { ...payload, persisted: false } 的脏对象做默认持久化写入时，多余字段被清洗，readPersistedLayoutTheme 可正常读取
    const dirtyKey = 'test-persist-flag:dirty';
    const dirtyPayload = { ...darkPayload, persisted: false } as LayoutThemeSyncPayload;
    expect(writeSyncedLayoutTheme(dirtyPayload, dirtyKey)).toBe(true);
    expect(JSON.parse(window.localStorage.getItem(dirtyKey) as string).persisted).toBeUndefined();
    expect(readPersistedLayoutTheme(dirtyKey)).toEqual(darkPayload);

    // 5. mode='system' 持久化记录：等价核心偏好（忽略派生 resolvedDark/siderTheme 差异）{ persisted: false } 返回 true 且不覆写；
    //    当 matchMedia 切为 dark 时，readPersistedLayoutTheme 返回实时对齐的 resolvedDark: true, siderTheme: 'dark'
    const systemKey = 'test-persist-flag:system';
    const systemLightPayload: LayoutThemeSyncPayload = {
      mode: 'system',
      siderTheme: 'light',
      resolvedDark: false,
      colorPrimary: '#722ed1',
      compact: true,
      borderRadius: 8,
    };
    expect(writeSyncedLayoutTheme(systemLightPayload, systemKey)).toBe(true);
    expect(
      writeSyncedLayoutTheme(
        {
          ...systemLightPayload,
          siderTheme: 'dark',
          resolvedDark: true,
        },
        systemKey,
        { persisted: false },
      ),
    ).toBe(true);
    expect(JSON.parse(window.localStorage.getItem(systemKey) as string).persisted).toBeUndefined();

    let systemMatches = true;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      get matches() {
        return query === '(prefers-color-scheme: dark)' ? systemMatches : false;
      },
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    expect(readPersistedLayoutTheme(systemKey)).toEqual({
      mode: 'system',
      siderTheme: 'dark',
      resolvedDark: true,
      colorPrimary: '#722ed1',
      compact: true,
      borderRadius: 8,
    });

    systemMatches = false;
    expect(readPersistedLayoutTheme(systemKey)).toEqual(systemLightPayload);

    // 6. 历史无 persisted 字段记录可直接作为持久化偏好读取，且同样受覆写保护
    const legacyKey = 'test-persist-flag:legacy';
    const expectedLegacy: LayoutThemeSyncPayload = {
      mode: 'dark',
      siderTheme: 'dark',
      resolvedDark: true,
      colorPrimary: '#722ed1',
      compact: false,
      borderRadius: 8,
    };
    window.localStorage.setItem(legacyKey, JSON.stringify(expectedLegacy));
    expect(readPersistedLayoutTheme(legacyKey)).toEqual(expectedLegacy);
    expect(writeSyncedLayoutTheme(expectedLegacy, legacyKey, { persisted: false })).toBe(true);
    expect(writeSyncedLayoutTheme(lightPayload, legacyKey, { persisted: false })).toBe(false);
    expect(readPersistedLayoutTheme(legacyKey)).toEqual(expectedLegacy);
  });
});
