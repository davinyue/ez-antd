import { useEffect, useState } from 'react';
import type { EzSessionManager, EzSessionUserInfo } from './types';

/**
 * 订阅统一会话管理器的当前用户信息快照，自动响应本页签写入与同域跨标签页资料更新/登出事件
 *
 * @param sessionManager 由 `createEzSessionManager` 创建的会话管理器实例
 * @returns 响应式的当前用户信息，未登录时为 null
 */
export function useSessionUserInfo<TUser extends EzSessionUserInfo = EzSessionUserInfo>(
  sessionManager: EzSessionManager<TUser>,
): TUser | null {
  const [userInfo, setUserInfo] = useState<TUser | null>(() => sessionManager.getUserInfo());

  useEffect(() => {
    const unsubscribe = sessionManager.subscribe((event) => {
      setUserInfo(event.userInfo);
    });
    return unsubscribe;
  }, [sessionManager]);

  return userInfo;
}
