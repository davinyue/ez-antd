import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, within, act } from '@testing-library/react';
import { App as AntdApp, ConfigProvider as AntdConfigProvider, Modal, message, theme as antdTheme } from 'antd';
import { StarOutlined } from '@ant-design/icons';
import Auth from '../Auth';
import { ConfigProvider, hasAuthPermission, type EzAntdConfig } from '../ConfigProvider';
import type { UseResponsiveResult } from '../Grid';
import TableActions, { type ActionConfig } from './index';
import {
  calculateAdaptiveInlineCount,
  executeTableAction,
  isDangerAction,
  isTableActionVisible,
  resolveTableActions,
  splitMobileActions,
} from './actionUtils';

const responsiveState = vi.hoisted(() => ({
  value: {
    type: 'lg',
    width: 1200,
    isMobile: false,
    isTablet: false,
    isDesktop: true,
    breakpoints: {
      xs: false,
      sm: false,
      md: false,
      lg: true,
      xl: false,
      xxl: false,
    },
  } as UseResponsiveResult,
}));

vi.mock('../Grid', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../Grid')>();
  return {
    ...actual,
    useResponsive: () => responsiveState.value,
  };
});

function setResponsiveMobile(isMobile: boolean) {
  responsiveState.value = isMobile
    ? {
        type: 'xs',
        width: 375,
        isMobile: true,
        isTablet: false,
        isDesktop: false,
        breakpoints: {
          xs: true,
          sm: false,
          md: false,
          lg: false,
          xl: false,
          xxl: false,
        },
      }
    : {
        type: 'lg',
        width: 1200,
        isMobile: false,
        isTablet: false,
        isDesktop: true,
        breakpoints: {
          xs: false,
          sm: false,
          md: false,
          lg: true,
          xl: false,
          xxl: false,
        },
      };
}

function createSampleActions(
  overrides: Partial<Record<number, Partial<ActionConfig>>> = {},
  count = 5,
): ActionConfig[] {
  const base: ActionConfig[] = [
    { type: 'view', onClick: vi.fn() },
    { type: 'edit', onClick: vi.fn() },
    { type: 'permission', onClick: vi.fn() },
    { type: 'reset', onClick: vi.fn() },
    { type: 'delete', onClick: vi.fn() },
    { type: 'authorisation', onClick: vi.fn() },
    { type: 'setting', onClick: vi.fn() },
  ];

  return base.slice(0, count).map((item, idx) => ({
    ...item,
    ...(overrides[idx] ?? {}),
  }));
}

beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
});

beforeEach(() => {
  setResponsiveMobile(false);
  document.body.style.overflow = '';
});

afterEach(() => {
  vi.restoreAllMocks();
  document.body.style.overflow = '';
});

describe('TableActions', () => {
  describe('hasAuthPermission, isTableActionVisible, and Auth component', () => {
    it('hides action when isShow is false regardless of auth or feature point', () => {
      const config: EzAntdConfig = {
        isAuthenticated: () => true,
        hasPermission: () => true,
        hasRole: () => true,
        getFeaturePointPermissions: () => ({
          'user.edit': {
            requiresAuthentication: false,
          },
        }),
      };

      const action: ActionConfig = {
        type: 'edit',
        isShow: false,
        featurePointCode: 'user.edit',
        // eslint-disable-next-line @typescript-eslint/no-deprecated -- 测试旧版 permission/role/requireAuth 兼容行为
        permission: 'user:edit',
        // eslint-disable-next-line @typescript-eslint/no-deprecated -- 测试旧版 permission/role/requireAuth 兼容行为
        role: 'admin',
        // eslint-disable-next-line @typescript-eslint/no-deprecated -- 测试旧版 permission/role/requireAuth 兼容行为
        requireAuth: false,
        onClick: vi.fn(),
      };

      expect(isTableActionVisible(action, config)).toBe(false);
    });

    it('gives featurePointCode precedence over permission, role, and requireAuth', () => {
      const allowFpConfig: EzAntdConfig = {
        isAuthenticated: () => true,
        hasPermission: (perm) => perm === 'fp:allowed',
        hasRole: () => false,
        getFeaturePointPermissions: () => ({
          'fp.allowed': {
            requiresAuthentication: true,
            permissionIds: 'fp:allowed',
          },
          'fp.denied': {
            requiresAuthentication: true,
            permissionIds: 'fp:missing',
          },
        }),
      };

      // featurePointCode 通过时，即使 permission/role 不满足也显示
      expect(
        isTableActionVisible(
          {
            type: 'edit',
            featurePointCode: 'fp.allowed',
            // eslint-disable-next-line @typescript-eslint/no-deprecated -- 测试旧版 permission/role 兼容优先级
            permission: 'other:denied',
            // eslint-disable-next-line @typescript-eslint/no-deprecated -- 测试旧版 permission/role 兼容优先级
            role: 'superadmin',
            onClick: vi.fn(),
          },
          allowFpConfig,
        ),
      ).toBe(true);

      // featurePointCode 不通过时，即使 requireAuth: false 也不显示
      expect(
        isTableActionVisible(
          {
            type: 'edit',
            featurePointCode: 'fp.denied',
            // eslint-disable-next-line @typescript-eslint/no-deprecated -- 测试旧版 requireAuth 兼容优先级
            requireAuth: false,
            onClick: vi.fn(),
          },
          allowFpConfig,
        ),
      ).toBe(false);
    });

    it('keeps action visible when unauthenticated if no featurePointCode, permission, or role is passed (matching ActionButton)', () => {
      const unauthConfig: EzAntdConfig = {
        isAuthenticated: () => false,
        hasPermission: () => false,
        hasRole: () => false,
      };

      const openAction: ActionConfig = {
        type: 'view',
        onClick: vi.fn(),
      };

      // 未传 permission/role/featurePointCode 时，ActionButton 直接渲染不包裹 Auth
      expect(isTableActionVisible(openAction, unauthConfig)).toBe(true);
      // 直接调用 hasAuthPermission（requireAuth 默认 true）则返回 false
      // eslint-disable-next-line @typescript-eslint/no-deprecated -- 测试旧版 hasAuthPermission 兼容行为
      expect(hasAuthPermission({}, unauthConfig)).toBe(false);

      // 桌面端与移动端均保持一致可见
      const { container: desktopContainer } = render(
        <ConfigProvider value={unauthConfig}>
          <TableActions actions={[openAction]} mobileMode="desktop" />
        </ConfigProvider>,
      );
      expect(desktopContainer.querySelectorAll('.action-button')).toHaveLength(1);

      const { container: mobileContainer } = render(
        <ConfigProvider value={unauthConfig}>
          <TableActions actions={[openAction]} mobileMode="mobile" />
        </ConfigProvider>,
      );
      expect(mobileContainer.querySelectorAll('.table-actions__mobile-btn')).toHaveLength(1);
    });

    it('evaluates permission, role, and requireAuth: false identically to Auth component', () => {
      const unauthWithPermConfig: EzAntdConfig = {
        isAuthenticated: () => false,
        hasPermission: (p) => p === 'user:edit',
        hasRole: (r) => r === 'admin',
      };

      const authWithPermConfig: EzAntdConfig = {
        isAuthenticated: () => true,
        hasPermission: (p) => p === 'user:edit',
        hasRole: (r) => r === 'admin',
      };

      const cases: Array<{
        label: string;
        config: EzAntdConfig;
        options: { permission?: string | string[]; role?: string | string[]; requireAuth?: boolean };
        expected: boolean;
      }> = [
        {
          label: 'unauthenticated with permission requires login',
          config: unauthWithPermConfig,
          options: { permission: 'user:edit' },
          expected: false,
        },
        {
          label: 'unauthenticated with role requires login',
          config: unauthWithPermConfig,
          options: { role: 'admin' },
          expected: false,
        },
        {
          label: 'unauthenticated with requireAuth: false bypasses login check',
          config: unauthWithPermConfig,
          options: { requireAuth: false },
          expected: true,
        },
        {
          label: 'requireAuth: false still checks permission when provided',
          config: unauthWithPermConfig,
          options: { permission: 'user:delete', requireAuth: false },
          expected: false,
        },
        {
          label: 'requireAuth: false passes when permission matches',
          config: unauthWithPermConfig,
          options: { permission: 'user:edit', requireAuth: false },
          expected: true,
        },
        {
          label: 'authenticated with matching permission and role passes',
          config: authWithPermConfig,
          options: { permission: 'user:edit', role: 'admin' },
          expected: true,
        },
        {
          label: 'authenticated with mismatched role fails',
          config: authWithPermConfig,
          options: { permission: 'user:edit', role: 'guest' },
          expected: false,
        },
      ];

      cases.forEach(({ config, options, expected }) => {
        // eslint-disable-next-line @typescript-eslint/no-deprecated -- 测试旧版 hasAuthPermission 兼容行为
        expect(hasAuthPermission(options, config)).toBe(expected);
        expect(
          isTableActionVisible({ type: 'edit', ...options, onClick: vi.fn() }, config),
        ).toBe(expected);

        const { unmount } = render(
          <ConfigProvider value={config}>
            {/* eslint-disable-next-line @typescript-eslint/no-deprecated -- 测试旧版 Auth 组件兼容行为 */}
            <Auth {...options}>
              <span data-testid="auth-child">allowed</span>
            </Auth>
          </ConfigProvider>,
        );

        if (expected) {
          expect(screen.getByTestId('auth-child')).toBeInTheDocument();
        } else {
          expect(screen.queryByTestId('auth-child')).toBeNull();
        }
        unmount();
      });
    });
  });

  describe('isDangerAction, resolveTableActions, and splitMobileActions', () => {
    it('identifies danger actions by type, confirm.okType, danger flag, and className with explicit danger override', () => {
      expect(isDangerAction({ type: 'delete', className: 'action-delete' })).toBe(true);
      expect(
        isDangerAction({
          type: 'reset',
          confirm: { okType: 'danger', title: '确认重置' },
          className: 'action-reset',
        }),
      ).toBe(true);
      expect(
        isDangerAction({
          type: 'custom',
          danger: true,
          className: 'action-custom',
        }),
      ).toBe(true);
      expect(
        isDangerAction({
          type: 'custom',
          className: 'custom-btn action-high-risk',
        }),
      ).toBe(true);
      expect(
        isDangerAction({
          type: 'edit',
          confirm: true,
          className: 'action-edit',
        }),
      ).toBe(false);

      // 显式 danger: false 优先级最高，可覆盖 delete / okType: 'danger' / action-high-risk
      expect(
        isDangerAction({
          type: 'delete',
          danger: false,
          confirm: { okType: 'danger' },
          className: 'action-delete action-high-risk',
        }),
      ).toBe(false);
    });

    it('splits mobile actions using mobileMaxInline=2 and mobileMaxInline=0 rules', () => {
      const resolved7 = resolveTableActions(createSampleActions({}, 7), {});

      expect(splitMobileActions(resolved7.slice(0, 1), 2)).toEqual({
        inlineActions: resolved7.slice(0, 1),
        overflowActions: [],
      });
      expect(splitMobileActions(resolved7.slice(0, 2), 2)).toEqual({
        inlineActions: resolved7.slice(0, 2),
        overflowActions: [],
      });
      // 刚好比上限多 1 项（3 项）时全部内联展示，不触发折叠
      expect(splitMobileActions(resolved7.slice(0, 3), 2)).toEqual({
        inlineActions: resolved7.slice(0, 3),
        overflowActions: [],
      });
      // 4 项及以上触发折叠：2 项内联 + 其余折叠
      expect(splitMobileActions(resolved7.slice(0, 4), 2)).toEqual({
        inlineActions: resolved7.slice(0, 2),
        overflowActions: resolved7.slice(2, 4),
      });
      expect(splitMobileActions(resolved7, 2)).toEqual({
        inlineActions: resolved7.slice(0, 2),
        overflowActions: resolved7.slice(2),
      });

      // mobileMaxInline = 0 时，所有可见操作都进入折叠面板
      expect(splitMobileActions([], 0)).toEqual({
        inlineActions: [],
        overflowActions: [],
      });
      expect(splitMobileActions(resolved7.slice(0, 3), 0)).toEqual({
        inlineActions: [],
        overflowActions: resolved7.slice(0, 3),
      });
    });

    it('resolves mobileLabel fallback and warns when custom action misses icon', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      const resolved = resolveTableActions(
        [
          { type: 'edit', mobileLabel: '改信息', onClick: vi.fn() },
          { type: 'custom', icon: <StarOutlined />, tooltip: '收藏', onClick: vi.fn() },
          { type: 'custom', icon: <StarOutlined />, onClick: vi.fn() },
          { type: 'custom', tooltip: '无图标', onClick: vi.fn() },
        ],
        {},
      );

      expect(resolved.map((item) => item.label)).toEqual(['改信息', '收藏', '操作']);
      expect(warnSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('desktop mode', () => {
    it('renders desktop ActionButton icons when !isMobile without mobile classes, 更多 button, or MobileActionSheet', () => {
      setResponsiveMobile(false);
      const onView = vi.fn();
      const record = { id: 101, name: 'Alice' };

      const { container } = render(
        <TableActions
          record={record}
          actions={[
            { type: 'view', mobileLabel: '详情', onClick: onView },
            { type: 'edit', onClick: vi.fn() },
            { type: 'permission', onClick: vi.fn() },
            { type: 'reset', onClick: vi.fn() },
            { type: 'delete', danger: true, onClick: vi.fn() },
          ]}
        />,
      );

      const wrapper = container.querySelector('.table-actions');
      expect(wrapper).not.toBeNull();
      expect(wrapper).not.toHaveClass('table-actions--mobile');
      expect(container.querySelectorAll('.action-button')).toHaveLength(5);
      expect(screen.queryByRole('button', { name: /更多/ })).toBeNull();
      expect(screen.queryByRole('dialog')).toBeNull();

      fireEvent.click(container.querySelector('.action-button.action-view') as HTMLElement);
      expect(onView).toHaveBeenCalledWith(record);
    });

    it('forces desktop ActionButton rendering when mobileMode="desktop" even if isMobile is true', () => {
      setResponsiveMobile(true);

      const { container } = render(
        <TableActions
          mobileMode="desktop"
          actions={createSampleActions({}, 5)}
        />,
      );

      const wrapper = container.querySelector('.table-actions');
      expect(wrapper).not.toBeNull();
      expect(wrapper).not.toHaveClass('table-actions--mobile');
      expect(container.querySelectorAll('.action-button')).toHaveLength(5);
      expect(container.querySelectorAll('.table-actions__mobile-btn')).toHaveLength(0);
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });

  describe('mobile mode', () => {
    it('renders 1..3 visible actions as inline capsule buttons with mobileLabel override and no 更多 button', () => {
      setResponsiveMobile(true);
      const onView = vi.fn();
      const record = { id: 1 };

      const { container, rerender } = render(
        <TableActions
          record={record}
          actions={[
            { type: 'view', tooltip: '查看详情', mobileLabel: '详情', onClick: onView },
          ]}
        />,
      );

      expect(container.querySelector('.table-actions--mobile')).not.toBeNull();
      expect(container.querySelectorAll('.table-actions__mobile-btn')).toHaveLength(1);
      expect(screen.getByRole('button', { name: '详情' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: '更多' })).toBeNull();

      fireEvent.click(screen.getByRole('button', { name: '详情' }));
      expect(onView).toHaveBeenCalledWith(record);

      rerender(
        <TableActions
          record={record}
          actions={[
            { type: 'view', mobileLabel: '详情', onClick: onView },
            { type: 'edit', onClick: vi.fn() },
            { type: 'delete', onClick: vi.fn() },
          ]}
        />,
      );

      const capsules = container.querySelectorAll('button.table-actions__mobile-btn');
      expect(capsules).toHaveLength(3);
      expect(screen.getByRole('button', { name: '详情' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '修改' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '删除' })).toHaveClass('table-actions__mobile-btn--danger');
      expect(screen.queryByRole('button', { name: '更多' })).toBeNull();
    });

    it('renders 2 inline capsules + 更多 for >3 actions, portals MobileActionSheet separating normal and danger actions, and restores body overflow on all close paths', () => {
      setResponsiveMobile(false);
      document.body.style.overflow = 'auto';

      const onPermission = vi.fn();
      const onDelete = vi.fn();
      const record = { id: 88 };

      const { unmount } = render(
        <TableActions
          mobileMode="mobile"
          mobileSheetTitle="用户操作"
          record={record}
          actions={[
            { type: 'view', onClick: vi.fn() },
            { type: 'edit', onClick: vi.fn() },
            { type: 'permission', onClick: onPermission },
            { type: 'reset', onClick: vi.fn() },
            { type: 'authorisation', onClick: vi.fn() },
            { type: 'custom', icon: <StarOutlined />, tooltip: '风控冻结', className: 'action-high-risk', onClick: vi.fn() },
            { type: 'delete', onClick: onDelete },
          ]}
        />,
      );

      expect(screen.getByRole('button', { name: '查看' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '修改' })).toBeInTheDocument();
      const moreButton = screen.getByRole('button', { name: '更多' });
      expect(moreButton).toHaveAttribute('aria-haspopup', 'dialog');
      expect(moreButton).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(document.body.style.overflow).toBe('auto');

      // 打开底部面板
      fireEvent.click(moreButton);
      expect(moreButton).toHaveAttribute('aria-expanded', 'true');
      const dialog = screen.getByRole('dialog', { name: '用户操作' });
      expect(dialog.parentElement).toBe(document.body);
      expect(document.body.style.overflow).toBe('hidden');
      expect(within(dialog).getByText('共 5 项')).toBeInTheDocument();

      // 普通操作分组与危险操作分组隔离
      const normalGroup = dialog.querySelector('.table-actions-sheet__group:not(.table-actions-sheet__group--danger)') as HTMLElement;
      const dangerGroup = dialog.querySelector('.table-actions-sheet__group--danger') as HTMLElement;
      expect(normalGroup).not.toBeNull();
      expect(dangerGroup).not.toBeNull();
      expect(dialog.querySelector('.table-actions-sheet__divider')).not.toBeNull();

      expect(within(normalGroup).getByRole('button', { name: /权限/ })).toBeInTheDocument();
      expect(within(normalGroup).getByRole('button', { name: /重置/ })).toBeInTheDocument();
      expect(within(normalGroup).getByRole('button', { name: /授权/ })).toBeInTheDocument();
      expect(within(normalGroup).queryByText('危险操作')).toBeNull();

      expect(within(dangerGroup).getByRole('button', { name: /风控冻结/ })).toBeInTheDocument();
      expect(within(dangerGroup).getByRole('button', { name: /删除/ })).toBeInTheDocument();
      expect(within(dangerGroup).getAllByText('危险操作')).toHaveLength(2);

      // 1. Escape 关闭并恢复 overflow
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(document.body.style.overflow).toBe('auto');

      // 2. 点击遮罩关闭并恢复 overflow
      fireEvent.click(moreButton);
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(document.body.style.overflow).toBe('hidden');
      fireEvent.click(document.body.querySelector('.table-actions-sheet__backdrop') as HTMLElement);
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(document.body.style.overflow).toBe('auto');

      // 3. 点击取消按钮关闭并恢复 overflow
      fireEvent.click(moreButton);
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: '取消' }));
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(document.body.style.overflow).toBe('auto');

      // 4. 面板内点击普通操作，执行回调并关闭面板
      fireEvent.click(moreButton);
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /权限/ }));
      expect(onPermission).toHaveBeenCalledWith(record);
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(document.body.style.overflow).toBe('auto');

      // 5. 面板打开状态下卸载组件，恢复 overflow
      fireEvent.click(moreButton);
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(document.body.style.overflow).toBe('hidden');
      unmount();
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(document.body.style.overflow).toBe('auto');
    });

    it('pre-filters actions by ConfigProvider permissions and renders null when 0 actions are visible', () => {
      setResponsiveMobile(true);

      const authConfig: EzAntdConfig = {
        isAuthenticated: () => true,
        hasPermission: (perm) => perm === 'user:view' || perm === 'user:edit',
        getFeaturePointPermissions: () => ({
          'user.delete': {
            requiresAuthentication: true,
            permissionIds: 'user:delete',
          },
        }),
      };

      const actions: ActionConfig[] = [
        // eslint-disable-next-line @typescript-eslint/no-deprecated -- 测试旧版 permission 属性兼容过滤
        { type: 'view', permission: 'user:view', onClick: vi.fn() },
        // eslint-disable-next-line @typescript-eslint/no-deprecated -- 测试旧版 permission 属性兼容过滤
        { type: 'edit', permission: 'user:edit', onClick: vi.fn() },
        // eslint-disable-next-line @typescript-eslint/no-deprecated -- 测试旧版 permission 属性兼容过滤
        { type: 'permission', permission: 'user:perm', onClick: vi.fn() },
        { type: 'reset', isShow: false, onClick: vi.fn() },
        { type: 'delete', featurePointCode: 'user.delete', onClick: vi.fn() },
      ];

      const { container } = render(
        <ConfigProvider value={authConfig}>
          <TableActions actions={actions} />
        </ConfigProvider>,
      );

      // 5 个配置项仅有 2 个有权限：直接展示 2 个内联按钮，不出现“更多”
      expect(container.querySelectorAll('button.table-actions__mobile-btn')).toHaveLength(2);
      expect(screen.getByRole('button', { name: '查看' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '修改' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: '更多' })).toBeNull();
      expect(screen.queryByRole('dialog')).toBeNull();

      // 0 个可见操作时返回 null
      const noAuthConfig: EzAntdConfig = {
        isAuthenticated: () => true,
        hasPermission: () => false,
      };
      const { container: emptyContainer } = render(
        <ConfigProvider value={noAuthConfig}>
          <TableActions
            actions={[
              // eslint-disable-next-line @typescript-eslint/no-deprecated -- 测试旧版 permission 属性兼容过滤
              { type: 'view', permission: 'user:view', onClick: vi.fn() },
              { type: 'edit', isShow: false, onClick: vi.fn() },
            ]}
          />
        </ConfigProvider>,
      );

      expect(emptyContainer.firstChild).toBeNull();
    });

    it('closes MobileActionSheet first when clicking a confirm action, invokes Modal.confirm with expected config, and executes onClick(record) on confirm', async () => {
      setResponsiveMobile(true);
      const confirmSpy = vi.spyOn(Modal, 'confirm').mockImplementation(() => ({
        destroy: vi.fn(),
        update: vi.fn(),
      }));

      const onDelete = vi.fn();
      const record = { id: 9, username: 'bob' };
      const callOrder: string[] = [];

      confirmSpy.mockImplementation((config) => {
        callOrder.push('modal-confirm');
        // Modal.confirm 调用前（或同一事件轮次后）面板应处于关闭状态
        expect(config.title).toBe('确认删除用户?');
        expect(config.content).toBe('删除后不可恢复');
        expect(config.okText).toBe('确认删除');
        expect(config.okType).toBe('danger');
        expect(config.cancelText).toBe('再想想');
        return {
          destroy: vi.fn(),
          update: vi.fn(),
        };
      });

      render(
        <TableActions
          record={record}
          actions={[
            { type: 'view', onClick: vi.fn() },
            { type: 'edit', onClick: vi.fn() },
            { type: 'permission', onClick: vi.fn() },
            {
              type: 'delete',
              confirm: {
                title: '确认删除用户?',
                content: '删除后不可恢复',
                okText: '确认删除',
                okType: 'danger',
                cancelText: '再想想',
              },
              onClick: onDelete,
            },
          ]}
        />,
      );

      fireEvent.click(screen.getByRole('button', { name: '更多' }));
      expect(screen.getByRole('dialog')).toBeInTheDocument();

      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /删除/ }));

      expect(screen.queryByRole('dialog')).toBeNull();
      expect(document.body.style.overflow).toBe('');
      expect(confirmSpy).toHaveBeenCalledTimes(1);
      expect(callOrder).toEqual(['modal-confirm']);
      expect(onDelete).not.toHaveBeenCalled();

      const passedConfig = confirmSpy.mock.calls[0]?.[0];
      await act(async () => {
        await passedConfig?.onOk?.();
      });

      expect(onDelete).toHaveBeenCalledTimes(1);
      expect(onDelete).toHaveBeenCalledWith(record);
    });

    it('supports mobileMaxInline={0} and boolean confirm: true default dialog config', () => {
      setResponsiveMobile(true);
      const confirmSpy = vi.spyOn(Modal, 'confirm').mockImplementation(() => ({
        destroy: vi.fn(),
        update: vi.fn(),
      }));

      const { container } = render(
        <TableActions
          mobileMaxInline={0}
          actions={[
            { type: 'view', confirm: true, onClick: vi.fn() },
            { type: 'edit', onClick: vi.fn() },
          ]}
        />,
      );

      // mobileMaxInline={0} 时不展示任何内联操作胶囊，仅展示“更多”
      expect(container.querySelectorAll('.table-actions__mobile-btn')).toHaveLength(1);
      expect(screen.getByRole('button', { name: '更多' })).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: '更多' }));
      const dialog = screen.getByRole('dialog');
      expect(within(dialog).getByText('共 2 项')).toBeInTheDocument();

      fireEvent.click(within(dialog).getByRole('button', { name: /查看/ }));
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(confirmSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          title: '确认操作?',
          content: '请确认是否继续',
          okText: '确认',
          okType: 'primary',
          cancelText: '取消',
        }),
      );
    });

    it('does not trigger onClick or Modal.confirm for disabled actions both inline and in sheet', () => {
      setResponsiveMobile(true);
      const confirmSpy = vi.spyOn(Modal, 'confirm').mockImplementation(() => ({
        destroy: vi.fn(),
        update: vi.fn(),
      }));

      const onInlineClick = vi.fn();
      const onSheetClick = vi.fn();

      render(
        <TableActions
          actions={[
            { type: 'view', disabled: true, confirm: true, onClick: onInlineClick },
            { type: 'edit', onClick: vi.fn() },
            { type: 'permission', onClick: vi.fn() },
            { type: 'delete', disabled: true, confirm: { okType: 'danger' }, onClick: onSheetClick },
          ]}
        />,
      );

      const inlineViewBtn = screen.getByRole('button', { name: '查看' });
      expect(inlineViewBtn).toBeDisabled();
      expect(inlineViewBtn).toHaveClass('table-actions__mobile-btn--disabled');
      fireEvent.click(inlineViewBtn);
      expect(onInlineClick).not.toHaveBeenCalled();
      expect(confirmSpy).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole('button', { name: '更多' }));
      const dialog = screen.getByRole('dialog');
      const sheetDeleteBtn = within(dialog).getByRole('button', { name: /删除/ });
      expect(sheetDeleteBtn).toBeDisabled();
      expect(sheetDeleteBtn).toHaveClass('table-actions-sheet__item--disabled');
      fireEvent.click(sheetDeleteBtn);
      expect(onSheetClick).not.toHaveBeenCalled();
      expect(confirmSpy).not.toHaveBeenCalled();
    });

    it('stops click propagation on inline buttons, 更多 button, and MobileActionSheet interactions', () => {
      setResponsiveMobile(true);
      const onParentCardClick = vi.fn();
      const onView = vi.fn();
      const onDelete = vi.fn();

      render(
        <div onClick={onParentCardClick}>
          <TableActions
            actions={[
              { type: 'view', onClick: onView },
              { type: 'edit', onClick: vi.fn() },
              { type: 'permission', onClick: vi.fn() },
              { type: 'delete', onClick: onDelete },
            ]}
          />
        </div>,
      );

      // 内联胶囊按钮阻止冒泡
      fireEvent.click(screen.getByRole('button', { name: '查看' }));
      expect(onView).toHaveBeenCalledTimes(1);
      expect(onParentCardClick).not.toHaveBeenCalled();

      // 更多按钮阻止冒泡
      fireEvent.click(screen.getByRole('button', { name: '更多' }));
      expect(onParentCardClick).not.toHaveBeenCalled();

      // 面板遮罩与取消按钮阻止冒泡
      fireEvent.click(document.body.querySelector('.table-actions-sheet__backdrop') as HTMLElement);
      expect(onParentCardClick).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole('button', { name: '更多' }));
      fireEvent.click(screen.getByRole('button', { name: '取消' }));
      expect(onParentCardClick).not.toHaveBeenCalled();

      // 面板内操作项阻止冒泡
      fireEvent.click(screen.getByRole('button', { name: '更多' }));
      fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /删除/ }));
      expect(onDelete).toHaveBeenCalledTimes(1);
      expect(onParentCardClick).not.toHaveBeenCalled();
    });
  });

  describe('reviewer gap coverage', () => {
    it('hides actions with isShow: null or isShow: 0 consistently in both desktop and mobile modes', () => {
      const nullAction: ActionConfig = {
        type: 'view',
        isShow: null as unknown as boolean,
        onClick: vi.fn(),
      };
      const zeroAction: ActionConfig = {
        type: 'edit',
        isShow: 0 as unknown as boolean,
        onClick: vi.fn(),
      };
      const visibleAction: ActionConfig = {
        type: 'reset',
        onClick: vi.fn(),
      };

      expect(isTableActionVisible(nullAction, {})).toBe(false);
      expect(isTableActionVisible(zeroAction, {})).toBe(false);
      expect(isTableActionVisible(visibleAction, {})).toBe(true);

      const { container: desktopContainer } = render(
        <TableActions mobileMode="desktop" actions={[nullAction, zeroAction, visibleAction]} />,
      );
      expect(desktopContainer.querySelectorAll('.action-button')).toHaveLength(1);
      expect(desktopContainer.querySelector('.action-reset')).not.toBeNull();

      const { container: mobileContainer } = render(
        <TableActions mobileMode="mobile" actions={[nullAction, zeroAction, visibleAction]} />,
      );
      expect(mobileContainer.querySelectorAll('.table-actions__mobile-btn')).toHaveLength(1);
      expect(screen.getByRole('button', { name: '重置' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: '查看' })).toBeNull();
      expect(screen.queryByRole('button', { name: '修改' })).toBeNull();
    });

    it('handles edge mobileMaxInline inputs in splitMobileActions (NaN, -1, Infinity, 2.9)', () => {
      const resolved4 = resolveTableActions(createSampleActions({}, 4), {});
      const resolved3 = resolveTableActions(createSampleActions({}, 3), {});

      // NaN 回退为 2
      expect(splitMobileActions(resolved3, Number.NaN)).toEqual({
        inlineActions: resolved3,
        overflowActions: [],
      });
      expect(splitMobileActions(resolved4, Number.NaN)).toEqual({
        inlineActions: resolved4.slice(0, 2),
        overflowActions: resolved4.slice(2),
      });

      // 负数截断为 0（全部折叠）
      expect(splitMobileActions(resolved3, -1)).toEqual({
        inlineActions: [],
        overflowActions: resolved3,
      });

      // Infinity 不折叠（全部内联）
      expect(splitMobileActions(resolved4, Number.POSITIVE_INFINITY)).toEqual({
        inlineActions: resolved4,
        overflowActions: [],
      });

      // 2.9 向下取整为 2
      expect(splitMobileActions(resolved3, 2.9)).toEqual({
        inlineActions: resolved3,
        overflowActions: [],
      });
      expect(splitMobileActions(resolved4, 2.9)).toEqual({
        inlineActions: resolved4.slice(0, 2),
        overflowActions: resolved4.slice(2),
      });
    });

    it('closes sheet and restores body overflow when switching to desktop or shrinking overflowActions, and never auto-reopens', () => {
      document.body.style.overflow = 'auto';
      const actions5 = createSampleActions({}, 5);

      const { rerender } = render(<TableActions mobileMode="mobile" actions={actions5} />);

      // 1. 打开面板 -> 切换到 desktop -> 再切回 mobile，不应自动重新打开
      fireEvent.click(screen.getByRole('button', { name: '更多' }));
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(document.body.style.overflow).toBe('hidden');

      rerender(<TableActions mobileMode="desktop" actions={actions5} />);
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(document.body.style.overflow).toBe('auto');

      rerender(<TableActions mobileMode="mobile" actions={actions5} />);
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(document.body.style.overflow).toBe('auto');

      // 2. 打开面板 -> overflowActions 缩减为 0 -> 恢复 5 项，不应幽灵复现
      fireEvent.click(screen.getByRole('button', { name: '更多' }));
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(document.body.style.overflow).toBe('hidden');

      rerender(<TableActions mobileMode="mobile" actions={actions5.slice(0, 2)} />);
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(document.body.style.overflow).toBe('auto');

      rerender(<TableActions mobileMode="mobile" actions={actions5} />);
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(document.body.style.overflow).toBe('auto');
    });

    it('omits divider in MobileActionSheet when all overflowActions are danger actions', () => {
      render(
        <TableActions
          mobileMode="mobile"
          mobileMaxInline={2}
          actions={[
            { type: 'view', onClick: vi.fn() },
            { type: 'edit', onClick: vi.fn() },
            { type: 'delete', onClick: vi.fn() },
            { type: 'custom', icon: <StarOutlined />, tooltip: '清空', danger: true, onClick: vi.fn() },
          ]}
        />,
      );

      fireEvent.click(screen.getByRole('button', { name: '更多' }));
      const dialog = screen.getByRole('dialog');
      expect(dialog.querySelector('.table-actions-sheet__divider')).toBeNull();
      expect(dialog.querySelector('.table-actions-sheet__group:not(.table-actions-sheet__group--danger)')).toBeNull();
      const dangerGroup = dialog.querySelector('.table-actions-sheet__group--danger') as HTMLElement;
      expect(dangerGroup).not.toBeNull();
      expect(within(dangerGroup).getAllByText('危险操作')).toHaveLength(2);
    });

    it('reflects dynamic external permission updates immediately even when actions and config object references stay identical', () => {
      let allowDelete = false;
      const stableConfig: EzAntdConfig = {
        isAuthenticated: () => true,
        hasPermission: (perm) => (perm === 'user:delete' ? allowDelete : true),
      };
      const stableActions: ActionConfig[] = [
        // eslint-disable-next-line @typescript-eslint/no-deprecated -- 测试旧版 permission 动态闭包兼容行为
        { type: 'view', permission: 'user:view', onClick: vi.fn() },
        // eslint-disable-next-line @typescript-eslint/no-deprecated -- 测试旧版 permission 动态闭包兼容行为
        { type: 'delete', permission: 'user:delete', onClick: vi.fn() },
      ];

      const { rerender } = render(
        <ConfigProvider value={stableConfig}>
          <TableActions mobileMode="mobile" actions={stableActions} />
        </ConfigProvider>,
      );

      expect(screen.getByRole('button', { name: '查看' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: '删除' })).toBeNull();

      allowDelete = true;
      rerender(
        <ConfigProvider value={stableConfig}>
          <TableActions mobileMode="mobile" actions={stableActions} />
        </ConfigProvider>,
      );

      expect(screen.getByRole('button', { name: '查看' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '删除' })).toBeInTheDocument();
    });

    it('isolates Escape key in capture phase without triggering parent handlers and restores focus to previous active element', () => {
      const parentReactKeyDown = vi.fn();
      const documentBubbleKeyDown = vi.fn();
      document.addEventListener('keydown', documentBubbleKeyDown);

      try {
        render(
          <div onKeyDown={parentReactKeyDown}>
            <TableActions mobileMode="mobile" actions={createSampleActions({}, 5)} />
          </div>,
        );

        const moreButton = screen.getByRole('button', { name: '更多' });
        moreButton.focus();
        expect(document.activeElement).toBe(moreButton);

        fireEvent.click(moreButton);
        const dialog = screen.getByRole('dialog');
        const panel = dialog.querySelector('.table-actions-sheet__panel') as HTMLElement;
        expect(document.activeElement).toBe(panel);

        fireEvent.keyDown(panel, { key: 'Escape' });

        expect(screen.queryByRole('dialog')).toBeNull();
        expect(parentReactKeyDown).not.toHaveBeenCalled();
        expect(documentBubbleKeyDown).not.toHaveBeenCalled();
        expect(document.activeElement).toBe(moreButton);
      } finally {
        document.removeEventListener('keydown', documentBubbleKeyDown);
      }
    });

    it('calls message.error("操作失败") when executeTableAction onClick rejects', async () => {
      const errorSpy = vi.spyOn(message, 'error').mockImplementation(() => (() => {}) as any);
      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const rejectedOnClick = vi.fn().mockRejectedValue(new Error('network error'));

      await executeTableAction({ onClick: rejectedOnClick }, { id: 42 });

      expect(rejectedOnClick).toHaveBeenCalledWith({ id: 42 });
      expect(consoleErrorSpy).toHaveBeenCalled();
      expect(errorSpy).toHaveBeenCalledWith('操作失败');

      errorSpy.mockClear();
      const confirmSpy = vi.spyOn(Modal, 'confirm').mockImplementation(() => ({
        destroy: vi.fn(),
        update: vi.fn(),
      }));
      await executeTableAction({ confirm: true, onClick: rejectedOnClick }, { id: 43 });
      const confirmConfig = confirmSpy.mock.calls[0]?.[0];
      await confirmConfig?.onOk?.();

      expect(rejectedOnClick).toHaveBeenCalledWith({ id: 43 });
      expect(errorSpy).toHaveBeenCalledWith('操作失败');
    });
  });

  describe('Priority+ adaptive width folding', () => {
    it('calculates adaptive inline counts for role-like widths, explicit caps, and invalid measurements', () => {
      const roleWidths = [62, 62, 98, 98, 62];
      const moreWidth = 62;
      const gap = 8;

      expect(calculateAdaptiveInlineCount(470, roleWidths, moreWidth, gap)).toBe(5);
      expect(calculateAdaptiveInlineCount(340, roleWidths, moreWidth, gap)).toBe(3);
      expect(calculateAdaptiveInlineCount(270, roleWidths, moreWidth, gap)).toBe(2);
      expect(calculateAdaptiveInlineCount(100, roleWidths, moreWidth, gap)).toBe(0);

      // 显式 mobileMaxInline 限制上限或全折叠
      expect(calculateAdaptiveInlineCount(500, roleWidths, moreWidth, gap, 2)).toBe(2);
      expect(calculateAdaptiveInlineCount(500, roleWidths, moreWidth, gap, 0)).toBe(0);

      // 无效或零尺寸测量回退到 mobileMaxInline ?? 2 规则
      expect(calculateAdaptiveInlineCount(0, roleWidths, moreWidth, gap)).toBe(2);
      expect(calculateAdaptiveInlineCount(340, [0, 62, 98, 98, 62], moreWidth, gap)).toBe(2);
      expect(calculateAdaptiveInlineCount(0, [62, 62, 98], moreWidth, gap)).toBe(3);
      expect(calculateAdaptiveInlineCount(0, roleWidths, moreWidth, gap, 1)).toBe(1);
    });

    it('skips measure track for single action and adapts inline count dynamically on ResizeObserver updates', () => {
      const singleResult = render(
        <TableActions mobileMode="mobile" actions={[{ type: 'view', onClick: vi.fn() }]} />,
      );
      expect(singleResult.container.querySelector('.table-actions__mobile-measure')).toBeNull();
      singleResult.unmount();

      const originalResizeObserver = globalThis.ResizeObserver;
      const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');
      const originalGetBoundingClientRect = HTMLElement.prototype.getBoundingClientRect;
      const originalGetComputedStyle = window.getComputedStyle;

      let currentContainerWidth = 270;
      let resizeCallback: ResizeObserverCallback | undefined;

      const widthMap: Record<string, number> = {
        'view-0': 62,
        'edit-1': 62,
        'permission-2': 98,
        'authorisation-3': 98,
        'delete-4': 62,
      };

      class ControlledResizeObserver implements ResizeObserver {
        constructor(callback: ResizeObserverCallback) {
          resizeCallback = callback;
        }

        observe() {}

        unobserve() {}

        disconnect() {}
      }

      globalThis.ResizeObserver = ControlledResizeObserver;

      Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
        configurable: true,
        get() {
          if ((this as HTMLElement).classList?.contains('table-actions--mobile')) {
            return currentContainerWidth;
          }
          return originalClientWidth?.get?.call(this) ?? 0;
        },
      });

      HTMLElement.prototype.getBoundingClientRect = function getBoundingClientRect() {
        const el = this as HTMLElement;
        const actionKey = el.getAttribute('data-measure-action');
        if (actionKey && widthMap[actionKey] !== undefined) {
          const width = widthMap[actionKey];
          return { width, height: 30, top: 0, left: 0, right: width, bottom: 30, x: 0, y: 0, toJSON: () => ({}) };
        }
        if (el.getAttribute('data-measure-more') === 'true') {
          return { width: 62, height: 30, top: 0, left: 0, right: 62, bottom: 30, x: 0, y: 0, toJSON: () => ({}) };
        }
        return originalGetBoundingClientRect.call(this);
      };

      window.getComputedStyle = ((elt: Element, pseudoElt?: string | null) => {
        const style = originalGetComputedStyle(elt, pseudoElt);
        if (elt instanceof HTMLElement && elt.classList.contains('table-actions--mobile')) {
          return {
            ...style,
            columnGap: '8px',
            getPropertyValue: (prop: string) => (prop === 'column-gap' ? '8px' : style.getPropertyValue(prop)),
          } as CSSStyleDeclaration;
        }
        return style;
      }) as typeof window.getComputedStyle;

      try {
        const { container } = render(
          <TableActions
            mobileMode="mobile"
            actions={[
              { type: 'view', onClick: vi.fn() },
              { type: 'edit', onClick: vi.fn() },
              { type: 'permission', mobileLabel: '配置权限', onClick: vi.fn() },
              { type: 'authorisation', mobileLabel: '分配用户', onClick: vi.fn() },
              { type: 'delete', onClick: vi.fn() },
            ]}
          />,
        );

        const wrapper = container.querySelector('.table-actions--mobile') as HTMLElement;
        expect(container.querySelector('.table-actions__mobile-measure')).not.toBeNull();
        expect(wrapper).toHaveClass('table-actions--mobile-measured');

        // 270px -> 2 个内联按钮 + 更多
        expect(container.querySelectorAll('button.table-actions__mobile-btn:not(.table-actions__mobile-btn--more)')).toHaveLength(2);
        expect(screen.getByRole('button', { name: '更多' })).toBeInTheDocument();

        // 340px -> 3 个内联按钮 + 更多
        currentContainerWidth = 340;
        act(() => {
          resizeCallback?.([], {} as ResizeObserver);
        });
        expect(container.querySelectorAll('button.table-actions__mobile-btn:not(.table-actions__mobile-btn--more)')).toHaveLength(3);
        expect(screen.getByRole('button', { name: '配置权限' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: '更多' })).toBeInTheDocument();

        // 470px -> 全部 5 个内联展示，无 更多
        currentContainerWidth = 470;
        act(() => {
          resizeCallback?.([], {} as ResizeObserver);
        });
        expect(container.querySelectorAll('button.table-actions__mobile-btn:not(.table-actions__mobile-btn--more)')).toHaveLength(5);
        expect(screen.queryByRole('button', { name: '更多' })).toBeNull();
      } finally {
        globalThis.ResizeObserver = originalResizeObserver;
        if (originalClientWidth) {
          Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalClientWidth);
        } else {
          delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientWidth;
        }
        HTMLElement.prototype.getBoundingClientRect = originalGetBoundingClientRect;
        window.getComputedStyle = originalGetComputedStyle;
      }
    });
  });

  describe('CSS-in-JS theme & App dynamic feedback support', () => {
    it('attaches hashId to TableActions and MobileActionSheet and reflects darkAlgorithm tokens', () => {
      const { container } = render(
        <AntdConfigProvider theme={{ algorithm: antdTheme.darkAlgorithm }}>
          <TableActions mobileMode="mobile" actions={createSampleActions({}, 5)} />
        </AntdConfigProvider>,
      );

      const wrapper = container.querySelector('.table-actions') as HTMLElement;
      const wrapperHash = wrapper.className.match(/\bez-css-[a-z0-9]+\b/)?.[0] ?? '';
      expect(wrapperHash).not.toBe('');

      fireEvent.click(screen.getByRole('button', { name: '更多' }));
      const sheet = document.body.querySelector('.table-actions-sheet') as HTMLElement;
      const sheetHash = sheet.className.match(/\bez-css-[a-z0-9]+\b/)?.[0] ?? '';
      expect(sheetHash).not.toBe('');
      const panel = sheet.querySelector('.table-actions-sheet__panel') as HTMLElement;

      const styleTexts = Array.from(document.head.querySelectorAll('style')).map(
        (styleEl) => styleEl.textContent || '',
      );
      const wrapperCss = styleTexts.filter((text) => text.includes(wrapperHash)).join('\n');
      expect(wrapperCss).toContain(
        `:where(.${wrapperHash}).table-actions.table-actions--mobile.table-actions--mobile .table-actions__mobile-btn`,
      );

      const sheetCss = styleTexts.filter((text) => text.includes(sheetHash)).join('\n');
      expect(sheetCss).toContain(
        `:where(.${sheetHash}).table-actions-sheet .table-actions-sheet__panel`,
      );
      expect(sheetCss).not.toContain(`:where(.${sheetHash}).table-actions-sheet__panel`);
      expect(window.getComputedStyle(panel).backgroundColor).toBe('rgb(31, 31, 31)');
    });

    it('uses App dynamic modal feedback when wrapped inside Antd App', () => {
      const staticConfirmSpy = vi.spyOn(Modal, 'confirm');

      render(
        <AntdConfigProvider>
          <AntdApp>
            <TableActions
              mobileMode="desktop"
              actions={[
                {
                  type: 'delete',
                  confirm: { title: '动态确认框测试' },
                  onClick: vi.fn(),
                },
              ]}
            />
          </AntdApp>
        </AntdConfigProvider>,
      );

      fireEvent.click(document.querySelector('.action-button.action-delete') as HTMLElement);
      expect(staticConfirmSpy).not.toHaveBeenCalled();
      expect(document.querySelector('.ant-modal-confirm-title')).toHaveTextContent('动态确认框测试');
    });
  });
});
