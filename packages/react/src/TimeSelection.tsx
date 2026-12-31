import type { ReactNode } from 'react';
import type { TimeGridDay } from '@calends/core';
import { percent } from '@calends/dom';
import { useCalendarContext, useCalendarState } from './context.js';
import { Primitive, type PrimitiveElementProps } from './Primitive.js';
import { sameSpan } from './store.js';
import { cssVars } from './style.js';

export type TimeSelectionProps = PrimitiveElementProps<{
    day: TimeGridDay;
    children?: ReactNode;
}>;

/**
 * The range being dragged out in one day's hours. Renders only in that day's column; exposes
 * `--selection-offset` and `--selection-length` as percentages of the window, and
 * `--selection-start` and `--selection-end` in minutes from its top.
 */
export function TimeSelection({ day, style, ...props }: TimeSelectionProps) {
    const { selectedRange, timeGrid } = useCalendarContext('TimeSelection');
    const range = useCalendarState((state) => {
        const selected = selectedRange(state);

        if (selected?.kind !== 'time' || !selected.startDate.equals(day.date)) return null;

        const offset = timeGrid.slotMinMinutes;

        return { start: selected.startMinutes - offset, end: selected.endMinutes - offset };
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
                    '--selection-offset': percent(range.start, timeGrid.windowMinutes),
                    '--selection-length': percent(range.end - range.start, timeGrid.windowMinutes),
                }),
            }}
        />
    );
}
