import { createContext, use, useRef, useSyncExternalStore } from 'react';
import type {
    CalendarEvent,
    CalendarEventInput,
    CalendarLabels,
    CalendarResource,
    CalendarView,
    createGantt,
    createMonthGrid,
    createResourceGrid,
    createTimeGrid,
    createTimeline,
    WeekDay,
} from '@calends/core';
import type { Interactions, SelectedRange } from '@calends/dom';
import type { CalendarState, CalendarStore } from './store.js';

interface DateRange {
    start: Temporal.PlainDate;
    end: Temporal.PlainDate;
}

/**
 * What `CalendarRoot` shares with every primitive below it. It changes only when the inputs or a
 * drag preview do; focus, hover, and drag state come from `useCalendarState` instead.
 */
export interface CalendarContextValue<T extends CalendarEventInput = CalendarEventInput> {
    date: Temporal.PlainDate;
    view: CalendarView;
    weekStartsOn: WeekDay;
    timeZone: string;
    locale: string | undefined;
    labels: CalendarLabels;
    now: Temporal.ZonedDateTime;
    today: Temporal.PlainDate;
    events: readonly CalendarEvent<T>[];
    resources: readonly CalendarResource[] | undefined;
    /** The period's own days; the month grid pads these out to whole weeks. */
    range: DateRange;
    /** The days on screen: whole weeks in the month view, the period otherwise. */
    visibleRange: DateRange;
    title: string;
    /** The layouts build on first read, so a view pays only for its own. */
    grid: ReturnType<typeof createMonthGrid<T>>;
    resourceGrid: ReturnType<typeof createResourceGrid<T, CalendarResource>>;
    timeGrid: ReturnType<typeof createTimeGrid<T>>;
    /** Without `resources`, the timeline is a single row of every event. */
    timeline: ReturnType<typeof createTimeline<T, CalendarResource>>;
    /** Fitted to the undragged events, so the axis holds still while a drag previews. */
    gantt: ReturnType<typeof createGantt<T>>;
    editable: boolean;
    selectable: boolean;
    setDate: (date: Temporal.PlainDate) => void;
    setView: (view: CalendarView) => void;
    /** Opens one day in the day view, like clicking a date in a month or week. */
    goToDay: (date: Temporal.PlainDate) => void;
    /** Moves focus, and pages the view when the date leaves the current period. */
    focusDate: (date: Temporal.PlainDate) => void;
    /** Moves the roving tab stop without paging, as focusing an outside day does. */
    setFocusedDate: (date: Temporal.PlainDate) => void;
    setFocusedRow: (row: number) => void;
    setHighlightedEventId: (id: string | number | null) => void;
    prev: () => void;
    next: () => void;
    goToToday: () => void;
    /** Resource ids with a dragged event moved to its preview row. */
    displayResourceIds: (event: T) => ReturnType<Interactions<T>['displayResourceIds']>;
    canEdit: Interactions<T>['canEdit'];
    /** Pass the state from `useCalendarState`, so the caller re-renders when it changes. */
    isDragging: (event: CalendarEvent<T>, state: CalendarState<T>) => boolean;
    selectedRange: (state: CalendarState<T>) => SelectedRange | null;
    /** Resolves once the root has committed a render, so a moved focus can find its new cell. */
    afterRender: () => Promise<void>;
    startPointerDrag: Interactions<T>['startPointerDrag'];
    startSelection: Interactions<T>['startSelection'];
    handleEventKeydown: Interactions<T>['handleEventKeydown'];
}

/** Children see events as plain `CalendarEventInput`, so the root's event type is erased here. */
export const CalendarContext = createContext<CalendarContextValue | null>(null);

/** Kept apart from `CalendarContext`, which changes, so state subscribers don't re-render with it. */
export const CalendarStoreContext = createContext<CalendarStore | null>(null);

function missingRoot(component: string): never {
    throw new Error(`<${component}> must be used inside <CalendarRoot>.`);
}

export function useCalendarContext(component: string): CalendarContextValue {
    return use(CalendarContext) ?? missingRoot(component);
}

/** The nearest `CalendarRoot`'s calendar. Pass the root's event type to get it back on events. */
export function useCalendar<
    T extends CalendarEventInput = CalendarEventInput,
>(): CalendarContextValue<T> {
    return useCalendarContext('useCalendar') as unknown as CalendarContextValue<T>;
}

export function useCalendarStore(component: string): CalendarStore {
    return use(CalendarStoreContext) ?? missingRoot(component);
}

/**
 * Subscribes to part of the calendar's focus, hover, and drag state, re-rendering only when the
 * selected value changes. Return a primitive, or pass `isEqual` for an object.
 */
export function useCalendarState<S, T extends CalendarEventInput = CalendarEventInput>(
    selector: (state: CalendarState<T>) => S,
    isEqual: (a: S, b: S) => boolean = Object.is,
): S {
    const store = useCalendarStore('useCalendarState') as unknown as CalendarStore<T>;

    return useStoreSelector(store, selector, isEqual);
}

export function useStoreSelector<S, T extends CalendarEventInput>(
    store: CalendarStore<T>,
    selector: (state: CalendarState<T>) => S,
    isEqual: (a: S, b: S) => boolean = Object.is,
): S {
    // Kept across renders and states while equal, so an object selection stays the same object.
    const lastRef = useRef<{
        state: CalendarState<T>;
        selector: typeof selector;
        value: S;
    }>(undefined);

    const getSelection = () => {
        const state = store.getState();
        const previous = lastRef.current;

        if (previous?.state === state && previous.selector === selector) return previous.value;

        const value = selector(state);

        lastRef.current = {
            state,
            selector,
            value: previous && isEqual(previous.value, value) ? previous.value : value,
        };

        return lastRef.current.value;
    };

    return useSyncExternalStore(store.subscribe, getSelection, getSelection);
}
