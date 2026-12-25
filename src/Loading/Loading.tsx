import React from 'react';
import { Spin } from 'antd';
import { joinClassNames } from '../theme';
import { useLoadingStyle } from './Loading.styles';

/**
 * 加载组件属性接口
 */
export interface LoadingProp {
  /** 是否显示加载状态，默认 false */
  loading?: boolean;
  /** 子组件内容 */
  children?: React.ReactNode;
}

/** 内部加载组件属性（含主题作用域类名） */
interface LoadingInnerProps extends LoadingProp {
  /** 主题样式作用域类名 */
  styleHashId?: string;
}

/**
 * 加载组件内部实现
 * 在内容区域上方显示加载动画，支持包裹子组件
 */
class LoadingInner extends React.Component<LoadingInnerProps> {
  static defaultProps = {
    loading: false,
  };

  render() {
    return (
      <div className={joinClassNames('loading_layout_box', this.props.styleHashId)}>
        <div className={this.props.loading ? 'loading_box' : 'loading_box_none'}>
          <Spin spinning={this.props.loading}></Spin>
        </div>
        <div className="loading_content_box">{this.props.children}</div>
      </div>
    );
  }
}

/**
 * 加载组件
 * 在内容区域上方显示加载动画，支持包裹子组件
 *
 * @example
 * <Loading loading={isLoading}>
 *   <YourContent />
 * </Loading>
 *
 * @param props 加载组件属性
 * @returns 加载组件
 */
const Loading = React.forwardRef<LoadingInner, LoadingProp>((props, ref) => {
  const { hashId } = useLoadingStyle();
  return <LoadingInner ref={ref} {...props} styleHashId={hashId} />;
});

Loading.displayName = 'Loading';

export default Loading;
