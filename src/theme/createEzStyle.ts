import React, { useContext } from 'react';
import { ConfigProvider as AntdConfigProvider, theme as antdTheme } from 'antd';
import type { GlobalToken } from 'antd';
import { createTheme, useStyleRegister } from '@ant-design/cssinjs';
import type { CSSInterpolation, Theme } from '@ant-design/cssinjs';
import { isDarkThemeToken } from './colorUtils';
import { computeTokenScopeHash } from './hashUtils';

/**
 * 合并非空 CSS 类名
 *
 * @param classes 类名列表
 * @returns 空格拼接后的类名字符串
 */
export function joinClassNames(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

/**
 * 样式生成函数接收的上下文参数
 */
export interface EzStyleContext {
  /** Ant Design 当前主题算法计算后的真实 GlobalToken */
  token: GlobalToken;
  /** Ant Design 当前类名前缀（默认 'ant'） */
  antPrefixCls: string;
  /** Ant Design 当前图标类名前缀（默认 'anticon'） */
  iconPrefixCls: string;
  /** 当前是否处于暗色主题（由背景色相对亮度自动判定） */
  isDark: boolean;
  /** 当前主题作用域类名，如 'ez-css-xxxxxx' */
  hashId: string;
}

/**
 * createEzStyle 额外配置项
 */
export interface CreateEzStyleOptions {
  /** 样式插入顺序优先级，默认为 10（排在 antd 基础样式之后，避免滥用 !important） */
  order?: number;
}

/**
 * 样式 Hook 的返回值
 */
export interface UseEzStyleResult {
  /** 当前主题作用域类名，挂载至组件根容器及独立 Portal 弹层容器 */
  hashId: string;
  /** Ant Design 当前主题算法计算后的真实 GlobalToken */
  token: GlobalToken;
  /** Ant Design 当前类名前缀（默认 'ant'） */
  antPrefixCls: string;
  /** Ant Design 当前图标类名前缀（默认 'anticon'） */
  iconPrefixCls: string;
  /** 当前是否处于暗色主题 */
  isDark: boolean;
  /** 类名拼接辅助函数 */
  cx: (...classes: Array<string | false | null | undefined>) => string;
}

/** 用于部分单测 mock antd 且未导出 theme 时的安全降级主题 */
const FALLBACK_THEME = createTheme<any, any>((seed) => seed);

/** 模块加载期确认 Hook 与 Context 引用，确保渲染期始终无条件调用，符合 React Hooks 规则 */
const useAntdTokenSafe: () => ReturnType<typeof antdTheme.useToken> | null =
  typeof antdTheme?.useToken === 'function' ? antdTheme.useToken : () => null;

const FallbackConfigContext = React.createContext<{
  getPrefixCls?: (suffixCls?: string, customizePrefixCls?: string) => string;
  iconPrefixCls?: string;
  csp?: { nonce?: string };
}>({});

const SafeAntdConfigContext: React.Context<any> =
  AntdConfigProvider?.ConfigContext ?? FallbackConfigContext;

/** 仅用于局部 mock antd 时的最小静态 Token 兜底 */
const FALLBACK_TOKEN = {
  colorPrimary: '#1677ff',
  colorPrimaryHover: '#4096ff',
  colorPrimaryActive: '#0958d9',
  colorPrimaryBg: '#e6f4ff',
  colorPrimaryBgHover: '#bae0ff',
  colorPrimaryBorder: '#91caff',
  colorPrimaryBorderHover: '#69b1ff',
  colorPrimaryText: '#1677ff',
  colorPrimaryTextHover: '#4096ff',
  colorSuccess: '#52c41a',
  colorSuccessHover: '#73d13d',
  colorSuccessBg: '#f6ffed',
  colorSuccessBorder: '#b7eb8f',
  colorWarning: '#faad14',
  colorWarningHover: '#ffc53d',
  colorWarningBg: '#fffbe6',
  colorWarningBorder: '#ffe58f',
  colorWarningText: '#d48806',
  colorError: '#ff4d4f',
  colorErrorHover: '#ff7875',
  colorErrorActive: '#d9363e',
  colorErrorBg: '#fff2f0',
  colorErrorBorder: '#ffccc7',
  colorErrorText: '#ff4d4f',
  colorInfo: '#1677ff',
  colorInfoBg: '#e6f4ff',
  colorInfoBorder: '#91caff',
  colorBgBase: '#ffffff',
  colorBgLayout: '#f5f5f5',
  colorBgContainer: '#ffffff',
  colorBgElevated: '#ffffff',
  colorBgSpotlight: 'rgba(0, 0, 0, 0.85)',
  colorBgMask: 'rgba(0, 0, 0, 0.45)',
  colorBgContainerDisabled: 'rgba(0, 0, 0, 0.04)',
  colorFill: 'rgba(0, 0, 0, 0.15)',
  colorFillSecondary: 'rgba(0, 0, 0, 0.06)',
  colorFillTertiary: 'rgba(0, 0, 0, 0.04)',
  colorFillQuaternary: 'rgba(0, 0, 0, 0.02)',
  colorFillAlter: 'rgba(0, 0, 0, 0.02)',
  colorFillContent: 'rgba(0, 0, 0, 0.06)',
  colorText: 'rgba(0, 0, 0, 0.88)',
  colorTextSecondary: 'rgba(0, 0, 0, 0.65)',
  colorTextTertiary: 'rgba(0, 0, 0, 0.45)',
  colorTextQuaternary: 'rgba(0, 0, 0, 0.25)',
  colorTextPlaceholder: 'rgba(0, 0, 0, 0.25)',
  colorTextDisabled: 'rgba(0, 0, 0, 0.25)',
  colorTextLightSolid: '#ffffff',
  colorBorder: '#d9d9d9',
  colorBorderSecondary: '#f0f0f0',
  colorSplit: 'rgba(5, 5, 5, 0.06)',
  borderRadius: 6,
  borderRadiusSM: 4,
  borderRadiusLG: 8,
  borderRadiusXS: 2,
  controlHeight: 32,
  controlHeightSM: 24,
  controlHeightLG: 40,
  controlOutline: 'rgba(5, 145, 255, 0.1)',
  controlItemBgHover: 'rgba(0, 0, 0, 0.04)',
  controlItemBgActive: '#e6f4ff',
  fontSize: 14,
  fontSizeSM: 12,
  fontSizeLG: 16,
  fontSizeHeading5: 16,
  lineHeight: 1.5714285714285714,
  boxShadow: '0 6px 16px 0 rgba(0, 0, 0, 0.08), 0 3px 6px -4px rgba(0, 0, 0, 0.12), 0 9px 28px 8px rgba(0, 0, 0, 0.05)',
  boxShadowSecondary: '0 6px 16px 0 rgba(0, 0, 0, 0.08), 0 3px 6px -4px rgba(0, 0, 0, 0.12), 0 9px 28px 8px rgba(0, 0, 0, 0.05)',
  boxShadowTertiary: '0 1px 2px 0 rgba(0, 0, 0, 0.03), 0 1px 6px -1px rgba(0, 0, 0, 0.02), 0 2px 4px 0 rgba(0, 0, 0, 0.02)',
  padding: 16,
  paddingSM: 12,
  paddingXS: 8,
  paddingXXS: 4,
  paddingLG: 24,
  margin: 16,
  marginLG: 24,
  marginSM: 12,
  marginXS: 8,
  marginXXS: 4,
  purple: '#722ed1',
  purple1: '#f9f0ff',
  purple3: '#d3adf7',
  purple5: '#9254de',
  purple6: '#722ed1',
  purple7: '#531dab',
  cyan: '#13c2c2',
  cyan1: '#e6fffb',
  cyan3: '#87e8de',
  cyan5: '#36cfc9',
  cyan6: '#13c2c2',
  cyan7: '#08979c',
  magenta: '#eb2f96',
  magenta1: '#fff0f6',
  magenta3: '#ffadd2',
  magenta5: '#f759ab',
  magenta6: '#eb2f96',
  magenta7: '#c41d7f',
  blue: '#1677ff',
  blue1: '#e6f4ff',
  blue3: '#91caff',
  blue6: '#1677ff',
  green: '#52c41a',
  green1: '#f6ffed',
  green3: '#b7eb8f',
  green6: '#52c41a',
  gold: '#faad14',
  gold1: '#fffbe6',
  gold3: '#ffe58f',
  gold6: '#faad14',
  volcano6: '#fa541c',
  geekblue6: '#2f54eb',
  lime6: '#a0d911',
  red6: '#f5222d',
  motionDurationFast: '0.1s',
  motionDurationMid: '0.2s',
  motionDurationSlow: '0.3s',
  motionEaseInOut: 'cubic-bezier(0.645, 0.045, 0.355, 1)',
} as unknown as GlobalToken;

/**
 * 读取当前 Ant Design Token 与前缀信息的轻量 Hook（不注册样式表，适合仅需内联读取 Token 的组件）
 *
 * @returns 当前主题 Token、前缀信息与暗色标识
 */
export function useEzToken(): Omit<UseEzStyleResult, 'hashId'> {
  const rawTokenResult = useAntdTokenSafe();
  const configContext = useContext(SafeAntdConfigContext);

  const token = rawTokenResult?.token ?? FALLBACK_TOKEN;
  const antPrefixCls =
    typeof configContext?.getPrefixCls === 'function' ? configContext.getPrefixCls() : 'ant';
  const iconPrefixCls = configContext?.iconPrefixCls || 'anticon';
  const isDark = isDarkThemeToken(token);

  return {
    token,
    antPrefixCls,
    iconPrefixCls,
    isDark,
    cx: joinClassNames,
  };
}

/**
 * 创建与 Ant Design v6 同源的 CSS-in-JS 样式 Hook
 *
 * 特性：
 * - 自动订阅 Ant Design `<ConfigProvider theme={...}>` 的 Token 与算法变化（默认 / 暗黑 / 紧凑 / 嵌套多主题）
 * - 基于实际衍生 Token 生成确定性作用域类名 `hashId`，确保相同主题复用一份 `<style>`、多主题互不覆盖
 * - 自动读取动态 `prefixCls`、`iconPrefixCls` 与 CSP `nonce`
 * - 与宿主共享 `@ant-design/cssinjs` 的 `StyleProvider`、`StyleContext` 与 SSR `extractStyle`
 *
 * @param componentName 组件唯一样式名（作为缓存路径一部分）
 * @param styleFn 样式对象生成函数，接收 `EzStyleContext`
 * @param options 额外配置（如 `order`）
 * @returns 组件内使用的样式 Hook
 */
export function createEzStyle(
  componentName: string,
  styleFn: (ctx: EzStyleContext) => CSSInterpolation,
  options?: CreateEzStyleOptions,
): () => UseEzStyleResult {
  const order = options?.order ?? 10;

  return function useEzStyle(): UseEzStyleResult {
    const rawTokenResult = useAntdTokenSafe();
    const configContext = useContext(SafeAntdConfigContext);

    const hasRealAntdTheme = Boolean(rawTokenResult?.theme && rawTokenResult?.token);
    const themeInstance: Theme<any, any> = rawTokenResult?.theme ?? FALLBACK_THEME;
    const token: GlobalToken = rawTokenResult?.token ?? FALLBACK_TOKEN;
    const antPrefixCls =
      typeof configContext?.getPrefixCls === 'function' ? configContext.getPrefixCls() : 'ant';
    const iconPrefixCls = configContext?.iconPrefixCls || 'anticon';
    const isDark = isDarkThemeToken(token);
    const scopeHashId = hasRealAntdTheme
      ? computeTokenScopeHash(
          token as Partial<GlobalToken> & { _tokenKey?: string },
          antPrefixCls,
          iconPrefixCls,
        )
      : '';

    useStyleRegister(
      {
        theme: themeInstance,
        token,
        path: ['ez-react-antd', componentName, antPrefixCls, iconPrefixCls],
        hashId: scopeHashId,
        nonce: configContext?.csp?.nonce,
        order,
      },
      () =>
        hasRealAntdTheme
          ? styleFn({
              token,
              antPrefixCls,
              iconPrefixCls,
              isDark,
              hashId: scopeHashId,
            })
          : {},
    );

    return {
      hashId: scopeHashId,
      token,
      antPrefixCls,
      iconPrefixCls,
      isDark,
      cx: joinClassNames,
    };
  };
}
