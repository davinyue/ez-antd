export {
  EZ_FP_INSPECT_CHANNEL,
  EZ_FP_INSPECT_HOST_MESSAGE_TYPE,
  EZ_FP_INSPECT_PROBE_MESSAGE_TYPE,
  getSafeInspectOrigin,
  normalizeAllowedOrigins,
  isInspectOriginAllowed,
  normalizeInspectPathname,
  isInspectHostMessage,
  isInspectProbeMessage,
  createInspectHostMessage,
  createInspectProbeMessage,
  postInspectHostMessage,
  postInspectProbeMessage,
} from './protocol';

export {
  FeaturePointInspectContext,
  FeaturePointInspectProvider,
  useFeaturePointInspect,
  type FeaturePointInspectProviderProps,
} from './FeaturePointInspectContext';

export {
  resolveInspectVisualState,
  buildFeaturePointDataAttrs,
  type BuildFeaturePointDataAttrsOptions,
} from './utils';

export { useFeaturePointInspectHost } from './useFeaturePointInspectHost';

export type {
  FeaturePointInspectMode,
  FeaturePointInspectVisualState,
  FeaturePointRolePreview,
  FeaturePointInspectConfig,
  FeaturePointInspectItemSnapshot,
  FeaturePointInspectSnapshot,
  FeaturePointInspectRect,
  FeaturePointInspectSelectPayload,
  FeaturePointInspectHostMessage,
  FeaturePointInspectProbeMessage,
  FeaturePointInspectContextValue,
  UseFeaturePointInspectHostOptions,
  UseFeaturePointInspectHostResult,
} from './types';
