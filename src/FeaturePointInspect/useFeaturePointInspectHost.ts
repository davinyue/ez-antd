import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { FeaturePointPermissionMap } from '../ConfigProvider/types';
import {
  EZ_FP_INSPECT_CHANNEL,
  createInspectHostMessage,
  getSafeInspectOrigin,
  isInspectOriginAllowed,
  isInspectProbeMessage,
  postInspectHostMessage,
} from './protocol';
import type {
  FeaturePointInspectHostMessage,
  FeaturePointInspectMode,
  FeaturePointInspectSelectPayload,
  FeaturePointInspectSnapshot,
  FeaturePointRolePreview,
  UseFeaturePointInspectHostOptions,
  UseFeaturePointInspectHostResult,
} from './types';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/**
 * 解析目标 iframe 的安全 targetOrigin（严格 fail-closed，严禁回退 '*'）
 * 若已验证 Origin 或非空 iframe.src 未通过白名单校验，直接返回 null 拒绝发送
 */
function resolveIframeTargetOrigin(
  iframe: HTMLIFrameElement,
  verifiedOrigin: string | undefined,
  allowedOrigins?: string[],
): string | null {
  if (verifiedOrigin !== undefined) {
    return isInspectOriginAllowed(verifiedOrigin, allowedOrigins) ? verifiedOrigin : null;
  }

  const src = iframe.getAttribute('src') || iframe.src;
  if (src && src !== 'about:blank' && typeof window !== 'undefined' && window.location) {
    try {
      const parsed = new URL(src, window.location.href);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return isInspectOriginAllowed(parsed.origin, allowedOrigins) ? parsed.origin : null;
      }
      return null;
    } catch {
      return null;
    }
  }

  return getSafeInspectOrigin();
}

/**
 * 门户宿主侧功能点巡检控制 Hook
 * 供 PortalLayout / 门户平台统一管理多页签 iframe 探针状态、页签隔离与双向通信
 *
 * @param options 宿主控制配置项
 * @returns 巡检状态与控制方法集合
 */
export function useFeaturePointInspectHost(
  options: UseFeaturePointInspectHostOptions = {},
): UseFeaturePointInspectHostResult {
  const {
    activeTabKey,
    channel = EZ_FP_INSPECT_CHANNEL,
    allowedOrigins,
    onSelect,
    onSnapshot,
  } = options;

  const [active, setActive] = useState(false);
  const [mode, setMode] = useState<FeaturePointInspectMode>('inspect');
  const [rolePreview, setRolePreviewState] = useState<FeaturePointRolePreview | null>(null);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<FeaturePointInspectSnapshot | null>(null);
  const [lastSelection, setLastSelection] =
    useState<FeaturePointInspectSelectPayload | null>(null);

  const iframesRef = useRef<Map<string, HTMLIFrameElement>>(new Map());
  const enteredIframesRef = useRef<Map<string, HTMLIFrameElement>>(new Map());
  const iframeOriginsRef = useRef<WeakMap<HTMLIFrameElement, string>>(new WeakMap());
  const readyTabsRef = useRef<Set<string>>(new Set());
  const permissionOverridesRef = useRef<FeaturePointPermissionMap>({});

  const activeRef = useRef(active);
  const modeRef = useRef(mode);
  const rolePreviewRef = useRef(rolePreview);
  const activeTabKeyRef = useRef(activeTabKey);
  const prevActiveTabKeyRef = useRef(activeTabKey);
  const channelRef = useRef(channel);
  const allowedOriginsRef = useRef(allowedOrigins);
  const onSelectRef = useRef(onSelect);
  const onSnapshotRef = useRef(onSnapshot);

  useIsomorphicLayoutEffect(() => {
    activeRef.current = active;
    modeRef.current = mode;
    rolePreviewRef.current = rolePreview;
    activeTabKeyRef.current = activeTabKey;
    channelRef.current = channel;
    allowedOriginsRef.current = allowedOrigins;
    onSelectRef.current = onSelect;
    onSnapshotRef.current = onSnapshot;
  }, [active, mode, rolePreview, activeTabKey, channel, allowedOrigins, onSelect, onSnapshot]);

  /**
   * 向指定页签的 iframe 发送宿主控制消息
   */
  const sendToTab = useCallback(
    (tabKey: string | undefined, message: FeaturePointInspectHostMessage): boolean => {
      if (!tabKey) {
        return false;
      }
      const iframe =
        iframesRef.current.get(tabKey) ?? enteredIframesRef.current.get(tabKey);
      if (!iframe || !iframe.contentWindow) {
        return false;
      }
      const targetOrigin = resolveIframeTargetOrigin(
        iframe,
        iframeOriginsRef.current.get(iframe),
        allowedOriginsRef.current,
      );
      return postInspectHostMessage(iframe.contentWindow, message, targetOrigin);
    },
    [],
  );

  /**
   * 构造携带当前模式、角色预览与显式覆写权限映射的 enter 控制消息
   */
  const buildEnterMessage = useCallback(
    (overrides?: {
      mode?: FeaturePointInspectMode;
      rolePreview?: FeaturePointRolePreview | null;
      permissionOverrides?: FeaturePointPermissionMap;
    }): FeaturePointInspectHostMessage => {
      const nextOverrides =
        overrides?.permissionOverrides ?? permissionOverridesRef.current;
      return createInspectHostMessage(
        {
          action: 'enter',
          mode: overrides?.mode ?? modeRef.current,
          rolePreview:
            overrides && 'rolePreview' in overrides
              ? overrides.rolePreview
              : rolePreviewRef.current,
          permissionOverrides: nextOverrides,
        },
        channelRef.current,
      );
    },
    [],
  );

  /**
   * 发送 enter 消息并记录已进入巡检态的 iframe 实例
   */
  const sendEnterToTab = useCallback(
    (tabKey: string | undefined, message: FeaturePointInspectHostMessage): boolean => {
      if (!tabKey) {
        return false;
      }
      const iframe = iframesRef.current.get(tabKey);
      const sent = sendToTab(tabKey, message);
      if (sent && iframe) {
        enteredIframesRef.current.set(tabKey, iframe);
      }
      return sent;
    },
    [sendToTab],
  );

  const registerIframe = useCallback(
    (tabKey: string, iframe: HTMLIFrameElement | null) => {
      if (!iframe) {
        // 仅移除活跃节点映射，保留 enteredIframesRef / iframeOriginsRef / readyTabsRef 以抵御内联 ref 抖动
        iframesRef.current.delete(tabKey);
        return;
      }

      if (iframesRef.current.get(tabKey) === iframe) {
        return;
      }

      iframesRef.current.set(tabKey, iframe);
      if (
        activeRef.current
        && tabKey === activeTabKeyRef.current
        && enteredIframesRef.current.get(tabKey) !== iframe
      ) {
        sendEnterToTab(tabKey, buildEnterMessage());
      }
    },
    [buildEnterMessage, sendEnterToTab],
  );

  const pruneIframes = useCallback((validTabKeys: string[]) => {
    const validSet = new Set(validTabKeys);
    Array.from(iframesRef.current.keys()).forEach((tabKey) => {
      if (!validSet.has(tabKey)) {
        iframesRef.current.delete(tabKey);
      }
    });
    Array.from(enteredIframesRef.current.keys()).forEach((tabKey) => {
      if (!validSet.has(tabKey)) {
        enteredIframesRef.current.delete(tabKey);
      }
    });
    Array.from(readyTabsRef.current.values()).forEach((tabKey) => {
      if (!validSet.has(tabKey)) {
        readyTabsRef.current.delete(tabKey);
      }
    });
  }, []);

  const enterInspect = useCallback(
    (enterOptions?: {
      mode?: FeaturePointInspectMode;
      rolePreview?: FeaturePointRolePreview | null;
      permissionOverrides?: FeaturePointPermissionMap;
    }) => {
      const nextMode = enterOptions?.mode ?? modeRef.current;
      const nextRolePreview =
        enterOptions && 'rolePreview' in enterOptions
          ? enterOptions.rolePreview ?? null
          : rolePreviewRef.current;
      if (enterOptions?.permissionOverrides !== undefined) {
        permissionOverridesRef.current = enterOptions.permissionOverrides;
      }

      activeRef.current = true;
      modeRef.current = nextMode;
      rolePreviewRef.current = nextRolePreview;

      setActive(true);
      if (enterOptions?.mode !== undefined) {
        setMode(nextMode);
      }
      if (enterOptions && 'rolePreview' in enterOptions) {
        setRolePreviewState(nextRolePreview);
      }

      sendEnterToTab(
        activeTabKeyRef.current,
        buildEnterMessage({
          mode: nextMode,
          rolePreview: nextRolePreview,
          permissionOverrides: permissionOverridesRef.current,
        }),
      );
    },
    [buildEnterMessage, sendEnterToTab],
  );

  const exitInspect = useCallback(() => {
    activeRef.current = false;
    enteredIframesRef.current.clear();
    setActive(false);
    setSelectedCode(null);
    setLastSelection(null);
    setSnapshot(null);

    sendToTab(
      activeTabKeyRef.current,
      createInspectHostMessage({ action: 'exit' }, channelRef.current),
    );
  }, [sendToTab]);

  const setInspectMode = useCallback(
    (nextMode: FeaturePointInspectMode) => {
      modeRef.current = nextMode;
      setMode(nextMode);
      if (activeRef.current) {
        sendToTab(
          activeTabKeyRef.current,
          createInspectHostMessage(
            { action: 'set-mode', mode: nextMode },
            channelRef.current,
          ),
        );
      }
    },
    [sendToTab],
  );

  const setRolePreview = useCallback(
    (nextRolePreview: FeaturePointRolePreview | null) => {
      rolePreviewRef.current = nextRolePreview;
      setRolePreviewState(nextRolePreview);
      if (activeRef.current) {
        sendToTab(
          activeTabKeyRef.current,
          createInspectHostMessage(
            { action: 'set-role-preview', rolePreview: nextRolePreview },
            channelRef.current,
          ),
        );
      }
    },
    [sendToTab],
  );

  const highlightCode = useCallback(
    (code: string | null, scrollIntoView = true) => {
      setSelectedCode(code);
      if (activeRef.current) {
        sendToTab(
          activeTabKeyRef.current,
          createInspectHostMessage(
            { action: 'highlight', code, scrollIntoView },
            channelRef.current,
          ),
        );
      }
    },
    [sendToTab],
  );

  const syncPermissions = useCallback(
    (overrides: FeaturePointPermissionMap) => {
      permissionOverridesRef.current = overrides || {};
      if (activeRef.current) {
        sendToTab(
          activeTabKeyRef.current,
          createInspectHostMessage(
            { action: 'sync-permissions', permissionOverrides: permissionOverridesRef.current },
            channelRef.current,
          ),
        );
      }
    },
    [sendToTab],
  );

  const requestSnapshot = useCallback(() => {
    sendToTab(
      activeTabKeyRef.current,
      createInspectHostMessage({ action: 'request-snapshot' }, channelRef.current),
    );
  }, [sendToTab]);

  // 页签切换时隔离：通知旧页签退出巡检，通知新激活页签同步当前巡检状态
  useEffect(() => {
    const prevKey = prevActiveTabKeyRef.current;
    if (prevKey === activeTabKey) {
      return;
    }

    if (prevKey) {
      enteredIframesRef.current.delete(prevKey);
      if (activeRef.current) {
        sendToTab(
          prevKey,
          createInspectHostMessage({ action: 'exit' }, channelRef.current),
        );
      }
    }

    setSelectedCode(null);
    setLastSelection(null);
    setSnapshot(null);

    if (activeTabKey && activeRef.current) {
      sendEnterToTab(activeTabKey, buildEnterMessage());
    }

    prevActiveTabKeyRef.current = activeTabKey;
  }, [activeTabKey, buildEnterMessage, sendEnterToTab, sendToTab]);

  // 宿主卸载时在 layout 阶段（DOM 移除与 ref(null) 之前）主动退出子应用巡检态
  useIsomorphicLayoutEffect(() => {
    return () => {
      if (activeRef.current && activeTabKeyRef.current) {
        sendToTab(
          activeTabKeyRef.current,
          createInspectHostMessage({ action: 'exit' }, channelRef.current),
        );
      }
    };
  }, [sendToTab]);

  // 监听子应用探针上报消息，严格校验 origin、channel 与激活页签 source 身份
  useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined;
    }

    const handleProbeMessage = (event: MessageEvent) => {
      if (!isInspectOriginAllowed(event.origin, allowedOriginsRef.current)) {
        return;
      }
      if (!isInspectProbeMessage(event.data, channelRef.current)) {
        return;
      }

      let matchedTabKey: string | undefined;
      let matchedIframe: HTMLIFrameElement | undefined;
      iframesRef.current.forEach((iframe, tabKey) => {
        if (iframe.contentWindow && iframe.contentWindow === event.source) {
          matchedTabKey = tabKey;
          matchedIframe = iframe;
        }
      });

      if (!matchedTabKey || !matchedIframe) {
        return;
      }

      iframeOriginsRef.current.set(matchedIframe, event.origin);

      if (event.data.event === 'ready') {
        readyTabsRef.current.add(matchedTabKey);
        // 子页面重载或重新发送 ready 时清除已进入标记，允许重新同步 enter 状态
        enteredIframesRef.current.delete(matchedTabKey);
      }

      // 严格页签隔离：非当前激活页签的探针上报不污染当前页面状态
      const currentActiveKey = activeTabKeyRef.current;
      if (!currentActiveKey || matchedTabKey !== currentActiveKey) {
        return;
      }

      switch (event.data.event) {
        case 'ready':
          if (activeRef.current) {
            sendEnterToTab(currentActiveKey, buildEnterMessage());
          }
          break;
        case 'snapshot':
          setSnapshot(event.data.snapshot);
          onSnapshotRef.current?.(event.data.snapshot, currentActiveKey);
          break;
        case 'select':
          setSelectedCode(event.data.payload.code);
          setLastSelection(event.data.payload);
          onSelectRef.current?.(event.data.payload, currentActiveKey);
          break;
      }
    };

    window.addEventListener('message', handleProbeMessage);
    return () => {
      window.removeEventListener('message', handleProbeMessage);
    };
  }, [buildEnterMessage, sendEnterToTab]);

  return {
    active,
    mode,
    rolePreview,
    selectedCode,
    snapshot,
    lastSelection,
    registerIframe,
    pruneIframes,
    enterInspect,
    exitInspect,
    setInspectMode,
    setRolePreview,
    highlightCode,
    syncPermissions,
    requestSnapshot,
  };
}
