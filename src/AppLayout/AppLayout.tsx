import React, { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { App as AntdApp, ConfigProvider as AntdConfigProvider, Layout, theme as antdTheme } from 'antd';
import type { ThemeConfig } from 'antd';
import { MenuUnfoldOutlined, MenuFoldOutlined } from '@ant-design/icons';
import HeaderMenu, { HeaderMenuProp } from './HeaderMenu';
import SiderMenu, { MenuDef } from './SiderMenu';
import MobileTabBar from './MobileTabBar';
import { useResponsive } from '../Grid';
import defaultAppIcon from '../assets/app_icon.png';
import { useEzToken } from '../theme';
import ThemeSwitcher, {
  DEFAULT_LAYOUT_BORDER_RADIUS_OPTIONS,
  DEFAULT_LAYOUT_THEME_COLORS,
  DEFAULT_LAYOUT_THEME_CONFIG,
  EZ_THEME_SYNC_STORAGE_KEY,
  normalizeSyncComparableColor,
  useLayoutTheme,
  useLayoutThemeBroadcaster,
  useSyncedLayoutTheme,
} from '../ThemeSwitcher';
import type {
  LayoutTheme,
  LayoutThemeColorPreset,
  LayoutThemeConfig,
} from '../ThemeSwitcher';
import { LAYOUT_CONFIG } from './constants';
import { useAppLayoutStyle } from './AppLayout.styles';

const { Header, Sider, Content } = Layout;

const FallbackAntdConfigContext = React.createContext<{ theme?: ThemeConfig }>({});
const SafeOuterAntdConfigContext: React.Context<any> =
  AntdConfigProvider?.ConfigContext ?? FallbackAntdConfigContext;
/** 仅继承外部主题的稳定占位对象（保持 iframe 桥接层树结构恒定，切换主题时不卸载子页面） */
const INHERIT_ONLY_THEME: ThemeConfig = { inherit: true };

/** 判断导出对象是否为可渲染的 React 组件（兼容 forwardRef 与单测空对象 mock） */
function isRenderableReactComponent(component: unknown): boolean {
  return (
    typeof component === 'function'
    || (typeof component === 'object' && component !== null && '$$typeof' in component)
  );
}

/** 判断 Ant Design algorithm 配置中是否包含指定算法 */
function includesAntdAlgorithm(
  algorithm: ThemeConfig['algorithm'],
  target: typeof antdTheme.compactAlgorithm,
): boolean {
  if (!algorithm || !target) {
    return false;
  }
  return Array.isArray(algorithm) ? algorithm.includes(target) : algorithm === target;
}

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/**
 * 在 iframe 自动接管门户主题时，绘制前同步 `document.documentElement` 与 `document.body` 背景色及文字色以消除暗黑模式白底残留
 */
const IframeBodyThemeSync: React.FC<{ enabled: boolean }> = ({ enabled }) => {
  const { token } = useEzToken();
  const originalStyleRef = useRef<{
    captured: boolean;
    htmlBackgroundColor: string;
    backgroundColor: string;
    color: string;
  }>({ captured: false, htmlBackgroundColor: '', backgroundColor: '', color: '' });

  useIsomorphicLayoutEffect(() => {
    if (typeof document === 'undefined' || !document.body) {
      return;
    }
    const rootEl = document.documentElement;
    if (!enabled) {
      if (originalStyleRef.current.captured) {
        if (rootEl) {
          rootEl.style.backgroundColor = originalStyleRef.current.htmlBackgroundColor;
        }
        document.body.style.backgroundColor = originalStyleRef.current.backgroundColor;
        document.body.style.color = originalStyleRef.current.color;
        originalStyleRef.current.captured = false;
      }
      return;
    }
    if (!originalStyleRef.current.captured) {
      originalStyleRef.current = {
        captured: true,
        htmlBackgroundColor: rootEl ? rootEl.style.backgroundColor : '',
        backgroundColor: document.body.style.backgroundColor,
        color: document.body.style.color,
      };
    }
    if (rootEl) {
      rootEl.style.backgroundColor = token.colorBgLayout;
    }
    document.body.style.backgroundColor = token.colorBgLayout;
    document.body.style.color = token.colorText;
  }, [enabled, token.colorBgLayout, token.colorText]);

  useIsomorphicLayoutEffect(
    () => () => {
      if (typeof document !== 'undefined' && document.body && originalStyleRef.current.captured) {
        if (document.documentElement) {
          document.documentElement.style.backgroundColor =
            originalStyleRef.current.htmlBackgroundColor;
        }
        document.body.style.backgroundColor = originalStyleRef.current.backgroundColor;
        document.body.style.color = originalStyleRef.current.color;
        originalStyleRef.current.captured = false;
      }
    },
    [],
  );

  return null;
};

/**
 * iframe 嵌入模式下的自动主题桥接层（方案 A 零配置接收 + 与方案 B 外层自动避让）
 */
const AppLayoutIframeThemeBridge: React.FC<{
  children?: React.ReactNode;
  storageKey?: string;
  syncBodyBackground?: boolean;
}> = ({
  children,
  storageKey = EZ_THEME_SYNC_STORAGE_KEY,
  syncBodyBackground = true,
}) => {
  const { token: outerToken, isDark: outerIsDark } = useEzToken();
  const outerAntdConfig = useContext(SafeOuterAntdConfigContext);
  const outerThemeConfig: ThemeConfig | undefined = outerAntdConfig?.theme;
  const outerSeedToken = outerThemeConfig?.token;

  const { hasSyncedTheme, themeConfig, resolvedDark, antdThemeConfig } = useSyncedLayoutTheme({
    enabled: true,
    storageKey,
    listenStorage: true,
    listenMessage: true,
    requestFromParentOnMount: true,
    syncBodyBackground: false,
  });

  const outerHasCompactAlgorithm = includesAntdAlgorithm(
    outerThemeConfig?.algorithm,
    antdTheme?.compactAlgorithm,
  );
  const outerHasExplicitAlgorithm = Boolean(
    outerThemeConfig?.algorithm
    && (!Array.isArray(outerThemeConfig.algorithm) || outerThemeConfig.algorithm.length > 0),
  );
  const defaultSeedPrimary =
    antdTheme?.defaultSeed?.colorPrimary || DEFAULT_LAYOUT_THEME_CONFIG.colorPrimary;

  const outerPrimary =
    (typeof outerSeedToken?.colorPrimary === 'string' && outerSeedToken.colorPrimary)
    || (outerIsDark || outerHasExplicitAlgorithm ? defaultSeedPrimary : outerToken.colorPrimary)
    || DEFAULT_LAYOUT_THEME_CONFIG.colorPrimary;
  const outerCompact = outerHasCompactAlgorithm || outerToken.controlHeight <= 28;
  const outerRadius =
    typeof outerSeedToken?.borderRadius === 'number'
      ? outerSeedToken.borderRadius
      : typeof outerToken.borderRadius === 'number'
        ? outerToken.borderRadius
        : DEFAULT_LAYOUT_THEME_CONFIG.borderRadius;

  // 若子应用外层根 ConfigProvider（方案 B）已应用等价同步主题，则自动退让不重复覆写
  const outerAlreadyMatchesSynced =
    hasSyncedTheme
    && outerIsDark === resolvedDark
    && normalizeSyncComparableColor(outerPrimary)
      === normalizeSyncComparableColor(themeConfig.colorPrimary)
    && outerCompact === themeConfig.compact
    && outerRadius === themeConfig.borderRadius;

  const shouldOverride = hasSyncedTheme && !outerAlreadyMatchesSynced;

  const innerContent = (
    <>
      <IframeBodyThemeSync enabled={syncBodyBackground && shouldOverride} />
      {children}
    </>
  );

  const wrappedWithApp = isRenderableReactComponent(AntdApp) ? (
    <AntdApp component={false}>{innerContent}</AntdApp>
  ) : (
    innerContent
  );

  if (typeof AntdConfigProvider === 'function') {
    return (
      <AntdConfigProvider theme={shouldOverride ? antdThemeConfig : INHERIT_ONLY_THEME}>
        {wrappedWithApp}
      </AntdConfigProvider>
    );
  }

  return <>{innerContent}</>;
};

/**
 * 单应用布局组件属性接口
 * 继承自 HeaderMenuProp，包含头部菜单的所有属性
 */
export interface AppLayoutProps extends HeaderMenuProp {
  /** 侧边栏菜单配置数组 */
  menus: Array<MenuDef>;
  /** 内容区域的子组件 */
  children?: React.ReactNode;
  /** 系统名称，显示在侧边栏顶部，默认 'System' */
  appName?: string;
  /** 系统图标 URL，显示在侧边栏顶部，默认使用内置图标 */
  appIcon?: string;
  /** 受控明暗主题（优先级低于 themeConfig.mode / themeConfig.siderTheme） */
  theme?: LayoutTheme;
  /** 非受控默认明暗主题 */
  defaultTheme?: LayoutTheme;
  /** 侧边栏明暗主题切换回调 */
  onThemeChange?: (theme: LayoutTheme) => void;
  /** 受控全功能主题配置（外观模式、侧栏风格、全局主色、紧凑密度、圆角） */
  themeConfig?: LayoutThemeConfig;
  /** 非受控默认全功能主题配置 */
  defaultThemeConfig?: LayoutThemeConfig;
  /** 全功能主题配置变更回调 */
  onThemeConfigChange?: (config: Required<LayoutThemeConfig>) => void;
  /** 是否由 AppLayout 内部包裹 Ant Design ConfigProvider 自动应用主题，默认 true；仅在显式配置或用户交互后生效，不覆盖外层既有主题 */
  applyThemeToProvider?: boolean;
  /** 是否将非受控主题切换结果自动持久化至 localStorage 并在页面刷新后自动恢复（复用 themeStorageKey），默认 true；局部沙箱预览可设为 false */
  persistTheme?: boolean;
  /** 是否显示底部全功能主题切换器，默认 true */
  showThemeSwitch?: boolean;
  /** 自定义主题切换器外露主色预设色板 */
  themeColorPresets?: readonly LayoutThemeColorPreset[];
  /** 自定义主题切换器圆角选项（px） */
  themeRadiusOptions?: readonly number[];
  /** 是否在展开面板内允许自定义取色，默认 true */
  allowCustomPrimaryColor?: boolean;
  /** 主题切换器展开面板标题，默认 '外观与主题' */
  themeSwitchTitle?: React.ReactNode;
  /** 作为顶层宿主布局运行时，是否将当前主题自动同步至页面内嵌的同域 iframe 子应用（localStorage + 同源 postMessage 双通道），默认 true */
  syncThemeToIframe?: boolean;
  /** 当处于同域 iframe 中脱壳运行时，是否自动接收父布局广播的主题并应用于子页面，默认 true；子应用已在根部自行同步时可设为 false */
  syncThemeFromParent?: boolean;
  /** 同域主题同步共享 localStorage key 与 postMessage 通道标识，默认 EZ_THEME_SYNC_STORAGE_KEY */
  themeStorageKey?: string;
  /** 在 iframe 自动接管父布局主题时，是否同步 document.body 背景色与文字色，默认 true */
  syncBodyBackground?: boolean;
}

/**
 * 历史兼容属性类型别名
 * @deprecated 请使用 AppLayoutProps
 */
export type AdminLayoutProp = AppLayoutProps;

/** AppLayout 内层渲染属性（已解算完整主题上下文） */
interface AppLayoutInnerProps extends AppLayoutProps {
  /** 合并受控、非受控与外部 Token 后的完整主题配置 */
  resolvedThemeConfig: Required<LayoutThemeConfig>;
  /** 全局外观实际是否为暗黑态 */
  resolvedDark: boolean;
  /** 当前实际生效的侧边栏明暗风格 */
  effectiveSiderTheme: LayoutTheme;
  /** 局部更新全功能主题配置 */
  onUpdateThemeConfig: (patch: Partial<LayoutThemeConfig>) => void;
  /** 恢复默认全功能主题配置 */
  onResetThemeConfig: () => void;
}

/**
 * 单应用布局内层渲染体（置于可选内部 Antd ConfigProvider 内，确保样式始终读取最新主题）
 */
const AppLayoutInner: React.FC<AppLayoutInnerProps> = ({
  menus,
  children,
  appName = 'System',
  appIcon = defaultAppIcon,
  // ThemeSwitcher Props
  showThemeSwitch = true,
  themeColorPresets = DEFAULT_LAYOUT_THEME_COLORS,
  themeRadiusOptions = DEFAULT_LAYOUT_BORDER_RADIUS_OPTIONS,
  allowCustomPrimaryColor = true,
  themeSwitchTitle = '外观与主题',
  resolvedThemeConfig,
  resolvedDark,
  effectiveSiderTheme,
  onUpdateThemeConfig,
  onResetThemeConfig,
  // HeaderMenu Props
  userInfo,
  onLogout,
  fileDownloadUrl,
  onModifyPassword,
  userMenuItems,
  onUserMenuClick,
  headerExtra,
}) => {
  // 响应式状态
  const { isMobile, isTablet } = useResponsive();
  const { hashId, cx } = useAppLayoutStyle();

  // 组件状态
  const [collapsed, setCollapsed] = useState(isMobile || isTablet);

  /**
   * 切换侧边栏展开/收起状态
   */
  const toggleCollapsed = () => {
    setCollapsed(!collapsed);
  };

  /**
   * 获取内容区域的 CSS 类名
   * @returns 内容区域类名
   */
  const getContentClass = () => {
    return 'app_layout_container';
  };

  /**
   * 获取头部的 CSS 类名
   * 根据设备类型和侧边栏状态返回不同的类名
   * @returns 头部类名
   */
  const getHeaderClass = () => {
    if (isMobile) {
      return 'app_layout_container_header_normal app_layout_container_header_broken';
    }
    if (collapsed) {
      return 'app_layout_container_header_normal app_layout_container_header_close';
    }
    return 'app_layout_container_header_normal app_layout_container_header_open';
  };

  /**
   * 获取侧边栏的 CSS 类名
   * 根据展开状态和设备类型返回不同的类名
   * @returns 侧边栏类名
   */
  const getSiderClass = () => {
    const baseClass = 'app_layout_sider_normal';

    // PC端展开状态
    if (!collapsed) {
      return `${baseClass} app_layout_sider_open`;
    }
    // PC端收起状态
    return baseClass;
  };

  return (
    <div className={cx(hashId, 'app_layout_box', isMobile && 'app_layout_mobile')}>
      <Layout>
        {!isMobile && (
          <Sider
            trigger={null}
            collapsible
            collapsed={collapsed}
            className={getSiderClass()}
            theme={effectiveSiderTheme}
            breakpoint='lg'
            collapsedWidth={LAYOUT_CONFIG.COLLAPSED_WIDTH_PC}
            onBreakpoint={(broken) => {
              if (!broken) {
                setCollapsed(false);
              } else {
                setCollapsed(true);
              }
            }}
          >
            <div className='app_layout_logo'>
              <img style={{ height: '60%' }} src={appIcon} alt='logo' />
              {!collapsed && <div className='app_layout_logo_txt'>{appName}</div>}
            </div>

            <div className='app_layout_menu_container'>
              <div className='app_layout_scrollbar_container'>
                <SiderMenu
                  theme={effectiveSiderTheme}
                  menus={menus}
                  collapsed={collapsed}
                />
              </div>
            </div>

            {showThemeSwitch && (
              <ThemeSwitcher
                value={resolvedThemeConfig}
                resolvedDark={resolvedDark}
                collapsed={collapsed}
                colorPresets={themeColorPresets}
                radiusOptions={themeRadiusOptions}
                allowCustomColor={allowCustomPrimaryColor}
                title={themeSwitchTitle}
                onChange={onUpdateThemeConfig}
                onReset={onResetThemeConfig}
              />
            )}
          </Sider>
        )}

        <div className={getContentClass()}>
          <Header className={getHeaderClass()} style={{ padding: 0 }}>
            {isMobile ? (
              <div className='app_layout_mobile_brand' title={appName || undefined}>
                <img
                  className='app_layout_mobile_brand_icon'
                  src={appIcon}
                  alt={appName || 'logo'}
                />
              </div>
            ) : (
              <div className='app_layout_sider_switch_button'>
                {React.createElement(collapsed ? MenuUnfoldOutlined : MenuFoldOutlined, {
                  className: 'trigger',
                  onClick: toggleCollapsed,
                })}
              </div>
            )}
            <HeaderMenu
              userInfo={userInfo}
              onLogout={onLogout}
              fileDownloadUrl={fileDownloadUrl}
              onModifyPassword={onModifyPassword}
              userMenuItems={userMenuItems}
              onUserMenuClick={onUserMenuClick}
              headerExtra={headerExtra}
            />
          </Header>

          <Content>
            <div className='app_layout_content_children'>{children}</div>
          </Content>

          {isMobile && <MobileTabBar menus={menus} />}
        </div>
      </Layout>
    </div>
  );
};

/**
 * 含主题上下文的单应用布局包装层（非 iframe 场景才挂载主题 Hook 与 ConfigProvider）
 */
const AppLayoutWithTheme: React.FC<AppLayoutProps> = (props) => {
  const {
    theme: controlledTheme,
    defaultTheme,
    onThemeChange,
    themeConfig: controlledThemeConfig,
    defaultThemeConfig,
    onThemeConfigChange,
    applyThemeToProvider = true,
    persistTheme = true,
    syncThemeToIframe = true,
    themeStorageKey = EZ_THEME_SYNC_STORAGE_KEY,
  } = props;

  const {
    resolvedThemeConfig,
    resolvedDark,
    effectiveSiderTheme,
    shouldApplyInternalTheme,
    hasControlledTheme,
    hasPersistedTheme,
    updateThemeConfig,
    resetThemeConfig,
    wrapWithThemeProvider,
  } = useLayoutTheme({
    theme: controlledTheme,
    defaultTheme,
    onThemeChange,
    themeConfig: controlledThemeConfig,
    defaultThemeConfig,
    onThemeConfigChange,
    applyThemeToProvider,
    persistTheme,
    themeStorageKey,
  });

  useLayoutThemeBroadcaster({
    enabled: syncThemeToIframe,
    storageKey: themeStorageKey,
    resolvedThemeConfig,
    resolvedDark,
    writeStorageOnMount: shouldApplyInternalTheme,
    persistRecord: persistTheme && hasPersistedTheme && !hasControlledTheme,
  });

  return wrapWithThemeProvider(
    <AppLayoutInner
      {...props}
      resolvedThemeConfig={resolvedThemeConfig}
      resolvedDark={resolvedDark}
      effectiveSiderTheme={effectiveSiderTheme}
      onUpdateThemeConfig={updateThemeConfig}
      onResetThemeConfig={resetThemeConfig}
    />
  );
};

/**
 * 单应用布局组件
 * 提供完整的单应用/门户子应用布局，包括侧边栏菜单、顶部导航、内容区域
 * 支持响应式设计：PC/平板端展示侧边栏，移动端展示底部横向滑动导航栏与多级子菜单上拉面板
 * 与 PortalLayout 共用方案 C 全功能主题切换器（外观模式 / 全局主色 / 紧凑密度 / 圆角）并保持侧栏明暗与配色统一
 * 嵌入同域 iframe（如 PortalLayout）时自动隐藏外层导航壳，并默认自动同步父门户主题
 *
 * @example
 * // 基本用法
 * <AppLayout
 *   menus={menuConfig}
 *   appName="应用系统"
 *   userInfo={currentUser}
 *   onLogout={handleLogout}
 * >
 *   <YourContent />
 * </AppLayout>
 */
const AppLayout: React.FC<AppLayoutProps> = (props) => {
  // iframe 中不渲染外层导航壳；默认开启自动接收同域父门户主题（外层已接管时自动避让）
  if (typeof window !== 'undefined' && window.parent !== window) {
    if (props.syncThemeFromParent === false) {
      return <>{props.children}</>;
    }
    return (
      <AppLayoutIframeThemeBridge
        storageKey={props.themeStorageKey}
        syncBodyBackground={props.syncBodyBackground}
      >
        {props.children}
      </AppLayoutIframeThemeBridge>
    );
  }

  return <AppLayoutWithTheme {...props} />;
};

export default AppLayout;
