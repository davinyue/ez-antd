import type { AccessEvaluationResult } from '../ConfigProvider/utils';
import type { FeaturePointInspectVisualState } from './types';

/**
 * 构建功能点 DOM 属性的入参接口
 */
export interface BuildFeaturePointDataAttrsOptions {
  /** 功能点编码 */
  code: string;
  /** 巡检模式是否处于激活态 */
  inspectActive: boolean;
  /** 当前选中的功能点编码 */
  selectedCode?: string | null;
  /** 当前功能点的统一权限评估结果 */
  evaluation?: AccessEvaluationResult;
  /** 已解析的巡检视觉状态（与 evaluation 二选一传入即可） */
  visualState?: FeaturePointInspectVisualState;
  /** 组件来源提示 */
  componentHint?: string;
}

/**
 * 根据统一权限评估结果映射巡检高亮视觉状态
 *
 * @param evaluation 统一权限评估结果
 * @returns 视觉状态（denied / unconfigured / synced）
 */
export function resolveInspectVisualState(
  evaluation: AccessEvaluationResult,
): FeaturePointInspectVisualState {
  if (!evaluation.allowed) {
    return 'denied';
  }
  if (evaluation.configured === false) {
    return 'unconfigured';
  }
  return 'synced';
}

/**
 * 构建挂载到真实 DOM 元素上的功能点巡检属性对象
 *
 * @param options 属性构建参数
 * @returns data-ez-fp-* 属性映射对象
 */
export function buildFeaturePointDataAttrs(
  options: BuildFeaturePointDataAttrsOptions,
): Record<string, string | undefined> {
  const {
    code,
    inspectActive,
    selectedCode,
    evaluation,
    visualState: explicitVisualState,
    componentHint,
  } = options;

  const resolvedState =
    explicitVisualState ?? (evaluation ? resolveInspectVisualState(evaluation) : undefined);

  const attrs: Record<string, string | undefined> = {
    'data-ez-fp-code': code,
  };

  if (inspectActive) {
    if (resolvedState) {
      attrs['data-ez-fp-state'] = resolvedState;
      if (resolvedState === 'denied') {
        attrs['data-ez-fp-hidden'] = 'true';
      }
    }
    if (componentHint) {
      attrs['data-ez-fp-hint'] = componentHint;
    }
    if (selectedCode === code) {
      attrs['data-ez-fp-selected'] = 'true';
    }
  }

  return attrs;
}
