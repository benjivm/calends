import react from '@eslint-react/eslint-plugin';
import eslint from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import vue from 'eslint-plugin-vue';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const frameworks = ['vue', 'react', 'react-dom', 'react/*', 'react-dom/*'];

export default tseslint.config(
    {
        ignores: [
            '**/dist/**',
            '**/node_modules/**',
            'docs/.vitepress/cache/**',
            'notes/**',
            'reference/**',
        ],
    },
    eslint.configs.recommended,
    tseslint.configs.strictTypeChecked,
    vue.configs['flat/recommended'],
    {
        languageOptions: {
            globals: { ...globals.browser },
            parserOptions: {
                projectService: {
                    // Config files sit outside every tsconfig.
                    allowDefaultProject: ['*.config.ts', '*.config.js', 'packages/*/*.config.ts'],
                },
                tsconfigRootDir: import.meta.dirname,
                extraFileExtensions: ['.vue'],
            },
        },
    },
    {
        files: ['**/*.vue'],
        languageOptions: {
            parserOptions: { parser: tseslint.parser },
        },
    },
    {
        rules: {
            // Templates and number formatting interpolate numbers all the time.
            '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
            // `() => emit(...)` and `() => (x = y)` handlers are the norm in templates and controllers.
            '@typescript-eslint/no-confusing-void-expression': [
                'error',
                { ignoreArrowShorthand: true },
            ],
            'vue/block-lang': ['error', { script: { lang: 'ts' } }],
            // The packages ship no CSS, and recipes style with utilities.
            'vue/no-restricted-block': [
                'error',
                { element: 'style', message: 'Ship no CSS: use data attributes and utilities.' },
            ],
            // Primitives are named after the calendar parts they render (`MonthDay`, `GanttBar`).
            'vue/multi-word-component-names': 'off',
            // Optional TypeScript props are `undefined` on purpose; a default would hide "not set".
            'vue/require-default-prop': 'off',
            // Kept for dataset reads and optional fields a branch has already established.
            '@typescript-eslint/no-non-null-assertion': 'off',
            // Closures declared before the assignment read it later (the long-press timer).
            'prefer-const': ['error', { ignoreReadBeforeAssign: true }],
        },
    },
    {
        files: ['packages/core/src/**'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    patterns: [
                        {
                            group: [...frameworks, '@calends/*'],
                            message: 'Core is framework-free and imports no other calends package.',
                        },
                    ],
                },
            ],
            // Core is pure functions over Temporal: no DOM.
            'no-restricted-globals': [
                'error',
                ...['window', 'document', 'navigator', 'HTMLElement', 'Element'].map((name) => ({
                    name,
                    message: 'Core never touches the DOM.',
                })),
            ],
        },
    },
    {
        files: ['packages/dom/src/**'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    patterns: [
                        {
                            group: [...frameworks, '@calends/vue', '@calends/react'],
                            message:
                                '@calends/dom is shared by the bindings, so it imports no framework.',
                        },
                    ],
                },
            ],
        },
    },
    {
        files: ['packages/react/**/*.{ts,tsx}', 'recipes-react/**/*.{ts,tsx}'],
        extends: [
            react.configs['recommended-type-checked'],
            reactHooks.configs.flat['recommended-latest'],
        ],
    },
    {
        // A Slot merges its props into whatever single child it's given, which is what these do.
        files: ['packages/react/src/Primitive.tsx'],
        rules: {
            '@eslint-react/no-children-to-array': 'off',
            '@eslint-react/no-clone-element': 'off',
        },
    },
    {
        files: ['recipes/calendar/**'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    patterns: [
                        {
                            regex: '^(?!@calends/|vue$|reka-ui$|\\.)',
                            message: 'Recipes import only @calends/*, vue, and reka-ui.',
                        },
                    ],
                },
            ],
        },
    },
    {
        // The popover is the app's own shadcn/ui one, Radix or Base UI, listed as a registry dependency.
        files: ['recipes-react/calendar/**'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    patterns: [
                        {
                            regex: '^(?!@calends/|react$|@/components/ui/popover$|\\.)',
                            message:
                                "React recipes import only @calends/*, react, and the app's shadcn/ui popover.",
                        },
                    ],
                },
            ],
        },
    },
    {
        // The script block is linted without the SFC's `generic` parameters, which resolve to their
        // constraints, so assertions to `T` and explicit `<T>` arguments look redundant when they aren't.
        files: ['**/*.vue'],
        rules: {
            '@typescript-eslint/no-unnecessary-type-assertion': 'off',
            '@typescript-eslint/no-unnecessary-type-arguments': 'off',
        },
    },
    {
        // `Primitive.ts` defines `Primitive` and its `Slot` together, as reka-ui does.
        files: ['**/*.ts'],
        rules: { 'vue/one-component-per-file': 'off' },
    },
    {
        files: ['**/*.test.{ts,tsx}', '**/test-harness.{ts,tsx}'],
        rules: {
            // `@vue/test-utils` types `wrapper.element` loosely.
            '@typescript-eslint/no-unsafe-member-access': 'off',
            '@typescript-eslint/no-unsafe-call': 'off',
        },
    },
    {
        files: ['**/*.js', '**/*.mjs'],
        extends: [tseslint.configs.disableTypeChecked],
        languageOptions: { globals: { ...globals.node } },
    },
    prettier,
);
