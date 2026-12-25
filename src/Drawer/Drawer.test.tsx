import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { DrawerProps } from 'antd';
import Drawer from './Drawer';

let drawerProps: DrawerProps | undefined;

vi.mock('antd', async (importOriginal) => {
  const actual = await importOriginal<typeof import('antd')>();
  return {
    ...actual,
    Drawer: (props: DrawerProps) => {
      drawerProps = props;
      return (
        <div>
          <div>{props.title}</div>
          <div>{props.children}</div>
          <div>{props.footer}</div>
        </div>
      );
    },
    Button: ({
      children,
      onClick,
      disabled,
    }: {
      children: React.ReactNode;
      onClick?: React.MouseEventHandler;
      disabled?: boolean;
    }) => (
      <button type="button" disabled={disabled} onClick={onClick}>
        {children}
      </button>
    ),
  };
});

vi.mock('@ant-design/icons', () => ({
  RollbackOutlined: () => <span />,
}));

describe('Drawer', () => {
  beforeEach(() => {
    drawerProps = undefined;
  });

  it('maps legacy width and maskClosable props to Ant Design 6 props', () => {
    render(
      <Drawer open title="详情" width={480} mask maskClosable={false}>
        内容
      </Drawer>
    );

    expect(drawerProps?.size).toBe(480);
    expect(drawerProps?.mask).toEqual({ enabled: true, closable: false });
    expect(drawerProps).not.toHaveProperty('width');
    expect(drawerProps).not.toHaveProperty('height');
    expect(drawerProps).not.toHaveProperty('maskClosable');
    expect((drawerProps?.styles as { body?: React.CSSProperties })?.body).toMatchObject({
      height: 'calc(100vh - 55px)',
    });
  });

  it('maps legacy height to size for top and bottom drawers', () => {
    render(
      <Drawer open title="详情" placement="top" height="60%">
        内容
      </Drawer>
    );

    expect(drawerProps?.size).toBe('60%');
  });

  it('uses flex body height when footer is provided and merges custom className', () => {
    render(
      <Drawer open title="详情" className="custom-drawer" footer={<div>底部操作栏</div>}>
        内容
      </Drawer>
    );

    const bodyStyle = (drawerProps?.styles as { body?: React.CSSProperties })?.body;
    expect(bodyStyle).toMatchObject({
      flex: 1,
      minHeight: 0,
      overflow: 'auto',
    });
    expect(bodyStyle).not.toHaveProperty('height');
    expect(drawerProps?.className).toBe('drawer_box custom-drawer');
  });

  it('keeps close button enabled in view-only mode and supports hiding it explicitly', () => {
    const { rerender } = render(
      <Drawer open title="详情">
        内容
      </Drawer>
    );

    expect(screen.getByRole('button', { name: '关闭' })).not.toBeDisabled();

    rerender(
      <Drawer open title="详情" showCloseButton={false}>
        内容
      </Drawer>
    );

    expect(screen.queryByRole('button', { name: '关闭' })).not.toBeInTheDocument();
  });
});
