import type { ReactNode } from 'react';
import { daysBetween, type TimelineRow } from '@calends/core';
import { percent } from '@calends/dom';
import { useCalendarContext, useCalendarState } from './context.js';
import { Primitive, type PrimitiveElementProps } from './Primitive.js';
import { sameSpan } from './store.js';
import { cssVars } from './style.js';

export type TimelineSelectionProps = PrimitiveElementProps<{
    row: TimelineRow;
    children?: ReactNode;
}>;

/**
 * The range being dragged out along a row's hours. Renders only in that row; exposes
 * `--selection-offset` and `--selection-length` as percentages of the axis, and
 * `--selection-start` and `--selection-end` in axis minutes.
 */
export function TimelineSelection({ row, style, ...props }: TimelineSelectionProps) {
    const { selectedRange, timeline, resources } = useCalendarContext('TimelineSelection');
    const range = useCalendarState((state) => {
        const selected = selectedRange(state);
        const rowResource = resources ? (row.resource?.id ?? null) : undefined;

        if (selected?.kind !== 'axis' || selected.resourceId !== rowResource) return null;

        const { start, windowMinutes, slotMinMinutes } = timeline;
        const toAxis = (date: Temporal.PlainDate, minutes: number) =>
            daysBetween(start, date) * windowMinutes + minutes - slotMinMinutes;

        return {
            start: toAxis(selected.startDate, selected.startMinutes),
            end: toAxis(selected.endDate, selected.endMinutes),
        };
    }, sameSpan);

    if (!range) return null;

    return (
        <Primitive
            aria-hidden="true"
            {...props}
            style={{
                ...style,
                ...cssVars({
                    '--selection-start': range.start,
                    '--selection-end': range.end,
                    '--selection-offset': percent(range.start, timeline.axisMinutes),
                    '--selection-length': percent(range.end - range.start, timeline.axisMinutes),
                }),
            }}
        />
    );
}
