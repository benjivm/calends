import type { KeyboardEvent, PointerEvent, ReactNode } from 'react';
import {
    monthGridKeyTarget,
    type MonthGrid as MonthGridData,
    type MonthWeek as MonthWeekData,
} from '@calends/core';
import { focusCell } from '@calends/dom';
import { useCalendarContext, useCalendarStore } from './context.js';
import { composeHandlers, Primitive, type PrimitiveElementProps } from './Primitive.js';

export interface MonthGridRenderProps {
    grid: MonthGridData;
    weekdays: Temporal.PlainDate[];
    weeks: MonthWeekData[];
}

export type MonthGridProps = PrimitiveElementProps<{
    children?: ReactNode | ((props: MonthGridRenderProps) => ReactNode);
}>;

export function MonthGrid({ children, onKeyDown, onPointerDown, ...props }: MonthGridProps) {
    const calendar = useCalendarContext('MonthGrid');
    const store = useCalendarStore('MonthGrid');

    /** Keys only steer focus from a day cell, so arrows inside an event link or an input still work. */
    function steerFocus(event: KeyboardEvent<HTMLElement>) {
        const grid = event.currentTarget;
        const cell = event.target instanceof HTMLElement ? event.target : null;

        if (cell?.getAttribute('role') !== 'gridcell') return;

        const target = monthGridKeyTarget(
            event,
            store.getState().focusedDate,
            calendar.weekStartsOn,
        );

        if (!target) return;

        event.preventDefault();
        calendar.focusDate(target);
        void focusCell(grid, `[data-date="${target.toString()}"]`, calendar.afterRender);
    }

    const { grid } = calendar;

    return (
        <Primitive
            role="grid"
            aria-label={calendar.title}
            {...props}
            onKeyDown={composeHandlers(onKeyDown, steerFocus)}
            onPointerDown={composeHandlers(onPointerDown, (event: PointerEvent<HTMLElement>) => {
                calendar.startSelection(event.nativeEvent);
            })}
        >
            {typeof children === 'function'
                ? children({ grid, weekdays: grid.weekdays, weeks: grid.weeks })
                : children}
        </Primitive>
    );
}
