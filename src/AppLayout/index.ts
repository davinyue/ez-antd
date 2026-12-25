import AppLayout from './AppLayout';
import { MenuDef } from './SiderMenu';

export default AppLayout;
/**
 * 历史兼容导出别名
 * @deprecated 请使用 AppLayout
 */
export const AdminLayout = AppLayout;
export type { MenuDef };
// eslint-disable-next-line @typescript-eslint/no-deprecated -- 保留历史兼容类型别名 AdminLayoutProp 的对外导出
export type { AppLayoutProps, AdminLayoutProp } from './AppLayout';
export type { HeaderUserMenuItem } from './HeaderMenu';
export type { MobileTabBarProp } from './MobileTabBar';
export type {
  LayoutTheme,
  LayoutThemeMode,
  LayoutThemeColorPreset,
  LayoutThemeConfig,
} from '../ThemeSwitcher';
