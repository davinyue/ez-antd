import React, { useEffect, useId } from 'react';
import { Dropdown, Popconfirm, Popover, Tooltip } from 'antd';
import { evaluateAccess, useConfig } from '../ConfigProvider';
import {
  buildFeaturePointDataAttrs,
  useFeaturePointInspect,
} from '../FeaturePointInspect';

const OVERLAY_WRAPPER_NAMES = new Set(['Tooltip', 'Popconfirm', 'Popover', 'Dropdown']);

function isOverlayWrapper(element: React.ReactElement<any>): boolean {
  if (
    element.type === Tooltip
    || element.type === Popconfirm
    || element.type === Popover
    || element.type === Dropdown
  ) {
    return true;
  }
  const typeObj = element.type as { displayName?: string; name?: string } | string;
  if (typeof typeObj === 'object' || typeof typeObj === 'function') {
    const name = typeObj.displayName || typeObj.name;
    if (name && OVERLAY_WRAPPER_NAMES.has(name)) {
      return true;
    }
  }
  return false;
}

function injectDataAttrsIntoElement(
  element: React.ReactElement<any>,
  dataAttrs: Record<string, string | undefined>,
): React.ReactElement<any> {
  if (isOverlayWrapper(element)) {
    const innerChild = element.props?.children;
    if (React.isValidElement(innerChild) && innerChild.type !== React.Fragment) {
      const injectedInner = injectDataAttrsIntoElement(
        innerChild as React.ReactElement<any>,
        dataAttrs,
      );
      return React.cloneElement(element, { children: injectedInner });
    }
  }
  return React.cloneElement(element, dataAttrs);
}

/**
 * 功能点权限控制组件属性接口
 */
export interface FeaturePointProps {
  /** 功能点编码，用于查询所需权限 */
  code: string;
  /** 组件来源提示（用于巡检探针识别来源组件，默认 'FeaturePoint'） */
  componentHint?: string;
  /** 子组件 */
  children?: React.ReactNode;
}

/**
 * 功能点权限控制组件
 * 根据功能点编码从配置中查询所需权限，并验证用户是否拥有该权限
 *
 * 权限验证规则：
 * - 未配置 - 默认需要登录但不需要权限
 * - requiresAuthentication: false - 公开显示，不需要登录
 * - requiresAuthentication: true + permissionIds: undefined / [] - 需要登录，不需要权限
 * - requiresAuthentication: true + permissionIds: string/array - 需要登录且需要权限
 */
const FeaturePoint: React.FC<FeaturePointProps> = ({
  code,
  componentHint,
  children,
}) => {
  const instanceId = useId();
  const config = useConfig();
  const inspect = useFeaturePointInspect();
  const { registerComponent } = inspect;
  const resolvedHint = componentHint || 'FeaturePoint';

  useEffect(() => {
    return registerComponent(instanceId, code, resolvedHint);
  }, [registerComponent, instanceId, code, resolvedHint]);

  const evaluation = evaluateAccess(
    { type: 'featurePoint', code },
    config,
    { skipInspectRecord: true },
  );

  // 非巡检态下无权访问则不渲染子组件
  if (!evaluation.allowed && !inspect.active) {
    return null;
  }

  const dataAttrs = buildFeaturePointDataAttrs({
    code,
    inspectActive: inspect.active,
    selectedCode: inspect.selectedCode,
    evaluation,
    componentHint: resolvedHint,
  });

  if (React.isValidElement(children) && children.type !== React.Fragment) {
    return injectDataAttrsIntoElement(children as React.ReactElement<any>, dataAttrs);
  }

  if (inspect.active) {
    return (
      <span style={{ display: 'inline-block' }} {...dataAttrs}>
        {children}
      </span>
    );
  }

  return <>{children}</>;
};

export default FeaturePoint;
