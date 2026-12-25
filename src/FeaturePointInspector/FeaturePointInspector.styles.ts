import { createEzStyle } from '../theme';

/**
 * FeaturePointInspector 根容器样式 Hook
 */
export const useFeaturePointInspectorStyle = createEzStyle(
  'FeaturePointInspector',
  () => ({
    '.feature-point-inspector': {
      position: 'relative',
    },
  }),
);
