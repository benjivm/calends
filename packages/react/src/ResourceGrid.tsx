import type { KeyboardEvent, PointerEvent, ReactNode } from 'react';
import {
    resourceGridKeyTarget,
    type ResourceDay,
    type ResourceGrid as ResourceGridData,
    type ResourceRow,
} from '@calends/core';
import { focusCell } from '@calends/dom';
import { useCalendarContext, useCalendarStore } from './context.js';
import { composeHandlers, Primitive, type PrimitiveElementProps } from './Primitive.js';
import { cssVars } from './style.js';

export interface ResourceGridRenderProps {
    grid: ResourceGridData;
    days: ResourceDay[];
    rows: ResourceRow[];
}

export type ResourceGridProps = PrimitiveElementProps<{
    children?: ReactNode | ((props: ResourceGridRenderProps) => ReactNode);
}>;

/** Exposes the day count as `--day-count` so the recipe can size its columns. */
export function ResourceGrid({
    children,
    style,
    onKeyDown,
    onPointerDown,
    ...props
}: ResourceGridProps) {
    const calendar = useCalendarContext('ResourceGrid');
    const store = useCalendarStore('ResourceGrid');
    const grid = calendar.resourceGrid;

    /** Keys only steer focus from a cell, so arrows inside an event link still work. */
    function steerFocus(event: KeyboardEvent<HTMLElement>) {
        const root = event.currentTarget;
        const cell = event.target instanceof HTMLElement ? event.target : null;

        if (cell?.getAttribute('role') !== 'gridcell') return;

        const { focusedDate, focusedRow } = store.getState();
        const target = resourceGridKeyTarget(
            event,
            { date: focusedDate, row: focusedRow },
            { range: calendar.range, view: calendar.view, rowCount: grid.rows.length },
        );

        if (!target) return;

        event.preventDefault();
        calendar.setFocusedRow(target.row);
        calendar.focusDate(target.date);
        void focusCell(
            root,
            `[data-row="${target.row}"][data-date="${target.date.toString()}"]`,
            calendar.afterRender,
        );
    }

    return (
        <Primitive
            role="grid"
            aria-label={calendar.title}
            {...props}
            style={{ ...style, ...cssVars({ '--day-count': grid.days.length }) }}
            onKeyDown={composeHandlers(onKeyDown, steerFocus)}
            onPointerDown={composeHandlers(onPointerDown, (event: PointerEvent<HTMLElement>) => {
                calendar.startSelection(event.nativeEvent);
            })}
        >
            {typeof children === 'function'
                ? children({ grid, days: grid.days, rows: grid.rows })
                : children}
        </Primitive>
    );
}
