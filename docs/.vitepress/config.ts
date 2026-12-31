import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitepress';
import { writeRegistry } from './registry';

const repo = 'https://github.com/benjivm/calends';
const base = '/calends/';
const fromRoot = (path: string) => fileURLToPath(new URL(`../../${path}`, import.meta.url));

export default defineConfig({
    title: 'Calends',
    description:
        'Headless calendar for Vue and React: month, time grid, resource, timeline, and Gantt views on native Temporal.',
    base,
    cleanUrls: true,
    lastUpdated: true,
    // Head tags aren't rewritten for `base`, unlike the logo and hero image.
    head: [
        ['link', { rel: 'icon', type: 'image/svg+xml', href: `${base}calends-app-icon.svg` }],
        ['meta', { name: 'theme-color', content: '#121212' }],
    ],

    themeConfig: {
        logo: { light: '/calends-mark.svg', dark: '/calends-mark-dark.svg', alt: 'Calends' },
        nav: [
            { text: 'Guide', link: '/guide/getting-started' },
            { text: 'Views', link: '/views/month' },
        ],
        sidebar: [
            {
                text: 'Guide',
                items: [
                    { text: 'Getting started', link: '/guide/getting-started' },
                    { text: 'React', link: '/guide/react' },
                    { text: 'Styling', link: '/guide/styling' },
                    { text: 'Interactions', link: '/guide/interactions' },
                    { text: 'Multiple calendars', link: '/guide/sources' },
                    { text: 'Theming the recipes', link: '/guide/theming' },
                ],
            },
            {
                text: 'Views',
                items: [
                    { text: 'Month', link: '/views/month' },
                    { text: 'Time grid', link: '/views/time-grid' },
                    { text: 'Resources', link: '/views/resources' },
                    { text: 'Timeline', link: '/views/timeline' },
                    { text: 'Gantt', link: '/views/gantt' },
                ],
            },
        ],
        socialLinks: [{ icon: 'github', link: repo }],
        editLink: { pattern: `${repo}/edit/main/docs/:path`, text: 'Edit this page on GitHub' },
        search: { provider: 'local' },
        outline: [2, 3],
        footer: { message: 'Released under the MIT License.' },
    },

    buildEnd: ({ outDir }) => writeRegistry(outDir),

    vite: {
        // Only the React demo's TSX, so it leaves the Vue SFCs to VitePress.
        plugins: [tailwindcss(), react({ include: /\.tsx$/ })],
        resolve: {
            // Source, not dist: the docs track the library without a build step, and HMR reaches it.
            alias: {
                '@calends/core': fromRoot('packages/core/src/index.ts'),
                '@calends/dom': fromRoot('packages/dom/src/index.ts'),
                '@calends/vue': fromRoot('packages/vue/src/index.ts'),
                '@calends/react': fromRoot('packages/react/src/index.ts'),
                '@recipes': fromRoot('recipes'),
                '@recipes-react': fromRoot('recipes-react'),
                // The React recipes' popover; in an app it's the one shadcn/ui installed.
                '@/components/ui': fromRoot('recipes-react/ui'),
            },
            // The library, recipes, and docs must share one Vue and one React, or context breaks.
            dedupe: ['vue', 'reka-ui', 'react', 'react-dom'],
        },
    },
});
