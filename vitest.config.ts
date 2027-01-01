import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';

// Tests run against source, so they don't depend on a fresh `pnpm build`.
const fromSource = {
    '@calends/core': fileURLToPath(new URL('packages/core/src/index.ts', import.meta.url)),
    '@calends/dom': fileURLToPath(new URL('packages/dom/src/index.ts', import.meta.url)),
};

export default defineConfig({
    test: {
        projects: [
            {
                test: {
                    name: 'core',
                    include: ['packages/core/src/**/*.test.ts'],
                    environment: 'node',
                },
            },
            {
                resolve: { alias: fromSource },
                test: {
                    name: 'dom',
                    include: ['packages/dom/src/**/*.test.ts'],
                    environment: 'happy-dom',
                },
            },
            {
                plugins: [vue()],
                resolve: { alias: fromSource },
                test: {
                    name: 'vue',
                    include: ['packages/vue/src/**/*.test.ts'],
                    environment: 'happy-dom',
                },
            },
            {
                plugins: [react()],
                resolve: { alias: fromSource },
                test: {
                    name: 'react',
                    include: ['packages/react/src/**/*.test.{ts,tsx}'],
                    environment: 'happy-dom',
                    setupFiles: ['packages/react/src/test-setup.ts'],
                },
            },
            {
                plugins: [vue()],
                resolve: {
                    alias: {
                        ...fromSource,
                        '@calends/vue': fileURLToPath(
                            new URL('packages/vue/src/index.ts', import.meta.url),
                        ),
                    },
                },
                test: {
                    name: 'recipes',
                    include: ['recipes/**/*.test.ts'],
                    environment: 'happy-dom',
                },
            },
            {
                plugins: [react()],
                resolve: {
                    alias: {
                        ...fromSource,
                        '@calends/react': fileURLToPath(
                            new URL('packages/react/src/index.ts', import.meta.url),
                        ),
                        '@/components/ui': fileURLToPath(
                            new URL('recipes-react/ui', import.meta.url),
                        ),
                    },
                },
                test: {
                    name: 'recipes-react',
                    include: ['recipes-react/**/*.test.tsx'],
                    environment: 'happy-dom',
                    setupFiles: ['packages/react/src/test-setup.ts'],
                },
            },
        ],
    },
});
