import { Drawer, type DrawerProps, Button } from 'antd';
import { RollbackOutlined } from '@ant-design/icons';
import React from 'react';
import { joinClassNames } from '../theme';
import { useDrawerStyle } from './Drawer.styles';

type DrawerMaskConfig = {
  enabled?: boolean;
  blur?: boolean;
  closable?: boolean;
};

type DrawerMask = boolean | DrawerMaskConfig;

/**
 * 抽屉组件属性接口
 * 继承自 Ant Design 的 DrawerProps
 */
export interface DrawerClassProps extends Omit<DrawerProps, 'width' | 'height' | 'mask' | 'maskClosable'> {
  /** 关闭按钮文本，默认 '关闭' */
  closeTxt?: string;
  /** 是否在抽屉头部显示关闭按钮，默认 true */
  showCloseButton?: boolean;
  /** 抽屉标题 */
  title?: React.ReactNode;
  /** 子元素内容 */
  children?: React.ReactNode;
  /**
   * 关闭回调函数
   * @param e 鼠标或键盘事件
   */
  onClose?: DrawerProps['onClose'];
  /**
   * 抽屉宽度
   * 可以是数字（像素）或字符串（如 '50%'）
   */
  width?: number | string;
  /**
   * 抽屉高度（仅在 placement 为 top 或 bottom 时有效）
   * 可以是数字（像素）或字符串（如 '50%'）
   */
  height?: number | string;
  /**
   * 抽屉位置
   * @default 'right'
   */
  placement?: 'top' | 'right' | 'bottom' | 'left';
  /**
   * 是否显示遮罩
   * @default true
   */
  mask?: DrawerMask;
  /**
   * 点击遮罩是否允许关闭
   * @default true
   */
  maskClosable?: boolean;
  /**
   * 关闭时销毁子元素
   * @default false
   */
  destroyOnHidden?: boolean;
  /**
   * 抽屉的 z-index
   * @default 1000
   */
  zIndex?: number;
  /**
   * 可用于设置 Drawer 各部分的样式
   */
  styles?: {
    header?: React.CSSProperties;
    body?: React.CSSProperties;
    footer?: React.CSSProperties;
    mask?: React.CSSProperties;
    wrapper?: React.CSSProperties;
  };
  /**
   * 底部内容
   */
  footer?: React.ReactNode;
}

/** 内部抽屉组件属性（含主题作用域类名） */
interface DrawerInnerProps extends DrawerClassProps {
  /** 主题样式作用域类名 */
  styleHashId?: string;
}

/**
 * 抽屉组件内部实现
 * 基于 Ant Design Drawer 封装，自定义关闭按钮样式
 */
class DrawerClass extends React.Component<DrawerInnerProps> {
  static defaultProps = {
    closeTxt: '关闭',
    showCloseButton: true,
    placement: 'right',
    width: 378,
    destroyOnHidden: false,
    mask: true,
    maskClosable: true,
    zIndex: 1000,
  };

  getDrawerSize() {
    const { size, width, height, placement } = this.props;
    if (size !== undefined) {
      return size;
    }
    if (placement === 'top' || placement === 'bottom') {
      return height;
    }
    return width;
  }

  getDrawerMask(): DrawerProps['mask'] {
    const { mask, maskClosable } = this.props;
    if (typeof mask === 'object' && mask !== null) {
      return {
        ...mask,
        closable: mask.closable ?? maskClosable,
      } as DrawerProps['mask'];
    }
    return {
      enabled: mask,
      closable: maskClosable,
    } as DrawerProps['mask'];
  }

  render() {
    const {
      closeTxt,
      showCloseButton,
      title,
      children,
      styles,
      footer,
      className,
      rootClassName,
      styleHashId,
    } = this.props;
    const restProps: Partial<DrawerInnerProps> = { ...this.props };
    delete restProps.closeTxt;
    delete restProps.showCloseButton;
    delete restProps.title;
    delete restProps.children;
    delete restProps.styles;
    delete restProps.width;
    delete restProps.height;
    delete restProps.size;
    delete restProps.mask;
    delete restProps.maskClosable;
    delete restProps.className;
    delete restProps.rootClassName;
    delete restProps.styleHashId;

    const hasFooter = footer !== undefined && footer !== null;
    const shouldShowCloseButton = showCloseButton !== false;

    // 合并默认样式和用户自定义样式；存在 footer 时使用弹性高度，避免将 footer 顶出视口
    const mergedStyles = {
      ...styles,
      body: hasFooter
        ? {
            flex: 1,
            minHeight: 0,
            overflow: 'auto',
            ...styles?.body,
          }
        : {
            paddingBottom: 80,
            height: 'calc(100vh - 55px)',
            overflow: 'auto',
            ...styles?.body,
          },
      header: {
        ...styles?.header,
      },
      footer: {
        ...styles?.footer,
      },
    };

    const mergedClassName = ['drawer_box', className].filter(Boolean).join(' ');
    const mergedRootClassName = joinClassNames(styleHashId, rootClassName) || undefined;

    return (
      <Drawer
        {...restProps}
        rootClassName={mergedRootClassName}
        className={mergedClassName}
        size={this.getDrawerSize()}
        mask={this.getDrawerMask()}
        styles={mergedStyles}
        closeIcon={false}
        title={
          <div>
            {shouldShowCloseButton && (
              <Button
                disabled={false}
                icon={<RollbackOutlined />}
                onClick={(e) => this.props.onClose?.(e)}
              >
                {closeTxt}
              </Button>
            )}
            <span
              className={
                shouldShowCloseButton ? 'drawer_title' : 'drawer_title drawer_title--no-close'
              }
            >
              {title}
            </span>
          </div>
        }
      >
        {children}
      </Drawer>
    );
  }
}

/**
 * 抽屉组件
 * 基于 Ant Design Drawer 封装，自定义关闭按钮样式并接入主题作用域
 *
 * @example
 * <Drawer
 *   open={visible}
 *   title="详情"
 *   onClose={handleClose}
 *   width="80%"
 *   styles={{
 *     body: {
 *       paddingBottom: 80,
 *       height: 'calc(100vh - 55px)',
 *       overflow: 'auto'
 *     }
 *   }}
 * >
 *   <YourContent />
 * </Drawer>
 *
 * @param props 抽屉组件属性
 * @returns 抽屉组件
 */
const DrawerWithStyle = React.forwardRef<DrawerClass, DrawerClassProps>((props, ref) => {
  const { hashId } = useDrawerStyle();
  return <DrawerClass ref={ref} {...props} styleHashId={hashId} />;
});

DrawerWithStyle.displayName = 'Drawer';

export default DrawerWithStyle;
