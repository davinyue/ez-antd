import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import type { CSSProperties, ReactNode } from 'react';
import type { ThemeType } from './constants';
import type { HeaderMenuProp } from './HeaderMenu';
import type { MobileTabBarProp } from './MobileTabBar';
import type { MenuDef } from './SiderMenu';
import AppLayout from './AppLayout';

interface SiderMockProps {
  children?: ReactNode;
  collapsed?: boolean;
  breakpoint?: string;
  className?: string;
  theme?: ThemeType;
  collapsedWidth?: number;
  onBreakpoint?: (broken: boolean) => void;
}

interface LayoutMockProps {
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

let siderProps: SiderMockProps | undefined;
let headerMenuProps: HeaderMenuProp | undefined;
let mobileTabBarProps: MobileTabBarProp | undefined;

const responsiveState = vi.hoisted(() => ({
  value: {
    isMobile: false,
    isTablet: false,
  },
}));

vi.mock('antd', () => {
  function Layout(props: LayoutMockProps) {
    return <div>{props.children}</div>;
  }

  function Sider(props: SiderMockProps) {
    siderProps = props;
    return <aside>{props.children}</aside>;
  }

  function Header(props: LayoutMockProps) {
    return <header>{props.children}</header>;
  }

  function Content(props: LayoutMockProps) {
    return <main>{props.children}</main>;
  }

  function Tooltip(props: { children?: ReactNode }) {
    return <>{props.children}</>;
  }

  function Popover(props: { children?: ReactNode; content?: ReactNode; open?: boolean }) {
    return (
      <>
        {props.children}
        {props.open ? props.content : null}
      </>
    );
  }

  Layout.Sider = Sider;
  Layout.Header = Header;
  Layout.Content = Content;

  return {
    App: {},
    ConfigProvider: {},
    Layout,
    Modal: {},
    Popover,
    Tooltip,
    message: {},
    notification: {},
    theme: {},
  };
});

vi.mock('@ant-design/icons', () => ({
  MenuUnfoldOutlined: () => <span />,
  MenuFoldOutlined: () => <span />,
}));

vi.mock('./HeaderMenu', () => ({
  default: (props: HeaderMenuProp) => {
    headerMenuProps = props;
    return <div />;
  },
}));

vi.mock('./SiderMenu', () => ({
  default: () => <div />,
}));

vi.mock('./MobileTabBar', () => ({
  default: (props: MobileTabBarProp) => {
    mobileTabBarProps = props;
    return <div data-testid="mobile-tab-bar" />;
  },
}));

vi.mock('../Grid', () => ({
  useResponsive: () => responsiveState.value,
}));

describe('AppLayout', () => {
  beforeEach(() => {
    siderProps = undefined;
    headerMenuProps = undefined;
    mobileTabBarProps = undefined;
    responsiveState.value = {
      isMobile: false,
      isTablet: false,
    };
  });

  it('collapses sider by default on tablet layout', () => {
    responsiveState.value = {
      isMobile: false,
      isTablet: true,
    };

    render(<AppLayout menus={[]} />);

    expect(siderProps?.collapsed).toBe(true);
    expect(siderProps?.breakpoint).toBe('lg');
    expect(siderProps?.collapsedWidth).toBe(80);
  });

  it('keeps sider expanded by default on desktop layout', () => {
    render(<AppLayout menus={[]} />);

    expect(siderProps?.collapsed).toBe(false);
    expect(siderProps?.breakpoint).toBe('lg');
  });

  it('forwards custom header content to HeaderMenu', () => {
    const headerExtra = <div>工作范围</div>;

    render(<AppLayout menus={[]} headerExtra={headerExtra} />);

    expect(headerMenuProps?.headerExtra).toBe(headerExtra);
  });

  it('renders icon-only mobile brand header and bottom MobileTabBar without sider or toggle button on mobile layout', () => {
    responsiveState.value = {
      isMobile: true,
      isTablet: false,
    };
    const menus: MenuDef[] = [
      { id: 'home', path: '/home', title: '首页' },
    ];

    const { container, getByTestId } = render(
      <AppLayout menus={menus} appName="统一认证中心" />,
    );

    expect(siderProps).toBeUndefined();
    expect(container.querySelector('aside')).toBeNull();
    expect(container.querySelector('.app_layout_sider_switch_button')).toBeNull();
    const mobileBrand = container.querySelector('.app_layout_mobile_brand');
    const mobileBrandIcon = container.querySelector('.app_layout_mobile_brand_icon');
    expect(mobileBrand).not.toBeNull();
    expect(mobileBrand).toHaveAttribute('title', '统一认证中心');
    expect(mobileBrandIcon).not.toBeNull();
    expect(mobileBrandIcon).toHaveAttribute('alt', '统一认证中心');
    expect(container.querySelector('.app_layout_mobile_brand_txt')).toBeNull();
    expect(getByTestId('mobile-tab-bar')).toBeInTheDocument();
    expect(mobileTabBarProps?.menus).toBe(menus);
  });

  it('switches between Sider and MobileTabBar when isMobile toggles dynamically', () => {
    const menus: MenuDef[] = [
      { id: 'home', path: '/home', title: '首页' },
    ];

    responsiveState.value = {
      isMobile: false,
      isTablet: false,
    };

    const { container, queryByTestId, rerender } = render(
      <AppLayout menus={menus} appName="统一认证中心" />,
    );

    expect(container.querySelector('aside')).not.toBeNull();
    expect(container.querySelector('.app_layout_sider_switch_button')).not.toBeNull();
    expect(queryByTestId('mobile-tab-bar')).toBeNull();

    // 切换为移动端
    responsiveState.value = {
      isMobile: true,
      isTablet: false,
    };
    rerender(<AppLayout menus={menus} appName="统一认证中心" />);

    expect(container.querySelector('aside')).toBeNull();
    expect(container.querySelector('.app_layout_sider_switch_button')).toBeNull();
    expect(queryByTestId('mobile-tab-bar')).not.toBeNull();

    // 切换回桌面端
    responsiveState.value = {
      isMobile: false,
      isTablet: false,
    };
    rerender(<AppLayout menus={menus} appName="统一认证中心" />);

    expect(container.querySelector('aside')).not.toBeNull();
    expect(container.querySelector('.app_layout_sider_switch_button')).not.toBeNull();
    expect(queryByTestId('mobile-tab-bar')).toBeNull();
  });

  it('renders expanded ThemeSwitcher bar with light sider theme by default on desktop', () => {
    const { container } = render(<AppLayout menus={[]} />);

    expect(siderProps?.theme).toBe('light');
    expect(container.querySelector('.ez_theme_switcher.portal_theme_switcher')).not.toBeNull();
    expect(container.querySelector('.portal_theme_switcher__bar')).not.toBeNull();
    expect(container.querySelector('.portal_theme_switcher__compact_btn')).toBeNull();
  });

  it('renders compact ThemeSwitcher button on collapsed tablet layout', () => {
    responsiveState.value = {
      isMobile: false,
      isTablet: true,
    };

    const { container } = render(<AppLayout menus={[]} />);

    expect(siderProps?.collapsed).toBe(true);
    expect(container.querySelector('.ez_theme_switcher.portal_theme_switcher')).not.toBeNull();
    expect(container.querySelector('.portal_theme_switcher__compact_btn')).not.toBeNull();
    expect(container.querySelector('.portal_theme_switcher__bar')).toBeNull();
  });

  it('omits ThemeSwitcher when showThemeSwitch is false', () => {
    const { container } = render(<AppLayout menus={[]} showThemeSwitch={false} />);

    expect(container.querySelector('.ez_theme_switcher')).toBeNull();
    expect(container.querySelector('.portal_theme_switcher')).toBeNull();
  });

  it('sets dark sider theme when defaultTheme="dark" or theme="dark"', () => {
    const getSiderProps = (): SiderMockProps | undefined => siderProps;
    const { unmount } = render(<AppLayout menus={[]} defaultTheme="dark" />);
    expect(getSiderProps()?.theme).toBe('dark');
    unmount();

    siderProps = undefined;
    render(<AppLayout menus={[]} theme="dark" />);
    expect(getSiderProps()?.theme).toBe('dark');
  });
});
