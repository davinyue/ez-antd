import React, { useMemo } from 'react';
import { Alert, Button, Empty, Tag } from 'antd';
import {
  AimOutlined,
  BranchesOutlined,
  CloseOutlined,
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import type { FeaturePointInspectItemSnapshot } from '../../FeaturePointInspect';
import type { SysFeaturePointItem, SysRouteItem } from '../types';
import { useRouteAuditPopoverStyle } from './RouteAuditPopover.styles';

/**
 * 已同步功能点审计条目
 */
interface SyncedAuditEntry {
  /** 运行时页面快照项 */
  snapshotItem: FeaturePointInspectItemSnapshot;
  /** 数据库已建档功能点记录 */
  record: SysFeaturePointItem;
}

/**
 * 本页功能点审计清单弹层属性接口
 */
export interface RouteAuditPopoverProps {
  /** 是否显示弹层 */
  open: boolean;
  /** 右侧配置抽屉是否同时展开（用于桌面端自动避让定位） */
  drawerOpen?: boolean;
  /** 是否为手机端视口（< 768px） */
  isMobile?: boolean;
  /** 是否为平板端视口（768px–991px） */
  isTablet?: boolean;
  /** 当前标准化页面路径 */
  pathname: string;
  /** 匹配到的系统前端路由 */
  matchedRoute: SysRouteItem | null;
  /** 当前页面运行时采集到的功能点快照列表 */
  snapshotItems: FeaturePointInspectItemSnapshot[];
  /** 全系统功能点配置列表 */
  featurePoints: SysFeaturePointItem[];
  /** 当前是否允许编辑功能点 */
  canEdit: boolean;
  /** 当前是否允许删除功能点 */
  canDelete: boolean;
  /** 当前是否允许编辑前端路由 */
  canEditRoute?: boolean;
  /** 当前是否允许新建前端路由 */
  canCreateRoute?: boolean;
  /** 正在删除状态 */
  deleting: boolean;
  /** 关闭弹层回调 */
  onClose: () => void;
  /** 打开前端路由配置抽屉回调 */
  onOpenRouteDrawer?: () => void;
  /** 定位并配置页面内已检测到的功能点回调 */
  onLocateAndConfigure: (code: string, componentHint?: string) => void;
  /** 编辑本路由下未挂载的已建档功能点回调 */
  onEditUnmounted: (record: SysFeaturePointItem) => void;
  /** 删除本路由下未挂载的已建档功能点回调 */
  onDeleteUnmounted: (record: SysFeaturePointItem) => void;
}

/**
 * 渲染采集来源标签（组件挂载 / 命令式调用）
 *
 * @param sources 采集来源列表
 * @returns 来源标签节点列表
 */
function renderSourceTags(sources: Array<'component' | 'imperative'>): React.ReactNode {
  return sources.map((source) => (
    <Tag key={source} className="route-audit-popover__source-tag">
      {source === 'component' ? '组件' : '命令式'}
    </Tag>
  ));
}

/**
 * 本页功能点审计清单浮层
 * 将当前页面运行时探针快照与后端配置目录对齐，展示「待建档」「已同步」「本路由未挂载」三类条目
 *
 * @param props 弹层属性
 * @returns 审计清单浮层组件
 */
const RouteAuditPopover: React.FC<RouteAuditPopoverProps> = ({
  open,
  drawerOpen = false,
  isMobile = false,
  isTablet = false,
  pathname,
  matchedRoute,
  snapshotItems,
  featurePoints,
  canEdit,
  canDelete,
  canEditRoute = false,
  canCreateRoute = false,
  deleting,
  onClose,
  onOpenRouteDrawer,
  onLocateAndConfigure,
  onEditUnmounted,
  onDeleteUnmounted,
}) => {
  const { hashId, cx } = useRouteAuditPopoverStyle();

  const { unconfiguredItems, syncedEntries, unmountedRecords } = useMemo(() => {
    const fpByCode = new Map<string, SysFeaturePointItem>();
    for (const fp of featurePoints) {
      if (!fp.code) {
        continue;
      }
      const existing = fpByCode.get(fp.code);
      if (!existing || (matchedRoute && fp.routeId === matchedRoute.id)) {
        fpByCode.set(fp.code, fp);
      }
    }

    const nextUnconfigured: FeaturePointInspectItemSnapshot[] = [];
    const nextSynced: SyncedAuditEntry[] = [];
    const detectedCodeSet = new Set<string>();

    for (const item of snapshotItems) {
      detectedCodeSet.add(item.code);
      const record = fpByCode.get(item.code);
      if (record) {
        nextSynced.push({ snapshotItem: item, record });
      } else {
        nextUnconfigured.push(item);
      }
    }

    const nextUnmounted = matchedRoute
      ? featurePoints.filter(
          (fp) => fp.routeId === matchedRoute.id && !detectedCodeSet.has(fp.code),
        )
      : [];

    return {
      unconfiguredItems: nextUnconfigured,
      syncedEntries: nextSynced,
      unmountedRecords: nextUnmounted,
    };
  }, [featurePoints, matchedRoute, snapshotItems]);

  if (!open) {
    return null;
  }

  const isEmpty =
    unconfiguredItems.length === 0
    && syncedEntries.length === 0
    && unmountedRecords.length === 0;

  const popoverClassName = cx(
    hashId,
    'route-audit-popover',
    isMobile ? 'route-audit-popover--mobile' : isTablet ? 'route-audit-popover--tablet' : undefined,
    !isMobile && !isTablet && drawerOpen ? 'route-audit-popover--with-drawer' : undefined,
  );

  return (
    <>
      {isMobile && (
        <div
          className={cx(hashId, 'route-audit-popover__backdrop')}
          aria-hidden="true"
          onClick={onClose}
        />
      )}
      <div
        className={popoverClassName}
        role="dialog"
        aria-label="本页功能点清单"
      >
        {isMobile && (
          <div className="route-audit-popover__grabber" aria-hidden="true">
            <span className="route-audit-popover__grabber-bar" />
          </div>
        )}
        <div className="route-audit-popover__header">
          <div className="route-audit-popover__title-group">
            <div className="route-audit-popover__title">本页功能点清单</div>
            <div className="route-audit-popover__pathname" title={pathname}>
              当前路径：{pathname}
            </div>
          </div>
          <Button
            size="small"
            type="text"
            autoInsertSpace={false}
            icon={<CloseOutlined aria-hidden="true" />}
            aria-label="关闭本页清单"
            onClick={onClose}
          />
        </div>

        <div className="route-audit-popover__route-bar">
          {matchedRoute ? (
            <div className="route-audit-popover__matched-route-row">
              <div className="route-audit-popover__matched-route">
                <Tag color="processing">匹配路由</Tag>
                <span className="route-audit-popover__route-name">{matchedRoute.name}</span>
                <span className="route-audit-popover__route-path" title={matchedRoute.path}>
                  ({matchedRoute.path})
                </span>
              </div>
              {onOpenRouteDrawer && (
                <Button
                  size="small"
                  autoInsertSpace={false}
                  icon={<BranchesOutlined aria-hidden="true" />}
                  onClick={onOpenRouteDrawer}
                >
                  {canEditRoute ? '配置路由' : '查看路由'}
                </Button>
              )}
            </div>
          ) : (
            <div className="route-audit-popover__unmatched-route-row">
              <Alert
                type="warning"
                showIcon
                className="route-audit-popover__unmatched-alert"
                title="未匹配到前端路由配置，建档时请手动选择归属路由"
              />
              {canCreateRoute && onOpenRouteDrawer && (
                <Button
                  size="small"
                  type="primary"
                  ghost
                  autoInsertSpace={false}
                  icon={<PlusOutlined aria-hidden="true" />}
                  onClick={onOpenRouteDrawer}
                >
                  新建路由
                </Button>
              )}
            </div>
          )}
        </div>

        <div className="route-audit-popover__body">
          {isEmpty ? (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="当前页面暂未检测到功能点"
            />
          ) : (
            <>
              {unconfiguredItems.length > 0 && (
                <div className="route-audit-popover__section">
                  <div className="route-audit-popover__section-header">
                    <span>待建档 ({unconfiguredItems.length})</span>
                  </div>
                  <div className="route-audit-popover__list">
                    {unconfiguredItems.map((item) => (
                      <div
                        key={item.code}
                        className="route-audit-popover__item route-audit-popover__item--unconfigured"
                      >
                        <div className="route-audit-popover__item-main">
                          <div className="route-audit-popover__item-tags">
                            <Tag color="warning">待建档</Tag>
                            {renderSourceTags(item.sources)}
                          </div>
                          <div className="route-audit-popover__item-code">{item.code}</div>
                          {item.componentHints.length > 0 && (
                            <div className="route-audit-popover__item-meta">
                              来源组件：{item.componentHints.join('、')}
                            </div>
                          )}
                        </div>
                        <Button
                          size="small"
                          type="primary"
                          ghost
                          autoInsertSpace={false}
                          icon={<AimOutlined aria-hidden="true" />}
                          onClick={() => onLocateAndConfigure(item.code, item.componentHints[0])}
                        >
                          定位并建档
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {syncedEntries.length > 0 && (
                <div className="route-audit-popover__section">
                  <div className="route-audit-popover__section-header">
                    <span>已同步 ({syncedEntries.length})</span>
                  </div>
                  <div className="route-audit-popover__list">
                    {syncedEntries.map(({ snapshotItem, record }) => (
                      <div
                        key={`${record.id}-${snapshotItem.code}`}
                        className="route-audit-popover__item route-audit-popover__item--synced"
                      >
                        <div className="route-audit-popover__item-main">
                          <div className="route-audit-popover__item-tags">
                            <Tag color="success">已同步</Tag>
                            {renderSourceTags(snapshotItem.sources)}
                            {!snapshotItem.evaluation.allowed && (
                              <Tag>当前视角隐藏</Tag>
                            )}
                          </div>
                          <div className="route-audit-popover__item-name">{record.name}</div>
                          <div className="route-audit-popover__item-code">{snapshotItem.code}</div>
                        </div>
                        <Button
                          size="small"
                          autoInsertSpace={false}
                          icon={<AimOutlined aria-hidden="true" />}
                          onClick={() =>
                            onLocateAndConfigure(
                              snapshotItem.code,
                              snapshotItem.componentHints[0],
                            )
                          }
                        >
                          定位/配置
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {unmountedRecords.length > 0 && (
                <div className="route-audit-popover__section">
                  <div className="route-audit-popover__section-header">
                    <span>本路由未挂载 ({unmountedRecords.length})</span>
                  </div>
                  <div className="route-audit-popover__list">
                    {unmountedRecords.map((record) => (
                      <div
                        key={record.id}
                        className="route-audit-popover__item route-audit-popover__item--unmounted"
                      >
                        <div className="route-audit-popover__item-main">
                          <div className="route-audit-popover__item-tags">
                            <Tag>未挂载</Tag>
                          </div>
                          <div className="route-audit-popover__item-name">{record.name}</div>
                          <div className="route-audit-popover__item-code">{record.code}</div>
                        </div>
                        <div className="route-audit-popover__item-actions">
                          <Button
                            size="small"
                            autoInsertSpace={false}
                            icon={<EditOutlined aria-hidden="true" />}
                            disabled={!canEdit}
                            onClick={() => onEditUnmounted(record)}
                          >
                            编辑
                          </Button>
                          {canDelete && (
                            <Button
                              size="small"
                              danger
                              autoInsertSpace={false}
                              icon={<DeleteOutlined aria-hidden="true" />}
                              loading={deleting}
                              onClick={() => onDeleteUnmounted(record)}
                            >
                              删除
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
};

export default RouteAuditPopover;
