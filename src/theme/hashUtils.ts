import type { GlobalToken } from 'antd';

/**
 * 计算字符串的确定性 32 位 FNV-1a 短哈希（36 进制）
 *
 * @param input 待哈希字符串
 * @returns 36 进制短哈希字符串
 */
export function fnv1aHash(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

/**
 * 基于当前 Ant Design 计算后的实际 Token 与前缀生成唯一主题作用域类名
 *
 * 说明：
 * 1. Ant Design v6 中不同 theme.token 可能共享相同的 antd hashId，因此基于实际衍生 Token 计算独立作用域类名；
 * 2. 刻意不纳入 `@ant-design/cssinjs` 的自增 `theme.id`，确保 SSR 多请求服务端与浏览器客户端水合算出完全一致的类名，避免 Hydration Mismatch。
 *
 * @param token Ant Design 计算后的 GlobalToken
 * @param antPrefixCls 当前 antd 类名前缀
 * @param iconPrefixCls 当前 antd 图标类名前缀
 * @returns 主题作用域类名，如 `ez-css-1a2b3c4`
 */
export function computeTokenScopeHash(
  token: Partial<GlobalToken> & { _tokenKey?: string },
  antPrefixCls: string,
  iconPrefixCls: string,
): string {
  const tokenSignature =
    token._tokenKey ||
    [
      token.colorPrimary,
      token.colorPrimaryHover,
      token.colorBgBase,
      token.colorBgContainer,
      token.colorBgLayout,
      token.colorBgElevated,
      token.colorText,
      token.colorBorder,
      token.colorSuccess,
      token.colorWarning,
      token.colorError,
      token.borderRadius,
      token.controlHeight,
      token.fontSize,
      token.padding,
    ]
      .map((item) => (item === undefined || item === null ? '' : String(item)))
      .join('|');

  const raw = `${antPrefixCls}|${iconPrefixCls}|${tokenSignature}`;
  return `ez-css-${fnv1aHash(raw)}`;
}
