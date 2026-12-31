import { startOfWeek, type WeekDay } from './dates.js';
import { navigate, type CalendarView } from './navigation.js';

interface DateRange {
    start: Temporal.PlainDate;
    end: Temporal.PlainDate;
}

/** The parts of a key press the grids read; a DOM `KeyboardEvent` fits. */
export interface GridKey {
    key: string;
    shiftKey?: boolean;
    ctrlKey?: boolean;
}

/**
 * Where a key moves focus in the month grid: arrows by day and week, Home and End to the week's
 * ends, PageUp and PageDown by month (by year with Shift). Null for keys the grid doesn't use.
 */
export function monthGridKeyTarget(
    key: GridKey,
    from: Temporal.PlainDate,
    weekStartsOn: WeekDay,
): Temporal.PlainDate | null {
    switch (key.key) {
        case 'ArrowLeft':
            return from.subtract({ days: 1 });
        case 'ArrowRight':
            return from.add({ days: 1 });
        case 'ArrowUp':
            return from.subtract({ weeks: 1 });
        case 'ArrowDown':
            return from.add({ weeks: 1 });
        case 'Home':
            return startOfWeek(from, weekStartsOn);
        case 'End':
            return startOfWeek(from, weekStartsOn).add({ days: 6 });
        case 'PageUp':
            return from.subtract(key.shiftKey ? { years: 1 } : { months: 1 });
        case 'PageDown':
            return from.add(key.shiftKey ? { years: 1 } : { months: 1 });
        default:
            return null;
    }
}

/**
 * Where a key moves focus between time grid columns: Left and Right by day, Home and End to the
 * period's ends, PageUp and PageDown by period.
 */
export function timeGridKeyTarget(
    key: GridKey,
    from: Temporal.PlainDate,
    { range, view }: { range: DateRange; view: CalendarView },
): Temporal.PlainDate | null {
    switch (key.key) {
        case 'ArrowLeft':
            return from.subtract({ days: 1 });
        case 'ArrowRight':
            return from.add({ days: 1 });
        case 'Home':
            return range.start;
        case 'End':
            return range.end;
        case 'PageUp':
            return navigate(from, view, -1);
        case 'PageDown':
            return navigate(from, view, 1);
        default:
            return null;
    }
}

export interface ResourceGridCell {
    date: Temporal.PlainDate;
    row: number;
}

/**
 * Where a key moves focus in the resource grid: arrows by day and row, Home and End to the
 * period's ends (to the first and last rows with Ctrl), PageUp and PageDown by period.
 */
export function resourceGridKeyTarget(
    key: GridKey,
    { date, row }: ResourceGridCell,
    { range, view, rowCount }: { range: DateRange; view: CalendarView; rowCount: number },
): ResourceGridCell | null {
    const lastRow = rowCount - 1;

    switch (key.key) {
        case 'ArrowLeft':
            return { date: date.subtract({ days: 1 }), row };
        case 'ArrowRight':
            return { date: date.add({ days: 1 }), row };
        case 'ArrowUp':
            return { date, row: Math.max(row - 1, 0) };
        case 'ArrowDown':
            return { date, row: Math.min(row + 1, lastRow) };
        case 'Home':
            return key.ctrlKey ? { date, row: 0 } : { date: range.start, row };
        case 'End':
            return key.ctrlKey ? { date, row: lastRow } : { date: range.end, row };
        case 'PageUp':
            return { date: navigate(date, view, -1), row };
        case 'PageDown':
            return { date: navigate(date, view, 1), row };
        default:
            return null;
    }
}
