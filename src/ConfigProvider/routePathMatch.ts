/**
 * 路由路径匹配评分结果
 */
export interface RoutePathMatchScore {
  /** 匹配层级（4: 严格精确, 3: 去尾斜杠精确, 2: 定长参数/通配模板, 1: 子树/前缀/尾通配匹配） */
  tier: number;
  /** 同层级下的字典序精确度元组，按元素从高到低优先级比较 */
  score: number[];
}

/**
 * 疑似包含具体运行时 ID 的路径泛化建议
 */
export interface GeneralizedRoutePathSuggestion {
  /** 前缀匹配规则（末尾带斜杠，如 `/admin/appSystem/route/`） */
  prefixPath: string;
  /** 参数模板规则（将 ID 段替换为 `:id`，如 `/admin/appSystem/route/:id` 或 `/admin/users/:id/edit`） */
  paramPath: string;
}

const HEX_ID_PATTERN = /^[a-f0-9]{16,}$/i;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DIGITS_PATTERN = /^\d+$/;
const MIXED_TOKEN_PATTERN = /^(?=(?:.*\d){3,})(?=.*[a-zA-Z])[a-zA-Z0-9_-]{12,}$/;

/**
 * 剥离路径中的 `#` 哈希与 `?` 查询参数并去除首尾空白
 */
function stripQueryAndHash(rawPath: string): string {
  const withoutHash = rawPath.split('#')[0] || '';
  const withoutQuery = withoutHash.split('?')[0] || '';
  return withoutQuery.trim();
}

/**
 * 判断路径段是否为参数占位符（以 `:` 开头且长度大于 1）
 */
function isParamSegment(segment: string): boolean {
  return segment.startsWith(':') && segment.length > 1;
}

/**
 * 判断路径段是否为通配符 `*`
 */
function isWildcardSegment(segment: string): boolean {
  return segment === '*';
}

/**
 * 判断路径段是否疑似具体运行时 ID（Mongo ObjectId / Hash、UUID、纯数字或含至少 3 位数字的 12+ 位混合令牌）
 */
function isConcreteIdSegment(segment: string): boolean {
  return (
    HEX_ID_PATTERN.test(segment)
    || UUID_PATTERN.test(segment)
    || DIGITS_PATTERN.test(segment)
    || MIXED_TOKEN_PATTERN.test(segment)
  );
}

/**
 * 标准化路由路径：剥离 `#` 与 `?`，去除首尾空白，确保以 `/` 开头并折叠连续斜杠（空字符串返回 `'/'`）
 *
 * @param rawPath 原始路径字符串
 * @returns 标准化后的路由路径
 */
export function normalizeRoutePath(rawPath: string): string {
  if (typeof rawPath !== 'string') {
    return '/';
  }
  const trimmed = stripQueryAndHash(rawPath);
  if (!trimmed) {
    return '/';
  }
  const prefixed = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return prefixed.replace(/\/{2,}/g, '/');
}

/**
 * 去除路径末尾多余的斜杠（保留根路径 `'/'`）
 *
 * @param path 标准化后的路径
 * @returns 去除末尾斜杠后的路径
 */
export function stripTrailingSlash(path: string): string {
  if (path.length > 1 && path.endsWith('/')) {
    return path.replace(/\/+$/, '') || '/';
  }
  return path;
}

/**
 * 比较两个路由匹配评分的高低（返回值 > 0 表示 `a` 优先于 `b`）
 *
 * @param a 候选评分 A
 * @param b 候选评分 B
 * @returns 正数表示 A 更优，负数表示 B 更优，0 表示同等优先级
 */
export function compareRouteMatchScore(
  a: RoutePathMatchScore,
  b: RoutePathMatchScore,
): number {
  if (a.tier !== b.tier) {
    return a.tier - b.tier;
  }
  const maxLen = Math.max(a.score.length, b.score.length);
  for (let i = 0; i < maxLen; i += 1) {
    const va = a.score[i] ?? 0;
    const vb = b.score[i] ?? 0;
    if (va !== vb) {
      return va - vb;
    }
  }
  return 0;
}

/**
 * 统一评估配置路由规则 `routePath` 对当前页面路径 `pathname` 的匹配度
 * - Tier 4: 严格精确匹配
 * - Tier 3: 忽略末尾斜杠差异的精确匹配
 * - Tier 2: 定长参数（`:param`）与单段通配符（`*`）模板匹配（不含尾部 `/*`）
 * - Tier 1: 子树 / 段边界前缀 / 尾部 `/*` 通配匹配
 *
 * @param routePath 配置的路由规则路径
 * @param pathname 当前实际页面路径
 * @returns 匹配层级与字典序评分元组，未命中或输入为空时返回 `null`
 */
export function matchRoutePathScore(
  routePath: string,
  pathname: string,
): RoutePathMatchScore | null {
  if (typeof routePath !== 'string' || !stripQueryAndHash(routePath)) {
    return null;
  }
  if (typeof pathname !== 'string' || !stripQueryAndHash(pathname)) {
    return null;
  }

  const normalizedRoute = normalizeRoutePath(routePath);
  const normalizedPath = normalizeRoutePath(pathname);

  // Tier 4: 严格精确匹配
  if (normalizedRoute === normalizedPath) {
    return { tier: 4, score: [normalizedRoute.length] };
  }

  const strippedRoute = stripTrailingSlash(normalizedRoute);
  const strippedPath = stripTrailingSlash(normalizedPath);

  // Tier 3: 兼容末尾斜杠的精确匹配
  if (strippedRoute === strippedPath) {
    return { tier: 3, score: [strippedRoute.length] };
  }

  const routeSegments =
    strippedRoute === '/' ? [] : strippedRoute.slice(1).split('/').filter(Boolean);
  const pathSegments =
    strippedPath === '/' ? [] : strippedPath.slice(1).split('/').filter(Boolean);

  const endsWithWildcard =
    routeSegments.length > 0 && routeSegments[routeSegments.length - 1] === '*';
  const hasTemplateSegment = routeSegments.some(
    (seg) => isParamSegment(seg) || isWildcardSegment(seg),
  );

  // Tier 2: 定长参数/单段通配模板匹配（不含尾部 `/*` 通配）
  if (hasTemplateSegment && !endsWithWildcard) {
    if (pathSegments.length !== routeSegments.length) {
      return null;
    }

    let staticSegmentCount = 0;
    let paramSegmentCount = 0;
    let wildcardSegmentCount = 0;
    let staticCharCount = 0;

    for (let i = 0; i < routeSegments.length; i += 1) {
      const rSeg = routeSegments[i];
      const pSeg = pathSegments[i];
      if (isParamSegment(rSeg)) {
        if (!pSeg) {
          return null;
        }
        paramSegmentCount += 1;
      } else if (isWildcardSegment(rSeg)) {
        if (!pSeg) {
          return null;
        }
        wildcardSegmentCount += 1;
      } else if (rSeg !== pSeg) {
        return null;
      } else {
        staticSegmentCount += 1;
        staticCharCount += rSeg.length;
      }
    }

    return {
      tier: 2,
      score: [
        staticSegmentCount,
        paramSegmentCount,
        -wildcardSegmentCount,
        staticCharCount,
      ],
    };
  }

  // Tier 1: 子树匹配（统一覆盖尾部 `/*` 通配与静态段边界前缀）
  if (endsWithWildcard) {
    const prefixSegments = routeSegments.slice(0, -1);
    if (pathSegments.length < prefixSegments.length) {
      return null;
    }

    let staticSegmentCount = 0;
    let paramSegmentCount = 0;
    let staticCharCount = 0;

    for (let i = 0; i < prefixSegments.length; i += 1) {
      const rSeg = prefixSegments[i];
      const pSeg = pathSegments[i];
      if (isParamSegment(rSeg)) {
        if (!pSeg) {
          return null;
        }
        paramSegmentCount += 1;
      } else if (isWildcardSegment(rSeg)) {
        if (!pSeg) {
          return null;
        }
      } else if (rSeg !== pSeg) {
        return null;
      } else {
        staticSegmentCount += 1;
        staticCharCount += rSeg.length;
      }
    }

    return {
      tier: 1,
      score: [staticSegmentCount, paramSegmentCount, staticCharCount, 0],
    };
  }

  if (!normalizedRoute.includes(':') && !normalizedRoute.includes('*')) {
    if (normalizedRoute === '/') {
      return normalizedPath.startsWith('/')
        ? { tier: 1, score: [0, 0, 0, 1] }
        : null;
    }

    const staticCharCount = routeSegments.reduce((sum, seg) => sum + seg.length, 0);
    if (normalizedRoute.endsWith('/')) {
      return normalizedPath.startsWith(normalizedRoute)
        ? { tier: 1, score: [routeSegments.length, 0, staticCharCount, 1] }
        : null;
    }
    if (
      normalizedPath === normalizedRoute
      || normalizedPath.startsWith(`${normalizedRoute}/`)
    ) {
      return { tier: 1, score: [routeSegments.length, 0, staticCharCount, 1] };
    }
  }

  return null;
}

/**
 * 判断规则 `routePath` 对当前页面 `pathname` 是否为精确或定长参数模板匹配（Tier >= 2），
 * 若为 `false` 则表示未命中或仅通过父级前缀/通配子树继承命中
 *
 * @param routePath 配置的路由规则路径
 * @param pathname 当前页面路径
 * @returns 是否为精确或参数模板匹配
 */
export function isExactOrParamRouteMatch(
  routePath: string,
  pathname: string,
): boolean {
  const match = matchRoutePathScore(routePath, pathname);
  return Boolean(match && match.tier >= 2);
}

/**
 * 校验用户输入的路由路径格式是否合法
 * - 非空（去除首尾空白后）
 * - 必须以 `/` 开头
 * - 长度不超过 255 个字符
 * - 不允许包含 `?`、`#`、连续斜杠 `//`、内部空白或控制字符
 *
 * @param rawPath 待校验的路由路径输入
 * @returns 校验失败时返回中文错误信息，合法时返回 `null`
 */
export function validateRoutePathInput(rawPath: string): string | null {
  if (typeof rawPath !== 'string') {
    return '请输入路由路径';
  }
  const trimmed = rawPath.trim();
  if (!trimmed) {
    return '请输入路由路径';
  }
  if (!trimmed.startsWith('/')) {
    return '路由路径必须以 / 开头';
  }
  if (trimmed.length > 255) {
    return '路由路径长度不能超过 255 个字符';
  }
  if (trimmed.includes('?') || trimmed.includes('#')) {
    return '路由路径不能包含 ? 或 # 参数';
  }
  if (trimmed.includes('//')) {
    return '路由路径不能包含连续斜杠 //';
  }
  for (let i = 0; i < trimmed.length; i += 1) {
    const code = trimmed.charCodeAt(i);
    if (/\s/.test(trimmed[i]) || code <= 0x20 || code === 0x7f) {
      return '路由路径不能包含空格或控制字符';
    }
  }
  return null;
}

/**
 * 检测路由路径（含中间路径段，从索引 1 开始）是否疑似包含具体运行时 ID，
 * 若命中则给出前缀规则与参数模板改写建议，避免将动态实例路径作为静态规则入库
 *
 * @param rawPath 原始路由路径
 * @returns 前缀与参数模板建议，未命中时返回 `null`
 */
export function suggestGeneralizedRoutePaths(
  rawPath: string,
): GeneralizedRoutePathSuggestion | null {
  if (typeof rawPath !== 'string' || !stripQueryAndHash(rawPath)) {
    return null;
  }

  const normalized = stripTrailingSlash(normalizeRoutePath(rawPath));
  if (normalized.includes(':') || normalized.includes('*')) {
    return null;
  }

  const segments =
    normalized === '/' ? [] : normalized.slice(1).split('/').filter(Boolean);
  if (segments.length < 2) {
    return null;
  }

  const firstIdIndex = segments.findIndex(
    (seg, idx) => idx >= 1 && isConcreteIdSegment(seg),
  );
  if (firstIdIndex === -1) {
    return null;
  }

  const prefixPath = `/${segments.slice(0, firstIdIndex).join('/')}/`;
  const paramPath = `/${segments
    .map((seg, idx) => (idx >= 1 && isConcreteIdSegment(seg) ? ':id' : seg))
    .join('/')}`;
  return {
    prefixPath,
    paramPath,
  };
}
