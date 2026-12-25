import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Button,
  Drawer,
  Form,
  Input,
  Radio,
  Select,
  Spin,
  Tag,
  Typography,
} from 'antd';
import {
  BranchesOutlined,
  CheckOutlined,
  DeleteOutlined,
  PlusOutlined,
  SaveOutlined,
  UpOutlined,
} from '@ant-design/icons';
import { evaluateAccess, useConfig, type EzAntdConfig } from '../../ConfigProvider';
import { normalizeRoutePath } from '../../ConfigProvider/routePathMatch';
import type { FeaturePointRolePreview } from '../../FeaturePointInspect';
import { useEzAppFeedback } from '../../theme';
import {
  buildRoutePermissionMap,
  isExactOrParamRouteMatch,
  suggestGeneralizedRoutePaths,
  validateRoutePathInput,
} from '../routeMatcher';
import type {
  CreatePermissionPayload,
  PermissionOptionItem,
  RoleOptionItem,
  SysFeaturePointItem,
  SysRouteItem,
} from '../types';
import { useRouteConfigDrawerStyle } from './RouteConfigDrawer.styles';

/**
 * 前端路由配置表单字段值
 */
export interface RouteConfigFormValues {
  /** 路由路径 */
  path: string;
  /** 路由名称 */
  name: string;
  /** 是否需要登录认证 */
  requiresAuthentication: boolean;
  /** 关联权限 ID 列表 */
  permissionIds?: string[];
}

/**
 * 前端路由实时配置抽屉属性接口
 */
export interface RouteConfigDrawerProps {
  /** 是否打开抽屉 */
  open: boolean;
  /** 是否为手机端视口（< 768px） */
  isMobile?: boolean;
  /** 是否为平板端视口（768px–991px） */
  isTablet?: boolean;
  /** 当前标准化页面路径 */
  currentPathname: string;
  /** 当前页面匹配到的已建档路由（未建档时为 null） */
  existingRoute: SysRouteItem | null;
  /** 全部前端路由列表（用于路径去重校验） */
  routes: SysRouteItem[];
  /** 全系统功能点列表（用于删除路由前统计级联功能点数量） */
  featurePoints: SysFeaturePointItem[];
  /** 当前应用权限选项列表 */
  permissionOptions: PermissionOptionItem[];
  /** 当前路由可访问角色列表 */
  accessibleRoles: RoleOptionItem[];
  /** 可访问角色是否正在加载 */
  accessibleRolesLoading: boolean;
  /** 当前激活的角色预览配置 */
  rolePreview: FeaturePointRolePreview | null;
  /** 是否允许新建前端路由 */
  canCreateRoute: boolean;
  /** 是否允许编辑前端路由 */
  canEditRoute: boolean;
  /** 是否允许删除前端路由 */
  canDeleteRoute: boolean;
  /** 是否允许内联新建权限 */
  canCreatePermission?: boolean;
  /** 保存提交中状态 */
  saving: boolean;
  /** 删除中状态 */
  deleting: boolean;
  /** 新建权限提交中状态 */
  creatingPermission?: boolean;
  /** 关闭抽屉回调 */
  onClose: () => void;
  /** 提交新建或更新路由回调 */
  onSubmit: (
    values: RouteConfigFormValues,
    existingRoute: SysRouteItem | null,
  ) => Promise<void>;
  /** 删除已有路由回调 */
  onDelete: (route: SysRouteItem) => Promise<void>;
  /** 内联新建权限回调 */
  onCreatePermission?: (
    payload: CreatePermissionPayload,
  ) => Promise<PermissionOptionItem | null>;
}

const ASCII_CODE_PATTERN = /^[A-Za-z0-9:_./-]+$/;

/**
 * 路由鉴权结果原因文案映射
 *
 * @param reason 评估原因枚举
 * @returns 可读中文说明
 */
function formatRouteEvaluationReason(reason: string): string {
  switch (reason) {
    case 'public':
      return '公开访问';
    case 'unconfigured':
      return '未建档（默认登录可见）';
    case 'unauthenticated':
      return '未登录不可见';
    case 'no_permission_required':
      return '已登录即见';
    case 'granted':
      return '已授权可见';
    case 'denied':
      return '缺少权限不可见';
    default:
      return reason;
  }
}

/**
 * 前端路由实时配置抽屉
 * 支持在应用页面内直接为当前页前端路由建档、编辑规则、泛化动态 ID 路径、内联新建权限及删除路由
 *
 * @param props 抽屉属性
 * @returns 前端路由配置抽屉组件
 */
const RouteConfigDrawer: React.FC<RouteConfigDrawerProps> = ({
  open,
  isMobile = false,
  isTablet = false,
  currentPathname,
  existingRoute,
  routes,
  featurePoints,
  permissionOptions,
  accessibleRoles,
  accessibleRolesLoading,
  rolePreview,
  canCreateRoute,
  canEditRoute,
  canDeleteRoute,
  canCreatePermission = false,
  saving,
  deleting,
  creatingPermission = false,
  onClose,
  onSubmit,
  onDelete,
  onCreatePermission,
}) => {
  const { hashId, cx } = useRouteConfigDrawerStyle();
  const feedback = useEzAppFeedback();
  const [form] = Form.useForm<RouteConfigFormValues>();
  const effectiveConfig = useConfig();
  const drawerSessionRef = useRef(0);
  const permLabelId = useId();
  const watchedRequiresAuth = Form.useWatch('requiresAuthentication', form);
  const watchedPath = Form.useWatch('path', form);
  const requiresAuth = watchedRequiresAuth !== false;

  const [forceCreateMode, setForceCreateMode] = useState(false);
  const [selectOpen, setSelectOpen] = useState(false);
  const [permSearchValue, setPermSearchValue] = useState('');
  const [createPermOpen, setCreatePermOpen] = useState(false);
  const [newPermCode, setNewPermCode] = useState('');
  const [newPermName, setNewPermName] = useState('');
  const [createPermError, setCreatePermError] = useState<string | null>(null);

  const isInheritedPrefixMatch = Boolean(
    existingRoute
    && currentPathname
    && !isExactOrParamRouteMatch(existingRoute.path, currentPathname),
  );
  const effectiveExistingRoute =
    isInheritedPrefixMatch && forceCreateMode ? null : existingRoute;

  const permissionSelectOptions = useMemo(
    () =>
      permissionOptions.map((item) => ({
        value: item.id,
        label: `${item.name}(${item.code})`,
      })),
    [permissionOptions],
  );

  const validPermIdSet = useMemo(
    () => new Set(permissionOptions.map((item) => item.id)),
    [permissionOptions],
  );
  const validPermIdSetRef = useRef(validPermIdSet);
  useEffect(() => {
    validPermIdSetRef.current = validPermIdSet;
  }, [validPermIdSet]);

  const pathSuggestion = useMemo(
    () => (typeof watchedPath === 'string' ? suggestGeneralizedRoutePaths(watchedPath) : null),
    [watchedPath],
  );

  const existingRouteId = existingRoute?.id ?? '';
  const effectiveRouteId = effectiveExistingRoute?.id ?? '';
  const effectiveRoutePath = effectiveExistingRoute?.path ?? '';
  const effectiveRouteName = effectiveExistingRoute?.name ?? '';
  const effectiveRouteRequiresAuth = effectiveExistingRoute?.requiresAuthentication;
  const effectiveRoutePermissionKey = JSON.stringify(
    Array.isArray(effectiveExistingRoute?.permissionIds)
      ? effectiveExistingRoute.permissionIds
      : [],
  );

  const inlineResetKey = `${open ? '1' : '0'}:${existingRouteId}:${currentPathname}`;
  const [prevInlineResetKey, setPrevInlineResetKey] = useState(inlineResetKey);
  if (prevInlineResetKey !== inlineResetKey) {
    setPrevInlineResetKey(inlineResetKey);
    setForceCreateMode(false);
    setSelectOpen(false);
    setPermSearchValue('');
    setCreatePermOpen(false);
    setNewPermCode('');
    setNewPermName('');
    setCreatePermError(null);
  }

  useEffect(() => {
    drawerSessionRef.current += 1;
    return () => {
      drawerSessionRef.current += 1;
    };
  }, [open, effectiveRouteId, currentPathname]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const nextRequiresAuth = effectiveRouteId
      ? effectiveRouteRequiresAuth !== false
      : true;
    let parsedPermissionIds: string[] = [];
    if (nextRequiresAuth) {
      try {
        const parsed = JSON.parse(effectiveRoutePermissionKey);
        if (Array.isArray(parsed)) {
          const idSet = validPermIdSetRef.current;
          parsedPermissionIds =
            idSet.size > 0 ? parsed.filter((id) => idSet.has(id)) : parsed;
        }
      } catch {
        parsedPermissionIds = [];
      }
    }

    form.setFields([
      {
        name: 'path',
        value: effectiveRoutePath || currentPathname || '/',
        errors: [],
      },
      {
        name: 'name',
        value: effectiveRouteName || '',
        errors: [],
      },
      {
        name: 'requiresAuthentication',
        value: nextRequiresAuth,
        errors: [],
      },
      {
        name: 'permissionIds',
        value: parsedPermissionIds,
        errors: [],
      },
    ]);
  }, [
    open,
    currentPathname,
    effectiveRouteId,
    effectiveRoutePath,
    effectiveRouteName,
    effectiveRouteRequiresAuth,
    effectiveRoutePermissionKey,
    form,
  ]);

  const liveRouteConfig = useMemo<EzAntdConfig>(() => {
    const liveMap = buildRoutePermissionMap(routes);
    return {
      ...effectiveConfig,
      getRoutePermissions: () => liveMap,
    };
  }, [effectiveConfig, routes]);

  const visibilityEvaluation = useMemo(() => {
    if (!currentPathname) {
      return null;
    }
    return evaluateAccess({ type: 'route', path: currentPathname }, liveRouteConfig);
  }, [liveRouteConfig, currentPathname]);

  const handleRequiresAuthChange = (nextValue: boolean) => {
    if (!nextValue) {
      drawerSessionRef.current += 1;
      form.setFieldValue('permissionIds', []);
      setSelectOpen(false);
      setPermSearchValue('');
      setCreatePermOpen(false);
      setNewPermCode('');
      setNewPermName('');
      setCreatePermError(null);
    }
  };

  const canSubmit = effectiveExistingRoute ? canEditRoute : canCreateRoute;
  const allowCreatePermission = Boolean(
    canCreatePermission && onCreatePermission && canSubmit && requiresAuth,
  );

  const openCreatePermissionPanel = (seedKeyword?: string) => {
    setSelectOpen(false);
    setCreatePermError(null);
    const trimmed = typeof seedKeyword === 'string' ? seedKeyword.trim() : '';
    if (trimmed) {
      if (ASCII_CODE_PATTERN.test(trimmed)) {
        setNewPermCode(trimmed);
        setNewPermName('');
      } else {
        setNewPermName(trimmed);
        setNewPermCode('');
      }
    }
    setCreatePermOpen(true);
  };

  const handleCancelCreatePermission = () => {
    setCreatePermOpen(false);
    setNewPermCode('');
    setNewPermName('');
    setCreatePermError(null);
  };

  const handleToggleCreatePermission = () => {
    if (createPermOpen) {
      handleCancelCreatePermission();
      return;
    }
    const seed = !newPermCode.trim() && !newPermName.trim() ? permSearchValue : '';
    openCreatePermissionPanel(seed);
  };

  const handleCreatePermissionSubmit = async () => {
    if (!onCreatePermission || creatingPermission) {
      return;
    }
    const code = newPermCode.trim();
    const name = newPermName.trim();
    if (!code) {
      setCreatePermError('请输入权限编码');
      return;
    }
    if (!name) {
      setCreatePermError('请输入权限名称');
      return;
    }
    const duplicate = permissionOptions.find(
      (item) => item.code.trim().toLowerCase() === code.toLowerCase(),
    );
    if (duplicate) {
      setCreatePermError(`权限编码「${duplicate.code}」已存在（${duplicate.name}），请直接选择`);
      return;
    }

    setCreatePermError(null);
    const sessionId = drawerSessionRef.current;
    const created = await onCreatePermission({ code, name });
    if (drawerSessionRef.current !== sessionId) {
      return;
    }
    if (!created?.id) {
      setCreatePermError('创建权限失败，请重试');
      return;
    }

    const currentIds = form.getFieldValue('permissionIds');
    const nextIds = Array.isArray(currentIds)
      ? Array.from(new Set([...currentIds, created.id]))
      : [created.id];
    form.setFieldValue('permissionIds', nextIds);
    setNewPermCode('');
    setNewPermName('');
    setPermSearchValue('');
    setCreatePermError(null);
    setCreatePermOpen(false);
  };

  const handleInlinePermKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      event.stopPropagation();
      void handleCreatePermissionSubmit();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      handleCancelCreatePermission();
    }
  };

  const handleApplySuggestedPath = (nextPath: string) => {
    form.setFieldValue('path', nextPath);
    void form.validateFields(['path']).catch(() => {});
  };

  const handleFinish = async (values: RouteConfigFormValues) => {
    if (saving || deleting) {
      return;
    }
    const trimmedPath = values.path.trim();
    const duplicate = routes.find(
      (item) =>
        item.id !== effectiveExistingRoute?.id
        && normalizeRoutePath(item.path) === normalizeRoutePath(trimmedPath),
    );
    if (duplicate) {
      form.setFields([
        {
          name: 'path',
          errors: [`路由路径「${trimmedPath}」已存在，请调整路径或直接编辑该路由`],
        },
      ]);
      return;
    }

    const normalizedValues: RouteConfigFormValues = {
      path: trimmedPath,
      name: values.name.trim(),
      requiresAuthentication: values.requiresAuthentication,
      permissionIds: values.requiresAuthentication ? values.permissionIds || [] : [],
    };
    await onSubmit(normalizedValues, effectiveExistingRoute);
  };

  const handleConfirmDelete = () => {
    if (!effectiveExistingRoute) {
      return;
    }
    const relatedFeaturePointCount = featurePoints.filter(
      (fp) => fp.routeId === effectiveExistingRoute.id,
    ).length;
    feedback.modal.confirm({
      title: '确定要删除这个前端路由吗？',
      content:
        relatedFeaturePointCount > 0
          ? `删除路由「${effectiveExistingRoute.name} (${effectiveExistingRoute.path})」将同时级联删除其下 ${relatedFeaturePointCount} 个功能点且无法恢复，请谨慎操作。`
          : `删除后路由「${effectiveExistingRoute.name} (${effectiveExistingRoute.path})」将从系统权限目录中移除且无法恢复。`,
      okText: '确认删除',
      okType: 'danger',
      cancelText: '取消',
      zIndex: 1060,
      onOk: () => onDelete(effectiveExistingRoute),
    });
  };

  const drawerPlacement = isMobile ? 'bottom' : 'right';
  const drawerWrapperStyle: React.CSSProperties = isMobile
    ? { height: '84vh', maxHeight: '84dvh', borderRadius: '18px 18px 0 0', overflow: 'hidden' }
    : isTablet
      ? { width: 'min(480px, 88vw)' }
      : { width: 520 };
  const drawerRootClassName = cx(
    hashId,
    'route-config-drawer-root',
    isMobile && 'route-config-drawer-root--mobile',
    isTablet && 'route-config-drawer-root--tablet',
  );
  const drawerClassName = cx(
    'route-config-drawer',
    isMobile && 'route-config-drawer--mobile',
    isTablet && 'route-config-drawer--tablet',
  );

  return (
    <Drawer
      title={
        <div className="route-config-drawer__title-bar">
          <span className="route-config-drawer__title-icon" aria-hidden="true">
            <BranchesOutlined />
          </span>
          <span className="route-config-drawer__title-text">前端路由配置</span>
          <span
            className={cx(
              'route-config-drawer__title-badge',
              effectiveExistingRoute
                ? 'route-config-drawer__title-badge--synced'
                : 'route-config-drawer__title-badge--draft',
            )}
          >
            {effectiveExistingRoute ? '已建档' : '待建档'}
          </span>
        </div>
      }
      placement={drawerPlacement}
      size="default"
      styles={{ wrapper: drawerWrapperStyle }}
      zIndex={1040}
      mask={isMobile || isTablet}
      open={open}
      onClose={onClose}
      rootClassName={drawerRootClassName}
      className={drawerClassName}
      destroyOnHidden
      footer={
        <div className="route-config-drawer__footer">
          <div className="route-config-drawer__footer-left">
            {effectiveExistingRoute && canDeleteRoute && (
              <Button
                danger
                autoInsertSpace={false}
                className="route-config-drawer__btn route-config-drawer__btn--danger"
                icon={<DeleteOutlined aria-hidden="true" />}
                loading={deleting}
                disabled={saving}
                onClick={handleConfirmDelete}
              >
                删除
              </Button>
            )}
          </div>
          <div className="route-config-drawer__footer-right">
            <Button
              autoInsertSpace={false}
              className="route-config-drawer__btn route-config-drawer__btn--secondary"
              onClick={onClose}
            >
              关闭
            </Button>
            <Button
              type="primary"
              autoInsertSpace={false}
              className="route-config-drawer__btn route-config-drawer__btn--primary"
              icon={<SaveOutlined aria-hidden="true" />}
              loading={saving}
              disabled={!canSubmit || deleting}
              onClick={() => form.submit()}
            >
              {effectiveExistingRoute ? '保存更新' : '一键建档并保存'}
            </Button>
          </div>
        </div>
      }
    >
      <div className="route-config-drawer__content">
        <div
          className={cx(
            'route-config-drawer__status-card',
            effectiveExistingRoute
              ? 'route-config-drawer__status-card--synced'
              : 'route-config-drawer__status-card--draft',
          )}
        >
          <div className="route-config-drawer__status-top">
            <div className="route-config-drawer__status-row">
              {effectiveExistingRoute ? (
                <Tag color="success" className="route-config-drawer__status-tag">
                  已建档
                </Tag>
              ) : (
                <Tag color="warning" className="route-config-drawer__status-tag">
                  待建档（点击下方保存立即入库）
                </Tag>
              )}
              <Tag className="route-config-drawer__source-tag">FRONTEND</Tag>
            </div>
          </div>

          <div className="route-config-drawer__meta-grid">
            <div className="route-config-drawer__path-row">
              <span className="route-config-drawer__meta-label">当前页面路径</span>
              <Typography.Text copyable code className="route-config-drawer__path-value">
                {currentPathname}
              </Typography.Text>
            </div>

            {visibilityEvaluation && (
              <div className="route-config-drawer__visibility-row">
                <span className="route-config-drawer__meta-label">
                  {rolePreview?.roleName ? `预览「${rolePreview.roleName}」` : '当前可见性'}
                </span>
                <Tag
                  color={visibilityEvaluation.allowed ? 'success' : 'default'}
                  className="route-config-drawer__visibility-tag"
                >
                  {visibilityEvaluation.allowed ? '可见' : '隐藏'}
                </Tag>
                <span className="route-config-drawer__reason-text">
                  {formatRouteEvaluationReason(visibilityEvaluation.reason)}
                </span>
              </div>
            )}
          </div>

          {isInheritedPrefixMatch && (
            <div className="route-config-drawer__inherit-row">
              <span className="route-config-drawer__inherit-text">
                {forceCreateMode
                  ? `正在为当前路径新建独立路由（原继承自 ${existingRoute?.path}）`
                  : '当前页继承自父级前缀路由（直接保存将修改该父路由）'}
              </span>
              {!forceCreateMode && canCreateRoute && (
                <Button
                  size="small"
                  autoInsertSpace={false}
                  className="route-config-drawer__inherit-btn"
                  onClick={() => setForceCreateMode(true)}
                >
                  为当前页新建独立路由
                </Button>
              )}
              {forceCreateMode && (
                <Button
                  size="small"
                  autoInsertSpace={false}
                  className="route-config-drawer__inherit-btn"
                  onClick={() => setForceCreateMode(false)}
                >
                  返回编辑父路由
                </Button>
              )}
            </div>
          )}
        </div>

        <Form
          form={form}
          layout="vertical"
          onFinish={handleFinish}
          className="route-config-drawer__form"
        >
          <div className="route-config-drawer__section-card">
            <div className="route-config-drawer__section-title">基本信息</div>

            <Form.Item
              label="路由路径"
              name="path"
              rules={[
                {
                  validator: async (_, value) => {
                    const formatError = validateRoutePathInput(
                      typeof value === 'string' ? value : '',
                    );
                    if (formatError) {
                      throw new Error(formatError);
                    }
                    const trimmed = (value as string).trim();
                    const duplicate = routes.find(
                      (item) =>
                        item.id !== effectiveExistingRoute?.id
                        && normalizeRoutePath(item.path) === normalizeRoutePath(trimmed),
                    );
                    if (duplicate) {
                      throw new Error(
                        `路由路径「${trimmed}」已存在，请调整路径或直接编辑该路由`,
                      );
                    }
                  },
                },
              ]}
              extra={
                <div className="route-config-drawer__path-helper">
                  支持精确路径、前缀规则（/xx/）及参数模板（/xx/:id）
                </div>
              }
            >
              <Input
                maxLength={255}
                placeholder="如：/admin/user/list 或 /admin/appSystem/route/"
              />
            </Form.Item>

            {pathSuggestion && (
              <div
                className="route-config-drawer__suggestion-card"
                role="region"
                aria-label="动态路径泛化建议"
              >
                <div className="route-config-drawer__suggestion-title">
                  疑似包含具体 ID，建议改写为通用规则避免脏数据：
                </div>
                <div className="route-config-drawer__suggestion-actions">
                  <Button
                    size="small"
                    autoInsertSpace={false}
                    className="route-config-drawer__suggestion-btn"
                    onClick={() => handleApplySuggestedPath(pathSuggestion.prefixPath)}
                  >
                    {`转为前缀 ${pathSuggestion.prefixPath}`}
                  </Button>
                  <Button
                    size="small"
                    autoInsertSpace={false}
                    className="route-config-drawer__suggestion-btn"
                    onClick={() => handleApplySuggestedPath(pathSuggestion.paramPath)}
                  >
                    {`转为模板 ${pathSuggestion.paramPath}`}
                  </Button>
                </div>
              </div>
            )}

            <Form.Item
              label="路由名称"
              name="name"
              className="route-config-drawer__last-item"
              rules={[{ required: true, whitespace: true, message: '请输入路由名称' }]}
            >
              <Input maxLength={64} placeholder="如：应用路由管理" />
            </Form.Item>
          </div>

          <div className="route-config-drawer__section-card">
            <div className="route-config-drawer__section-title">访问控制</div>

            <Form.Item
              label="是否需要登录"
              name="requiresAuthentication"
              rules={[{ required: true, message: '请选择是否需要登录' }]}
            >
              <Radio.Group
                optionType="button"
                buttonStyle="solid"
                className="route-config-drawer__auth-segment"
                onChange={(e) => handleRequiresAuthChange(Boolean(e.target.value))}
              >
                <Radio.Button value={true}>需要登录</Radio.Button>
                <Radio.Button value={false}>公开访问</Radio.Button>
              </Radio.Group>
            </Form.Item>

            <div className="route-config-drawer__perm-field">
              <div className="route-config-drawer__perm-header">
                <span id={permLabelId} className="route-config-drawer__perm-label">
                  访问权限
                  {!requiresAuth && (
                    <span className="route-config-drawer__perm-subtip">
                      （公开访问无需配置）
                    </span>
                  )}
                </span>
                {allowCreatePermission && (
                  <Button
                    type="default"
                    size="small"
                    autoInsertSpace={false}
                    icon={
                      createPermOpen ? (
                        <UpOutlined aria-hidden="true" />
                      ) : (
                        <PlusOutlined aria-hidden="true" />
                      )
                    }
                    className={cx(
                      'route-config-drawer__perm-create-trigger',
                      createPermOpen && 'route-config-drawer__perm-create-trigger--active',
                    )}
                    onClick={handleToggleCreatePermission}
                  >
                    {createPermOpen ? '收起新建' : '新建权限'}
                  </Button>
                )}
              </div>

              <Form.Item
                name="permissionIds"
                className="route-config-drawer__perm-form-item"
              >
                <Select
                  mode="multiple"
                  allowClear
                  open={selectOpen}
                  onOpenChange={setSelectOpen}
                  showSearch={{
                    optionFilterProp: 'label',
                    searchValue: permSearchValue,
                    onSearch: setPermSearchValue,
                  }}
                  aria-labelledby={permLabelId}
                  placeholder={requiresAuth ? '请选择访问权限（留空表示登录后即见）' : '公开访问无需配置权限'}
                  options={permissionSelectOptions}
                  disabled={!requiresAuth}
                  notFoundContent={
                    allowCreatePermission ? (
                      <div className="route-config-drawer__not-found">
                        <span className="route-config-drawer__not-found-text">
                          {permSearchValue.trim()
                            ? `未找到「${permSearchValue.trim()}」`
                            : '暂无匹配权限'}
                        </span>
                        <Button
                          type="primary"
                          ghost
                          size="small"
                          autoInsertSpace={false}
                          className="route-config-drawer__not-found-btn"
                          icon={<PlusOutlined aria-hidden="true" />}
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => openCreatePermissionPanel(permSearchValue)}
                        >
                          立即新建权限
                        </Button>
                      </div>
                    ) : undefined
                  }
                />
              </Form.Item>

              {createPermOpen && allowCreatePermission && (
                <div
                  className="route-config-drawer__create-perm-card"
                  role="region"
                  aria-label="快速新建权限"
                >
                  <div className="route-config-drawer__create-perm-head">
                    <span className="route-config-drawer__create-perm-title">
                      <PlusOutlined
                        aria-hidden="true"
                        className="route-config-drawer__create-perm-title-icon"
                      />
                      快速新建权限
                    </span>
                    <span className="route-config-drawer__create-perm-tip">
                      创建后自动加入并选中
                    </span>
                  </div>

                  <div className="route-config-drawer__create-perm-inputs">
                    <div className="route-config-drawer__create-perm-row">
                      <span className="route-config-drawer__create-perm-field-label">
                        <span className="route-config-drawer__required-mark">*</span>权限编码
                      </span>
                      <Input
                        aria-label="新权限编码"
                        placeholder="如：fpp:route:manage"
                        maxLength={100}
                        value={newPermCode}
                        disabled={creatingPermission}
                        onChange={(event) => {
                          setNewPermCode(event.target.value);
                          if (createPermError) {
                            setCreatePermError(null);
                          }
                        }}
                        onKeyDown={handleInlinePermKeyDown}
                      />
                    </div>

                    <div className="route-config-drawer__create-perm-row">
                      <span className="route-config-drawer__create-perm-field-label">
                        <span className="route-config-drawer__required-mark">*</span>权限名称
                      </span>
                      <Input
                        aria-label="新权限名称"
                        placeholder="如：管理应用路由"
                        maxLength={100}
                        value={newPermName}
                        disabled={creatingPermission}
                        onChange={(event) => {
                          setNewPermName(event.target.value);
                          if (createPermError) {
                            setCreatePermError(null);
                          }
                        }}
                        onKeyDown={handleInlinePermKeyDown}
                      />
                    </div>
                  </div>

                  {createPermError && (
                    <div className="route-config-drawer__create-perm-error" role="alert">
                      {createPermError}
                    </div>
                  )}

                  <div className="route-config-drawer__create-perm-actions">
                    <Button
                      size="small"
                      autoInsertSpace={false}
                      className="route-config-drawer__inline-btn route-config-drawer__inline-btn--cancel"
                      disabled={creatingPermission}
                      onClick={handleCancelCreatePermission}
                    >
                      取消
                    </Button>
                    <Button
                      type="primary"
                      size="small"
                      autoInsertSpace={false}
                      icon={<CheckOutlined aria-hidden="true" />}
                      className="route-config-drawer__inline-btn route-config-drawer__inline-btn--confirm"
                      loading={creatingPermission}
                      onClick={() => void handleCreatePermissionSubmit()}
                    >
                      创建并选中
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </Form>

        {effectiveExistingRoute && (
          <div className="route-config-drawer__section-card route-config-drawer__roles-section">
            <div className="route-config-drawer__section-title">可访问角色预览</div>
            {effectiveExistingRoute.requiresAuthentication === false ? (
              <div className="route-config-drawer__roles-hint">
                当前路由为公开访问，所有用户均可访问
              </div>
            ) : !effectiveExistingRoute.permissionIds
              || effectiveExistingRoute.permissionIds.length === 0 ? (
              <div className="route-config-drawer__roles-hint">
                未绑定特定权限，所有已登录用户均可访问
              </div>
            ) : accessibleRolesLoading ? (
              <Spin size="small" />
            ) : accessibleRoles.length > 0 ? (
              <div className="route-config-drawer__roles-tags">
                {accessibleRoles.map((role) => (
                  <Tag key={role.id} color="blue" className="route-config-drawer__role-tag">
                    {role.appSystemName ? `${role.name} (${role.appSystemName})` : role.name}
                  </Tag>
                ))}
              </div>
            ) : (
              <div className="route-config-drawer__roles-hint">
                暂无关联可访问角色
              </div>
            )}
          </div>
        )}
      </div>
    </Drawer>
  );
};

export default RouteConfigDrawer;
