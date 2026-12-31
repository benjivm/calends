<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { measureGanttLinks, type MeasuredGanttLink } from '@calends/dom';
import { injectCalendarContext } from './useCalendar.js';

/**
 * An SVG overlay of the links between rows. Lay it over the rows (absolute, the same box)
 * inside the scrolled content: it measures the rendered bars, so it follows any zoom, row
 * height, or drag preview. The slot draws each link from its `path` and `arrow`, and can end
 * its `link.label` at `labelPoint`: on the last leg, just before the arrow, in the successor's row.
 */
const props = withDefaults(
    defineProps<{
        /** How far in from a bar's ends a line may leave it, and how far it runs into the next, in pixels. */
        gap?: number;
        radius?: number;
        arrowSize?: number;
    }>(),
    { gap: 12, radius: 6, arrowSize: 5 },
);

const calendar = injectCalendarContext('GanttLinks');

const svg = ref<SVGSVGElement | null>(null);

const measured = shallowRef<MeasuredGanttLink[]>([]);

function measure() {
    if (svg.value) {
        measured.value = measureGanttLinks(svg.value, calendar.gantt.value.links, props);
    }
}

let frame = 0;

const scheduleMeasure = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(measure);
};

let observer: ResizeObserver | undefined;

onMounted(() => {
    observer = new ResizeObserver(scheduleMeasure);

    if (svg.value?.parentElement) {
        observer.observe(svg.value.parentElement);
    }

    void nextTick(scheduleMeasure);
});

onBeforeUnmount(() => {
    cancelAnimationFrame(frame);
    observer?.disconnect();
});

watch(calendar.gantt, () => nextTick(scheduleMeasure));

/** A highlighted bar lights its own links and dims the rest. */
const links = computed(() => {
    const highlighted = calendar.highlightedEventId.value;

    return measured.value.map((item) => {
        const touches =
            highlighted !== null &&
            (item.link.from.event.id === highlighted || item.link.to.event.id === highlighted);

        return { ...item, highlighted: touches, dimmed: highlighted !== null && !touches };
    });
});
</script>

<template>
    <svg
        ref="svg"
        aria-hidden="true"
    >
        <slot :links="links" />
    </svg>
</template>
