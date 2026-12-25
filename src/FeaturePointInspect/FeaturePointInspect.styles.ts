import { createEzStyle, withAlpha } from '../theme';

/**
 * 功能点巡检探针高亮样式 Hook
 * 所有规则严格限定在 [data-ez-fp-inspect="active"] 作用域内，正常业务态不会激活任何样式影响
 */
export const useFeaturePointInspectStyle = createEzStyle(
  'FeaturePointInspect',
  ({ token }) => ({
    '[data-ez-fp-inspect="active"]': {
      '[data-ez-fp-code][data-ez-fp-state="synced"]': {
        outline: `2px dashed ${token.colorSuccess}`,
        outlineOffset: '2px',
      },
      '[data-ez-fp-code][data-ez-fp-state="unconfigured"]': {
        outline: `2px dashed ${token.colorWarning}`,
        outlineOffset: '2px',
      },
      '[data-ez-fp-code][data-ez-fp-state="denied"]': {
        outline: `2px dashed ${token.colorTextQuaternary}`,
        outlineOffset: '2px',
        opacity: 0.52,
      },
      '[data-ez-fp-code][data-ez-fp-selected="true"]': {
        outline: `2px solid ${token.colorPrimary} !important`,
        outlineOffset: '3px',
        boxShadow: `0 0 0 4px ${withAlpha(token.colorPrimary, 0.24)}`,
        opacity: '1 !important' as any,
      },
    },
    '[data-ez-fp-inspect="active"][data-ez-fp-inspect-mode="inspect"] [data-ez-fp-code]': {
      cursor: 'pointer !important',
    },
  }),
);
