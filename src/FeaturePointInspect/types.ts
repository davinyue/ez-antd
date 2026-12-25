import type { FeaturePointPermissionMap } from '../ConfigProvider/types';
import type { AccessEvaluationResult } from '../ConfigProvider/utils';
import type {
  EZ_FP_INSPECT_HOST_MESSAGE_TYPE,
  EZ_FP_INSPECT_PROBE_MESSAGE_TYPE,
} from './protocol';

/**
 * 功能点巡检交互模式
 * - inspect: 巡检模式，拦截带有 data-ez-fp-code 的元素点击并上报选中事件
 * - interact: 交互模式，保持高亮展示但不拦截业务点击
 */
export type FeaturePointInspectMode = 'inspect' | 'interact';

/**
 * 功能点在巡检高亮态下的视觉状态
 * - synced: 已配置规则且当前允许访问
 * - unconfigured: 未配置功能点权限规则
 * - denied: 已配置但当前无权访问（巡检态保留占位展示）
 */
export type FeaturePointInspectVisualState = 'synced' | 'unconfigured' | 'denied';

/**
 * 角色预览状态（仅在巡检上下文内存中覆写，不修改宿主或业务真实会话）
 */
export interface FeaturePointRolePreview {
  /** 预览登录态 */
  authenticated: boolean;
  /** 预览权限编码列表 */
  permissions: string[];
  /** 预览角色名称（可选） */
  roleName?: string;
}

/**
 * ConfigProvider 中功能点巡检探针配置项
 */
export interface FeaturePointInspectConfig {
  /** 是否启用巡检探针（默认 true） */
  enabled?: boolean;
  /** 允许通信的宿主页面 Origin 白名单（默认仅允许严格同源） */
  allowedOrigins?: string[];
  /** 自定义 postMessage 通信通道标识 */
  channel?: string;
}

/**
 * 单条功能点快照信息
 */
export interface FeaturePointInspectItemSnapshot {
  /** 功能点编码 */
  code: string;
  /** 采集来源（组件挂载 / 命令式调用） */
  sources: Array<'component' | 'imperative'>;
  /** 当前挂载的组件实例数 */
  mountCount: number;
  /** 组件来源提示信息列表 */
  componentHints: string[];
  /** 当前上下文下的统一鉴权评估结果 */
  evaluation: AccessEvaluationResult;
  /** 未叠加角色预览与临时覆写时的真实鉴权结果 */
  actualAllowed: boolean;
}

/**
 * 页面级功能点巡检快照
 */
export interface FeaturePointInspectSnapshot {
  /** 标准化后的当前路径 */
  pathname: string;
  /** 完整路径（含 search 与 hash） */
  fullPath: string;
  /** 页面标题 */
  title?: string;
  /** 当前页面收集到的全部功能点快照项 */
  items: FeaturePointInspectItemSnapshot[];
  /** 快照生成时间戳 */
  timestamp: number;
}

/**
 * 元素视口矩形信息
 */
export interface FeaturePointInspectRect {
  /** 距视口顶部距离（px） */
  top: number;
  /** 距视口左侧距离（px） */
  left: number;
  /** 元素宽度（px） */
  width: number;
  /** 元素高度（px） */
  height: number;
}

/**
 * 巡检点击选中功能点后上报的载荷
 */
export interface FeaturePointInspectSelectPayload {
  /** 被选中的功能点编码 */
  code: string;
  /** 当前标准化路径 */
  pathname: string;
  /** 组件来源提示 */
  componentHint?: string;
  /** 目标元素的可读文案提示（来自 aria-label / title / 文本内容，便于自动预填名称） */
  labelHint?: string;
  /** 目标 DOM 元素在视口中的矩形位置 */
  rect?: FeaturePointInspectRect;
  /** 当前上下文下的统一鉴权评估结果 */
  evaluation: AccessEvaluationResult;
  /** 未叠加角色预览与临时覆写时的真实鉴权结果 */
  actualAllowed: boolean;
}

/**
 * 宿主向子应用探针发送的控制消息联合类型
 */
export type FeaturePointInspectHostMessage =
  | {
      /** 固定消息类型 */
      type: typeof EZ_FP_INSPECT_HOST_MESSAGE_TYPE;
      /** 通信通道标识 */
      channel: string;
      /** 进入巡检模式 */
      action: 'enter';
      /** 初始交互模式 */
      mode?: FeaturePointInspectMode;
      /** 初始角色预览配置 */
      rolePreview?: FeaturePointRolePreview | null;
      /** 初始权限覆写映射 */
      permissionOverrides?: FeaturePointPermissionMap;
    }
  | {
      /** 固定消息类型 */
      type: typeof EZ_FP_INSPECT_HOST_MESSAGE_TYPE;
      /** 通信通道标识 */
      channel: string;
      /** 退出巡检模式 */
      action: 'exit';
    }
  | {
      /** 固定消息类型 */
      type: typeof EZ_FP_INSPECT_HOST_MESSAGE_TYPE;
      /** 通信通道标识 */
      channel: string;
      /** 切换交互模式 */
      action: 'set-mode';
      /** 目标模式 */
      mode: FeaturePointInspectMode;
    }
  | {
      /** 固定消息类型 */
      type: typeof EZ_FP_INSPECT_HOST_MESSAGE_TYPE;
      /** 通信通道标识 */
      channel: string;
      /** 设置或清除角色预览 */
      action: 'set-role-preview';
      /** 角色预览配置 */
      rolePreview: FeaturePointRolePreview | null;
    }
  | {
      /** 固定消息类型 */
      type: typeof EZ_FP_INSPECT_HOST_MESSAGE_TYPE;
      /** 通信通道标识 */
      channel: string;
      /** 高亮并可选滚动定位到指定功能点 */
      action: 'highlight';
      /** 目标功能点编码（null 表示清除高亮） */
      code: string | null;
      /** 是否自动滚动至可视区 */
      scrollIntoView?: boolean;
    }
  | {
      /** 固定消息类型 */
      type: typeof EZ_FP_INSPECT_HOST_MESSAGE_TYPE;
      /** 通信通道标识 */
      channel: string;
      /** 同步功能点权限配置覆写 */
      action: 'sync-permissions';
      /** 功能点权限覆写映射表 */
      permissionOverrides: FeaturePointPermissionMap;
    }
  | {
      /** 固定消息类型 */
      type: typeof EZ_FP_INSPECT_HOST_MESSAGE_TYPE;
      /** 通信通道标识 */
      channel: string;
      /** 主动请求探针回传最新快照 */
      action: 'request-snapshot';
    };

/**
 * 子应用探针向宿主上报的事件消息联合类型
 */
export type FeaturePointInspectProbeMessage =
  | {
      /** 固定消息类型 */
      type: typeof EZ_FP_INSPECT_PROBE_MESSAGE_TYPE;
      /** 通信通道标识 */
      channel: string;
      /** 探针就绪握手事件 */
      event: 'ready';
      /** 当前标准化路径 */
      pathname: string;
    }
  | {
      /** 固定消息类型 */
      type: typeof EZ_FP_INSPECT_PROBE_MESSAGE_TYPE;
      /** 通信通道标识 */
      channel: string;
      /** 快照上报事件 */
      event: 'snapshot';
      /** 页面功能点快照 */
      snapshot: FeaturePointInspectSnapshot;
    }
  | {
      /** 固定消息类型 */
      type: typeof EZ_FP_INSPECT_PROBE_MESSAGE_TYPE;
      /** 通信通道标识 */
      channel: string;
      /** 页面点击选中功能点事件 */
      event: 'select';
      /** 选中载荷 */
      payload: FeaturePointInspectSelectPayload;
    };

/**
 * 探针运行时上下文值（供 FeaturePoint、SearchBar、TableActions 及单应用内嵌工具条消费）
 */
export interface FeaturePointInspectContextValue {
  /** 是否启用巡检探针 */
  enabled: boolean;
  /** 是否已与外层门户宿主（postMessage）建立巡检控制连接 */
  hostConnected: boolean;
  /** 当前是否处于巡检激活态 */
  active: boolean;
  /** 当前交互模式 */
  mode: FeaturePointInspectMode;
  /** 当前选中的功能点编码 */
  selectedCode: string | null;
  /** 当前角色预览配置 */
  rolePreview: FeaturePointRolePreview | null;
  /** 巡检激活态下的当前页面最新快照 */
  snapshot: FeaturePointInspectSnapshot | null;
  /** 巡检激活态下最近一次点击选中载荷 */
  lastSelection: FeaturePointInspectSelectPayload | null;
  /** 注册组件实例级功能点，返回注销回调 */
  registerComponent: (
    instanceId: string,
    code: string,
    componentHint?: string,
  ) => () => void;
  /** 手动设置选中功能点编码 */
  selectCode: (code: string | null) => void;
  /** 本地开启巡检模式（供单应用悬浮工具条直接驱动，与宿主 enter 消息语义一致） */
  enterInspect: (options?: {
    mode?: FeaturePointInspectMode;
    rolePreview?: FeaturePointRolePreview | null;
    permissionOverrides?: FeaturePointPermissionMap;
  }) => void;
  /** 本地退出巡检模式并复位临时状态 */
  exitInspect: () => void;
  /** 本地切换巡检/交互模式 */
  setInspectMode: (mode: FeaturePointInspectMode) => void;
  /** 本地设置或清除角色预览 */
  setRolePreview: (rolePreview: FeaturePointRolePreview | null) => void;
  /** 本地高亮并可选滚动定位到指定功能点 */
  highlightCode: (code: string | null, scrollIntoView?: boolean) => void;
  /** 本地同步功能点权限覆写（保存后立即更新当前页高亮状态） */
  syncPermissions: (overrides: FeaturePointPermissionMap) => void;
  /** 立即生成并返回当前页面快照（同时同步上下文 snapshot） */
  requestSnapshot: () => FeaturePointInspectSnapshot | null;
  /** 清除最近一次点击选中状态 */
  clearSelection: () => void;
}

/**
 * 宿主侧 useFeaturePointInspectHost Hook 入参接口
 */
export interface UseFeaturePointInspectHostOptions {
  /** 当前激活页签 Key，仅处理该页签对应 iframe 的事件与指令 */
  activeTabKey?: string;
  /** 自定义通信通道标识 */
  channel?: string;
  /** 允许通信的 Origin 白名单 */
  allowedOrigins?: string[];
  /** 选中功能点事件回调 */
  onSelect?: (payload: FeaturePointInspectSelectPayload, tabKey: string) => void;
  /** 快照上报事件回调 */
  onSnapshot?: (snapshot: FeaturePointInspectSnapshot, tabKey: string) => void;
}

/**
 * 宿主侧 useFeaturePointInspectHost Hook 返回值接口
 */
export interface UseFeaturePointInspectHostResult {
  /** 是否处于巡检激活态 */
  active: boolean;
  /** 当前交互模式 */
  mode: FeaturePointInspectMode;
  /** 当前角色预览配置 */
  rolePreview: FeaturePointRolePreview | null;
  /** 当前选中的功能点编码 */
  selectedCode: string | null;
  /** 当前激活页签最新快照 */
  snapshot: FeaturePointInspectSnapshot | null;
  /** 最近一次点击选中载荷 */
  lastSelection: FeaturePointInspectSelectPayload | null;
  /** 注册或注销页签对应的 iframe 元素 */
  registerIframe: (tabKey: string, iframe: HTMLIFrameElement | null) => void;
  /** 清理已关闭页签残留的 iframe 引用 */
  pruneIframes: (validTabKeys: string[]) => void;
  /** 开启巡检模式 */
  enterInspect: (options?: {
    mode?: FeaturePointInspectMode;
    rolePreview?: FeaturePointRolePreview | null;
    permissionOverrides?: FeaturePointPermissionMap;
  }) => void;
  /** 退出巡检模式 */
  exitInspect: () => void;
  /** 切换交互模式 */
  setInspectMode: (mode: FeaturePointInspectMode) => void;
  /** 设置或清除角色预览 */
  setRolePreview: (rolePreview: FeaturePointRolePreview | null) => void;
  /** 高亮并可选滚动定位到指定功能点 */
  highlightCode: (code: string | null, scrollIntoView?: boolean) => void;
  /** 下发功能点权限覆写映射 */
  syncPermissions: (overrides: FeaturePointPermissionMap) => void;
  /** 主动请求当前激活页签上报快照 */
  requestSnapshot: () => void;
}
