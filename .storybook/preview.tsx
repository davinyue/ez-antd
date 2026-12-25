import type { Preview } from '@storybook/react-vite';
import React from 'react';
import { App as AntdApp, ConfigProvider, theme as antdTheme } from 'antd';
import 'antd/dist/reset.css';

const preview: Preview = {
  globalTypes: {
    colorMode: {
      description: 'Ant Design 明暗算法',
      toolbar: {
        title: '明暗',
        icon: 'mirror',
        items: [
          { value: 'light', title: '浅色主题' },
          { value: 'dark', title: '暗黑主题' },
        ],
        dynamicTitle: true,
      },
    },
    density: {
      description: 'Ant Design 密度算法',
      toolbar: {
        title: '密度',
        icon: 'component',
        items: [
          { value: 'default', title: '默认密度' },
          { value: 'compact', title: '紧凑模式' },
        ],
        dynamicTitle: true,
      },
    },
    primaryColor: {
      description: 'Ant Design 全局主色（同步 colorPrimary / colorInfo / colorLink）',
      toolbar: {
        title: '全局主色',
        icon: 'paintbrush',
        items: [
          { value: '#1677ff', title: '拂晓蓝 (#1677ff)' },
          { value: '#00b96b', title: '翡翠绿 (#00b96b)' },
          { value: '#722ed1', title: '酱紫色 (#722ed1)' },
          { value: '#fa541c', title: '火山橙 (#fa541c)' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    colorMode: 'light',
    density: 'default',
    primaryColor: '#1677ff',
  },
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
  decorators: [
    (Story, context) => {
      const isDark = context.globals.colorMode === 'dark';
      const isCompact = context.globals.density === 'compact';
      const primaryColor = (context.globals.primaryColor as string) || '#1677ff';
      const algorithms = [isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm];
      if (isCompact) {
        algorithms.push(antdTheme.compactAlgorithm);
      }

      return (
        <ConfigProvider
          theme={{
            algorithm: algorithms,
            token: {
              colorPrimary: primaryColor,
              colorInfo: primaryColor,
              colorLink: primaryColor,
            },
          }}
        >
          <AntdApp>
            <div
              style={{
                padding: '20px',
                minHeight: '100vh',
                background: isDark ? '#000000' : '#f5f5f5',
              }}
            >
              <Story />
            </div>
          </AntdApp>
        </ConfigProvider>
      );
    },
  ],
};

export default preview;
