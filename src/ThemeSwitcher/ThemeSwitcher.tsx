import React, { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Popover, Tooltip } from 'antd';
import { parseColorToRgba } from '../theme';
import {
  DEFAULT_LAYOUT_BORDER_RADIUS_OPTIONS,
  DEFAULT_LAYOUT_THEME_COLORS,
  LAYOUT_THEME_MODE,
} from './constants';
import type { LayoutThemeMode, ThemeSwitcherProps } from './types';
import { useThemeSwitcherStyle } from './ThemeSwitcher.styles';

/** 取色器连续拖动尾沿节流间隔（毫秒） */
const COLOR_PICKER_THROTTLE_MS = 80;

/** 太阳图标（浅色外观） */
const SunIcon: React.FC = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
  </svg>
);

/** 月亮图标（暗黑外观） */
const MoonIcon: React.FC = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
  </svg>
);

/** 向上展开箭头图标 */
const ChevronUpIcon: React.FC = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="18 15 12 9 6 15" />
  </svg>
);

/** 选中对勾图标 */
const CheckIcon: React.FC = () => (
  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

/** 调色板图标（收起态徽章） */
const PaletteIcon: React.FC = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="13.5" cy="6.5" r="0.8" fill="currentColor" />
    <circle cx="17.5" cy="10.5" r="0.8" fill="currentColor" />
    <circle cx="8.5" cy="7.5" r="0.8" fill="currentColor" />
    <circle cx="6.5" cy="12.5" r="0.8" fill="currentColor" />
    <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.65-.75 1.65-1.69 0-.44-.18-.84-.44-1.12-.29-.29-.44-.65-.44-1.13a1.64 1.64 0 0 1 1.67-1.67h2c3.05 0 5.56-2.5 5.56-5.55C21.97 6.01 17.46 2 12 2z" />
  </svg>
);

/** 重置图标 */
const ResetIcon: React.FC = () => (
  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
    <path d="M3 3v5h5" />
  </svg>
);

/** 将任意 CSS 颜色转为标准 7 位小写 HEX（无法解析时返回 null） */
function parseToHex(color: string): string | null {
  const rgba = parseColorToRgba(color);
  if (!rgba) {
    return null;
  }
  const toHexByte = (channel: number) => channel.toString(16).padStart(2, '0');
  return `#${toHexByte(rgba[0])}${toHexByte(rgba[1])}${toHexByte(rgba[2])}`;
}

/** 归一化颜色字符串便于选中态比对（支持 #rgb / #rrggbb / rgb() / rgba() 等价比较） */
function normalizeColor(color: string): string {
  return parseToHex(color) ?? color.trim().toLowerCase();
}

/** 将任意 CSS 颜色转为原生 `<input type="color">` 要求的 7 位 HEX 格式 */
function toPickerHex(color: string, fallback = '#1677ff'): string {
  return parseToHex(color) ?? fallback;
}

/**
 * 公共全功能主题切换器（方案 C：外露主色点 + 明暗快切 + 原地向上展开高级面板）
 *
 * 供 AppLayout 与 PortalLayout 共用：
 * - 展开态：底部单行精致快捷条，直接外露 5 个主色点与明暗快切按钮，点击展开箭头在侧栏内原地向上浮出高级面板；
 * - 收起态（80px）：底部居中展示主色徽章按钮，点击在侧栏右侧弹出完整主题气泡面板。
 */
const ThemeSwitcher: React.FC<ThemeSwitcherProps> = ({
  value,
  resolvedDark,
  collapsed = false,
  colorPresets = DEFAULT_LAYOUT_THEME_COLORS,
  radiusOptions = DEFAULT_LAYOUT_BORDER_RADIUS_OPTIONS,
  allowCustomColor = true,
  title = '外观与主题',
  onChange,
  onReset,
}) => {
  const { hashId, cx } = useThemeSwitcherStyle();
  const [expandedOpen, setExpandedOpen] = useState(false);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [prevCollapsed, setPrevCollapsed] = useState(collapsed);
  const containerRef = useRef<HTMLDivElement>(null);
  const expandTriggerRef = useRef<HTMLButtonElement>(null);
  const colorThrottleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingColorRef = useRef<string | null>(null);
  const lastColorCommitAtRef = useRef<number>(0);
  const onChangeRef = useRef(onChange);
  const panelId = useId();

  useLayoutEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  if (prevCollapsed !== collapsed) {
    setPrevCollapsed(collapsed);
    setExpandedOpen(false);
    setPopoverOpen(false);
  }

  const visibleInlinePresets = useMemo(() => colorPresets.slice(0, 5), [colorPresets]);
  const normalizedPrimary = useMemo(() => normalizeColor(value.colorPrimary), [value.colorPrimary]);
  const pickerHexValue = useMemo(() => toPickerHex(value.colorPrimary), [value.colorPrimary]);
  const displayPrimaryHex = useMemo(
    () => (parseToHex(value.colorPrimary) ?? value.colorPrimary).toUpperCase(),
    [value.colorPrimary],
  );

  const clearPendingColorThrottle = useCallback(() => {
    if (colorThrottleTimerRef.current !== null) {
      clearTimeout(colorThrottleTimerRef.current);
      colorThrottleTimerRef.current = null;
    }
    pendingColorRef.current = null;
  }, []);

  useEffect(() => clearPendingColorThrottle, [clearPendingColorThrottle]);

  // 点击外部、点击右侧 iframe 或按 Escape 时自动收起原地展开面板
  useEffect(() => {
    if (!expandedOpen || collapsed) {
      return undefined;
    }

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (containerRef.current && target && !containerRef.current.contains(target)) {
        setExpandedOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setExpandedOpen(false);
        expandTriggerRef.current?.focus();
      }
    };

    const handleWindowBlur = () => {
      if (document.activeElement?.tagName === 'IFRAME') {
        setExpandedOpen(false);
      }
    };

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('blur', handleWindowBlur);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [collapsed, expandedOpen]);

  const handleQuickToggleMode = useCallback(() => {
    onChange({
      mode: resolvedDark ? LAYOUT_THEME_MODE.LIGHT : LAYOUT_THEME_MODE.DARK,
    });
  }, [onChange, resolvedDark]);

  const handleSelectMode = useCallback(
    (mode: LayoutThemeMode) => {
      onChange({ mode });
    },
    [onChange],
  );

  const handleSelectPrimary = useCallback(
    (colorPrimary: string) => {
      clearPendingColorThrottle();
      onChange({ colorPrimary });
    },
    [clearPendingColorThrottle, onChange],
  );

  /** 原生取色器连续拖动时执行尾沿节流，避免高频重算 Token 与样式表膨胀 */
  const handlePickCustomColor = useCallback(
    (nextColor: string) => {
      const now = Date.now();
      const elapsed = now - lastColorCommitAtRef.current;

      if (elapsed >= COLOR_PICKER_THROTTLE_MS) {
        clearPendingColorThrottle();
        lastColorCommitAtRef.current = now;
        onChange({ colorPrimary: nextColor });
        return;
      }

      pendingColorRef.current = nextColor;
      if (colorThrottleTimerRef.current === null) {
        colorThrottleTimerRef.current = setTimeout(() => {
          colorThrottleTimerRef.current = null;
          const queued = pendingColorRef.current;
          pendingColorRef.current = null;
          if (queued) {
            lastColorCommitAtRef.current = Date.now();
            onChangeRef.current({ colorPrimary: queued });
          }
        }, COLOR_PICKER_THROTTLE_MS - elapsed);
      }
    },
    [clearPendingColorThrottle, onChange],
  );

  const handleReset = useCallback(() => {
    clearPendingColorThrottle();
    onReset();
  }, [clearPendingColorThrottle, onReset]);

  const renderColorDots = (presets: readonly (typeof colorPresets)[number][], inBar: boolean) =>
    presets.map((preset) => {
      const active = normalizeColor(preset.value) === normalizedPrimary;
      return (
        <Tooltip key={preset.value} title={preset.label} placement="top">
          <button
            type="button"
            className={cx(
              'portal_theme_switcher__dot',
              active && 'portal_theme_switcher__dot--active',
            )}
            style={{ backgroundColor: preset.value, color: preset.value }}
            aria-label={`切换全局主色为${preset.label}`}
            aria-pressed={active}
            data-color-value={preset.value}
            data-placement={inBar ? 'bar' : 'panel'}
            onClick={() => handleSelectPrimary(preset.value)}
          >
            {active && (
              <span className="portal_theme_switcher__dot_check">
                <CheckIcon />
              </span>
            )}
          </button>
        </Tooltip>
      );
    });

  /** 渲染高级设置面板内容（原地向上展开与收起态 Popover 复用） */
  const renderAdvancedPanelContent = (showColorSwatches: boolean) => {
    const modeOptions: Array<{ key: LayoutThemeMode; label: string }> = [
      { key: LAYOUT_THEME_MODE.LIGHT, label: '浅色' },
      { key: LAYOUT_THEME_MODE.DARK, label: '暗黑' },
      { key: LAYOUT_THEME_MODE.SYSTEM, label: '系统' },
    ];

    return (
      <>
        <div className="portal_theme_switcher__panel_header">
          <span className="portal_theme_switcher__panel_title">
            <span className="portal_theme_switcher__title_dot" />
            <span>{title}</span>
          </span>
          <button
            type="button"
            className="portal_theme_switcher__reset_btn"
            aria-label="恢复默认主题"
            onClick={handleReset}
          >
            <ResetIcon />
            <span>重置</span>
          </button>
        </div>

        {/* 外观模式（同步联动全局与左侧菜单栏明暗） */}
        <div className="portal_theme_switcher__section">
          <span className="portal_theme_switcher__label">外观模式</span>
          <div className="portal_theme_switcher__segment" role="group" aria-label="外观模式">
            {modeOptions.map((option) => (
              <button
                key={option.key}
                type="button"
                className={cx(
                  'portal_theme_switcher__segment_btn',
                  value.mode === option.key && 'portal_theme_switcher__segment_btn--active',
                )}
                aria-pressed={value.mode === option.key}
                onClick={() => handleSelectMode(option.key)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {/* 收起态 Popover 或预设超过 5 项时展示全量主色色板；否则展开态仅展示色值与拾色器 */}
        {showColorSwatches ? (
          <div className="portal_theme_switcher__section">
            <div className="portal_theme_switcher__color_row">
              <span className="portal_theme_switcher__label">全局主色</span>
              <span className="portal_theme_switcher__hex">{displayPrimaryHex}</span>
            </div>
            <div className="portal_theme_switcher__color_row">
              <div className="portal_theme_switcher__swatches">
                {renderColorDots(colorPresets, false)}
              </div>
              {allowCustomColor && (
                <label className="portal_theme_switcher__picker_label" title="自定义全局主色">
                  <input
                    type="color"
                    aria-label="自定义全局主色"
                    value={pickerHexValue}
                    onChange={(event) => handlePickCustomColor(event.target.value)}
                  />
                </label>
              )}
            </div>
          </div>
        ) : (
          allowCustomColor && (
            <div className="portal_theme_switcher__row">
              <span className="portal_theme_switcher__label">全局主色</span>
              <div className="portal_theme_switcher__custom_color">
                <span className="portal_theme_switcher__hex">{displayPrimaryHex}</span>
                <label className="portal_theme_switcher__picker_label" title="自定义全局主色">
                  <input
                    type="color"
                    aria-label="自定义全局主色"
                    value={pickerHexValue}
                    onChange={(event) => handlePickCustomColor(event.target.value)}
                  />
                </label>
              </div>
            </div>
          )
        )}

        {/* 界面密度 */}
        <div className="portal_theme_switcher__row">
          <span className="portal_theme_switcher__label">界面密度</span>
          <div className="portal_theme_switcher__segment" role="group" aria-label="界面密度">
            <button
              type="button"
              className={cx(
                'portal_theme_switcher__segment_btn',
                !value.compact && 'portal_theme_switcher__segment_btn--active',
              )}
              aria-pressed={!value.compact}
              onClick={() => onChange({ compact: false })}
            >
              标准
            </button>
            <button
              type="button"
              className={cx(
                'portal_theme_switcher__segment_btn',
                value.compact && 'portal_theme_switcher__segment_btn--active',
              )}
              aria-pressed={value.compact}
              onClick={() => onChange({ compact: true })}
            >
              紧凑
            </button>
          </div>
        </div>

        {/* 组件圆角 */}
        <div className="portal_theme_switcher__row">
          <span className="portal_theme_switcher__label">圆角大小</span>
          <div className="portal_theme_switcher__segment" role="group" aria-label="圆角大小">
            {radiusOptions.map((radius) => (
              <button
                key={radius}
                type="button"
                className={cx(
                  'portal_theme_switcher__segment_btn',
                  value.borderRadius === radius && 'portal_theme_switcher__segment_btn--active',
                )}
                aria-pressed={value.borderRadius === radius}
                onClick={() => onChange({ borderRadius: radius })}
              >
                {radius}
              </button>
            ))}
          </div>
        </div>
      </>
    );
  };

  if (collapsed) {
    return (
      <div
        className={cx(
          hashId,
          'ez_theme_switcher',
          'portal_theme_switcher',
          'portal_theme_switcher--collapsed',
          resolvedDark && 'portal_theme_switcher--dark',
        )}
      >
        <Popover
          trigger="click"
          placement="rightBottom"
          open={popoverOpen}
          onOpenChange={setPopoverOpen}
          classNames={{ root: cx(hashId, 'portal_theme_switcher_popover') }}
          content={
            <div className="portal_theme_switcher__popover_content">
              {renderAdvancedPanelContent(true)}
            </div>
          }
        >
          <Tooltip title={popoverOpen ? '' : title} placement="right">
            <button
              type="button"
              className={cx(
                'portal_theme_switcher__compact_btn',
                'portal_layout_theme_toggle_compact',
                popoverOpen && 'portal_theme_switcher__compact_btn--open',
              )}
              aria-label="外观与主题设置"
              aria-expanded={popoverOpen}
            >
              <span className="portal_theme_switcher__compact_badge">
                <PaletteIcon />
              </span>
            </button>
          </Tooltip>
        </Popover>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={cx(
        hashId,
        'ez_theme_switcher',
        'portal_theme_switcher',
        resolvedDark && 'portal_theme_switcher--dark',
      )}
    >
      {expandedOpen && (
        <div
          id={panelId}
          className="portal_theme_switcher__panel"
          role="dialog"
          aria-label="外观与主题设置面板"
        >
          {renderAdvancedPanelContent(colorPresets.length > 5)}
        </div>
      )}

      <div
        className={cx(
          'portal_theme_switcher__bar',
          expandedOpen && 'portal_theme_switcher__bar--open',
        )}
      >
        <Tooltip title={resolvedDark ? '切换为浅色外观' : '切换为暗黑外观'} placement="top">
          <button
            type="button"
            className="portal_theme_switcher__icon_btn"
            aria-label={resolvedDark ? '切换为浅色外观' : '切换为暗黑外观'}
            onClick={handleQuickToggleMode}
          >
            {resolvedDark ? <SunIcon /> : <MoonIcon />}
          </button>
        </Tooltip>

        <div className="portal_theme_switcher__bar_swatches" role="group" aria-label="快捷全局主色">
          {renderColorDots(visibleInlinePresets, true)}
        </div>

        <Tooltip title={expandedOpen ? '收起主题面板' : '展开更多主题设置'} placement="top">
          <button
            ref={expandTriggerRef}
            type="button"
            className={cx(
              'portal_theme_switcher__icon_btn',
              expandedOpen && 'portal_theme_switcher__icon_btn--active',
            )}
            aria-label={expandedOpen ? '收起主题面板' : '展开更多主题设置'}
            aria-expanded={expandedOpen}
            aria-controls={expandedOpen ? panelId : undefined}
            onClick={() => setExpandedOpen((prev) => !prev)}
          >
            <span
              className={cx(
                'portal_theme_switcher__arrow',
                expandedOpen && 'portal_theme_switcher__arrow--open',
              )}
            >
              <ChevronUpIcon />
            </span>
          </button>
        </Tooltip>
      </div>
    </div>
  );
};

export default ThemeSwitcher;
