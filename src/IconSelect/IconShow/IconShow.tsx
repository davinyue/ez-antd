import React, { CSSProperties } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import * as FsIcon from '@fortawesome/free-solid-svg-icons';
import * as FrIcon from '@fortawesome/free-regular-svg-icons';
import * as AntdIcon from '@ant-design/icons';
import { useEzToken } from '../../theme';

export interface IconShowProps {
  iconValue?: string;
  style?: CSSProperties;
}

const defaultStyle: CSSProperties = {
  fontSize: '16px',
  width: '16px',
  height: '16px',
  display: 'inline-flex',
  fontStyle: 'normal',
  lineHeight: 0,
  textAlign: 'center',
  textTransform: 'none',
  verticalAlign: '-0.125em',
  textRendering: 'optimizeLegibility',
  WebkitFontSmoothing: 'antialiased',
  MozOsxFontSmoothing: 'grayscale',
};

/**
 * 图标展示组件，支持 FontAwesome 与 Ant Design 图标并遵循动态图标前缀
 * @param props 图标展示属性
 * @returns 图标节点
 */
function IconShow(props: IconShowProps) {
  const { iconPrefixCls } = useEzToken();
  const style = { ...defaultStyle, ...props.style };
  let icon = <></>;
  const { iconValue = '' } = props;
  if (iconValue.startsWith('fs$')) {
    const iconName = iconValue.split('$')[1];
    if ((FsIcon as any)[iconName]) {
      icon = (
        <span className={iconPrefixCls}>
          <FontAwesomeIcon icon={(FsIcon as any)[iconName]} style={style} />
        </span>
      );
    }
  } else if (iconValue.startsWith('fr$')) {
    const iconName = iconValue.split('$')[1];
    if ((FrIcon as any)[iconName]) {
      icon = (
        <span className={iconPrefixCls}>
          <FontAwesomeIcon icon={(FrIcon as any)[iconName]} style={style} />
        </span>
      );
    }
  } else if (iconValue.startsWith('antd$')) {
    const iconName = iconValue.split('$')[1];
    if ((AntdIcon as any)[iconName]) {
      icon = React.createElement((AntdIcon as any)[iconName], { style: style });
    }
  }
  return icon;
}

export default IconShow;
