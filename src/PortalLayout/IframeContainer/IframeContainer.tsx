import React, { useEffect, useState } from 'react';
import { Button, Spin } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { PORTAL_LAYOUT_CONSTANTS } from '../constants';
import { useIframeContainerStyle } from './IframeContainer.styles';

/**
 * 门户 iframe 容器组件属性
 */
export interface PortalIframeContainerProps {
  /** iframe 标题 */
  title?: string;
  /** iframe 地址 */
  src?: string;
  /** 加载超时时间（毫秒），默认 15000 */
  timeoutMs?: number;
  /** 外部刷新令牌，变化时自动重新加载 iframe */
  reloadToken?: number | string;
  /** iframe 加载完成回调 */
  onLoad?: (iframe: HTMLIFrameElement) => void;
  /** 加载中文案 */
  loadingText?: React.ReactNode;
  /** 超时标题文案 */
  timeoutTitle?: React.ReactNode;
  /** 超时描述文案 */
  timeoutDescription?: React.ReactNode;
  /** 无效地址标题文案 */
  invalidTitle?: React.ReactNode;
  /** 无效地址描述文案 */
  invalidDescription?: React.ReactNode;
  /** 重新加载按钮文案 */
  reloadButtonText?: React.ReactNode;
  /** 自定义根类名 */
  className?: string;
}

type IframeStatus = 'loading' | 'loaded' | 'timeout' | 'invalid';

/**
 * 判断 iframe 地址是否有效
 */
function isValidSrc(src?: string): src is string {
  const trimmed = src?.trim();
  if (!trimmed) {
    return false;
  }
  try {
    const base = typeof window !== 'undefined' ? window.location.origin : 'http://localhost';
    new URL(trimmed, base);
    return true;
  } catch {
    return false;
  }
}

/**
 * 给地址追加查询参数并保留完整协议/主机或相对路径形态
 */
function appendQueryParam(src: string, key: string, value: string): string {
  const trimmed = src.trim();
  try {
    const base = typeof window !== 'undefined' ? window.location.origin : 'http://localhost';
    const url = new URL(trimmed, base);
    url.searchParams.set(key, value);
    if (/^(https?:)?\/\//i.test(trimmed) || url.origin !== base) {
      return url.toString();
    }
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    const hashIndex = trimmed.indexOf('#');
    const basePath = hashIndex >= 0 ? trimmed.slice(0, hashIndex) : trimmed;
    const hashFragment = hashIndex >= 0 ? trimmed.slice(hashIndex) : '';
    const separator = basePath.includes('?') ? '&' : '?';
    return `${basePath}${separator}${encodeURIComponent(key)}=${encodeURIComponent(value)}${hashFragment}`;
  }
}

/**
 * 基于外部 src 与 reloadToken 计算初始加载地址（纯函数）
 */
function computeSrc(src?: string, reloadToken?: number | string): string {
  if (!isValidSrc(src)) {
    return '';
  }
  const trimmed = src.trim();
  if (reloadToken === undefined || reloadToken === null || reloadToken === '') {
    return trimmed;
  }
  return appendQueryParam(trimmed, '__r', String(reloadToken));
}

/**
 * 带加载状态与超时重试提示的 iframe 容器组件
 */
const IframeContainer: React.FC<PortalIframeContainerProps> = ({
  title,
  src,
  timeoutMs = PORTAL_LAYOUT_CONSTANTS.DEFAULT_IFRAME_TIMEOUT_MS,
  reloadToken,
  onLoad,
  loadingText = '页面加载中',
  timeoutTitle = '页面加载超时',
  timeoutDescription = '页面加载时间较长，可以稍后重试。',
  invalidTitle = 'iframe 地址无效',
  invalidDescription = '当前菜单没有可加载的页面地址。',
  reloadButtonText = '重新加载',
  className,
}) => {
  const { hashId, cx } = useIframeContainerStyle();
  const [prevSrc, setPrevSrc] = useState(src);
  const [prevReloadToken, setPrevReloadToken] = useState(reloadToken);
  const [currentSrc, setCurrentSrc] = useState<string>(() => computeSrc(src, reloadToken));
  const [status, setStatus] = useState<IframeStatus>(() =>
    isValidSrc(src) ? 'loading' : 'invalid'
  );

  // 当外部 src 或 reloadToken 变化时，在渲染阶段同步重置加载地址与状态
  if (prevSrc !== src || prevReloadToken !== reloadToken) {
    setPrevSrc(src);
    setPrevReloadToken(reloadToken);
    if (!isValidSrc(src)) {
      setCurrentSrc('');
      setStatus('invalid');
    } else {
      setCurrentSrc(computeSrc(src, reloadToken));
      setStatus('loading');
    }
  }

  useEffect(() => {
    if (status !== 'loading') {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      setStatus((prevStatus) => (prevStatus === 'loading' ? 'timeout' : prevStatus));
    }, timeoutMs);
    return () => window.clearTimeout(timer);
  }, [status, timeoutMs, currentSrc]);

  const handleReload = () => {
    if (!isValidSrc(src)) {
      setCurrentSrc('');
      setStatus('invalid');
      return;
    }
    setCurrentSrc(appendQueryParam(computeSrc(src, reloadToken), '__t', String(Date.now())));
    setStatus('loading');
  };

  if (status === 'invalid') {
    return (
      <div
        className={cx(
          hashId,
          'portal_iframe_container_state',
          'portal_iframe_container_error',
          className
        )}
      >
        <div className="portal_iframe_container_title">{invalidTitle}</div>
        <div className="portal_iframe_container_desc">{invalidDescription}</div>
      </div>
    );
  }

  return (
    <div className={cx(hashId, 'portal_iframe_container', className)}>
      {status === 'loading' && (
        <div className="portal_iframe_container_loading">
          <div className="portal_iframe_container_loading_content">
            <Spin size="small" />
            <span>{loadingText}</span>
          </div>
        </div>
      )}
      {status === 'timeout' && (
        <div
          className={cx(
            hashId,
            'portal_iframe_container_state',
            'portal_iframe_container_timeout'
          )}
        >
          <div className="portal_iframe_container_title">{timeoutTitle}</div>
          <div className="portal_iframe_container_desc">{timeoutDescription}</div>
          <Button aria-label="重新加载" icon={<ReloadOutlined />} onClick={handleReload}>
            {reloadButtonText}
          </Button>
        </div>
      )}
      <iframe
        title={title}
        src={currentSrc}
        className={cx(
          'portal_iframe_container_frame',
          status === 'loading' && 'portal_iframe_container_frame_loading'
        )}
        onLoad={(event) => {
          const iframe = event.currentTarget;
          setStatus('loaded');
          onLoad?.(iframe);
        }}
      />
    </div>
  );
};

export default IframeContainer;
