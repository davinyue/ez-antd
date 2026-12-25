// 导出所有组件
import type { TableProps as AntdTableProps } from 'antd';

export { default as Grid, useResponsive } from './Grid';
export { default as Loading } from './Loading';
export { default as Drawer } from './Drawer';
export { default as RemoteSelect } from './RemoteSelect';
export { default as RemoteTable } from './RemoteTable';
export { default as SearchBar } from './SearchBar';
export { default as Link } from './Link';
export { default as RemoteCascader } from './RemoteCascader';
export { default as RemoteTree } from './RemoteTree';
export { default as ImageUpload } from './ImageUpload';
export { default as RemoteTableSelect } from './RemoteTableSelect';
export { default as RemoteModalSelect } from './RemoteModalSelect';
export { default as ErrorNotification } from './ErrorNotification';
export { default as IconSelect } from './IconSelect';
export { default as IconShow } from './IconSelect/IconShow';
// eslint-disable-next-line @typescript-eslint/no-deprecated -- 保留历史兼容别名 AdminLayout 的对外导出
export { default as AppLayout, AdminLayout } from './AppLayout';
export {
  default as PortalLayout,
  PORTAL_LAYOUT_CONSTANTS,
  PORTAL_THEME,
  PortalHeaderMenu,
  PortalSiderMenu,
  PortalTopTabBar,
  PortalIframeContainer,
  PortalTabActionFloat,
  buildMenuIndex,
  buildMenuPath,
  normalizeMenuPathToCurrentOrigin,
} from './PortalLayout';
export { default as ErrorPage } from './ErrorPage';
export { default as NoFoundPage } from './NoFoundPage';
export { default as NotAuthorizedPage } from './NotAuthorizedPage';
export { default as Redirect } from './Redirect';
export { default as withRoute } from './hoc/withRoute';
// eslint-disable-next-line @typescript-eslint/no-deprecated -- 保留旧版 withAuth HOC 的向后兼容导出
export { default as withAuth } from './hoc/withAuth';
export { default as withRouteAuth } from './hoc/withRouteAuth';
export { default as withRedux } from './hoc/withRedux';
export { default as withEzAntdConfig } from './hoc/withEzAntdConfig';
export {
  ConfigProvider,
  useConfig,
  useUpdateConfig,
  useAccess,
  ConfigContext,
  evaluateAccess,
  checkAccess,
  normalizeAuthValues,
  getFirstAccessibleRoute,
  getRoutePermission,
  getFeaturePointPermission,
  hasFeaturePointPermission,
  hasRoutePermission,
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- 保留旧版 Auth 鉴权工具函数的向后兼容导出
  hasAuthPermission,
} from './ConfigProvider';
export { default as DrawerRemoteTableSelect } from './DrawerRemoteTableSelect';
export { default as ModalAvatar } from './ModalAvatar';
export { default as TableActions } from './TableActions';
// eslint-disable-next-line @typescript-eslint/no-deprecated -- 保留旧版 Auth 组件的向后兼容导出
export { default as Auth } from './Auth';
export { default as FeaturePoint } from './FeaturePoint';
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
  FeaturePointInspectContext,
  FeaturePointInspectProvider,
  useFeaturePointInspect,
  resolveInspectVisualState,
  buildFeaturePointDataAttrs,
  useFeaturePointInspectHost,
} from './FeaturePointInspect';
export {
  default as FeaturePointInspector,
  createEasyAuthClientInspectorAdapter,
  matchRouteForPathname,
  isExactOrParamRouteMatch,
  suggestGeneralizedRoutePaths,
  validateRoutePathInput,
  buildFeaturePointPermissionMap,
  buildRoutePermissionMap,
  filterRolesByKeyword,
} from './FeaturePointInspector';
export {
  createEzStyle,
  useEzToken,
  useEzAppFeedback,
  joinClassNames,
  withAlpha,
  mixColors,
  isDarkThemeToken,
  isDarkColor,
} from './theme';
export {
  EZ_THEME_SYNC_STORAGE_KEY,
  EZ_THEME_SYNC_MESSAGE_TYPE,
  EZ_THEME_SYNC_REQUEST_TYPE,
  readSyncedLayoutTheme,
  writeSyncedLayoutTheme,
  buildAntdThemeFromLayoutConfig,
  broadcastThemeToIframe,
  useSyncedLayoutTheme,
} from './ThemeSwitcher';
export {
  EZ_SHARED_USER_PROFILE_KEY,
  DEFAULT_TOKEN_COOKIE_NAME,
  DEFAULT_SESSION_CACHE_EXPIRES_MS,
  computeTokenFingerprint,
  createEzSessionManager,
  useSessionUserInfo,
} from './Session';

// 类型导出
export type { WidthType, GridProp, UseResponsiveResult } from './Grid';
export type { LoadingProp } from './Loading';
export type { DrawerClassProps } from './Drawer';
export type { RemoteSelectProp } from './RemoteSelect';
export type { RemoteTableProp } from './RemoteTable';
export type {
  SearchBarProps,
  SearchBarItemProps,
  SearchBarExtraAction,
  SearchBarExtraActionTone,
} from './SearchBar';
export type { LinkProp } from './Link';
export type { RemoteCascaderProp } from './RemoteCascader';
export type { RemoteTreeProp } from './RemoteTree';
export type { ImageUploadProp } from './ImageUpload';
export type { RemoteTableSelectProp } from './RemoteTableSelect';
export type { RemoteModalSelectProp } from './RemoteModalSelect';
export type { IconSelectProps } from './IconSelect';
export type { IconShowProps } from './IconSelect/IconShow';
export type {
  AppLayoutProps,
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- 保留历史兼容类型别名 AdminLayoutProp 的对外导出
  AdminLayoutProp,
  MenuDef,
  HeaderUserMenuItem,
  LayoutTheme,
  LayoutThemeMode,
  LayoutThemeColorPreset,
  LayoutThemeConfig,
} from './AppLayout';
export type {
  PortalTheme,
  PortalThemeMode,
  PortalThemeColorPreset,
  PortalThemeConfig,
  PortalMenuOpenType,
  PortalMenuType,
  PortalMenuItem,
  PortalTabItem,
  PortalUserInfo,
  PortalHeaderUserMenuItem,
  PortalHeaderMenuProps,
  PortalHomeTabConfig,
  PortalOpenTabOptions,
  PortalHomeRenderContext,
  PortalTabRenderHelpers,
  PortalTabActionPlacement,
  PortalTabActionItem,
  PortalMenuPermissionChecker,
  PortalPersistedTab,
  PortalPersistedTabsState,
  PortalRestorableTab,
  PortalLayoutRef,
  PortalLayoutProps,
  PortalSiderMenuProps,
  PortalTopTabBarProps,
  PortalIframeContainerProps,
  PortalTabActionFloatProps,
  PortalMenuIndex,
} from './PortalLayout';
export type {
  EzAntdConfig,
  RoutePermissionConfig,
  FeaturePointPermissionConfig,
  RoutePermissionMap,
  FeaturePointPermissionMap,
  AccessTarget,
  AccessEvaluationReason,
  AccessEvaluationResult,
  UseAccessResult,
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- 保留旧版 Auth 鉴权参数类型的向后兼容导出
  AuthPermissionOptions,
} from './ConfigProvider';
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
  FeaturePointInspectProviderProps,
  BuildFeaturePointDataAttrsOptions,
  UseFeaturePointInspectHostOptions,
  UseFeaturePointInspectHostResult,
} from './FeaturePointInspect';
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
  FloatingToolbarProps,
  RolePreviewPickerProps,
  InspectConfigDrawerProps,
  InspectConfigFormValues,
  InspectConfigTarget,
  RouteConfigDrawerProps,
  RouteConfigFormValues,
  RouteAuditPopoverProps,
} from './FeaturePointInspector';
export type { ActionConfig, ActionType, TableActionsProps } from './TableActions';
// eslint-disable-next-line @typescript-eslint/no-deprecated -- 保留旧版 AuthProps 类型的向后兼容导出
export type { AuthProps } from './Auth';
export type { FeaturePointProps } from './FeaturePoint';
export type { WithRouteProps } from './hoc/withRoute';
// eslint-disable-next-line @typescript-eslint/no-deprecated -- 保留旧版 WithAuthProps 类型的向后兼容导出
export type { WithAuthProps } from './hoc/withAuth';
export type { WithReduxProps } from './hoc/withRedux';
export type { WithEzAntdConfigProps } from './hoc/withEzAntdConfig';
export type {
  EzStyleContext,
  CreateEzStyleOptions,
  UseEzStyleResult,
  EzAppFeedback,
} from './theme';
export type {
  LayoutThemeSyncPayload,
  LayoutThemeSyncMessage,
  LayoutThemeSyncRequestMessage,
  UseSyncedLayoutThemeOptions,
  UseSyncedLayoutThemeResult,
} from './ThemeSwitcher';
export type {
  EzThirdPlatformBind,
  EzSharedUserProfile,
  EzSessionUserInfo,
  RemoveEzUserInfoOptions,
  EzSessionChangeReason,
  EzSessionChangeEvent,
  CreateEzSessionManagerOptions,
  EzSessionManager,
} from './Session';

// 重新导出 antd 常用类型,确保类型一致性
export type { TableColumnsType as ColumnsType, TableColumnType as ColumnType, TableProps } from 'antd';
export type TableRowSelection<T = any> = NonNullable<AntdTableProps<T>['rowSelection']>;
