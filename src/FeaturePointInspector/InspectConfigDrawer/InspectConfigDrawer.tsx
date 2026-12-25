import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Button,
  Drawer,
  Form,
  Input,
  InputNumber,
  Radio,
  Select,
  Spin,
  Tag,
  Typography,
} from 'antd';
import {
  AimOutlined,
  CheckOutlined,
  DeleteOutlined,
  PlusOutlined,
  SaveOutlined,
  UpOutlined,
} from '@ant-design/icons';
import { evaluateAccess, useConfig } from '../../ConfigProvider';
import { normalizeRoutePath } from '../../ConfigProvider/routePathMatch';
import type { FeaturePointRolePreview } from '../../FeaturePointInspect';
import { useEzAppFeedback } from '../../theme';
import { suggestGeneralizedRoutePaths, validateRoutePathInput } from '../routeMatcher';
import type {
  CreatePermissionPayload,
  PermissionOptionItem,
  RoleOptionItem,
  SaveRoutePayload,
  SysFeaturePointItem,
  SysRouteItem,
} from '../types';
import { useInspectConfigDrawerStyle } from './InspectConfigDrawer.styles';

/**
 * 抽屉当前巡检配置目标信息
 */
export interface InspectConfigTarget {
  /** 功能点编码 */
  code: string;
  /** 从页面 DOM 提取的默认名称提示 */
  labelHint?: string;
  /** 来源组件提示 */
  componentHint?: string;
}

/**
 * 功能点配置表单字段值
 */
export interface InspectConfigFormValues {
  /** 所属前端路由 ID */
  routeId: string;
  /** 功能点编码 */
  code: string;
  /** 功能点名称 */
  name: string;
  /** 排序号 */
  sortNo: number;
  /** 是否需要登录认证 */
  requiresAuthentication: boolean;
  /** 关联权限 ID 列表 */
  permissionIds?: string[];
}

/**
 * 功能点实时配置抽屉属性接口
 */
export interface InspectConfigDrawerProps {
  /** 是否打开抽屉 */
  open: boolean;
  /** 是否为手机端视口（< 768px） */
  isMobile?: boolean;
  /** 是否为平板端视口（768px–991px） */
  isTablet?: boolean;
  /** 当前目标功能点上下文 */
  target: InspectConfigTarget | null;
  /** 匹配到的已建档功能点记录（未建档时为 null） */
  existingRecord: SysFeaturePointItem | null;
  /** 当前页面匹配到的前端路由 */
  matchedRoute: SysRouteItem | null;
  /** 全部前端路由列表 */
  routes: SysRouteItem[];
  /** 全系统功能点列表（用于自动计算新建排序号） */
  featurePoints: SysFeaturePointItem[];
  /** 当前应用权限选项列表 */
  permissionOptions: PermissionOptionItem[];
  /** 当前选中功能点的可访问角色列表 */
  accessibleRoles: RoleOptionItem[];
  /** 可访问角色是否正在加载 */
  accessibleRolesLoading: boolean;
  /** 当前激活的角色预览配置 */
  rolePreview: FeaturePointRolePreview | null;
  /** 是否允许新建功能点 */
  canCreate: boolean;
  /** 是否允许编辑功能点 */
  canEdit: boolean;
  /** 是否允许删除功能点 */
  canDelete: boolean;
  /** 是否允许内联新建权限 */
  canCreatePermission?: boolean;
  /** 当前标准化页面路径（用于快速新建路由预填） */
  currentPathname?: string;
  /** 是否允许内联快速新建前端路由 */
  canCreateRoute?: boolean;
  /** 快速新建路由提交中状态 */
  creatingRoute?: boolean;
  /** 保存提交中状态 */
  saving: boolean;
  /** 删除中状态 */
  deleting: boolean;
  /** 新建权限提交中状态 */
  creatingPermission?: boolean;
  /** 关闭抽屉回调 */
  onClose: () => void;
  /** 提交新建或更新回调 */
  onSubmit: (
    values: InspectConfigFormValues,
    existingRecord: SysFeaturePointItem | null,
  ) => Promise<void>;
  /** 删除已有功能点回调 */
  onDelete: (record: SysFeaturePointItem) => Promise<void>;
  /** 内联新建权限回调 */
  onCreatePermission?: (
    payload: CreatePermissionPayload,
  ) => Promise<PermissionOptionItem | null>;
  /** 内联快速新建前端路由回调 */
  onCreateRoute?: (payload: SaveRoutePayload) => Promise<SysRouteItem | null>;
}

const ASCII_CODE_PATTERN = /^[A-Za-z0-9:_./-]+$/;

/**
 * 鉴权结果原因文案映射
 *
 * @param reason 评估原因枚举
 * @returns 可读中文说明
 */
function formatEvaluationReason(reason: string): string {
  switch (reason) {
    case 'public':
      return '公开显示';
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
 * 功能点实时配置抽屉
 * 支持无遮罩实时建档、修改权限规则、查看可访问角色及删除清理
 *
 * @param props 抽屉属性
 * @returns 配置抽屉组件
 */
const InspectConfigDrawer: React.FC<InspectConfigDrawerProps> = ({
  open,
  isMobile = false,
  isTablet = false,
  target,
  existingRecord,
  matchedRoute,
  routes,
  featurePoints,
  permissionOptions,
  accessibleRoles,
  accessibleRolesLoading,
  rolePreview,
  canCreate,
  canEdit,
  canDelete,
  canCreatePermission = false,
  currentPathname = '/',
  canCreateRoute = false,
  creatingRoute = false,
  saving,
  deleting,
  creatingPermission = false,
  onClose,
  onSubmit,
  onDelete,
  onCreatePermission,
  onCreateRoute,
}) => {
  const { hashId, cx } = useInspectConfigDrawerStyle();
  const feedback = useEzAppFeedback();
  const [form] = Form.useForm<InspectConfigFormValues>();
  const effectiveConfig = useConfig();
  const sortNoTouchedRef = useRef(false);
  const drawerSessionRef = useRef(0);
  const routeLabelId = useId();
  const permLabelId = useId();
  const watchedRequiresAuth = Form.useWatch('requiresAuthentication', form);
  const requiresAuth = watchedRequiresAuth !== false;

  const [routeSelectOpen, setRouteSelectOpen] = useState(false);
  const [routeSearchValue, setRouteSearchValue] = useState('');
  const [createRouteOpen, setCreateRouteOpen] = useState(false);
  const [newRoutePath, setNewRoutePath] = useState('');
  const [newRouteName, setNewRouteName] = useState('');
  const [createRouteError, setCreateRouteError] = useState<string | null>(null);

  const [selectOpen, setSelectOpen] = useState(false);
  const [permSearchValue, setPermSearchValue] = useState('');
  const [createPermOpen, setCreatePermOpen] = useState(false);
  const [newPermCode, setNewPermCode] = useState('');
  const [newPermName, setNewPermName] = useState('');
  const [createPermError, setCreatePermError] = useState<string | null>(null);

  const routeOptions = useMemo(
    () =>
      routes.map((route) => ({
        value: route.id,
        label: `${route.name} (${route.path})`,
      })),
    [routes],
  );

  const permissionSelectOptions = useMemo(
    () =>
      permissionOptions.map((item) => ({
        value: item.id,
        label: `${item.name}(${item.code})`,
      })),
    [permissionOptions],
  );

  const existingRecordRoute = useMemo(() => {
    if (!existingRecord) {
      return null;
    }
    return routes.find((route) => route.id === existingRecord.routeId) || null;
  }, [existingRecord, routes]);

  const featurePointsRef = useRef(featurePoints);
  useEffect(() => {
    featurePointsRef.current = featurePoints;
  }, [featurePoints]);

  const existingRecordId = existingRecord?.id ?? '';
  const existingRecordRouteId = existingRecord?.routeId ?? '';
  const existingRecordCode = existingRecord?.code ?? '';
  const existingRecordName = existingRecord?.name ?? '';
  const existingRecordSortNo = existingRecord?.sortNo;
  const existingRecordRequiresAuth = existingRecord?.requiresAuthentication;
  const existingRecordPermissionKey = JSON.stringify(
    Array.isArray(existingRecord?.permissionIds) ? existingRecord.permissionIds : [],
  );
  const targetCodeProp = target?.code ?? '';
  const targetLabelHint = target?.labelHint ?? '';
  const matchedRouteId = matchedRoute?.id ?? '';
  const matchedRouteIdRef = useRef(matchedRouteId);
  useEffect(() => {
    matchedRouteIdRef.current = matchedRouteId;
  }, [matchedRouteId]);

  const inlineResetKey = `${open ? '1' : '0'}:${targetCodeProp}`;
  const [prevInlineResetKey, setPrevInlineResetKey] = useState(inlineResetKey);
  if (prevInlineResetKey !== inlineResetKey) {
    setPrevInlineResetKey(inlineResetKey);
    setRouteSelectOpen(false);
    setRouteSearchValue('');
    setCreateRouteOpen(false);
    setNewRoutePath('');
    setNewRouteName('');
    setCreateRouteError(null);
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
  }, [open, targetCodeProp]);

  useEffect(() => {
    if (!open || !targetCodeProp) {
      return;
    }
    const defaultRouteId = existingRecordRouteId || matchedRouteIdRef.current || undefined;
    const defaultSortNo = existingRecordSortNo
      ?? (defaultRouteId
        ? featurePointsRef.current.filter((fp) => fp.routeId === defaultRouteId).length + 1
        : 1);
    const nextRequiresAuth = existingRecordId
      ? existingRecordRequiresAuth !== false
      : true;
    let parsedPermissionIds: string[] = [];
    if (nextRequiresAuth) {
      try {
        const parsed = JSON.parse(existingRecordPermissionKey);
        if (Array.isArray(parsed)) {
          parsedPermissionIds = parsed;
        }
      } catch {
        parsedPermissionIds = [];
      }
    }

    sortNoTouchedRef.current = false;

    form.resetFields();
    form.setFieldsValue({
      routeId: defaultRouteId,
      code: existingRecordCode || targetCodeProp,
      name: existingRecordName || targetLabelHint || '',
      sortNo: defaultSortNo,
      requiresAuthentication: nextRequiresAuth,
      permissionIds: parsedPermissionIds,
    });
  }, [
    open,
    targetCodeProp,
    targetLabelHint,
    existingRecordId,
    existingRecordRouteId,
    existingRecordCode,
    existingRecordName,
    existingRecordSortNo,
    existingRecordRequiresAuth,
    existingRecordPermissionKey,
    form,
  ]);

  useEffect(() => {
    if (!open || !targetCodeProp || existingRecordId || !matchedRouteId) {
      return;
    }
    if (!form.getFieldValue('routeId')) {
      form.setFieldValue('routeId', matchedRouteId);
      if (!sortNoTouchedRef.current) {
        const nextSortNo =
          featurePointsRef.current.filter((fp) => fp.routeId === matchedRouteId).length + 1;
        form.setFieldValue('sortNo', nextSortNo);
      }
    }
  }, [open, targetCodeProp, existingRecordId, matchedRouteId, form]);

  const targetCode = existingRecord?.code || target?.code || '';
  const visibilityEvaluation = useMemo(() => {
    if (!targetCode) {
      return null;
    }
    return evaluateAccess(
      { type: 'featurePoint', code: targetCode },
      effectiveConfig,
      { skipInspectRecord: true },
    );
  }, [effectiveConfig, targetCode]);

  const handleRouteChange = (nextRouteId: string) => {
    if (!existingRecord && !sortNoTouchedRef.current) {
      const nextSortNo = featurePoints.filter((fp) => fp.routeId === nextRouteId).length + 1;
      form.setFieldValue('sortNo', nextSortNo);
    }
  };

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

  const canSubmit = existingRecord ? canEdit : canCreate;
  const allowQuickCreateRoute = Boolean(
    !existingRecord && canCreateRoute && onCreateRoute && canSubmit,
  );
  const allowCreatePermission = Boolean(
    canCreatePermission && onCreatePermission && canSubmit && requiresAuth,
  );

  const quickRouteSuggestion = useMemo(
    () => (newRoutePath.trim() ? suggestGeneralizedRoutePaths(newRoutePath) : null),
    [newRoutePath],
  );

  const openCreateRoutePanel = () => {
    setRouteSelectOpen(false);
    setCreateRouteError(null);
    setNewRoutePath(currentPathname || '/');
    setNewRouteName('');
    setCreateRouteOpen(true);
  };

  const handleCancelCreateRoute = () => {
    setCreateRouteOpen(false);
    setNewRoutePath('');
    setNewRouteName('');
    setCreateRouteError(null);
  };

  const handleToggleCreateRoute = () => {
    if (createRouteOpen) {
      handleCancelCreateRoute();
      return;
    }
    openCreateRoutePanel();
  };

  const handleCreateRouteSubmit = async () => {
    if (!onCreateRoute || creatingRoute) {
      return;
    }
    const pathError = validateRoutePathInput(newRoutePath);
    if (pathError) {
      setCreateRouteError(pathError);
      return;
    }
    const path = newRoutePath.trim();
    const name = newRouteName.trim();
    const duplicate = routes.find(
      (item) => normalizeRoutePath(item.path) === normalizeRoutePath(path),
    );
    if (duplicate) {
      setCreateRouteError(
        `路由路径「${path}」已存在（${duplicate.name}），请直接选择或调整路径`,
      );
      return;
    }
    if (!name) {
      setCreateRouteError('请输入路由名称');
      return;
    }

    setCreateRouteError(null);
    const sessionId = drawerSessionRef.current;
    const created = await onCreateRoute({
      path,
      name,
      requiresAuthentication: true,
    });
    if (drawerSessionRef.current !== sessionId) {
      return;
    }
    if (!created?.id) {
      setCreateRouteError('创建路由失败，请重试');
      return;
    }

    form.setFieldValue('routeId', created.id);
    if (!sortNoTouchedRef.current) {
      const nextSortNo = featurePoints.filter((fp) => fp.routeId === created.id).length + 1;
      form.setFieldValue('sortNo', nextSortNo);
    }
    setNewRoutePath('');
    setNewRouteName('');
    setRouteSearchValue('');
    setCreateRouteError(null);
    setCreateRouteOpen(false);
  };

  const handleInlineRouteKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      event.stopPropagation();
      void handleCreateRouteSubmit();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      handleCancelCreateRoute();
    }
  };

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

  const handleFinish = async (values: InspectConfigFormValues) => {
    if (saving || deleting) {
      return;
    }
    const normalizedValues: InspectConfigFormValues = {
      routeId: values.routeId,
      code: values.code.trim(),
      name: values.name.trim(),
      sortNo: Number(values.sortNo) || 1,
      requiresAuthentication: values.requiresAuthentication,
      permissionIds: values.requiresAuthentication ? values.permissionIds || [] : [],
    };
    await onSubmit(normalizedValues, existingRecord);
  };

  const handleConfirmDelete = () => {
    if (!existingRecord) {
      return;
    }
    feedback.modal.confirm({
      title: '确定要删除这个功能点吗？',
      content: `删除后「${existingRecord.name} (${existingRecord.code})」将从系统权限目录中移除且无法恢复。`,
      okText: '确认删除',
      okType: 'danger',
      cancelText: '取消',
      zIndex: 1060,
      onOk: () => onDelete(existingRecord),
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
    'inspect-config-drawer-root',
    isMobile && 'inspect-config-drawer-root--mobile',
    isTablet && 'inspect-config-drawer-root--tablet',
  );
  const drawerClassName = cx(
    'inspect-config-drawer',
    isMobile && 'inspect-config-drawer--mobile',
    isTablet && 'inspect-config-drawer--tablet',
  );

  return (
    <Drawer
      title={
        <div className="inspect-config-drawer__title-bar">
          <span className="inspect-config-drawer__title-icon" aria-hidden="true">
            <AimOutlined />
          </span>
          <span className="inspect-config-drawer__title-text">功能点配置</span>
          {target && (
            <span
              className={cx(
                'inspect-config-drawer__title-badge',
                existingRecord
                  ? 'inspect-config-drawer__title-badge--synced'
                  : 'inspect-config-drawer__title-badge--draft',
              )}
            >
              {existingRecord ? '已建档' : '待建档'}
            </span>
          )}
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
        <div className="inspect-config-drawer__footer">
          <div className="inspect-config-drawer__footer-left">
            {existingRecord && canDelete && (
              <Button
                danger
                autoInsertSpace={false}
                className="inspect-config-drawer__btn inspect-config-drawer__btn--danger"
                icon={<DeleteOutlined aria-hidden="true" />}
                loading={deleting}
                disabled={saving}
                onClick={handleConfirmDelete}
              >
                删除
              </Button>
            )}
          </div>
          <div className="inspect-config-drawer__footer-right">
            <Button
              autoInsertSpace={false}
              className="inspect-config-drawer__btn inspect-config-drawer__btn--secondary"
              onClick={onClose}
            >
              关闭
            </Button>
            <Button
              type="primary"
              autoInsertSpace={false}
              className="inspect-config-drawer__btn inspect-config-drawer__btn--primary"
              icon={<SaveOutlined aria-hidden="true" />}
              loading={saving}
              disabled={!canSubmit || deleting}
              onClick={() => form.submit()}
            >
              {existingRecord ? '保存更新' : '一键建档并保存'}
            </Button>
          </div>
        </div>
      }
    >
      {target && (
        <div className="inspect-config-drawer__content">
          <div
            className={cx(
              'inspect-config-drawer__status-card',
              existingRecord
                ? 'inspect-config-drawer__status-card--synced'
                : 'inspect-config-drawer__status-card--draft',
            )}
          >
            <div className="inspect-config-drawer__status-top">
              <div className="inspect-config-drawer__status-row">
                {existingRecord ? (
                  <Tag color="success" className="inspect-config-drawer__status-tag">
                    已建档
                  </Tag>
                ) : (
                  <Tag color="warning" className="inspect-config-drawer__status-tag">
                    待建档（点击下方保存立即入库）
                  </Tag>
                )}
                {target.componentHint && (
                  <Tag className="inspect-config-drawer__source-tag">
                    {target.componentHint}
                  </Tag>
                )}
              </div>
            </div>

            <div className="inspect-config-drawer__meta-grid">
              <div className="inspect-config-drawer__code-row">
                <span className="inspect-config-drawer__meta-label">功能点编码</span>
                <Typography.Text copyable code className="inspect-config-drawer__code-value">
                  {targetCode}
                </Typography.Text>
              </div>

              {visibilityEvaluation && (
                <div className="inspect-config-drawer__visibility-row">
                  <span className="inspect-config-drawer__meta-label">
                    {rolePreview?.roleName ? `预览「${rolePreview.roleName}」` : '当前可见性'}
                  </span>
                  <Tag
                    color={visibilityEvaluation.allowed ? 'success' : 'default'}
                    className="inspect-config-drawer__visibility-tag"
                  >
                    {visibilityEvaluation.allowed ? '可见' : '隐藏'}
                  </Tag>
                  <span className="inspect-config-drawer__reason-text">
                    {formatEvaluationReason(visibilityEvaluation.reason)}
                  </span>
                </div>
              )}
            </div>
          </div>

          <Form
            form={form}
            layout="vertical"
            onFinish={handleFinish}
            className="inspect-config-drawer__form"
          >
            <div className="inspect-config-drawer__section-card">
              <div className="inspect-config-drawer__section-title">基本信息</div>

              {existingRecord ? (
                <Form.Item
                  label="归属路由"
                  name="routeId"
                  rules={[{ required: true, message: '请选择归属路由' }]}
                >
                  <div className="inspect-config-drawer__readonly-route">
                    {existingRecordRoute
                      ? `${existingRecordRoute.name} (${existingRecordRoute.path})`
                      : existingRecord.routeId}
                  </div>
                </Form.Item>
              ) : (
                <div className="inspect-config-drawer__route-field">
                  <div className="inspect-config-drawer__route-header">
                    <span id={routeLabelId} className="inspect-config-drawer__route-label">
                      <span className="inspect-config-drawer__required-mark">*</span>归属路由
                    </span>
                    {allowQuickCreateRoute && (
                      <Button
                        type="default"
                        size="small"
                        autoInsertSpace={false}
                        icon={
                          createRouteOpen ? (
                            <UpOutlined aria-hidden="true" />
                          ) : (
                            <PlusOutlined aria-hidden="true" />
                          )
                        }
                        className={cx(
                          'inspect-config-drawer__route-create-trigger',
                          createRouteOpen && 'inspect-config-drawer__route-create-trigger--active',
                        )}
                        onClick={handleToggleCreateRoute}
                      >
                        {createRouteOpen ? '收起新建' : '新建路由'}
                      </Button>
                    )}
                  </div>

                  <Form.Item
                    name="routeId"
                    className="inspect-config-drawer__route-form-item"
                    rules={[{ required: true, message: '请选择归属路由' }]}
                  >
                    <Select
                      open={routeSelectOpen}
                      onOpenChange={setRouteSelectOpen}
                      showSearch={{
                        optionFilterProp: 'label',
                        searchValue: routeSearchValue,
                        onSearch: setRouteSearchValue,
                      }}
                      aria-labelledby={routeLabelId}
                      placeholder="请选择所属前端路由"
                      options={routeOptions}
                      onChange={handleRouteChange}
                      notFoundContent={
                        allowQuickCreateRoute ? (
                          <div className="inspect-config-drawer__not-found">
                            <span className="inspect-config-drawer__not-found-text">
                              {routeSearchValue.trim()
                                ? `未找到「${routeSearchValue.trim()}」`
                                : '暂无匹配前端路由'}
                            </span>
                            <Button
                              type="primary"
                              ghost
                              size="small"
                              autoInsertSpace={false}
                              className="inspect-config-drawer__not-found-btn"
                              icon={<PlusOutlined aria-hidden="true" />}
                              onMouseDown={(event) => event.preventDefault()}
                              onClick={openCreateRoutePanel}
                            >
                              立即新建路由
                            </Button>
                          </div>
                        ) : undefined
                      }
                    />
                  </Form.Item>

                  {createRouteOpen && allowQuickCreateRoute && (
                    <div
                      className="inspect-config-drawer__create-perm-card"
                      role="region"
                      aria-label="快速新建前端路由"
                    >
                      <div className="inspect-config-drawer__create-perm-head">
                        <span className="inspect-config-drawer__create-perm-title">
                          <PlusOutlined
                            aria-hidden="true"
                            className="inspect-config-drawer__create-perm-title-icon"
                          />
                          快速新建前端路由
                        </span>
                        <span className="inspect-config-drawer__create-perm-tip">
                          创建后自动选中
                        </span>
                      </div>

                      <div className="inspect-config-drawer__create-perm-inputs inspect-config-drawer__create-perm-inputs--single">
                        <div className="inspect-config-drawer__create-perm-row">
                          <span className="inspect-config-drawer__create-perm-field-label">
                            <span className="inspect-config-drawer__required-mark">*</span>路由路径
                          </span>
                          <Input
                            aria-label="新路由路径"
                            placeholder="如：/admin/user/list 或 /admin/appSystem/route/"
                            maxLength={255}
                            value={newRoutePath}
                            disabled={creatingRoute}
                            onChange={(event) => {
                              setNewRoutePath(event.target.value);
                              if (createRouteError) {
                                setCreateRouteError(null);
                              }
                            }}
                            onKeyDown={handleInlineRouteKeyDown}
                          />
                        </div>

                        {quickRouteSuggestion && (
                          <div className="inspect-config-drawer__route-suggestion">
                            <span className="inspect-config-drawer__route-suggestion-text">
                              疑似包含具体 ID，建议改写为通用规则：
                            </span>
                            <div className="inspect-config-drawer__route-suggestion-actions">
                              <Button
                                size="small"
                                autoInsertSpace={false}
                                className="inspect-config-drawer__route-suggestion-btn"
                                disabled={creatingRoute}
                                onClick={() => {
                                  setNewRoutePath(quickRouteSuggestion.prefixPath);
                                  if (createRouteError) {
                                    setCreateRouteError(null);
                                  }
                                }}
                              >
                                {`转为前缀 ${quickRouteSuggestion.prefixPath}`}
                              </Button>
                              <Button
                                size="small"
                                autoInsertSpace={false}
                                className="inspect-config-drawer__route-suggestion-btn"
                                disabled={creatingRoute}
                                onClick={() => {
                                  setNewRoutePath(quickRouteSuggestion.paramPath);
                                  if (createRouteError) {
                                    setCreateRouteError(null);
                                  }
                                }}
                              >
                                {`转为模板 ${quickRouteSuggestion.paramPath}`}
                              </Button>
                            </div>
                          </div>
                        )}

                        <div className="inspect-config-drawer__create-perm-row">
                          <span className="inspect-config-drawer__create-perm-field-label">
                            <span className="inspect-config-drawer__required-mark">*</span>路由名称
                          </span>
                          <Input
                            aria-label="新路由名称"
                            placeholder="如：应用路由管理"
                            maxLength={64}
                            value={newRouteName}
                            disabled={creatingRoute}
                            onChange={(event) => {
                              setNewRouteName(event.target.value);
                              if (createRouteError) {
                                setCreateRouteError(null);
                              }
                            }}
                            onKeyDown={handleInlineRouteKeyDown}
                          />
                        </div>
                      </div>

                      <div className="inspect-config-drawer__create-route-footer-tip">
                        默认登录后可见，建档后可在「本页路由」中配置访问权限
                      </div>

                      {createRouteError && (
                        <div className="inspect-config-drawer__create-perm-error" role="alert">
                          {createRouteError}
                        </div>
                      )}

                      <div className="inspect-config-drawer__create-perm-actions">
                        <Button
                          size="small"
                          autoInsertSpace={false}
                          className="inspect-config-drawer__inline-btn inspect-config-drawer__inline-btn--cancel"
                          disabled={creatingRoute}
                          onClick={handleCancelCreateRoute}
                        >
                          取消
                        </Button>
                        <Button
                          type="primary"
                          size="small"
                          autoInsertSpace={false}
                          icon={<CheckOutlined aria-hidden="true" />}
                          className="inspect-config-drawer__inline-btn inspect-config-drawer__inline-btn--confirm"
                          loading={creatingRoute}
                          onClick={() => void handleCreateRouteSubmit()}
                        >
                          创建并选中
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="inspect-config-drawer__field-grid inspect-config-drawer__field-grid--code-sort">
                <Form.Item
                  label="功能点编码"
                  name="code"
                  rules={[{ required: true, whitespace: true, message: '请输入功能点编码' }]}
                >
                  <Input placeholder="如：addUser、deleteUser" />
                </Form.Item>

                <Form.Item
                  label="排序号"
                  name="sortNo"
                  rules={[{ required: true, message: '请输入排序号' }]}
                >
                  <InputNumber
                    min={1}
                    style={{ width: '100%' }}
                    placeholder="排序号"
                    onChange={() => {
                      sortNoTouchedRef.current = true;
                    }}
                  />
                </Form.Item>
              </div>

              <Form.Item
                label="功能点名称"
                name="name"
                className="inspect-config-drawer__last-item"
                rules={[{ required: true, whitespace: true, message: '请输入功能点名称' }]}
              >
                <Input placeholder="请输入功能点名称" />
              </Form.Item>
            </div>

            <div className="inspect-config-drawer__section-card">
              <div className="inspect-config-drawer__section-title">访问控制</div>

              <Form.Item
                label="是否需要登录"
                name="requiresAuthentication"
                rules={[{ required: true, message: '请选择是否需要登录' }]}
              >
                <Radio.Group
                  optionType="button"
                  buttonStyle="solid"
                  className="inspect-config-drawer__auth-segment"
                  onChange={(e) => handleRequiresAuthChange(Boolean(e.target.value))}
                >
                  <Radio.Button value={true}>需要登录</Radio.Button>
                  <Radio.Button value={false}>公开显示</Radio.Button>
                </Radio.Group>
              </Form.Item>

              <div className="inspect-config-drawer__perm-field">
                <div className="inspect-config-drawer__perm-header">
                  <span id={permLabelId} className="inspect-config-drawer__perm-label">
                    访问权限
                    {!requiresAuth && (
                      <span className="inspect-config-drawer__perm-subtip">
                        （公开显示无需配置）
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
                        'inspect-config-drawer__perm-create-trigger',
                        createPermOpen && 'inspect-config-drawer__perm-create-trigger--active',
                      )}
                      onClick={handleToggleCreatePermission}
                    >
                      {createPermOpen ? '收起新建' : '新建权限'}
                    </Button>
                  )}
                </div>

                <Form.Item
                  name="permissionIds"
                  className="inspect-config-drawer__perm-form-item"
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
                    placeholder={requiresAuth ? '请选择访问权限（留空表示登录后即见）' : '公开显示无需配置权限'}
                    options={permissionSelectOptions}
                    disabled={!requiresAuth}
                    notFoundContent={
                      allowCreatePermission ? (
                        <div className="inspect-config-drawer__not-found">
                          <span className="inspect-config-drawer__not-found-text">
                            {permSearchValue.trim()
                              ? `未找到「${permSearchValue.trim()}」`
                              : '暂无匹配权限'}
                          </span>
                          <Button
                            type="primary"
                            ghost
                            size="small"
                            autoInsertSpace={false}
                            className="inspect-config-drawer__not-found-btn"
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
                    className="inspect-config-drawer__create-perm-card"
                    role="region"
                    aria-label="快速新建权限"
                  >
                    <div className="inspect-config-drawer__create-perm-head">
                      <span className="inspect-config-drawer__create-perm-title">
                        <PlusOutlined
                          aria-hidden="true"
                          className="inspect-config-drawer__create-perm-title-icon"
                        />
                        快速新建权限
                      </span>
                      <span className="inspect-config-drawer__create-perm-tip">
                        创建后自动加入并选中
                      </span>
                    </div>

                    <div className="inspect-config-drawer__create-perm-inputs">
                      <div className="inspect-config-drawer__create-perm-row">
                        <span className="inspect-config-drawer__create-perm-field-label">
                          <span className="inspect-config-drawer__required-mark">*</span>权限编码
                        </span>
                        <Input
                          aria-label="新权限编码"
                          placeholder="如：fpp:sysSetting:edit"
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

                      <div className="inspect-config-drawer__create-perm-row">
                        <span className="inspect-config-drawer__create-perm-field-label">
                          <span className="inspect-config-drawer__required-mark">*</span>权限名称
                        </span>
                        <Input
                          aria-label="新权限名称"
                          placeholder="如：编辑系统设置"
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
                      <div className="inspect-config-drawer__create-perm-error" role="alert">
                        {createPermError}
                      </div>
                    )}

                    <div className="inspect-config-drawer__create-perm-actions">
                      <Button
                        size="small"
                        autoInsertSpace={false}
                        className="inspect-config-drawer__inline-btn inspect-config-drawer__inline-btn--cancel"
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
                        className="inspect-config-drawer__inline-btn inspect-config-drawer__inline-btn--confirm"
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

          {existingRecord && (
            <div className="inspect-config-drawer__section-card inspect-config-drawer__roles-section">
              <div className="inspect-config-drawer__section-title">可访问角色预览</div>
              {existingRecord.requiresAuthentication === false ? (
                <div className="inspect-config-drawer__roles-hint">
                  当前功能点为公开显示，所有用户均可访问
                </div>
              ) : !existingRecord.permissionIds || existingRecord.permissionIds.length === 0 ? (
                <div className="inspect-config-drawer__roles-hint">
                  未绑定特定权限，所有已登录用户均可访问
                </div>
              ) : accessibleRolesLoading ? (
                <Spin size="small" />
              ) : accessibleRoles.length > 0 ? (
                <div className="inspect-config-drawer__roles-tags">
                  {accessibleRoles.map((role) => (
                    <Tag key={role.id} color="blue" className="inspect-config-drawer__role-tag">
                      {role.appSystemName ? `${role.name} (${role.appSystemName})` : role.name}
                    </Tag>
                  ))}
                </div>
              ) : (
                <div className="inspect-config-drawer__roles-hint">
                  暂无关联可访问角色
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </Drawer>
  );
};

export default InspectConfigDrawer;
