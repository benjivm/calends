import { readFileSync } from 'node:fs';

// Without the directive first, Next.js App Router treats every primitive as a server component.
const bundle = readFileSync(new URL('../dist/index.js', import.meta.url), 'utf8');

if (!/^(['"])use client\1;/.test(bundle)) {
    console.error("dist/index.js must start with 'use client'.");
    process.exit(1);
}
