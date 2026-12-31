<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue';
import type { Root } from 'react-dom/client';

/**
 * Mounts the React month demo inside the Vue site. React loads only on the page that uses this,
 * so the rest of the docs stay one runtime.
 */
const host = useTemplateRef<HTMLDivElement>('host');
let root: Root | undefined;
let unmounted = false;

onMounted(async () => {
    const [{ createElement }, { createRoot }, { MonthDemo }] = await Promise.all([
        import('react'),
        import('react-dom/client'),
        import('./react/MonthDemo'),
    ]);

    if (unmounted || !host.value) return;

    root = createRoot(host.value);
    root.render(createElement(MonthDemo));
});

onBeforeUnmount(() => {
    unmounted = true;
    root?.unmount();
});
</script>

<template>
    <div
        ref="host"
        class="calendar-demo vp-raw my-6"
    />
</template>
