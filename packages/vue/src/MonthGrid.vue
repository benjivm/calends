<script setup lang="ts">
import { nextTick } from 'vue';
import { monthGridKeyTarget } from '@calends/core';
import { focusCell } from '@calends/dom';
import { Primitive, type PrimitiveProps } from './Primitive.js';
import { injectCalendarContext } from './useCalendar.js';

withDefaults(defineProps<PrimitiveProps>(), { as: 'div' });

const calendar = injectCalendarContext('MonthGrid');

/** Keys only steer focus from a day cell, so arrows inside an event link or an input still work. */
async function onKeydown(event: KeyboardEvent) {
    const grid = event.currentTarget as HTMLElement;
    const cell = event.target instanceof HTMLElement ? event.target : null;

    if (cell?.getAttribute('role') !== 'gridcell') {
        return;
    }

    const target = monthGridKeyTarget(
        event,
        calendar.focusedDate.value,
        calendar.weekStartsOn.value,
    );

    if (!target) {
        return;
    }

    event.preventDefault();
    calendar.focusDate(target);

    await focusCell(grid, `[data-date="${target.toString()}"]`, nextTick);
}
</script>

<template>
    <Primitive
        :as="as"
        :as-child="asChild"
        role="grid"
        :aria-label="calendar.title.value"
        @keydown="onKeydown"
        @pointerdown="calendar.startSelection"
    >
        <slot
            :grid="calendar.grid.value"
            :weekdays="calendar.grid.value.weekdays"
            :weeks="calendar.grid.value.weeks"
        />
    </Primitive>
</template>
