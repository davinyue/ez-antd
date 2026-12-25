import { App as AntdApp, Modal as staticModal, message as staticMessage, notification as staticNotification } from 'antd';

/**
 * 动态主题感知的反馈 API 集合
 */
export interface EzAppFeedback {
  /** 消息提示实例（优先来自 Antd App 上下文，未包裹 App 时回退静态 message） */
  message: typeof staticMessage;
  /** 对话框实例（优先来自 Antd App 上下文，未包裹 App 时回退静态 Modal） */
  modal: typeof staticModal;
  /** 通知提醒实例（优先来自 Antd App 上下文，未包裹 App 时回退静态 notification） */
  notification: typeof staticNotification;
}

/** 模块加载期确定 Hook 引用，防止在部分 mock antd 单测中报错 */
const useAntdAppSafe: () => ReturnType<typeof AntdApp.useApp> | null =
  typeof AntdApp?.useApp === 'function' ? AntdApp.useApp : () => null;

/**
 * 获取支持 Ant Design 动态主题的 message / modal / notification 反馈 API
 *
 * - 当宿主应用包裹了 `<App>` 组件时，返回上下文内的动态主题实例；
 * - 当宿主未包裹 `<App>` 组件时（包含历史项目及单元测试），自动平滑降级为静态 API，不会抛运行时异常。
 *
 * @returns 可直接安全调用的 feedback 对象
 */
export function useEzAppFeedback(): EzAppFeedback {
  const app = useAntdAppSafe();

  const messageApi =
    app?.message && typeof app.message.error === 'function'
      ? (app.message as unknown as typeof staticMessage)
      : staticMessage;

  const modalApi =
    app?.modal && typeof app.modal.confirm === 'function'
      ? (app.modal as unknown as typeof staticModal)
      : staticModal;

  const notificationApi =
    app?.notification && typeof app.notification.error === 'function'
      ? (app.notification as unknown as typeof staticNotification)
      : staticNotification;

  return {
    message: messageApi,
    modal: modalApi,
    notification: notificationApi,
  };
}
