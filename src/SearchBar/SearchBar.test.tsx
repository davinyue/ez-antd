import React from 'react';
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { legacy_createStore as createStore, UnknownAction } from 'redux';
import { ConfigProvider as AntdConfigProvider, DatePicker, Input, Select, theme as antdTheme } from 'antd';
import SearchBar, { SearchBar as SearchBarClass } from './SearchBar';
import RemoteSelect from '../RemoteSelect';
import { ConfigContext } from '../ConfigProvider';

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

interface DispatchedAction extends UnknownAction {
  payload?: Record<string, unknown>;
  queryParamName?: string;
  dataStore?: string;
}

const mockRequest = {
  getRequest: vi.fn(),
  postRequest: vi.fn(),
  putRequest: vi.fn(),
  deleteRequest: vi.fn(),
};

const mockConfig = {
  request: mockRequest,
  responseIsSuccess: (response?: { data?: { success?: boolean } }) =>
    response?.data?.success === true,
};

function createTestStore(
  initialQueryParam: Record<string, unknown> = {},
  modelName = 'user'
) {
  const dispatchedActions: DispatchedAction[] = [];
  const store = createStore(
    (
      state: Record<string, unknown> = {
        [modelName]: {
          loading: false,
          queryParam: initialQueryParam,
        },
      },
      action: UnknownAction
    ) => {
      if (!action.type.startsWith('@@redux/')) {
        dispatchedActions.push(action as DispatchedAction);
      }
      return state;
    }
  );
  return { store, dispatchedActions };
}

function setViewportWidth(width: number) {
  Object.defineProperty(window, 'innerWidth', {
    writable: true,
    configurable: true,
    value: width,
  });
}

function renderSearchBar(
  ui: React.ReactElement,
  options?: {
    width?: number;
    modelName?: string;
    initialQueryParam?: Record<string, unknown>;
  }
) {
  const { width = 1280, modelName = 'user', initialQueryParam = {} } = options || {};
  setViewportWidth(width);
  const { store, dispatchedActions } = createTestStore(initialQueryParam, modelName);

  const utils = render(
    <Provider store={store}>
      <ConfigContext.Provider value={mockConfig as any}>{ui}</ConfigContext.Provider>
    </Provider>
  );

  return {
    ...utils,
    store,
    dispatchedActions,
  };
}

describe('SearchBar', () => {
  const originalInnerWidth = window.innerWidth;

  beforeEach(() => {
    vi.clearAllMocks();
    setViewportWidth(1280);
  });

  afterEach(() => {
    setViewportWidth(originalInnerWidth);
  });

  describe('Desktop wide (containerWidth >= 1200)', () => {
    it('renders 3 items inline without filter button and displays add button text', async () => {
      const { container } = renderSearchBar(
        <SearchBar modelName='permission' showAddMenu addMenuName='新增权限'>
          <SearchBar.Item label='状态' name='status'>
            <Select
              options={[
                { label: '启用', value: '1' },
                { label: '禁用', value: '0' },
              ]}
            />
          </SearchBar.Item>
          <SearchBar.Item label='名称' name='name'>
            <Input />
          </SearchBar.Item>
          <SearchBar.Item label='编码' name='code'>
            <Input />
          </SearchBar.Item>
        </SearchBar>,
        { width: 1280, modelName: 'permission' }
      );

      const inlineHost = container.querySelector('.ez-search-bar__inline-host');
      expect(inlineHost).toBeInTheDocument();

      await waitFor(() => {
        expect(inlineHost?.querySelectorAll('.ez-search-bar__pill')).toHaveLength(3);
      });

      expect(container.querySelector('.ez-search-bar__filter-btn')).not.toBeInTheDocument();

      const addButton = container.querySelector('.ez-search-bar__btn-add');
      expect(addButton).toBeInTheDocument();
      expect(addButton).toHaveTextContent('新增权限');
    });

    it('submits dispatch with currentPage === 1 on inline Input Enter even when queryParam had currentPage: 2', async () => {
      const user = userEvent.setup();
      const { container, dispatchedActions } = renderSearchBar(
        <SearchBar modelName='user'>
          <SearchBar.Item label='名称' name='name'>
            <Input />
          </SearchBar.Item>
        </SearchBar>,
        {
          width: 1280,
          modelName: 'user',
          initialQueryParam: { currentPage: 2, name: 'initUser' },
        }
      );

      const inlineHost = container.querySelector('.ez-search-bar__inline-host') as HTMLElement;
      await waitFor(() => {
        expect(within(inlineHost).getByPlaceholderText('请输入名称')).toBeInTheDocument();
      });

      const nameInput = within(inlineHost).getByPlaceholderText('请输入名称');
      await user.clear(nameInput);
      await user.type(nameInput, 'alice{Enter}');

      await waitFor(() => {
        expect(dispatchedActions).toHaveLength(1);
      });

      expect(dispatchedActions[0]).toMatchObject({
        type: 'user/getPageInfo',
        payload: {
          currentPage: 1,
          name: 'alice',
        },
      });
    });

    it('triggers immediate dispatch when inline Select value changes', async () => {
      const user = userEvent.setup();
      const { container, dispatchedActions } = renderSearchBar(
        <SearchBar modelName='user'>
          <SearchBar.Item label='状态' name='status'>
            <Select
              options={[
                { label: '启用', value: 'enabled' },
                { label: '禁用', value: 'disabled' },
              ]}
            />
          </SearchBar.Item>
        </SearchBar>,
        { width: 1280, modelName: 'user' }
      );

      const inlineHost = container.querySelector('.ez-search-bar__inline-host') as HTMLElement;
      await waitFor(() => {
        expect(within(inlineHost).getByRole('combobox')).toBeInTheDocument();
      });

      await user.click(within(inlineHost).getByRole('combobox'));
      await waitFor(() => {
        expect(screen.getByText('启用')).toBeInTheDocument();
      });
      await user.click(screen.getByText('启用'));

      await waitFor(() => {
        expect(dispatchedActions).toHaveLength(1);
      });

      expect(dispatchedActions[0]).toMatchObject({
        type: 'user/getPageInfo',
        payload: {
          currentPage: 1,
          status: 'enabled',
        },
      });
    });

    it('does not corrupt internal form state when onSearch mutates received values', async () => {
      const user = userEvent.setup();
      const onSearch = vi.fn((values: Record<string, unknown>) => {
        delete values.foo;
        return values;
      });

      const { container, dispatchedActions } = renderSearchBar(
        <SearchBar modelName='user' onSearch={onSearch}>
          <SearchBar.Item label='Foo' name='foo'>
            <Input />
          </SearchBar.Item>
          <SearchBar.Item label='Bar' name='bar'>
            <Input />
          </SearchBar.Item>
        </SearchBar>,
        { width: 1280, modelName: 'user' }
      );

      const inlineHost = container.querySelector('.ez-search-bar__inline-host') as HTMLElement;
      await waitFor(() => {
        expect(within(inlineHost).getByPlaceholderText('请输入Foo')).toBeInTheDocument();
      });

      const fooInput = within(inlineHost).getByPlaceholderText('请输入Foo') as HTMLInputElement;
      const barInput = within(inlineHost).getByPlaceholderText('请输入Bar') as HTMLInputElement;
      await user.type(fooInput, 'hello');
      await user.type(barInput, 'world');

      const searchButton = container.querySelector('.ez-search-bar__btn-search') as HTMLButtonElement;
      await user.click(searchButton);

      await waitFor(() => {
        expect(dispatchedActions).toHaveLength(1);
      });

      expect(dispatchedActions[0].payload?.bar).toBe('world');
      expect(dispatchedActions[0].payload?.foo).toBeUndefined();
      expect(fooInput.value).toBe('hello');

      await user.click(searchButton);
      await waitFor(() => {
        expect(dispatchedActions).toHaveLength(2);
      });
      expect(onSearch).toHaveBeenCalledTimes(2);
      expect(fooInput.value).toBe('hello');
      expect(dispatchedActions[1].payload?.bar).toBe('world');
      expect(dispatchedActions[1].payload?.foo).toBeUndefined();
    });
  });

  describe('Desktop medium (containerWidth = 720, Plan 3 overflow to Popover)', () => {
    it('portals overflow items into FilterPopoverPanel, displays badge and ActiveFilterBar chips, and supports chip remove and clear all', async () => {
      const user = userEvent.setup();
      const { container, dispatchedActions } = renderSearchBar(
        <SearchBar modelName='user' showAddMenu addMenuName='新增'>
          <SearchBar.Item label='用户名' name='username'>
            <Input />
          </SearchBar.Item>
          <SearchBar.Item label='角色编码' name='roleCode'>
            <Input />
          </SearchBar.Item>
          <SearchBar.Item label='状态' name='status'>
            <Select
              options={[
                { label: '启用', value: 'enabled' },
                { label: '禁用', value: 'disabled' },
              ]}
            />
          </SearchBar.Item>
        </SearchBar>,
        { width: 720, modelName: 'user' }
      );

      const inlineHost = container.querySelector('.ez-search-bar__inline-host') as HTMLElement;
      const popoverBody = document.body.querySelector('.ez-filter-popover__body') as HTMLElement;

      await waitFor(() => {
        expect(inlineHost.querySelectorAll('.ez-search-bar__pill')).toHaveLength(2);
        expect(within(popoverBody).getByRole('combobox', { hidden: true })).toBeInTheDocument();
      });

      const filterBtn = container.querySelector('.ez-search-bar__filter-btn') as HTMLButtonElement;
      expect(filterBtn).toBeInTheDocument();

      // Open popover and edit hidden Select - should NOT auto-dispatch
      await user.click(filterBtn);
      const popoverDialog = document.body.querySelector('.ez-filter-popover') as HTMLElement;
      expect(popoverDialog).toHaveAttribute('aria-hidden', 'false');

      await user.click(within(popoverBody).getByRole('combobox'));
      await waitFor(() => {
        expect(screen.getByText('启用')).toBeInTheDocument();
      });
      await user.click(screen.getByText('启用'));
      expect(dispatchedActions).toHaveLength(0);

      // Apply filter
      await user.click(screen.getByRole('button', { name: '应用筛选' }));
      await waitFor(() => {
        expect(dispatchedActions).toHaveLength(1);
      });
      expect(dispatchedActions[0].payload).toMatchObject({
        currentPage: 1,
        status: 'enabled',
      });
      expect(popoverDialog).toHaveAttribute('aria-hidden', 'true');

      // Active badge and ActiveFilterBar chip
      expect(container.querySelector('.ez-search-bar__filter-badge')).toHaveTextContent('1');
      expect(container.querySelector('.ez-active-filter-bar')).toBeInTheDocument();
      expect(screen.getByText('状态：启用')).toBeInTheDocument();

      // Click chip close button
      await user.click(screen.getByRole('button', { name: '移除状态筛选' }));
      await waitFor(() => {
        expect(dispatchedActions).toHaveLength(2);
      });
      expect(dispatchedActions[1].payload?.status).toBeUndefined();
      expect(container.querySelector('.ez-active-filter-bar')).not.toBeInTheDocument();

      // Re-populate both inline and popover fields, then clear all via 清空筛选
      const usernameInput = within(inlineHost).getByPlaceholderText('请输入用户名') as HTMLInputElement;
      await user.type(usernameInput, 'bob');
      await user.click(filterBtn);
      await user.click(within(popoverBody).getByRole('combobox'));
      await waitFor(() => {
        expect(screen.getByText('禁用')).toBeInTheDocument();
      });
      await user.click(screen.getByText('禁用'));
      await user.click(screen.getByRole('button', { name: '应用筛选' }));

      await waitFor(() => {
        expect(dispatchedActions).toHaveLength(3);
      });
      expect(screen.getByText('状态：禁用')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: '清空筛选' }));
      await waitFor(() => {
        expect(dispatchedActions).toHaveLength(4);
      });
      expect(dispatchedActions[3].payload).toMatchObject({
        currentPage: 1,
        username: undefined,
        roleCode: undefined,
        status: undefined,
      });
      expect(
        (within(inlineHost).getByPlaceholderText('请输入用户名') as HTMLInputElement).value
      ).toBe('');
      expect(container.querySelector('.ez-active-filter-bar')).not.toBeInTheDocument();
    });

    it('closes Popover on Escape or outside click, but stays open when clicking inside .ant-select-dropdown', async () => {
      const user = userEvent.setup();
      const { container } = renderSearchBar(
        <SearchBar modelName='user' showAddMenu addMenuName='新增'>
          <SearchBar.Item label='用户名' name='username'>
            <Input />
          </SearchBar.Item>
          <SearchBar.Item label='角色编码' name='roleCode'>
            <Input />
          </SearchBar.Item>
          <SearchBar.Item label='状态' name='status'>
            <Select
              options={[
                { label: '启用', value: 'enabled' },
                { label: '禁用', value: 'disabled' },
              ]}
            />
          </SearchBar.Item>
        </SearchBar>,
        { width: 720, modelName: 'user' }
      );

      const popoverBody = document.body.querySelector('.ez-filter-popover__body') as HTMLElement;
      await waitFor(() => {
        expect(within(popoverBody).getByRole('combobox', { hidden: true })).toBeInTheDocument();
      });

      const filterBtn = container.querySelector('.ez-search-bar__filter-btn') as HTMLButtonElement;
      const popoverDialog = document.body.querySelector('.ez-filter-popover') as HTMLElement;

      // 1. Pressing Escape closes popover
      await user.click(filterBtn);
      expect(popoverDialog).toHaveAttribute('aria-hidden', 'false');
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(popoverDialog).toHaveAttribute('aria-hidden', 'true');

      // 2. Clicking outside closes popover
      await user.click(filterBtn);
      expect(popoverDialog).toHaveAttribute('aria-hidden', 'false');
      fireEvent.mouseDown(document.body);
      expect(popoverDialog).toHaveAttribute('aria-hidden', 'true');

      // 3. Clicking inside .ant-select-dropdown must NOT close popover
      await user.click(filterBtn);
      expect(popoverDialog).toHaveAttribute('aria-hidden', 'false');

      await user.click(within(popoverBody).getByRole('combobox'));
      await waitFor(() => {
        expect(document.querySelector('.ant-select-dropdown')).toBeInTheDocument();
      });

      const optionEl = screen.getByText('启用');
      fireEvent.mouseDown(optionEl);
      await user.click(optionEl);
      expect(popoverDialog).toHaveAttribute('aria-hidden', 'false');
    });

    it('keeps RemoteSelect mounted across Popover open/close toggles and displays loaded label in ActiveFilterBar', async () => {
      const user = userEvent.setup();
      mockRequest.getRequest.mockResolvedValue({
        data: {
          success: true,
          data: [
            { id: 'app-100', name: '统一认证平台' },
            { id: 'app-200', name: '权限管理台' },
          ],
        },
      });

      const { container, dispatchedActions } = renderSearchBar(
        <SearchBar modelName='user' showAddMenu addMenuName='新增'>
          <SearchBar.Item label='用户名' name='username'>
            <Input />
          </SearchBar.Item>
          <SearchBar.Item label='角色编码' name='roleCode'>
            <Input />
          </SearchBar.Item>
          <SearchBar.Item label='所属应用' name='appId'>
            <RemoteSelect api='/api/apps' />
          </SearchBar.Item>
        </SearchBar>,
        { width: 720, modelName: 'user' }
      );

      const popoverBody = document.body.querySelector('.ez-filter-popover__body') as HTMLElement;
      await waitFor(() => {
        expect(within(popoverBody).getByRole('combobox', { hidden: true })).toBeInTheDocument();
        expect(mockRequest.getRequest).toHaveBeenCalledTimes(1);
      });

      const filterBtn = container.querySelector('.ez-search-bar__filter-btn') as HTMLButtonElement;
      const popoverDialog = document.body.querySelector('.ez-filter-popover') as HTMLElement;

      // Toggle popover open/close multiple times
      await user.click(filterBtn);
      expect(popoverDialog).toHaveAttribute('aria-hidden', 'false');
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(popoverDialog).toHaveAttribute('aria-hidden', 'true');

      await user.click(filterBtn);
      expect(popoverDialog).toHaveAttribute('aria-hidden', 'false');
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(popoverDialog).toHaveAttribute('aria-hidden', 'true');

      await user.click(filterBtn);
      expect(popoverDialog).toHaveAttribute('aria-hidden', 'false');
      expect(mockRequest.getRequest).toHaveBeenCalledTimes(1);

      // Select remote option and apply
      await user.click(within(popoverBody).getByRole('combobox'));
      await waitFor(() => {
        expect(screen.getByText('统一认证平台')).toBeInTheDocument();
      });
      await user.click(screen.getByText('统一认证平台'));
      await user.click(screen.getByRole('button', { name: '应用筛选' }));

      await waitFor(() => {
        expect(dispatchedActions).toHaveLength(1);
      });

      expect(dispatchedActions[0].payload?.appId).toBe('app-100');
      expect(screen.getByText('所属应用：统一认证平台')).toBeInTheDocument();
      expect(screen.queryByText('所属应用：app-100')).not.toBeInTheDocument();
    });
  });

  describe('moreItem and indirectly wrapped SearchBar.Item children', () => {
    it('always renders moreItem in Popover on desktop (1200px) and shows [筛选] button', async () => {
      const { container } = renderSearchBar(
        <SearchBar
          modelName='user'
          // eslint-disable-next-line @typescript-eslint/no-deprecated -- 兼容测试：验证已废弃 moreItem 属性在桌面端浮层渲染
          moreItem={
            <SearchBar.Item label='邮箱' name='email'>
              <Input />
            </SearchBar.Item>
          }
        >
          <SearchBar.Item label='用户名' name='username'>
            <Input />
          </SearchBar.Item>
        </SearchBar>,
        { width: 1200, modelName: 'user' }
      );

      const inlineHost = container.querySelector('.ez-search-bar__inline-host') as HTMLElement;
      const popoverBody = document.body.querySelector('.ez-filter-popover__body') as HTMLElement;

      await waitFor(() => {
        expect(inlineHost.querySelectorAll('.ez-search-bar__pill')).toHaveLength(1);
        expect(within(popoverBody).getByText('邮箱')).toBeInTheDocument();
      });

      expect(container.querySelector('.ez-search-bar__filter-btn')).toBeInTheDocument();
      expect(within(inlineHost).queryByText(/邮箱/)).not.toBeInTheDocument();
    });

    it('registers all SearchBar.Item children returned by an indirect wrapper component', async () => {
      const user = userEvent.setup();

      function WrappedFilterFields() {
        return (
          <>
            <SearchBar.Item label='部门' name='deptName'>
              <Input />
            </SearchBar.Item>
            <SearchBar.Item label='岗位' name='postName'>
              <Input />
            </SearchBar.Item>
          </>
        );
      }

      const { container, dispatchedActions } = renderSearchBar(
        <SearchBar modelName='user'>
          <WrappedFilterFields />
        </SearchBar>,
        { width: 1280, modelName: 'user' }
      );

      const inlineHost = container.querySelector('.ez-search-bar__inline-host') as HTMLElement;
      await waitFor(() => {
        expect(inlineHost.querySelectorAll('.ez-search-bar__pill')).toHaveLength(2);
      });

      await user.type(within(inlineHost).getByPlaceholderText('请输入部门'), '研发部');
      await user.type(within(inlineHost).getByPlaceholderText('请输入岗位'), '架构师');
      await user.click(container.querySelector('.ez-search-bar__btn-search') as HTMLButtonElement);

      await waitFor(() => {
        expect(dispatchedActions).toHaveLength(1);
      });

      expect(dispatchedActions[0].payload).toMatchObject({
        currentPage: 1,
        deptName: '研发部',
        postName: '架构师',
      });
    });
  });

  describe('Narrow / Mobile (containerWidth < 600, Plan 4 Bottom Sheet Drawer)', () => {
    it('promotes first text Input to quick-search and moves remaining items into MobileFilterDrawer in document.body', async () => {
      const { container } = renderSearchBar(
        <SearchBar modelName='user'>
          <SearchBar.Item label='状态' name='status'>
            <Select
              options={[
                { label: '启用', value: '1' },
                { label: '禁用', value: '0' },
              ]}
            />
          </SearchBar.Item>
          <SearchBar.Item label='用户名' name='username'>
            <Input />
          </SearchBar.Item>
          <SearchBar.Item label='手机号' name='phone'>
            <Input />
          </SearchBar.Item>
        </SearchBar>,
        { width: 390, modelName: 'user' }
      );

      await waitFor(() => {
        expect(container.querySelector('.ez-search-bar__quick-search')).toBeInTheDocument();
      });

      const quickSearch = container.querySelector('.ez-search-bar__quick-search') as HTMLElement;
      expect(within(quickSearch).getByPlaceholderText('搜索用户名')).toBeInTheDocument();

      const drawer = document.body.querySelector('.ez-mobile-filter-drawer') as HTMLElement;
      expect(drawer).toBeInTheDocument();
      const drawerBody = drawer.querySelector('.ez-mobile-filter-drawer__body') as HTMLElement;
      expect(within(drawerBody).getByText('状态')).toBeInTheDocument();
      expect(within(drawerBody).getByText('手机号')).toBeInTheDocument();
    });

    it('collapses long addMenuName (> 2 chars at < 420px) to icon-only while keeping short addMenuName text', async () => {
      const longRender = renderSearchBar(
        <SearchBar modelName='permission' showAddMenu addMenuName='新增权限'>
          <SearchBar.Item label='名称' name='name'>
            <Input />
          </SearchBar.Item>
        </SearchBar>,
        { width: 390, modelName: 'permission' }
      );

      await waitFor(() => {
        const longBtn = longRender.container.querySelector('.ez-search-bar__btn-add');
        expect(longBtn).toBeInTheDocument();
        expect(longBtn).toHaveClass('ez-search-bar__btn-icon-only');
        expect(longBtn).toHaveAttribute('aria-label', '新增权限');
        expect(longBtn).not.toHaveTextContent('新增权限');
      });

      longRender.unmount();

      const shortRender = renderSearchBar(
        <SearchBar modelName='permission' showAddMenu addMenuName='确认'>
          <SearchBar.Item label='名称' name='name'>
            <Input />
          </SearchBar.Item>
        </SearchBar>,
        { width: 390, modelName: 'permission' }
      );

      await waitFor(() => {
        const shortBtn = shortRender.container.querySelector('.ez-search-bar__btn-add');
        expect(shortBtn).toBeInTheDocument();
        expect(shortBtn).not.toHaveClass('ez-search-bar__btn-icon-only');
        expect(shortBtn).toHaveTextContent('确认');
      });
    });

    it('opens MobileFilterDrawer on [筛选], dispatches and closes on 确定筛选, and resets on 重置条件', async () => {
      const user = userEvent.setup();
      const { container, dispatchedActions } = renderSearchBar(
        <SearchBar modelName='user'>
          <SearchBar.Item label='用户名' name='username'>
            <Input />
          </SearchBar.Item>
          <SearchBar.Item label='手机号' name='phone'>
            <Input />
          </SearchBar.Item>
        </SearchBar>,
        { width: 390, modelName: 'user' }
      );

      const drawer = document.body.querySelector('.ez-mobile-filter-drawer') as HTMLElement;
      const drawerBody = drawer.querySelector('.ez-mobile-filter-drawer__body') as HTMLElement;

      await waitFor(() => {
        expect(within(drawerBody).getByText('手机号')).toBeInTheDocument();
      });

      expect(drawer).toHaveAttribute('aria-hidden', 'true');

      const filterBtn = container.querySelector('.ez-search-bar__filter-btn') as HTMLButtonElement;
      await user.click(filterBtn);
      expect(drawer).toHaveAttribute('aria-hidden', 'false');

      const phoneInput = drawerBody.querySelector('input') as HTMLInputElement;
      await user.type(phoneInput, '13800138000');

      await user.click(within(drawer).getByRole('button', { name: '确定筛选' }));
      await waitFor(() => {
        expect(dispatchedActions).toHaveLength(1);
      });
      expect(dispatchedActions[0].payload).toMatchObject({
        currentPage: 1,
        phone: '13800138000',
      });
      expect(drawer).toHaveAttribute('aria-hidden', 'true');

      // Re-open and reset
      await user.click(filterBtn);
      expect(drawer).toHaveAttribute('aria-hidden', 'false');

      await user.click(within(drawer).getByRole('button', { name: '重置条件' }));
      await waitFor(() => {
        expect(dispatchedActions).toHaveLength(2);
        const currentPhoneInput = drawerBody.querySelector('input') as HTMLInputElement;
        expect(currentPhoneInput.value).toBe('');
      });
      expect(dispatchedActions[1].payload).toMatchObject({
        currentPage: 1,
        username: undefined,
        phone: undefined,
      });
    });

    it('shows wide 筛选条件 button and puts Select into drawer when SearchBar has no text Input', async () => {
      const { container } = renderSearchBar(
        <SearchBar modelName='user'>
          <SearchBar.Item label='状态' name='status'>
            <Select
              options={[
                { label: '启用', value: '1' },
                { label: '禁用', value: '0' },
              ]}
            />
          </SearchBar.Item>
        </SearchBar>,
        { width: 390, modelName: 'user' }
      );

      await waitFor(() => {
        const filterBtn = container.querySelector('.ez-search-bar__filter-btn');
        expect(filterBtn).toBeInTheDocument();
        expect(filterBtn).toHaveClass('ez-search-bar__filter-btn--wide');
        expect(filterBtn).toHaveTextContent('筛选条件');
      });

      expect(container.querySelector('.ez-search-bar__quick-search')).not.toBeInTheDocument();

      const drawerBody = document.body.querySelector('.ez-mobile-filter-drawer__body') as HTMLElement;
      expect(within(drawerBody).getByText('状态')).toBeInTheDocument();
      expect(within(drawerBody).getByRole('combobox', { hidden: true })).toBeInTheDocument();
    });
  });

  describe('Regression fixes (P0/P1/P2 & live feedback)', () => {
    it('places desktop search button inside .ez-search-bar__right after add/delete buttons and before reset button', async () => {
      const { container } = renderSearchBar(
        <SearchBar modelName='user' showAddMenu showDeleteMenu>
          <SearchBar.Item label='用户名' name='username'>
            <Input />
          </SearchBar.Item>
        </SearchBar>,
        { width: 1280, modelName: 'user' }
      );

      const rightArea = container.querySelector('.ez-search-bar__right') as HTMLElement;
      expect(rightArea).toBeInTheDocument();

      await waitFor(() => {
        expect(rightArea.querySelector('.ez-search-bar__btn-search')).toBeInTheDocument();
      });

      const buttons = Array.from(rightArea.querySelectorAll('button'));
      const buttonOrder = buttons.map(button => {
        if (button.classList.contains('ez-search-bar__btn-add')) return 'add';
        if (button.classList.contains('ez-search-bar__btn-delete')) return 'delete';
        if (button.classList.contains('ez-search-bar__btn-search')) return 'search';
        if (button.classList.contains('ez-search-bar__btn-reset')) return 'reset';
        return 'unknown';
      });

      expect(buttonOrder).toEqual(['add', 'delete', 'search', 'reset']);
    });

    it('does not remount RemoteSelect or re-fetch on desktop top reset, popover reset, and clear-all', async () => {
      const user = userEvent.setup();
      mockRequest.getRequest.mockResolvedValue({
        data: {
          success: true,
          data: [
            { id: 'app-100', name: '统一认证平台' },
            { id: 'app-200', name: '权限管理台' },
          ],
        },
      });

      const { container, dispatchedActions } = renderSearchBar(
        <SearchBar modelName='user' showAddMenu addMenuName='新增'>
          <SearchBar.Item label='用户名' name='username'>
            <Input />
          </SearchBar.Item>
          <SearchBar.Item label='角色编码' name='roleCode'>
            <Input />
          </SearchBar.Item>
          <SearchBar.Item label='所属应用' name='appId'>
            <RemoteSelect api='/api/apps' />
          </SearchBar.Item>
        </SearchBar>,
        { width: 720, modelName: 'user' }
      );

      const popoverDialog = document.body.querySelector('.ez-filter-popover') as HTMLElement;
      const popoverBody = document.body.querySelector('.ez-filter-popover__body') as HTMLElement;
      await waitFor(() => {
        expect(within(popoverBody).getByRole('combobox', { hidden: true })).toBeInTheDocument();
        expect(mockRequest.getRequest).toHaveBeenCalledTimes(1);
      });

      const filterBtn = container.querySelector('.ez-search-bar__filter-btn') as HTMLButtonElement;
      const selectAndApply = async () => {
        await user.click(filterBtn);
        await user.click(within(popoverBody).getByRole('combobox'));
        await waitFor(() => {
          expect(screen.getByText('统一认证平台')).toBeInTheDocument();
        });
        await user.click(screen.getByText('统一认证平台'));
        await user.click(within(popoverDialog).getByRole('button', { name: '应用筛选' }));
      };

      // 1. Top reset button
      await selectAndApply();
      await waitFor(() => expect(dispatchedActions).toHaveLength(1));
      expect(screen.getByText('所属应用：统一认证平台')).toBeInTheDocument();

      await user.click(container.querySelector('.ez-search-bar__btn-reset') as HTMLButtonElement);
      await waitFor(() => expect(dispatchedActions).toHaveLength(2));
      expect(dispatchedActions[1].payload?.appId).toBeUndefined();
      expect(container.querySelector('.ez-active-filter-bar')).not.toBeInTheDocument();
      expect(mockRequest.getRequest).toHaveBeenCalledTimes(1);

      // 2. Popover reset button
      await user.click(filterBtn);
      await user.click(within(popoverBody).getByRole('combobox'));
      await waitFor(() => {
        expect(screen.getByText('权限管理台')).toBeInTheDocument();
      });
      await user.click(screen.getByText('权限管理台'));
      await user.click(within(popoverDialog).getByRole('button', { name: /^重\s*置$/ }));
      await waitFor(() => expect(dispatchedActions).toHaveLength(3));
      expect(dispatchedActions[2].payload?.appId).toBeUndefined();
      expect(mockRequest.getRequest).toHaveBeenCalledTimes(1);

      // 3. ActiveFilterBar 清空筛选
      await selectAndApply();
      await waitFor(() => expect(dispatchedActions).toHaveLength(4));

      await user.click(screen.getByRole('button', { name: '清空筛选' }));
      await waitFor(() => expect(dispatchedActions).toHaveLength(5));
      expect(dispatchedActions[4].payload?.appId).toBeUndefined();
      expect(container.querySelector('.ez-active-filter-bar')).not.toBeInTheDocument();
      expect(mockRequest.getRequest).toHaveBeenCalledTimes(1);
    });

    it('does not remount RemoteSelect or re-fetch on mobile drawer reset', async () => {
      const user = userEvent.setup();
      mockRequest.getRequest.mockResolvedValue({
        data: {
          success: true,
          data: [{ id: 'app-100', name: '统一认证平台' }],
        },
      });

      const { container, dispatchedActions } = renderSearchBar(
        <SearchBar modelName='user'>
          <SearchBar.Item label='用户名' name='username'>
            <Input />
          </SearchBar.Item>
          <SearchBar.Item label='所属应用' name='appId'>
            <RemoteSelect api='/api/apps' />
          </SearchBar.Item>
        </SearchBar>,
        { width: 390, modelName: 'user' }
      );

      const drawer = document.body.querySelector('.ez-mobile-filter-drawer') as HTMLElement;
      const drawerBody = drawer.querySelector('.ez-mobile-filter-drawer__body') as HTMLElement;
      await waitFor(() => {
        expect(within(drawerBody).getByRole('combobox', { hidden: true })).toBeInTheDocument();
        expect(mockRequest.getRequest).toHaveBeenCalledTimes(1);
      });

      await user.click(container.querySelector('.ez-search-bar__filter-btn') as HTMLButtonElement);
      await user.click(within(drawerBody).getByRole('combobox'));
      await waitFor(() => {
        expect(screen.getByText('统一认证平台')).toBeInTheDocument();
      });
      await user.click(screen.getByText('统一认证平台'));

      await user.click(within(drawer).getByRole('button', { name: '重置条件' }));
      await waitFor(() => expect(dispatchedActions).toHaveLength(1));
      expect(dispatchedActions[0].payload?.appId).toBeUndefined();
      expect(mockRequest.getRequest).toHaveBeenCalledTimes(1);
    });

    it('triggers dispatch exactly once when pressing Enter inside inline Input.Search', async () => {
      const user = userEvent.setup();
      const { container, dispatchedActions } = renderSearchBar(
        <SearchBar modelName='user'>
          <SearchBar.Item label='关键词' name='keyword'>
            <Input.Search />
          </SearchBar.Item>
        </SearchBar>,
        { width: 1280, modelName: 'user' }
      );

      const inlineHost = container.querySelector('.ez-search-bar__inline-host') as HTMLElement;
      await waitFor(() => {
        expect(within(inlineHost).getByPlaceholderText('请输入关键词')).toBeInTheDocument();
      });

      const searchInput = within(inlineHost).getByPlaceholderText('请输入关键词');
      await user.type(searchInput, 'admin{Enter}');

      await waitFor(() => {
        expect(dispatchedActions).toHaveLength(1);
      });
      await new Promise(resolve => setTimeout(resolve, 30));
      expect(dispatchedActions).toHaveLength(1);
      expect(dispatchedActions[0].payload).toMatchObject({
        currentPage: 1,
        keyword: 'admin',
      });
    });

    it('guards against form submit and Enter dispatch when disabled={true}', async () => {
      const user = userEvent.setup();
      const { container, dispatchedActions } = renderSearchBar(
        <SearchBar modelName='user' disabled>
          <SearchBar.Item label='用户名' name='username'>
            <Input />
          </SearchBar.Item>
        </SearchBar>,
        { width: 1280, modelName: 'user' }
      );

      const inlineHost = container.querySelector('.ez-search-bar__inline-host') as HTMLElement;
      await waitFor(() => {
        expect(within(inlineHost).getByPlaceholderText('请输入用户名')).toBeInTheDocument();
      });

      const input = within(inlineHost).getByPlaceholderText('请输入用户名');
      await user.type(input, 'blocked{Enter}');

      const form = container.querySelector('form') as HTMLFormElement;
      fireEvent.submit(form);

      await new Promise(resolve => setTimeout(resolve, 30));
      expect(dispatchedActions).toHaveLength(0);
    });

    it('normalizes Select.Option children and JSX option labels into readable ActiveFilterBar chips', async () => {
      const user = userEvent.setup();
      const { container, dispatchedActions } = renderSearchBar(
        <SearchBar
          modelName='route'
          // eslint-disable-next-line @typescript-eslint/no-deprecated -- 兼容测试：验证已废弃 moreItem 属性内的选项解析
          moreItem={
            <>
              <SearchBar.Item label='路由类型' name='routeType'>
                <Select>
                  {/* eslint-disable-next-line @typescript-eslint/no-deprecated -- 兼容测试：验证旧 Select.Option 子节点解析 */}
                  <Select.Option value='FRONTEND'>前端路由</Select.Option>
                  {/* eslint-disable-next-line @typescript-eslint/no-deprecated -- 兼容测试：验证旧 Select.Option 子节点解析 */}
                  <Select.Option value='BACKEND'>后端接口</Select.Option>
                </Select>
              </SearchBar.Item>
              <SearchBar.Item label='自定义' name='customTag'>
                <Select
                  options={[
                    {
                      value: 'x',
                      label: <span>自定义标签</span>,
                    },
                  ]}
                />
              </SearchBar.Item>
            </>
          }
        >
          <SearchBar.Item label='名称' name='name'>
            <Input />
          </SearchBar.Item>
        </SearchBar>,
        { width: 1200, modelName: 'route' }
      );

      const popoverDialog = document.body.querySelector('.ez-filter-popover') as HTMLElement;
      const popoverBody = document.body.querySelector('.ez-filter-popover__body') as HTMLElement;
      await waitFor(() => {
        expect(within(popoverBody).getAllByRole('combobox', { hidden: true })).toHaveLength(2);
      });

      await user.click(container.querySelector('.ez-search-bar__filter-btn') as HTMLButtonElement);
      const comboboxes = within(popoverBody).getAllByRole('combobox');

      await user.click(comboboxes[0]);
      await waitFor(() => {
        expect(screen.getByText('前端路由')).toBeInTheDocument();
      });
      await user.click(screen.getByText('前端路由'));

      await user.click(comboboxes[1]);
      await waitFor(() => {
        expect(screen.getByText('自定义标签')).toBeInTheDocument();
      });
      await user.click(screen.getByText('自定义标签'));

      await user.click(within(popoverDialog).getByRole('button', { name: '应用筛选' }));
      await waitFor(() => {
        expect(dispatchedActions).toHaveLength(1);
      });

      expect(screen.getByText('路由类型：前端路由')).toBeInTheDocument();
      expect(screen.getByText('自定义：自定义标签')).toBeInTheDocument();
    });

    it('isolates Escape propagation to window when closing Popover and leaves Popover open when an open dropdown exists', async () => {
      const user = userEvent.setup();
      const windowKeyDown = vi.fn();
      window.addEventListener('keydown', windowKeyDown);

      try {
        const { container } = renderSearchBar(
          <SearchBar modelName='user' showAddMenu addMenuName='新增'>
            <SearchBar.Item label='用户名' name='username'>
              <Input />
            </SearchBar.Item>
            <SearchBar.Item label='角色编码' name='roleCode'>
              <Input />
            </SearchBar.Item>
            <SearchBar.Item label='状态' name='status'>
              <Select
                options={[
                  { label: '启用', value: 'enabled' },
                  { label: '禁用', value: 'disabled' },
                ]}
              />
            </SearchBar.Item>
          </SearchBar>,
          { width: 720, modelName: 'user' }
        );

        const popoverDialog = document.body.querySelector('.ez-filter-popover') as HTMLElement;
        const popoverBody = document.body.querySelector('.ez-filter-popover__body') as HTMLElement;
        await waitFor(() => {
          expect(within(popoverBody).getByRole('combobox', { hidden: true })).toBeInTheDocument();
        });

        const filterBtn = container.querySelector('.ez-search-bar__filter-btn') as HTMLButtonElement;
        await user.click(filterBtn);
        expect(popoverDialog).toHaveAttribute('aria-hidden', 'false');

        // Escape with no open dropdown closes Popover and stops propagation to window
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(popoverDialog).toHaveAttribute('aria-hidden', 'true');
        expect(windowKeyDown).not.toHaveBeenCalled();

        // Re-open Popover and open Antd Select dropdown (creates .ant-select-dropdown without .ant-select-dropdown-hidden)
        await user.click(filterBtn);
        expect(popoverDialog).toHaveAttribute('aria-hidden', 'false');

        await user.click(within(popoverBody).getByRole('combobox'));
        await waitFor(() => {
          expect(
            document.querySelector('.ant-select-dropdown:not(.ant-select-dropdown-hidden)')
          ).toBeInTheDocument();
        });

        // Escape while open dropdown exists must leave Popover open
        fireEvent.keyDown(document, { key: 'Escape' });
        expect(popoverDialog).toHaveAttribute('aria-hidden', 'false');
      } finally {
        window.removeEventListener('keydown', windowKeyDown);
      }
    });
  });

  describe('Add button icon customization (addMenuIcon & showAddMenuIcon)', () => {
    it('shows default PlusOutlined icon ([aria-label="plus"]) when addMenuIcon and showAddMenuIcon are omitted', async () => {
      const { container } = renderSearchBar(
        <SearchBar modelName='permission' showAddMenu addMenuName='新增权限'>
          <SearchBar.Item label='名称' name='name'>
            <Input />
          </SearchBar.Item>
        </SearchBar>,
        { width: 1280, modelName: 'permission' }
      );

      await waitFor(() => {
        const addButton = container.querySelector('.ez-search-bar__btn-add') as HTMLElement;
        expect(addButton).toBeInTheDocument();
        expect(addButton.querySelector('[aria-label="plus"]')).toBeInTheDocument();
        expect(addButton).toHaveTextContent('新增权限');
      });
    });

    it('renders custom addMenuIcon instead of default PlusOutlined when addMenuIcon is provided', async () => {
      const { container } = renderSearchBar(
        <SearchBar
          modelName='permission'
          showAddMenu
          addMenuName='新增权限'
          addMenuIcon={<span data-testid='custom-add-icon'>★</span>}
        >
          <SearchBar.Item label='名称' name='name'>
            <Input />
          </SearchBar.Item>
        </SearchBar>,
        { width: 1280, modelName: 'permission' }
      );

      await waitFor(() => {
        const addButton = container.querySelector('.ez-search-bar__btn-add') as HTMLElement;
        expect(addButton).toBeInTheDocument();
        expect(within(addButton).getByTestId('custom-add-icon')).toHaveTextContent('★');
        expect(addButton.querySelector('[aria-label="plus"]')).not.toBeInTheDocument();
      });
    });

    it('hides icon when showAddMenuIcon={false} and keeps text without collapsing to icon-only on narrow (< 420px)', async () => {
      const desktopRender = renderSearchBar(
        <SearchBar
          modelName='permission'
          showAddMenu
          addMenuName='新增权限'
          addMenuIcon={<span data-testid='custom-add-icon'>★</span>}
          showAddMenuIcon={false}
        >
          <SearchBar.Item label='名称' name='name'>
            <Input />
          </SearchBar.Item>
        </SearchBar>,
        { width: 1280, modelName: 'permission' }
      );

      await waitFor(() => {
        const desktopAddBtn = desktopRender.container.querySelector('.ez-search-bar__btn-add') as HTMLElement;
        expect(desktopAddBtn).toBeInTheDocument();
        expect(desktopAddBtn).toHaveTextContent('新增权限');
        expect(desktopAddBtn.querySelector('[aria-label="plus"]')).not.toBeInTheDocument();
        expect(within(desktopAddBtn).queryByTestId('custom-add-icon')).not.toBeInTheDocument();
      });

      desktopRender.unmount();

      const narrowRender = renderSearchBar(
        <SearchBar
          modelName='permission'
          showAddMenu
          addMenuName='新增权限'
          showAddMenuIcon={false}
        >
          <SearchBar.Item label='名称' name='name'>
            <Input />
          </SearchBar.Item>
        </SearchBar>,
        { width: 390, modelName: 'permission' }
      );

      await waitFor(() => {
        const narrowAddBtn = narrowRender.container.querySelector('.ez-search-bar__btn-add') as HTMLElement;
        expect(narrowAddBtn).toBeInTheDocument();
        expect(narrowAddBtn).not.toHaveClass('ez-search-bar__btn-icon-only');
        expect(narrowAddBtn).toHaveTextContent('新增权限');
        expect(narrowAddBtn.querySelector('[aria-label="plus"]')).not.toBeInTheDocument();
      });
    });
  });

  describe('Desktop narrow boundary (min-width fallback & filter button reserve)', () => {
    it('moves all items to Popover when desktop leftBudget cannot fit first item min-width plus filter button', async () => {
      const { container } = renderSearchBar(
        <SearchBar
          modelName='user'
          showAddMenu
          addMenuName='批量新增配置'
          showDeleteMenu
          deleteMenuName='批量删除配置'
        >
          <SearchBar.Item label='用户名' name='username'>
            <Input />
          </SearchBar.Item>
          <SearchBar.Item label='角色编码' name='roleCode'>
            <Input />
          </SearchBar.Item>
        </SearchBar>,
        { width: 600, modelName: 'user' }
      );

      const inlineHost = container.querySelector('.ez-search-bar__inline-host') as HTMLElement;
      const popoverBody = document.body.querySelector('.ez-filter-popover__body') as HTMLElement;

      await waitFor(() => {
        expect(inlineHost.querySelectorAll('.ez-search-bar__pill')).toHaveLength(0);
        expect(within(popoverBody).getByText('用户名')).toBeInTheDocument();
        expect(within(popoverBody).getByText('角色编码')).toBeInTheDocument();
      });

      expect(container.querySelector('.ez-search-bar__filter-btn')).toBeInTheDocument();
    });

    it('keeps 1 inline item once desktop leftBudget meets first item min-width plus filter button reserve', async () => {
      const { container } = renderSearchBar(
        <SearchBar
          modelName='user'
          showAddMenu
          addMenuName='批量新增配置'
          showDeleteMenu
          deleteMenuName='批量删除配置'
        >
          <SearchBar.Item label='用户名' name='username'>
            <Input />
          </SearchBar.Item>
          <SearchBar.Item label='角色编码' name='roleCode'>
            <Input />
          </SearchBar.Item>
        </SearchBar>,
        { width: 640, modelName: 'user' }
      );

      const inlineHost = container.querySelector('.ez-search-bar__inline-host') as HTMLElement;
      const popoverBody = document.body.querySelector('.ez-filter-popover__body') as HTMLElement;

      await waitFor(() => {
        expect(inlineHost.querySelectorAll('.ez-search-bar__pill')).toHaveLength(1);
        expect(within(popoverBody).getByText('角色编码')).toBeInTheDocument();
      });

      expect(container.querySelector('.ez-search-bar__filter-btn')).toBeInTheDocument();
    });

    it('uses RangePicker min-width (220px) for single-item fallback calculation', async () => {
      const tightRender = renderSearchBar(
        <SearchBar
          modelName='user'
          showAddMenu
          addMenuName='新增权限'
          showDeleteMenu
          deleteMenuName='删除'
        >
          <SearchBar.Item label='创建时间' name='createdRange'>
            <DatePicker.RangePicker />
          </SearchBar.Item>
          <SearchBar.Item label='用户名' name='username'>
            <Input />
          </SearchBar.Item>
        </SearchBar>,
        { width: 600, modelName: 'user' }
      );

      const tightInlineHost = tightRender.container.querySelector(
        '.ez-search-bar__inline-host'
      ) as HTMLElement;
      const tightPopoverBody = document.body.querySelector(
        '.ez-filter-popover__body'
      ) as HTMLElement;

      await waitFor(() => {
        expect(tightInlineHost.querySelectorAll('.ez-search-bar__pill')).toHaveLength(0);
        expect(within(tightPopoverBody).getByText('创建时间')).toBeInTheDocument();
        expect(within(tightPopoverBody).getByText('用户名')).toBeInTheDocument();
      });

      tightRender.unmount();

      const fitRender = renderSearchBar(
        <SearchBar
          modelName='user'
          showAddMenu
          addMenuName='新增权限'
          showDeleteMenu
          deleteMenuName='删除'
        >
          <SearchBar.Item label='创建时间' name='createdRange'>
            <DatePicker.RangePicker />
          </SearchBar.Item>
          <SearchBar.Item label='用户名' name='username'>
            <Input />
          </SearchBar.Item>
        </SearchBar>,
        { width: 630, modelName: 'user' }
      );

      const fitInlineHost = fitRender.container.querySelector(
        '.ez-search-bar__inline-host'
      ) as HTMLElement;
      const fitPopoverBody = document.body.querySelector(
        '.ez-filter-popover__body'
      ) as HTMLElement;

      await waitFor(() => {
        expect(fitInlineHost.querySelectorAll('.ez-search-bar__pill')).toHaveLength(1);
        expect(within(fitPopoverBody).getByText('用户名')).toBeInTheDocument();
      });
    });

    it('omits filter button reserve when only 1 regular item exists without moreItem', async () => {
      const fitSingleRender = renderSearchBar(
        <SearchBar
          modelName='user'
          showAddMenu
          addMenuName='批量新增配置'
          showDeleteMenu
          deleteMenuName='批量删除配置'
        >
          <SearchBar.Item label='创建时间' name='createdRange'>
            <DatePicker.RangePicker />
          </SearchBar.Item>
        </SearchBar>,
        { width: 620, modelName: 'user' }
      );

      const fitInlineHost = fitSingleRender.container.querySelector(
        '.ez-search-bar__inline-host'
      ) as HTMLElement;

      await waitFor(() => {
        expect(fitInlineHost.querySelectorAll('.ez-search-bar__pill')).toHaveLength(1);
      });
      expect(fitSingleRender.container.querySelector('.ez-search-bar__filter-btn')).not.toBeInTheDocument();

      fitSingleRender.unmount();

      const overflowSingleRender = renderSearchBar(
        <SearchBar
          modelName='user'
          showAddMenu
          addMenuName='批量导出并新增'
          showDeleteMenu
          deleteMenuName='批量删除配置'
        >
          <SearchBar.Item label='创建时间' name='createdRange'>
            <DatePicker.RangePicker />
          </SearchBar.Item>
        </SearchBar>,
        { width: 600, modelName: 'user' }
      );

      const overflowInlineHost = overflowSingleRender.container.querySelector(
        '.ez-search-bar__inline-host'
      ) as HTMLElement;

      await waitFor(() => {
        expect(overflowInlineHost.querySelectorAll('.ez-search-bar__pill')).toHaveLength(0);
        expect(
          overflowSingleRender.container.querySelector('.ez-search-bar__filter-btn')
        ).toBeInTheDocument();
      });
    });
  });

  describe('CSS-in-JS theme & dynamic prefixCls support', () => {
    it('attaches hashId to SearchBar, ActiveFilterBar, FilterPopoverPanel, and MobileFilterDrawer and reflects theme tokens', async () => {
      const { container } = renderSearchBar(
        <AntdConfigProvider
          theme={{
            algorithm: antdTheme.darkAlgorithm,
            token: {
              colorPrimary: '#722ed1',
            },
          }}
        >
          <SearchBar modelName='user' showAddMenu>
            <SearchBar.Item label='用户名' name='username'>
              <Input />
            </SearchBar.Item>
            <SearchBar.Item label='角色' name='role'>
              <Input />
            </SearchBar.Item>
            <SearchBar.Item label='状态' name='status'>
              <Select options={[{ label: '启用', value: '1' }]} />
            </SearchBar.Item>
          </SearchBar>
        </AntdConfigProvider>,
        { width: 720, modelName: 'user', initialQueryParam: { status: '1' } }
      );

      const rootEl = container.querySelector('.table_search_bar') as HTMLElement;
      const rootHash = rootEl.className.match(/\bez-css-[a-z0-9]+\b/)?.[0] ?? '';
      expect(rootHash).not.toBe('');

      const popoverDialog = document.body.querySelector('.ez-filter-popover') as HTMLElement;
      const popoverHash = popoverDialog.className.match(/\bez-css-[a-z0-9]+\b/)?.[0] ?? '';
      expect(popoverHash).not.toBe('');
      const popoverBody = popoverDialog.querySelector('.ez-filter-popover__body') as HTMLElement;

      const drawer = document.body.querySelector('.ez-mobile-filter-drawer') as HTMLElement;
      const drawerHash = drawer.className.match(/\bez-css-[a-z0-9]+\b/)?.[0] ?? '';
      expect(drawerHash).not.toBe('');
      const drawerSheet = drawer.querySelector('.ez-mobile-filter-drawer__sheet') as HTMLElement;

      let activeBar!: HTMLElement;
      await waitFor(() => {
        activeBar = container.querySelector('.ez-active-filter-bar') as HTMLElement;
        expect(activeBar).toBeInTheDocument();
        expect(activeBar.className).toMatch(/\bez-css-[a-z0-9]+\b/);
      });
      const activeBarHash = activeBar.className.match(/\bez-css-[a-z0-9]+\b/)?.[0] ?? '';
      const activeBarChip = activeBar.querySelector('.ez-active-filter-bar__chip') as HTMLElement;

      const styleTexts = Array.from(document.head.querySelectorAll('style')).map(
        styleEl => styleEl.textContent || ''
      );
      const getCssByHash = (hash: string) =>
        styleTexts.filter(text => text.includes(hash)).join('\n');

      const rootCss = getCssByHash(rootHash);
      // darkAlgorithm + colorPrimary: '#722ed1' 衍生暗黑主色为 #642ab5
      expect(rootCss).toMatch(/#642ab5/i);
      expect(rootCss).toMatch(/@keyframes\s+[^{]*ezSearchBarGradient/);

      const activeBarCss = getCssByHash(activeBarHash);
      expect(activeBarCss).toContain(
        `:where(.${activeBarHash}).ez-active-filter-bar .ez-active-filter-bar__chip`
      );
      expect(activeBarCss).not.toContain(`:where(.${activeBarHash}).ez-active-filter-bar__chip`);
      expect(window.getComputedStyle(activeBarChip).height).toBe('24px');

      const popoverCss = getCssByHash(popoverHash);
      expect(popoverCss).toContain(
        `:where(.${popoverHash}).ez-filter-popover .ez-filter-popover__body`
      );
      expect(popoverCss).not.toContain(`:where(.${popoverHash}).ez-filter-popover__body`);
      expect(window.getComputedStyle(popoverDialog).backgroundColor).toBe('rgb(31, 31, 31)');
      expect(window.getComputedStyle(popoverBody).overflowY).toBe('auto');

      const drawerCss = getCssByHash(drawerHash);
      expect(drawerCss).toContain(
        `:where(.${drawerHash}).ez-mobile-filter-drawer .ez-mobile-filter-drawer__sheet`
      );
      expect(drawerCss).not.toContain(`:where(.${drawerHash}).ez-mobile-filter-drawer__sheet`);
      expect(window.getComputedStyle(drawerSheet).backgroundColor).toBe('rgb(31, 31, 31)');
    });

    it('supports custom antd prefixCls in dropdown containment and Escape handling', async () => {
      const user = userEvent.setup();
      const { container } = renderSearchBar(
        <AntdConfigProvider prefixCls='ez'>
          <SearchBar modelName='user' showAddMenu>
            <SearchBar.Item label='用户名' name='username'>
              <Input />
            </SearchBar.Item>
            <SearchBar.Item label='角色编码' name='roleCode'>
              <Input />
            </SearchBar.Item>
            <SearchBar.Item label='状态' name='status'>
              <Select
                options={[
                  { label: '启用', value: 'enabled' },
                  { label: '禁用', value: 'disabled' },
                ]}
              />
            </SearchBar.Item>
          </SearchBar>
        </AntdConfigProvider>,
        { width: 720, modelName: 'user' }
      );

      const popoverDialog = document.body.querySelector('.ez-filter-popover') as HTMLElement;
      const popoverBody = document.body.querySelector('.ez-filter-popover__body') as HTMLElement;
      await waitFor(() => {
        expect(within(popoverBody).getByRole('combobox', { hidden: true })).toBeInTheDocument();
      });

      const filterBtn = container.querySelector('.ez-search-bar__filter-btn') as HTMLButtonElement;
      await user.click(filterBtn);
      expect(popoverDialog).toHaveAttribute('aria-hidden', 'false');

      await user.click(within(popoverBody).getByRole('combobox'));
      await waitFor(() => {
        expect(document.querySelector('.ez-select-dropdown:not(.ez-select-dropdown-hidden)')).toBeInTheDocument();
      });

      const optionEl = screen.getByText('启用');
      fireEvent.mouseDown(optionEl);
      expect(popoverDialog).toHaveAttribute('aria-hidden', 'false');

      fireEvent.keyDown(document, { key: 'Escape' });
      expect(popoverDialog).toHaveAttribute('aria-hidden', 'false');
    });

    it('renders SearchBarClass directly without requiring injected styleHashId or antPrefixCls', () => {
      const { container } = render(
        <SearchBarClass modelName='user'>
          <SearchBar.Item label='名称' name='name'>
            <Input />
          </SearchBar.Item>
        </SearchBarClass>
      );
      expect(container.querySelector('.table_search_bar')).toBeInTheDocument();
    });
  });

  describe('扩展操作菜单（extraActions / extraContent）', () => {
    it('桌面宽屏将 extraContent 与 extraActions 渲染在右侧操作区并响应点击与语义类名', () => {
      const onPrefix = vi.fn();
      const onSync = vi.fn();
      const { container } = renderSearchBar(
        <SearchBar
          modelName='user'
          showAddMenu
          className='custom-search-bar'
          style={{ marginBottom: 12 }}
          extraContent={<span data-testid='host-badge'>Host: 192.168.30.2:5175</span>}
          extraActions={[
            {
              key: 'prefix',
              label: '服务前缀',
              tone: 'geekblue',
              tooltip: '配置服务前缀',
              onClick: onPrefix,
            },
            {
              key: 'sync',
              label: '同步服务与路由',
              tone: 'cyan',
              onClick: onSync,
            },
          ]}
        >
          <SearchBar.Item label='名称' name='name'>
            <Input />
          </SearchBar.Item>
        </SearchBar>,
        { width: 1280 }
      );

      const root = container.querySelector('.table_search_bar') as HTMLElement;
      expect(root).toHaveClass('custom-search-bar');
      expect(root.style.marginBottom).toBe('12px');

      const rightArea = container.querySelector('.ez-search-bar__right') as HTMLElement;
      expect(within(rightArea).getByTestId('host-badge')).toBeInTheDocument();
      expect(rightArea.querySelector('.ez-search-bar__divider')).toBeInTheDocument();
      expect(container.querySelector('.ez-search-bar__extra-row')).not.toBeInTheDocument();

      const prefixBtn = within(rightArea).getByRole('button', { name: '服务前缀' });
      const syncBtn = within(rightArea).getByRole('button', { name: '同步服务与路由' });
      expect(prefixBtn).toHaveClass('ez-search-bar__btn-extra--geekblue');
      expect(syncBtn).toHaveClass('ez-search-bar__btn-extra--cyan');

      fireEvent.click(prefixBtn);
      fireEvent.click(syncBtn);
      expect(onPrefix).toHaveBeenCalledTimes(1);
      expect(onSync).toHaveBeenCalledTimes(1);
    });

    it('移动端（< 600px）自动落至同卡第二行，超 2 项时启用两列网格', () => {
      const { container } = renderSearchBar(
        <SearchBar
          modelName='user'
          showAddMenu
          extraActions={[
            { key: 'a', label: '服务前缀', tone: 'geekblue' },
            { key: 'b', label: '同步服务与路由', tone: 'cyan' },
            { key: 'c', label: '导出配置', tone: 'default' },
          ]}
        >
          <SearchBar.Item label='名称' name='name'>
            <Input />
          </SearchBar.Item>
        </SearchBar>,
        { width: 390 }
      );

      const extraRow = container.querySelector('.ez-search-bar__extra-row--narrow') as HTMLElement;
      expect(extraRow).toBeInTheDocument();
      expect(extraRow.querySelector('.ez-search-bar__extra-actions--grid')).toBeInTheDocument();
      expect(within(extraRow).getByRole('button', { name: '服务前缀' })).toBeInTheDocument();
      expect(within(extraRow).getByRole('button', { name: '同步服务与路由' })).toBeInTheDocument();
      expect(within(extraRow).getByRole('button', { name: '导出配置' })).toBeInTheDocument();
      expect(container.querySelector('.ez-search-bar__right .ez-search-bar__divider')).not.toBeInTheDocument();
    });

    it('中窄桌面空间不足时自动折行至同卡第二行避免挤压搜索区', () => {
      const { container } = renderSearchBar(
        <SearchBar
          modelName='user'
          showAddMenu
          extraContent={<span>Host: 192.168.30.2:5175</span>}
          extraActions={[
            { key: 'sync', label: '同步服务与路由', tone: 'cyan' },
          ]}
        >
          <SearchBar.Item label='服务名称' name='serviceName'>
            <Input />
          </SearchBar.Item>
          <SearchBar.Item label='匹配 Host' name='hostPattern'>
            <Input />
          </SearchBar.Item>
        </SearchBar>,
        { width: 640 }
      );

      const extraRow = container.querySelector('.ez-search-bar__extra-row') as HTMLElement;
      expect(extraRow).toBeInTheDocument();
      expect(extraRow).not.toHaveClass('ez-search-bar__extra-row--narrow');
      expect(within(extraRow).getByRole('button', { name: '同步服务与路由' })).toBeInTheDocument();
    });

    it('按 featurePointCode 与 hidden 自动过滤未授权项，全部隐藏时不残留分隔线与扩展行', () => {
      const { store } = createTestStore({}, 'user');
      setViewportWidth(1280);

      const { container } = render(
        <Provider store={store}>
          <ConfigContext.Provider
            value={{
              ...mockConfig,
              isAuthenticated: () => true,
              hasPermission: (permission) =>
                Array.isArray(permission)
                  ? permission.includes('perm:allowed')
                  : permission === 'perm:allowed',
              getFeaturePointPermissions: () => ({
                'btn:allowed': { requiresAuthentication: true, permissionIds: 'perm:allowed' },
                'btn:denied': { requiresAuthentication: true, permissionIds: 'perm:denied' },
              }),
            }}
          >
            <SearchBar
              modelName='user'
              showAddMenu
              extraActions={[
                { key: 'denied', label: '无权按钮', featurePointCode: 'btn:denied' },
                { key: 'hidden', label: '隐藏按钮', hidden: true },
              ]}
            >
              <SearchBar.Item label='名称' name='name'>
                <Input />
              </SearchBar.Item>
            </SearchBar>
          </ConfigContext.Provider>
        </Provider>
      );

      expect(screen.queryByRole('button', { name: '无权按钮' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: '隐藏按钮' })).not.toBeInTheDocument();
      expect(container.querySelector('.ez-search-bar__divider')).not.toBeInTheDocument();
      expect(container.querySelector('.ez-search-bar__extra-row')).not.toBeInTheDocument();
    });
  });

  describe('Desktop narrow container & mobileMode override', () => {
    function mockSearchBarContainerWidth(width: number) {
      const original = HTMLElement.prototype.getBoundingClientRect;
      return vi
        .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
        .mockImplementation(function (this: HTMLElement) {
          if (this.classList?.contains('table_search_bar')) {
            return {
              x: 0,
              y: 0,
              width,
              height: 52,
              top: 0,
              right: width,
              bottom: 52,
              left: 0,
              toJSON: () => ({}),
            } as DOMRect;
          }
          return original.call(this);
        });
    }

    it('stays in desktop mode with FilterPopoverPanel when containerWidth < 600 inside a desktop viewport', async () => {
      const user = userEvent.setup();
      const rectSpy = mockSearchBarContainerWidth(434);

      try {
        const { container, dispatchedActions } = renderSearchBar(
          <SearchBar modelName='route' showAddMenu addMenuName='新增路由'>
            <SearchBar.Item label='路由类型' name='type'>
              <Select
                options={[
                  { label: '前端路由', value: 'FRONTEND' },
                  { label: '后端路由', value: 'BACKEND' },
                ]}
              />
            </SearchBar.Item>
            <SearchBar.Item label='路由路径' name='path'>
              <Input placeholder='请输入路由路径' />
            </SearchBar.Item>
            <SearchBar.Item label='路由名称' name='name'>
              <Input placeholder='请输入路由名称' />
            </SearchBar.Item>
          </SearchBar>,
          { width: 1440, modelName: 'route' }
        );

        const popoverDialog = document.body.querySelector('.ez-filter-popover') as HTMLElement;
        const popoverBody = document.body.querySelector('.ez-filter-popover__body') as HTMLElement;
        const mobileDrawer = document.body.querySelector('.ez-mobile-filter-drawer') as HTMLElement;
        const mobileDrawerBody = mobileDrawer.querySelector(
          '.ez-mobile-filter-drawer__body'
        ) as HTMLElement;

        await waitFor(() => {
          expect(within(popoverBody).getByText('路由类型')).toBeInTheDocument();
          expect(within(popoverBody).getByText('路由路径')).toBeInTheDocument();
          expect(within(popoverBody).getByText('路由名称')).toBeInTheDocument();
        });

        expect(container.querySelector('.ez-search-bar__main-row')).not.toHaveClass(
          'ez-search-bar__main-row--narrow'
        );
        expect(container.querySelector('.ez-search-bar__quick-search')).not.toBeInTheDocument();
        expect(container.querySelector('.ez-search-bar__btn-search')).toBeInTheDocument();
        expect(container.querySelector('.ez-search-bar__btn-reset')).toBeInTheDocument();
        expect(mobileDrawerBody.children).toHaveLength(0);

        const addBtn = container.querySelector('.ez-search-bar__btn-add') as HTMLElement;
        expect(addBtn).not.toHaveClass('ez-search-bar__btn-icon-only');
        expect(addBtn).toHaveTextContent('新增路由');

        const filterBtn = container.querySelector('.ez-search-bar__filter-btn') as HTMLButtonElement;
        await user.click(filterBtn);
        expect(popoverDialog).toHaveAttribute('aria-hidden', 'false');
        expect(mobileDrawer).toHaveAttribute('aria-hidden', 'true');

        await user.click(within(popoverBody).getByRole('combobox'));
        await waitFor(() => {
          expect(screen.getByText('前端路由')).toBeInTheDocument();
        });
        await user.click(screen.getByText('前端路由'));
        await user.click(within(popoverDialog).getByRole('button', { name: '应用筛选' }));

        await waitFor(() => {
          expect(dispatchedActions).toHaveLength(1);
        });
        expect(dispatchedActions[0].payload).toMatchObject({
          currentPage: 1,
          type: 'FRONTEND',
        });
        expect(screen.getByText('路由类型：前端路由')).toBeInTheDocument();
      } finally {
        rectSpy.mockRestore();
      }
    });

    it('does not collapse add button to icon-only on desktop even when containerWidth < 420', async () => {
      const rectSpy = mockSearchBarContainerWidth(374);

      try {
        const { container } = renderSearchBar(
          <SearchBar modelName='route' showAddMenu addMenuName='新增路由'>
            <SearchBar.Item label='路由名称' name='name'>
              <Input />
            </SearchBar.Item>
            <SearchBar.Item label='路由路径' name='path'>
              <Input />
            </SearchBar.Item>
          </SearchBar>,
          { width: 1440, modelName: 'route' }
        );

        await waitFor(() => {
          const addBtn = container.querySelector('.ez-search-bar__btn-add') as HTMLElement;
          expect(addBtn).toBeInTheDocument();
          expect(addBtn).not.toHaveClass('ez-search-bar__btn-icon-only');
          expect(addBtn).toHaveTextContent('新增路由');
        });
      } finally {
        rectSpy.mockRestore();
      }
    });

    it('switches between desktop popover and mobile drawer when viewport crosses 600px and closes open overlay', async () => {
      const user = userEvent.setup();
      const rectSpy = mockSearchBarContainerWidth(434);

      try {
        const { container } = renderSearchBar(
          <SearchBar modelName='route' showAddMenu addMenuName='新增路由'>
            <SearchBar.Item label='路由路径' name='path'>
              <Input />
            </SearchBar.Item>
            <SearchBar.Item label='路由名称' name='name'>
              <Input />
            </SearchBar.Item>
          </SearchBar>,
          { width: 1440, modelName: 'route' }
        );

        const popoverDialog = document.body.querySelector('.ez-filter-popover') as HTMLElement;
        const mobileDrawer = document.body.querySelector('.ez-mobile-filter-drawer') as HTMLElement;

        await waitFor(() => {
          expect(container.querySelector('.ez-search-bar__filter-btn')).toBeInTheDocument();
        });

        await user.click(container.querySelector('.ez-search-bar__filter-btn') as HTMLButtonElement);
        expect(popoverDialog).toHaveAttribute('aria-hidden', 'false');

        // Shrink viewport to mobile (< 600px)
        setViewportWidth(390);
        fireEvent(window, new Event('resize'));

        await waitFor(() => {
          expect(container.querySelector('.ez-search-bar__main-row')).toHaveClass(
            'ez-search-bar__main-row--narrow'
          );
          expect(popoverDialog).toHaveAttribute('aria-hidden', 'true');
        });

        await user.click(container.querySelector('.ez-search-bar__filter-btn') as HTMLButtonElement);
        expect(mobileDrawer).toHaveAttribute('aria-hidden', 'false');

        // Expand viewport back to desktop (>= 600px)
        setViewportWidth(1440);
        fireEvent(window, new Event('resize'));

        await waitFor(() => {
          expect(container.querySelector('.ez-search-bar__main-row')).not.toHaveClass(
            'ez-search-bar__main-row--narrow'
          );
          expect(mobileDrawer).toHaveAttribute('aria-hidden', 'true');
        });
      } finally {
        rectSpy.mockRestore();
      }
    });

    it('respects explicit mobileMode="mobile" and mobileMode="desktop" overrides', async () => {
      const user = userEvent.setup();
      const { store } = createTestStore({}, 'route');
      setViewportWidth(1280);

      const { container, rerender } = render(
        <Provider store={store}>
          <ConfigContext.Provider value={mockConfig as any}>
            <SearchBar modelName='route' mobileMode='mobile'>
              <SearchBar.Item label='路由路径' name='path'>
                <Input />
              </SearchBar.Item>
              <SearchBar.Item label='路由名称' name='name'>
                <Input />
              </SearchBar.Item>
            </SearchBar>
          </ConfigContext.Provider>
        </Provider>
      );

      const mobileDrawer = document.body.querySelector('.ez-mobile-filter-drawer') as HTMLElement;
      const popoverDialog = document.body.querySelector('.ez-filter-popover') as HTMLElement;

      await waitFor(() => {
        expect(container.querySelector('.ez-search-bar__main-row')).toHaveClass(
          'ez-search-bar__main-row--narrow'
        );
      });

      await user.click(container.querySelector('.ez-search-bar__filter-btn') as HTMLButtonElement);
      expect(mobileDrawer).toHaveAttribute('aria-hidden', 'false');

      // Switch to mobileMode="desktop" even when viewport is 390px
      setViewportWidth(390);
      fireEvent(window, new Event('resize'));
      rerender(
        <Provider store={store}>
          <ConfigContext.Provider value={mockConfig as any}>
            <SearchBar modelName='route' mobileMode='desktop'>
              <SearchBar.Item label='路由路径' name='path'>
                <Input />
              </SearchBar.Item>
              <SearchBar.Item label='路由名称' name='name'>
                <Input />
              </SearchBar.Item>
            </SearchBar>
          </ConfigContext.Provider>
        </Provider>
      );

      await waitFor(() => {
        expect(container.querySelector('.ez-search-bar__main-row')).not.toHaveClass(
          'ez-search-bar__main-row--narrow'
        );
        expect(mobileDrawer).toHaveAttribute('aria-hidden', 'true');
        expect(popoverDialog).toHaveAttribute('aria-hidden', 'true');
      });

      await user.click(container.querySelector('.ez-search-bar__filter-btn') as HTMLButtonElement);
      expect(popoverDialog).toHaveAttribute('aria-hidden', 'false');
      expect(mobileDrawer).toHaveAttribute('aria-hidden', 'true');
    });
  });
});
