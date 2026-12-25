import type { GlobalToken } from 'antd';

/** RGBA 颜色元组：[r(0-255), g(0-255), b(0-255), a(0-1)] */
export type RgbaTuple = [number, number, number, number];

/**
 * 将数值限制在 [min, max] 区间内
 */
function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * 解析 CSS 颜色字符串（支持 #rgb、#rgba、#rrggbb、#rrggbbaa、rgb(...)、rgba(...)）
 *
 * @param color 颜色字符串
 * @returns 解析成功返回 RGBA 元组，无法解析返回 null
 */
export function parseColorToRgba(color: string): RgbaTuple | null {
  if (!color || typeof color !== 'string') {
    return null;
  }

  const trimmed = color.trim().toLowerCase();

  if (trimmed.startsWith('#')) {
    const hex = trimmed.slice(1);
    if (!/^[0-9a-f]+$/.test(hex)) {
      return null;
    }
    if (hex.length === 3 || hex.length === 4) {
      const r = parseInt(hex[0] + hex[0], 16);
      const g = parseInt(hex[1] + hex[1], 16);
      const b = parseInt(hex[2] + hex[2], 16);
      const a = hex.length === 4 ? parseInt(hex[3] + hex[3], 16) / 255 : 1;
      if ([r, g, b, a].some((item) => Number.isNaN(item))) {
        return null;
      }
      return [r, g, b, a];
    }

    if (hex.length === 6 || hex.length === 8) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
      if ([r, g, b, a].some((item) => Number.isNaN(item))) {
        return null;
      }
      return [r, g, b, a];
    }

    return null;
  }

  const rgbMatch = trimmed.match(
    /^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/,
  );
  if (rgbMatch) {
    const r = clamp(Math.round(Number(rgbMatch[1])), 0, 255);
    const g = clamp(Math.round(Number(rgbMatch[2])), 0, 255);
    const b = clamp(Math.round(Number(rgbMatch[3])), 0, 255);
    let a = 1;
    if (rgbMatch[4] !== undefined) {
      a = rgbMatch[4].endsWith('%')
        ? clamp(Number(rgbMatch[4].slice(0, -1)) / 100, 0, 1)
        : clamp(Number(rgbMatch[4]), 0, 1);
    }
    if ([r, g, b, a].some((item) => Number.isNaN(item))) {
      return null;
    }
    return [r, g, b, a];
  }

  return null;
}

/**
 * 为指定颜色应用透明度
 *
 * @param color 原始颜色（hex / rgb / rgba / CSS 颜色表达式）
 * @param alpha 目标透明度（0 ~ 1）
 * @returns 带透明度的 CSS 颜色字符串
 */
export function withAlpha(color: string, alpha: number): string {
  const safeAlpha = clamp(Number(alpha.toFixed(4)), 0, 1);
  const parsed = parseColorToRgba(color);
  if (parsed) {
    const [r, g, b] = parsed;
    return `rgba(${r}, ${g}, ${b}, ${safeAlpha})`;
  }
  const percent = Math.round(safeAlpha * 100);
  return `color-mix(in srgb, ${color} ${percent}%, transparent)`;
}

/**
 * 按比例混合两种颜色
 *
 * @param color1 主颜色
 * @param color2 次颜色
 * @param weight color1 所占权重（0 ~ 1）
 * @returns 混合后的颜色字符串
 */
export function mixColors(color1: string, color2: string, weight: number): string {
  const safeWeight = clamp(weight, 0, 1);
  const parsed1 = parseColorToRgba(color1);
  const parsed2 = parseColorToRgba(color2);
  if (parsed1 && parsed2) {
    const r = Math.round(parsed1[0] * safeWeight + parsed2[0] * (1 - safeWeight));
    const g = Math.round(parsed1[1] * safeWeight + parsed2[1] * (1 - safeWeight));
    const b = Math.round(parsed1[2] * safeWeight + parsed2[2] * (1 - safeWeight));
    const a = clamp(Number((parsed1[3] * safeWeight + parsed2[3] * (1 - safeWeight)).toFixed(4)), 0, 1);
    return a >= 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${a})`;
  }
  const p1 = Math.round(safeWeight * 100);
  return `color-mix(in srgb, ${color1} ${p1}%, ${color2})`;
}

/**
 * 计算颜色的感知相对亮度（0 ~ 1）
 *
 * @param color 颜色字符串
 * @returns 相对亮度，无法解析时默认返回 1（浅色）
 */
export function getColorLuminance(color: string): number {
  const parsed = parseColorToRgba(color);
  if (!parsed) {
    return 1;
  }
  const [r, g, b] = parsed.map((channel) => {
    const normalized = channel / 255;
    return normalized <= 0.03928
      ? normalized / 12.92
      : Math.pow((normalized + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * 判断颜色是否为深色
 *
 * @param color 颜色字符串
 * @returns 亮度小于 0.5 时返回 true
 */
export function isDarkColor(color: string): boolean {
  return getColorLuminance(color) < 0.5;
}

/**
 * 判断当前 Ant Design GlobalToken 是否属于暗色主题（如 darkAlgorithm 或自定义深色底）
 *
 * @param token Ant Design 计算后的 GlobalToken
 * @returns 是否为暗色主题
 */
export function isDarkThemeToken(token?: Partial<GlobalToken> | null): boolean {
  if (!token) {
    return false;
  }
  const bg = token.colorBgContainer || token.colorBgBase;
  if (!bg) {
    return false;
  }
  return isDarkColor(bg);
}
