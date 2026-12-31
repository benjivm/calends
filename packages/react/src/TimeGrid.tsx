import type { KeyboardEvent, PointerEvent, ReactNode } from 'react';
import {
    timeGridKeyTarget,
    type EventSegment,
    type TimeGrid as TimeGridData,
    type TimeGridDay,
} from '@calends/core';
import { focusCell, focusTarget } from '@calends/dom';
import { useCalendarContext, useCalendarStore } from './context.js';
import { composeHandlers, Primitive, type PrimitiveElementProps } from './Primitive.js';
import { cssVars } from './style.js';

export interface TimeGridRenderProps {
    grid: TimeGridData;
    days: TimeGridDay[];
    allDay: { segments: EventSegment[]; laneCount: number };
    hours: number[];
}

export type TimeGridProps = PrimitiveElementProps<{
    children?: ReactNode | ((props: TimeGridRenderProps) => ReactNode);
}>;

const COLUMN = '[data-drop="time"]';

/**
 * Exposes `--day-count` and `--window-minutes` so the recipe can size columns and turn an
 * event's minutes into a position. Day columns take roving focus; arrows step into their events.
 */
export function TimeGrid({ children, style, onKeyDown, onPointerDown, ...props }: TimeGridProps) {
    const calendar = useCalendarContext('TimeGrid');
    const store = useCalendarStore('TimeGrid');

    function focusDay(grid: HTMLElement, date: Temporal.PlainDate) {
        calendar.focusDate(date);
        void focusCell(grid, `${COLUMN}[data-date="${date.toString()}"]`, calendar.afterRender);
    }

    /**
     * From a day column: Left and Right change day, Home and End go to the period's ends, PageUp
     * and PageDown page it, and Down or Up enter its first or last event. From an event's own focus
     * target: Up and Down step through the column's events (Up from the first returns to the
     * column), and Left and Right go to the next day. Anything else inside an event, like an
     * input, keeps its keys.
     */
    function steerFocus(event: KeyboardEvent<HTMLElement>) {
        const grid = event.currentTarget;
        const target = event.target instanceof HTMLElement ? event.target : null;
        const column = target?.closest<HTMLElement>(COLUMN);

        if (!target || !column || event.altKey || event.metaKey || event.ctrlKey) return;

        const events = [...column.querySelectorAll<HTMLElement>('[data-event-id]')];

        if (target === column) {
            const entry =
                event.key === 'ArrowDown'
                    ? events[0]
                    : event.key === 'ArrowUp'
                      ? events.at(-1)
                      : null;

            if (entry) {
                event.preventDefault();
                focusTarget(entry)?.focus();

                return;
            }

            const date = timeGridKeyTarget(event, store.getState().focusedDate, {
                range: calendar.range,
                view: calendar.view,
            });

            if (date) {
                event.preventDefault();
                focusDay(grid, date);
            }

            return;
        }

        const current = events.find((element) => element.contains(target));

        if (!current || focusTarget(current) !== target) return;

        const index = events.indexOf(current);

        switch (event.key) {
            case 'ArrowDown':
                event.preventDefault();
                focusTarget(events[index + 1])?.focus();
                break;
            case 'ArrowUp':
                event.preventDefault();
                (index ? focusTarget(events[index - 1]) : column)?.focus();
                break;
            case 'ArrowLeft':
            case 'ArrowRight': {
                event.preventDefault();

                const day = Temporal.PlainDate.from(column.dataset.date ?? '');

                focusDay(grid, day.add({ days: event.key === 'ArrowLeft' ? -1 : 1 }));
                break;
            }
        }
    }

    const grid = calendar.timeGrid;

    return (
        <Primitive
            role="group"
            aria-label={calendar.title}
            {...props}
            style={{
                ...style,
                ...cssVars({
                    '--day-count': grid.days.length,
                    '--window-minutes': grid.windowMinutes,
                    '--all-day-lanes': grid.allDay.laneCount,
                }),
            }}
            onKeyDown={composeHandlers(onKeyDown, steerFocus)}
            onPointerDown={composeHandlers(onPointerDown, (event: PointerEvent<HTMLElement>) => {
                calendar.startSelection(event.nativeEvent);
            })}
        >
            {typeof children === 'function'
                ? children({ grid, days: grid.days, allDay: grid.allDay, hours: grid.hours })
                : children}
        </Primitive>
    );
}
