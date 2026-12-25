export { default } from './FeaturePointInspector';
export { createEasyAuthClientInspectorAdapter } from './adapters';
export {
  matchRouteForPathname,
  isExactOrParamRouteMatch,
  suggestGeneralizedRoutePaths,
  validateRoutePathInput,
  buildFeaturePointPermissionMap,
  buildRoutePermissionMap,
  filterRolesByKeyword,
} from './routeMatcher';
export type {
  SysRouteItem,
  SysFeaturePointItem,
  PermissionOptionItem,
  RoleOptionItem,
  FeaturePointInspectCapabilities,
  FeaturePointInspectCatalog,
  SaveFeaturePointPayload,
  UpdateFeaturePointPayload,
  CreatePermissionPayload,
  FeaturePointInspectMutationResult,
  SaveRoutePayload,
  UpdateRoutePayload,
  RouteInspectMutationResult,
  FeaturePointInspectorAdapter,
  EasyAuthClientInspectorAdapterOptions,
  FeaturePointInspectorProps,
} from './types';
export type { FloatingToolbarProps, RolePreviewPickerProps } from './FloatingToolbar';
export type {
  InspectConfigDrawerProps,
  InspectConfigFormValues,
  InspectConfigTarget,
} from './InspectConfigDrawer';
export type {
  RouteConfigDrawerProps,
  RouteConfigFormValues,
} from './RouteConfigDrawer';
export type { RouteAuditPopoverProps } from './RouteAuditPopover';
