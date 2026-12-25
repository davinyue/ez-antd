import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Tooltip } from 'antd';
import {
  AimOutlined,
  BranchesOutlined,
  CloseOutlined,
  InteractionOutlined,
  ReloadOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons';
import type { FeaturePointInspectMode } from '../../FeaturePointInspect';
import type { RoleOptionItem, SysRouteItem } from '../types';
import RolePreviewPicker from './RolePreviewPicker';
import { useFloatingToolbarStyle } from './FloatingToolbar.styles';

/**
 * 悬浮工具条位置坐标
 */
interface ToolbarPosition {
  /** 距视口左侧距离（px） */
  x: number;
  /** 距视口顶部距离（px） */
  y: number;
}

/**
 * 拖拽状态缓存
 */
interface DragState {
  /** 指针按下时的水平坐标 */
  startX: number;
  /** 指针按下时的垂直坐标 */
  startY: number;
  /** 拖拽开始时元素左侧坐标 */
  originX: number;
  /** 拖拽开始时元素顶部坐标 */
  originY: number;
  /** 本次按下过程是否已超过拖拽位移阈值 */
  hasMoved: boolean;
}

/**
 * 悬浮功能点巡检工具条属性接口
 */
export interface FloatingToolbarProps {
  /** 是否处于展开巡检状态 */
  expanded: boolean;
  /** 是否为手机端视口（< 768px） */
  isMobile?: boolean;
  /** 是否为平板端视口（768px–991px） */
  isTablet?: boolean;
  /** 收起态按钮位置 localStorage 键名 */
  storageKey?: string;
  /** 当前交互模式 */
  mode: FeaturePointInspectMode;
  /** 当前选中的预览角色 ID（`'__self__'` 表示当前真实登录身份） */
  selectedRoleId: string;
  /** 可选角色列表 */
  roles: RoleOptionItem[];
  /** 是否正在加载目录 */
  catalogLoading: boolean;
  /** 是否正在远程搜索角色 */
  rolesSearching?: boolean;
  /** 是否正在加载角色权限 */
  rolePermissionsLoading: boolean;
  /** 当前页清单弹层是否打开 */
  auditOpen: boolean;
  /** 当前页面匹配到的前端路由配置 */
  matchedRoute?: SysRouteItem | null;
  /** 前端路由配置抽屉是否打开 */
  routeDrawerOpen?: boolean;
  /** 是否允许新建前端路由 */
  canCreateRoute?: boolean;
  /** 是否允许编辑前端路由 */
  canEditRoute?: boolean;
  /** 本页已同步功能点数量 */
  syncedCount: number;
  /** 本页待建档功能点数量 */
  unconfiguredCount: number;
  /** 展开并开启巡检回调 */
  onExpand: () => void;
  /** 收起并退出巡检回调 */
  onCollapse: () => void;
  /** 切换交互模式回调 */
  onModeChange: (mode: FeaturePointInspectMode) => void;
  /** 切换预览角色回调 */
  onRoleChange: (roleId: string) => void;
  /** 按关键词远程检索角色回调 */
  onSearchRoles: (keyword: string) => void;
  /** 切换本页清单弹窗回调 */
  onToggleAudit: () => void;
  /** 打开前端路由配置抽屉回调 */
  onOpenRouteDrawer?: () => void;
  /** 刷新目录回调 */
  onRefreshCatalog: () => void;
}

const VIEWPORT_PADDING = 8;
const TRIGGER_DRAG_THRESHOLD = 5;
const MOBILE_TAB_BAR_FALLBACK_HEIGHT = 66;
export const DEFAULT_TRIGGER_STORAGE_KEY = 'ez_react_antd_fp_inspector_trigger_pos';

/**
 * 读取持久化的收起态悬浮按钮坐标
 *
 * @param storageKey localStorage 存储键
 * @returns 已保存的坐标或 null
 */
function loadSavedTriggerPosition(storageKey: string): ToolbarPosition | null {
  if (typeof window === 'undefined' || !window.localStorage || !storageKey) {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<ToolbarPosition>;
    if (
      typeof parsed?.x === 'number'
      && Number.isFinite(parsed.x)
      && typeof parsed?.y === 'number'
      && Number.isFinite(parsed.y)
    ) {
      return { x: parsed.x, y: parsed.y };
    }
  } catch {
    // 忽略损坏缓存或无存储权限场景
  }
  return null;
}

/**
 * 持久化收起态悬浮按钮坐标
 *
 * @param storageKey localStorage 存储键
 * @param pos 待保存坐标
 */
function saveTriggerPosition(storageKey: string, pos: ToolbarPosition): void {
  if (typeof window === 'undefined' || !window.localStorage || !storageKey) {
    return;
  }
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(pos));
  } catch {
    // 忽略无痕模式或配额不足异常
  }
}

/**
 * 计算移动端底部导航栏需避让的安全高度
 *
 * @param isMobile 是否为手机端视口
 * @returns 底部安全预留高度（px）
 */
function getBottomSafeInset(isMobile: boolean): number {
  if (!isMobile || typeof document === 'undefined') {
    return VIEWPORT_PADDING;
  }
  const tabBar = document.querySelector('.app_mobile_tab_bar');
  const tabBarHeight = tabBar ? Math.round(tabBar.getBoundingClientRect().height) : 0;
  return (tabBarHeight > 0 ? tabBarHeight : MOBILE_TAB_BAR_FALLBACK_HEIGHT) + VIEWPORT_PADDING;
}

/**
 * 将悬浮元素坐标钳制在当前浏览器视口安全范围内
 *
 * @param x 目标左侧坐标
 * @param y 目标顶部坐标
 * @param width 元素当前宽度
 * @param height 元素当前高度
 * @param bottomInset 底部额外安全预留高度（px）
 * @returns 钳制后的坐标
 */
function clampPosition(
  x: number,
  y: number,
  width: number,
  height: number,
  bottomInset: number = VIEWPORT_PADDING,
): ToolbarPosition {
  if (typeof window === 'undefined') {
    return { x, y };
  }
  const maxX = Math.max(VIEWPORT_PADDING, window.innerWidth - width - VIEWPORT_PADDING);
  const maxY = Math.max(VIEWPORT_PADDING, window.innerHeight - height - bottomInset);
  return {
    x: Math.min(Math.max(VIEWPORT_PADDING, x), maxX),
    y: Math.min(Math.max(VIEWPORT_PADDING, y), maxY),
  };
}

/**
 * 精致 6 点拖拽手柄图标
 */
const GripDotsIcon: React.FC = () => (
  <svg
    width="10"
    height="16"
    viewBox="0 0 10 16"
    fill="currentColor"
    aria-hidden="true"
  >
    <circle cx="2.5" cy="3" r="1.25" />
    <circle cx="7.5" cy="3" r="1.25" />
    <circle cx="2.5" cy="8" r="1.25" />
    <circle cx="7.5" cy="8" r="1.25" />
    <circle cx="2.5" cy="13" r="1.25" />
    <circle cx="7.5" cy="13" r="1.25" />
  </svg>
);

/**
 * 功能点巡检悬浮控制工具条
 * 收起态位于右下角（手机端自动抬升避开底部导航栏），展开后提供模式切换、可搜索角色视角预览、本页清单与目录刷新
 *
 * @param props 工具条属性
 * @returns 悬浮工具条组件
 */
const FloatingToolbar: React.FC<FloatingToolbarProps> = ({
  expanded,
  isMobile = false,
  isTablet = false,
  storageKey = DEFAULT_TRIGGER_STORAGE_KEY,
  mode,
  selectedRoleId,
  roles,
  catalogLoading,
  rolesSearching = false,
  rolePermissionsLoading,
  auditOpen,
  matchedRoute = null,
  routeDrawerOpen = false,
  canCreateRoute,
  canEditRoute,
  syncedCount,
  unconfiguredCount,
  onExpand,
  onCollapse,
  onModeChange,
  onRoleChange,
  onSearchRoles,
  onToggleAudit,
  onOpenRouteDrawer,
  onRefreshCatalog,
}) => {
  const { hashId, cx } = useFloatingToolbarStyle();

  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const triggerWrapRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<DragState | null>(null);
  const triggerDragStateRef = useRef<DragState | null>(null);
  const triggerPosRef = useRef<ToolbarPosition | null>(null);
  const suppressTriggerClickRef = useRef(false);
  const storageKeyRef = useRef(storageKey);

  const [prevExpanded, setPrevExpanded] = useState(expanded);
  const [prevIsMobile, setPrevIsMobile] = useState(isMobile);
  const [prevStorageKey, setPrevStorageKey] = useState(storageKey);
  const [position, setPosition] = useState<ToolbarPosition | null>(null);
  const [dragging, setDragging] = useState(false);
  const [triggerPosition, setTriggerPosition] = useState<ToolbarPosition | null>(() =>
    loadSavedTriggerPosition(storageKey),
  );
  const [triggerDragging, setTriggerDragging] = useState(false);
  const [triggerTracking, setTriggerTracking] = useState(false);

  if (prevStorageKey !== storageKey) {
    setPrevStorageKey(storageKey);
    setTriggerPosition(loadSavedTriggerPosition(storageKey));
  }

  if (prevExpanded !== expanded) {
    setPrevExpanded(expanded);
    if (!expanded) {
      setPosition(null);
      setDragging(false);
    } else {
      setTriggerDragging(false);
      setTriggerTracking(false);
    }
  }

  if (prevIsMobile !== isMobile) {
    setPrevIsMobile(isMobile);
    if (isMobile) {
      setPosition(null);
      setDragging(false);
    }
  }

  useEffect(() => {
    storageKeyRef.current = storageKey;
  }, [storageKey]);

  useEffect(() => {
    triggerPosRef.current = triggerPosition;
  }, [triggerPosition]);

  useEffect(() => {
    if (!expanded) {
      dragStateRef.current = null;
    } else {
      triggerDragStateRef.current = null;
    }
  }, [expanded]);

  // 挂载、切换视口模式或窗口缩放时，自动将收起态悬浮按钮钳制回当前视口安全区
  useEffect(() => {
    if (typeof window === 'undefined' || expanded) {
      return undefined;
    }

    const clampTriggerIntoViewport = () => {
      setTriggerPosition((prev) => {
        if (!prev || !triggerWrapRef.current) {
          return prev;
        }
        const rect = triggerWrapRef.current.getBoundingClientRect();
        const clamped = clampPosition(
          prev.x,
          prev.y,
          rect.width,
          rect.height,
          getBottomSafeInset(isMobile),
        );
        if (clamped.x === prev.x && clamped.y === prev.y) {
          return prev;
        }
        return clamped;
      });
    };

    const rafId = window.requestAnimationFrame(clampTriggerIntoViewport);
    window.addEventListener('resize', clampTriggerIntoViewport);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', clampTriggerIntoViewport);
    };
  }, [expanded, isMobile]);

  useEffect(() => {
    if (!triggerTracking || typeof window === 'undefined') {
      return undefined;
    }

    const handleTriggerPointerMove = (event: PointerEvent) => {
      const dragState = triggerDragStateRef.current;
      const el = triggerWrapRef.current;
      if (!dragState || !el) {
        return;
      }
      const deltaX = event.clientX - dragState.startX;
      const deltaY = event.clientY - dragState.startY;
      if (!dragState.hasMoved && Math.hypot(deltaX, deltaY) < TRIGGER_DRAG_THRESHOLD) {
        return;
      }
      if (!dragState.hasMoved) {
        dragState.hasMoved = true;
        setTriggerDragging(true);
      }
      const rect = el.getBoundingClientRect();
      const nextPos = clampPosition(
        dragState.originX + deltaX,
        dragState.originY + deltaY,
        rect.width,
        rect.height,
        getBottomSafeInset(isMobile),
      );
      triggerPosRef.current = nextPos;
      setTriggerPosition(nextPos);
    };

    const handleTriggerPointerUp = () => {
      const dragState = triggerDragStateRef.current;
      triggerDragStateRef.current = null;
      setTriggerTracking(false);
      setTriggerDragging(false);

      if (dragState?.hasMoved) {
        suppressTriggerClickRef.current = true;
        if (triggerPosRef.current) {
          saveTriggerPosition(storageKeyRef.current, triggerPosRef.current);
        }
        window.setTimeout(() => {
          suppressTriggerClickRef.current = false;
        }, 120);
      }
    };

    window.addEventListener('pointermove', handleTriggerPointerMove);
    window.addEventListener('pointerup', handleTriggerPointerUp);
    window.addEventListener('pointercancel', handleTriggerPointerUp);

    return () => {
      window.removeEventListener('pointermove', handleTriggerPointerMove);
      window.removeEventListener('pointerup', handleTriggerPointerUp);
      window.removeEventListener('pointercancel', handleTriggerPointerUp);
    };
  }, [isMobile, triggerTracking]);

  useEffect(() => {
    if (typeof window === 'undefined' || !expanded) {
      return undefined;
    }

    const handleResize = () => {
      setPosition((prev) => {
        if (!prev || !toolbarRef.current) {
          return prev;
        }
        const rect = toolbarRef.current.getBoundingClientRect();
        return clampPosition(prev.x, prev.y, rect.width, rect.height);
      });
    };

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, [expanded]);

  useEffect(() => {
    if (!dragging || typeof window === 'undefined') {
      return undefined;
    }

    const handlePointerMove = (event: PointerEvent) => {
      const dragState = dragStateRef.current;
      const el = toolbarRef.current;
      if (!dragState || !el) {
        return;
      }
      const deltaX = event.clientX - dragState.startX;
      const deltaY = event.clientY - dragState.startY;
      const rect = el.getBoundingClientRect();
      setPosition(
        clampPosition(
          dragState.originX + deltaX,
          dragState.originY + deltaY,
          rect.width,
          rect.height,
        ),
      );
    };

    const handlePointerUp = () => {
      dragStateRef.current = null;
      setDragging(false);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [dragging]);

  /**
   * 处理拖拽手柄指针按下事件，初始化工具条自由拖拽状态（桌面端与平板端支持鼠标与触控拖拽）
   *
   * @param event 指针按下事件
   */
  const handleDragPointerDown = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      if (isMobile || event.button !== 0 || !toolbarRef.current) {
        return;
      }
      event.preventDefault();
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // 部分浏览器或虚拟事件不支持 pointer capture 时静默降级到 window 监听
      }
      const rect = toolbarRef.current.getBoundingClientRect();
      dragStateRef.current = {
        startX: event.clientX,
        startY: event.clientY,
        originX: rect.left,
        originY: rect.top,
        hasMoved: true,
      };
      setPosition({ x: rect.left, y: rect.top });
      setDragging(true);
    },
    [isMobile],
  );

  /**
   * 处理收起态悬浮按钮按下事件，支持鼠标与触控自由拖动，超过阈值才触发拖动以避免误触
   *
   * @param event 指针按下事件
   */
  const handleTriggerPointerDown = useCallback((event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0 || !triggerWrapRef.current) {
      return;
    }
    const rect = triggerWrapRef.current.getBoundingClientRect();
    triggerDragStateRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      originX: rect.left,
      originY: rect.top,
      hasMoved: false,
    };
    setTriggerTracking(true);
  }, []);

  /**
   * 处理收起态悬浮按钮点击事件，若刚结束拖动则跳过当次展开
   */
  const handleTriggerClick = useCallback(() => {
    if (suppressTriggerClickRef.current) {
      suppressTriggerClickRef.current = false;
      return;
    }
    onExpand();
  }, [onExpand]);

  const viewportModifier = isMobile
    ? 'floating-toolbar--mobile'
    : isTablet
      ? 'floating-toolbar--tablet'
      : undefined;

  if (!expanded) {
    const collapsedStyle: React.CSSProperties | undefined = triggerPosition
      ? {
          left: `${triggerPosition.x}px`,
          top: `${triggerPosition.y}px`,
          right: 'auto',
          bottom: 'auto',
        }
      : undefined;

    return (
      <div
        ref={triggerWrapRef}
        className={cx(
          hashId,
          'floating-toolbar',
          'floating-toolbar--collapsed',
          viewportModifier,
          triggerDragging && 'floating-toolbar--dragging',
        )}
        style={collapsedStyle}
      >
        <button
          type="button"
          className={cx(
            'floating-toolbar__trigger',
            triggerDragging && 'floating-toolbar__trigger--dragging',
          )}
          aria-label="权限标注"
          title="点击开启权限标注，按住可拖动位置"
          onPointerDown={handleTriggerPointerDown}
          onClick={handleTriggerClick}
        >
          <span className="floating-toolbar__trigger-badge" aria-hidden="true">
            <AimOutlined className="floating-toolbar__trigger-icon" />
          </span>
          <span>权限标注</span>
        </button>
      </div>
    );
  }

  const expandedStyle: React.CSSProperties | undefined =
    !isMobile && position
      ? {
          left: `${position.x}px`,
          top: `${position.y}px`,
          bottom: 'auto',
          transform: 'none',
        }
      : undefined;

  const modeSwitcher = (
    <div className="floating-toolbar__mode-group" role="radiogroup" aria-label="权限标注模式">
      <button
        type="button"
        role="radio"
        aria-checked={mode === 'inspect'}
        className={cx(
          'floating-toolbar__mode-btn',
          mode === 'inspect' && 'floating-toolbar__mode-btn--active',
        )}
        onClick={() => onModeChange('inspect')}
      >
        <AimOutlined aria-hidden="true" />
        <span>{isMobile ? '圈选' : '圈选模式'}</span>
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={mode === 'interact'}
        className={cx(
          'floating-toolbar__mode-btn',
          mode === 'interact' && 'floating-toolbar__mode-btn--active',
        )}
        onClick={() => onModeChange('interact')}
      >
        <InteractionOutlined aria-hidden="true" />
        <span>{isMobile ? '交互' : '交互模式'}</span>
      </button>
    </div>
  );

  const auditButton = (
    <button
      type="button"
      className={cx(
        'floating-toolbar__audit-btn',
        auditOpen && 'floating-toolbar__audit-btn--active',
      )}
      aria-pressed={auditOpen}
      onClick={onToggleAudit}
    >
      <UnorderedListOutlined aria-hidden="true" />
      <span>{isMobile ? '清单' : '本页清单'}</span>
      <span className="floating-toolbar__count-pill">{syncedCount}</span>
      {unconfiguredCount > 0 && (
        <span
          className="floating-toolbar__pending-pill"
          title={`${unconfiguredCount} 个待建档功能点`}
        >
          +{unconfiguredCount}
        </span>
      )}
    </button>
  );

  const routeTooltipTitle = matchedRoute
    ? canEditRoute === false
      ? '查看当前页前端路由'
      : canEditRoute === true
        ? '编辑当前页前端路由'
        : '查看或配置当前页前端路由'
    : canCreateRoute === true
      ? '当前页路由未建档，点击新建'
      : canCreateRoute === false
        ? '当前页路由未建档，点击查看'
        : '当前页路由未建档，点击查看或新建';

  const routeBtnNode = onOpenRouteDrawer ? (
    <button
      type="button"
      className={cx(
        'floating-toolbar__route-btn',
        routeDrawerOpen && 'floating-toolbar__route-btn--active',
      )}
      aria-pressed={routeDrawerOpen}
      onClick={onOpenRouteDrawer}
    >
      <BranchesOutlined aria-hidden="true" />
      <span>{isMobile ? '路由' : '本页路由'}</span>
      <span
        className={cx(
          'floating-toolbar__route-dot',
          matchedRoute
            ? 'floating-toolbar__route-dot--synced'
            : 'floating-toolbar__route-dot--draft',
        )}
        aria-hidden="true"
      />
    </button>
  ) : null;

  const routeButton = routeBtnNode
    ? isMobile
      ? routeBtnNode
      : <Tooltip title={routeTooltipTitle}>{routeBtnNode}</Tooltip>
    : null;

  const rolePicker = (
    <RolePreviewPicker
      selectedRoleId={selectedRoleId}
      roles={roles}
      loading={rolePermissionsLoading}
      searching={rolesSearching}
      isMobile={isMobile}
      onChange={onRoleChange}
      onSearchRoles={onSearchRoles}
    />
  );

  if (isMobile) {
    return (
      <div
        ref={toolbarRef}
        className={cx(hashId, 'floating-toolbar', 'floating-toolbar--expanded', viewportModifier)}
      >
        <div className="floating-toolbar__mobile-row floating-toolbar__mobile-row--top">
          {modeSwitcher}
          <div className="floating-toolbar__actions">
            <button
              type="button"
              className="floating-toolbar__icon-btn"
              aria-label="刷新目录"
              disabled={catalogLoading}
              onClick={onRefreshCatalog}
            >
              <ReloadOutlined aria-hidden="true" spin={catalogLoading} />
            </button>
            <button
              type="button"
              className="floating-toolbar__icon-btn floating-toolbar__icon-btn--close"
              aria-label="收起权限标注"
              onClick={onCollapse}
            >
              <CloseOutlined aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="floating-toolbar__mobile-row floating-toolbar__mobile-row--actions">
          {routeButton}
          {auditButton}
        </div>

        <div className="floating-toolbar__mobile-row floating-toolbar__mobile-row--role">
          <span className="floating-toolbar__label">视角</span>
          {rolePicker}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={toolbarRef}
      className={cx(
        hashId,
        'floating-toolbar',
        'floating-toolbar--expanded',
        viewportModifier,
        dragging && 'floating-toolbar--dragging',
      )}
      style={expandedStyle}
    >
      <button
        type="button"
        className="floating-toolbar__grip"
        aria-label="拖拽移动工具条"
        title="拖拽移动工具条"
        onPointerDown={handleDragPointerDown}
      >
        <GripDotsIcon />
      </button>

      {modeSwitcher}

      <div className="floating-toolbar__divider" />

      <div className="floating-toolbar__section">
        <span className="floating-toolbar__label">视角</span>
        {rolePicker}
      </div>

      <div className="floating-toolbar__divider" />

      <div className="floating-toolbar__actions">
        {auditButton}
        {routeButton}

        <Tooltip title="刷新目录">
          <button
            type="button"
            className="floating-toolbar__icon-btn"
            aria-label="刷新目录"
            disabled={catalogLoading}
            onClick={onRefreshCatalog}
          >
            <ReloadOutlined aria-hidden="true" spin={catalogLoading} />
          </button>
        </Tooltip>

        <Tooltip title="退出权限标注">
          <button
            type="button"
            className="floating-toolbar__icon-btn floating-toolbar__icon-btn--close"
            aria-label="收起权限标注"
            onClick={onCollapse}
          >
            <CloseOutlined aria-hidden="true" />
          </button>
        </Tooltip>
      </div>
    </div>
  );
};

export default FloatingToolbar;
