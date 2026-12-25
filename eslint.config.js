import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import storybook from 'eslint-plugin-storybook';
import tseslint from 'typescript-eslint';
import { defineConfig } from 'eslint/config';

export default defineConfig(
  {
    ignores: ['dist/**', 'coverage/**', 'node_modules/**', 'storybook-static/**'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  ...storybook.configs['flat/recommended'],
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
    },
  },
  {
    files: ['src/**/*.{ts,tsx}', 'example/**/*.{ts,tsx}'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-deprecated': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector: "JSXOpeningElement[name.object.name='Descriptions'][name.property.name='Item']",
          message: 'Descriptions.Item 已在 Ant Design 6 中废弃，请改用 Descriptions 的 items 属性。',
        },
        {
          selector: "JSXOpeningElement[name.object.name='Tabs'][name.property.name='TabPane']",
          message: 'Tabs.TabPane 已废弃，请改用 Tabs 的 items 属性。',
        },
        {
          selector: "JSXOpeningElement[name.object.name='Collapse'][name.property.name='Panel']",
          message: 'Collapse.Panel 已废弃，请改用 Collapse 的 items 属性。',
        },
        {
          selector: "JSXOpeningElement[name.object.name='Menu'][name.property.name=/^(Item|SubMenu)$/]",
          message: 'Menu.Item / Menu.SubMenu 已废弃，请改用 Menu 的 items 属性。',
        },
        {
          selector: "JSXOpeningElement[name.object.name='Steps'][name.property.name='Step']",
          message: 'Steps.Step 已废弃，请改用 Steps 的 items 属性。',
        },
        {
          selector: "JSXOpeningElement[name.object.name='Timeline'][name.property.name='Item']",
          message: 'Timeline.Item 已废弃，请改用 Timeline 的 items 属性。',
        },
        {
          selector: "JSXOpeningElement[name.object.name='Tree'][name.property.name='TreeNode']",
          message: 'Tree.TreeNode 已废弃，请改用 Tree 的 treeData 属性。',
        },
      ],
    },
  },
);
