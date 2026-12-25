import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { ConfigProvider, theme } from 'antd';
import { EditOutlined } from '@ant-design/icons';
import ActionButton from './ActionButton';

/**
 * 收集当前 document.head 中由 @ant-design/cssinjs 注入的全部样式文本
 */
function collectInjectedCssText(): string {
  return Array.from(document.head.querySelectorAll('style'))
    .map((styleEl) => styleEl.textContent || '')
    .join('\n');
}

describe('ActionButton style', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders rounded bordered button chrome via CSS-in-JS matching default antd tokens', () => {
    const { container } = render(
      React.createElement(
        ConfigProvider,
        null,
        React.createElement(ActionButton, {
          icon: React.createElement(EditOutlined),
          tooltip: '编辑',
          className: 'action-edit',
          onClick: vi.fn(),
        }),
      ),
    );

    const btn = container.querySelector('.action-button') as HTMLElement;
    expect(btn).toBeInTheDocument();
    expect(btn.className).toMatch(/\bez-css-[a-z0-9]+\b/);

    const cssText = collectInjectedCssText();
    expect(cssText).toContain('.action-button');
    expect(cssText).toMatch(/width:\s*30px/);
    expect(cssText).toMatch(/height:\s*30px/);
    expect(cssText).toMatch(/border-radius:\s*6px/);
    expect(cssText).toMatch(/border:\s*1px solid #f0f0f0/i);
    expect(cssText).toMatch(/background:\s*#ffffff/i);
  });

  it('reflects custom colorPrimary and borderRadius tokens in injected styles', () => {
    const { container } = render(
      React.createElement(
        ConfigProvider,
        {
          theme: {
            token: {
              colorPrimary: '#722ed1',
              borderRadius: 10,
            },
          },
        },
        React.createElement(ActionButton, {
          icon: React.createElement(EditOutlined),
          tooltip: '编辑',
          className: 'action-edit',
          onClick: vi.fn(),
        }),
      ),
    );

    const btn = container.querySelector('.action-button') as HTMLElement;
    const hashClass = btn.className.match(/\bez-css-[a-z0-9]+\b/)?.[0] ?? '';
    expect(hashClass).not.toBe('');

    const cssText = collectInjectedCssText();
    expect(cssText).toContain(hashClass);
    expect(cssText).toMatch(new RegExp(`:where\\(\\.${hashClass}\\)\\.action-button\\{[^}]*border-radius:10px`));
    expect(cssText).toMatch(new RegExp(`:where\\(\\.${hashClass}\\)\\.action-button\\.action-edit[^}]*color:#722ed1`, 'i'));
  });

  it('reflects darkAlgorithm surface and border tokens in injected styles', () => {
    const { container } = render(
      React.createElement(
        ConfigProvider,
        {
          theme: {
            algorithm: theme.darkAlgorithm,
          },
        },
        React.createElement(ActionButton, {
          icon: React.createElement(EditOutlined),
          tooltip: '编辑',
          className: 'action-edit',
          onClick: vi.fn(),
        }),
      ),
    );

    const btn = container.querySelector('.action-button') as HTMLElement;
    const hashClass = btn.className.match(/\bez-css-[a-z0-9]+\b/)?.[0] ?? '';
    expect(hashClass).not.toBe('');

    const cssText = collectInjectedCssText();
    expect(cssText).toContain(hashClass);
    // darkAlgorithm 下 colorBgContainer 为 #141414
    expect(cssText).toMatch(new RegExp(`:where\\(\\.${hashClass}\\)\\.action-button\\{[^}]*background:#141414`, 'i'));
  });
});
