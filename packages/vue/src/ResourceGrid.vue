<script setup lang="ts">
import { nextTick } from 'vue';
import { resourceGridKeyTarget } from '@calends/core';
import { focusCell } from '@calends/dom';
import { Primitive, type PrimitiveProps } from './Primitive.js';
import { injectCalendarContext } from './useCalendar.js';

/** Exposes the day count as `--day-count` so the recipe can size its columns. */
withDefaults(defineProps<PrimitiveProps>(), { as: 'div' });

const calendar = injectCalendarContext('ResourceGrid');

/** Keys only steer focus from a cell, so arrows inside an event link still work. */
async function onKeydown(event: KeyboardEvent) {
    const grid = event.currentTarget as HTMLElement;
    const cell = event.target instanceof HTMLElement ? event.target : null;

    if (cell?.getAttribute('role') !== 'gridcell') {
        return;
    }

    const target = resourceGridKeyTarget(
        event,
        { date: calendar.focusedDate.value, row: calendar.focusedRow.value },
        {
            range: calendar.range.value,
            view: calendar.view.value,
            rowCount: calendar.resourceGrid.value.rows.length,
        },
    );

    if (!target) {
        return;
    }

    event.preventDefault();
    calendar.focusedRow.value = target.row;
    calendar.focusDate(target.date);

    await focusCell(
        grid,
        `[data-row="${target.row}"][data-date="${target.date.toString()}"]`,
        nextTick,
    );
}
</script>

<template>
    <Primitive
        :as="as"
        :as-child="asChild"
        role="grid"
        :aria-label="calendar.title.value"
        :style="{ '--day-count': calendar.resourceGrid.value.days.length }"
        @keydown="onKeydown"
        @pointerdown="calendar.startSelection"
    >
        <slot
            :grid="calendar.resourceGrid.value"
            :days="calendar.resourceGrid.value.days"
            :rows="calendar.resourceGrid.value.rows"
        />
    </Primitive>
</template>
