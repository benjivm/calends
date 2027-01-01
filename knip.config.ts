import type { KnipConfig } from 'knip';

/** The `<script setup>` blocks of a VitePress page, skipping the ones shown in code samples. */
function markdownScripts(text: string) {
    const prose = text.replace(/^(`{3,}|~{3,})[\s\S]*?^\1/gm, '');
    const scripts = prose.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g);

    return Array.from(scripts, (match) => match[1]).join('\n');
}

export default {
    workspaces: {
        '.': {
            project: ['*.{js,ts}'],
            // Run in each package by `check:packages`, through `pnpm exec`.
            ignoreDependencies: ['publint', '@arethetypeswrong/cli'],
        },
        'packages/*': {
            project: ['src/**/*.{ts,tsx,vue}', 'scripts/**', '*.{js,ts}'],
        },
        docs: {
            entry: ['**/*.md', 'postcss.config.mjs'],
            project: ['**/*.{md,ts,tsx,vue,css}'],
            // Recipes import it; the docs list it so Vite can dedupe it.
            ignoreDependencies: ['reka-ui'],
        },
        // Recipes are copied into apps through the registry, so every file is an entry.
        recipes: {
            entry: ['calendar/*.vue', '*.test.ts'],
        },
        'recipes-react': {
            entry: ['calendar/*.tsx', '*.test.tsx'],
        },
    },
    compilers: {
        md: markdownScripts,
    },
} satisfies KnipConfig;
