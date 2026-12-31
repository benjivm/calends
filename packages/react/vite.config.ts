import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
    plugins: [react()],
    build: {
        lib: { entry: 'src/index.ts', formats: ['es'], fileName: 'index' },
        sourcemap: true,
        rolldownOptions: {
            external: [/^react(-dom)?(\/.*)?$/, '@calends/core', '@calends/dom'],
            // Next.js needs the client directive on the entry; Rolldown strips module directives.
            output: { banner: "'use client';" },
        },
    },
});
