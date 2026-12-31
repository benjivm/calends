import { useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useState } from 'react';
import {
    assertTemporal,
    createGantt,
    createMonthGrid,
    createResourceGrid,
    createTimeGrid,
    createTimeline,
    isSamePeriod,
    localTimeZone,
    navigate,
    normalizeEvents,
    periodRange,
    periodTitle,
    resolveLabels,
    visibleMonthRange,
    type CalendarEvent,
    type CalendarEventInput,
    type CalendarLabels,
    type CalendarResource,
    type CalendarView,
    type GanttLinkInput,
    type GanttScale,
    type ResourceId,
    type WeekDay,
} from '@calends/core';
import {
    createClock,
    createInteractions,
    type DragState,
    type EventDropDetail,
    type InteractionState,
    type RangeSelectDetail,
} from '@calends/dom';
import { useStoreSelector, type CalendarContextValue } from './context.js';
import { createCalendarStore, type CalendarState } from './store.js';

export interface CalendarOptions<T extends CalendarEventInput> {
    /** The date shown, controlled. Pair it with `onDateChange`, or use `defaultDate` instead. */
    date?: Temporal.PlainDate;
    /** The starting date when `date` isn't controlled; without it, today. */
    defaultDate?: Temporal.PlainDate;
    onDateChange?: (date: Temporal.PlainDate) => void;
    /** The view, controlled. Pair it with `onViewChange`, or use `defaultView` instead. */
    view?: CalendarView;
    /** @defaultValue "month" */
    defaultView?: CalendarView;
    onViewChange?: (view: CalendarView) => void;
    events?: readonly T[];
    weekStartsOn?: WeekDay;
    timeZone?: string;
    locale?: string;
    /** Replaces some of the accessible names and announcements; the rest keep `defaultLabels`. */
    labels?: Partial<CalendarLabels>;
    fixedWeeks?: boolean;
    maxLanes?: number;
    today?: Temporal.PlainDate;
    /** Overrides the clock, for server rendering. Today follows it unless `today` is set. */
    now?: Temporal.ZonedDateTime;
    resources?: readonly CalendarResource[];
    getResourceIds?: (event: T) => readonly ResourceId[] | null | undefined;
    /** Adds a row for events whose resources aren't in `resources`. */
    unassigned?: boolean;
    /** The time grid's daily window, in minutes from midnight. */
    slotMinMinutes?: number;
    slotMaxMinutes?: number;
    /** Minutes per timeline header slot. */
    slotMinutes?: number;
    /** Column width of the Gantt view. */
    ganttScale?: GanttScale;
    /** Lines between Gantt rows, by event id. */
    ganttLinks?: readonly GanttLinkInput[];
    /** Lets events be moved and resized; the calendar reports the change and the app commits it. */
    editable?: boolean;
    /** Lets people drag across empty cells or hours to select a range. */
    selectable?: boolean;
    /** Minutes timed drags and selections snap to. */
    snapMinutes?: number;
    canEdit?: (event: T) => boolean;
    onEventDrop?: (detail: EventDropDetail<T>) => void;
    onEventResize?: (detail: EventDropDetail<T>) => void;
    onRangeSelect?: (detail: RangeSelectDetail) => void;
}

const NO_EVENTS: readonly never[] = [];
const NO_LINKS: readonly GanttLinkInput[] = [];

/** Builds each value on first read and keeps it, so a view only pays for the layouts it renders. */
function withLazy<Plain extends object, Lazy extends object>(
    plain: Plain,
    lazy: { [K in keyof Lazy]: () => Lazy[K] },
): Plain & Lazy {
    const result = { ...plain } as Plain & Lazy;

    for (const key of Object.keys(lazy) as (keyof Lazy & string)[]) {
        let cached: { value: Lazy[typeof key] } | undefined;

        Object.defineProperty(result, key, {
            enumerable: true,
            get: () => (cached ??= { value: lazy[key]() }).value,
        });
    }

    return result;
}

const selectPreview = <T extends CalendarEventInput>(state: CalendarState<T>) =>
    state.drag?.started ? state.drag : null;

/** Drag state changes on every pointer move; the layouts only care when the preview does. */
function samePreview<T extends CalendarEventInput>(a: DragState<T> | null, b: DragState<T> | null) {
    if (!a || !b) return a === b;

    return (
        a.event.id === b.event.id &&
        a.resourceId === b.resourceId &&
        a.preview.start.toString() === b.preview.start.toString() &&
        a.preview.end.toString() === b.preview.end.toString()
    );
}

const previewState = <T extends CalendarEventInput>(
    drag: DragState<T> | null,
): InteractionState<T> => ({ drag, selection: null, announcement: '' });

/** Temporal values compared by value, so a parent passing a fresh but equal one changes nothing. */
function usePlainDate(value: Temporal.PlainDate) {
    const key = value.toString();

    return useMemo(() => Temporal.PlainDate.from(key), [key]);
}

function useZonedDateTime(value: Temporal.ZonedDateTime) {
    const key = value.toString();

    return useMemo(() => Temporal.ZonedDateTime.from(key), [key]);
}

/** What the controller's getters read: the latest committed render, plus any setter since. */
interface Live<T extends CalendarEventInput> {
    options: CalendarOptions<T>;
    date: Temporal.PlainDate;
    view: CalendarView;
    weekStartsOn: WeekDay;
    timeZone: string;
    locale: string | undefined;
    labels: CalendarLabels;
    today: Temporal.PlainDate;
    events: readonly CalendarEvent<T>[];
    range: { start: Temporal.PlainDate; end: Temporal.PlainDate };
}

interface ReactSetters {
    setOwnDate: (date: Temporal.PlainDate) => void;
    setOwnView: (view: CalendarView) => void;
    rerender: () => void;
}

/**
 * The interaction controller, its store, and the actions, made once per root. The controller reads
 * its options long after a render, so they come from `live`, which the root updates on every commit.
 * Setters write `date` and `view` into it straight away too, so a handler that calls two sees the first.
 */
function createCalendarModel<T extends CalendarEventInput>(
    initial: Live<T>,
    { setOwnDate, setOwnView, rerender }: ReactSetters,
) {
    let live = initial;
    let rootElement: HTMLElement | null = null;
    const rendered: (() => void)[] = [];

    // Forces a commit, so the promise settles even when the state change rendered nothing.
    const afterRender = () =>
        new Promise<void>((resolve) => {
            rendered.push(resolve);
            rerender();
        });

    const controller = createInteractions<T>({
        events: () => live.events,
        resources: () => live.options.resources,
        getResourceIds: (event) => live.options.getResourceIds?.(event),
        timeZone: () => live.timeZone,
        locale: () => live.locale,
        labels: () => live.labels,
        rangeStart: () => live.range.start,
        rangeEnd: () => live.range.end,
        slotMinMinutes: () => live.options.slotMinMinutes,
        slotMaxMinutes: () => live.options.slotMaxMinutes,
        editable: () => live.options.editable,
        selectable: () => live.options.selectable,
        snapMinutes: () => live.options.snapMinutes,
        canEdit: (event) => live.options.canEdit?.(event) ?? true,
        onEventDrop: (detail) => live.options.onEventDrop?.(detail),
        onEventResize: (detail) => live.options.onEventResize?.(detail),
        onRangeSelect: (detail) => live.options.onRangeSelect?.(detail),
        onLeaveRange: (value) => focusDate(value),
        root: () => rootElement,
        afterRender,
    });

    const store = createCalendarStore(controller, {
        focusedDate: initial.date,
        focusedRow: 0,
        highlightedEventId: null,
    });

    function changeDate(value: Temporal.PlainDate) {
        live = { ...live, date: value };

        if (live.options.date === undefined) setOwnDate(value);

        live.options.onDateChange?.(value);
    }

    function setDate(value: Temporal.PlainDate) {
        changeDate(value);
        store.setFocus({ focusedDate: value });
    }

    function setView(value: CalendarView) {
        live = { ...live, view: value };

        if (live.options.view === undefined) setOwnView(value);

        live.options.onViewChange?.(value);
    }

    function focusDate(value: Temporal.PlainDate) {
        store.setFocus({ focusedDate: value });

        if (!isSamePeriod(value, live.date, live.view, live.weekStartsOn)) changeDate(value);
    }

    const page = (step: number) => setDate(navigate(live.date, live.view, step));

    return {
        controller,
        store,
        current: () => live,
        update: (next: Live<T>) => {
            live = next;
        },
        attach: (element: HTMLElement | null) => {
            rootElement = element;
        },
        /** Settles `afterRender` promises once the render they waited for has committed. */
        committed: () => {
            rendered.splice(0).forEach((resolve) => {
                resolve();
            });
        },
        actions: {
            setDate,
            setView,
            goToDay(value: Temporal.PlainDate) {
                setView('day');
                setDate(value);
            },
            focusDate,
            setFocusedDate: (value: Temporal.PlainDate) => store.setFocus({ focusedDate: value }),
            setFocusedRow: (row: number) => store.setFocus({ focusedRow: row }),
            setHighlightedEventId: (id: string | number | null) =>
                store.setFocus({ highlightedEventId: id }),
            prev: () => page(-1),
            next: () => page(1),
            goToToday: () => setDate(live.today),
            afterRender,
        },
    };
}

/**
 * The calendar behind `CalendarRoot`: controlled or uncontrolled date and view, the clock, the
 * layouts, and the interaction controller and its store.
 */
export function useCalendarRoot<T extends CalendarEventInput>(options: CalendarOptions<T>) {
    assertTemporal();

    const timeZone = useMemo(() => options.timeZone ?? localTimeZone(), [options.timeZone]);
    const weekStartsOn = options.weekStartsOn ?? 7;
    const { locale } = options;
    const labels = useMemo(() => resolveLabels(options.labels), [options.labels]);

    const [clock, setClock] = useState(() => Temporal.Now.zonedDateTimeISO(timeZone));
    const now = useZonedDateTime(options.now ?? clock);
    const today = usePlainDate(options.today ?? now.withTimeZone(timeZone).toPlainDate());

    const [ownDate, setOwnDate] = useState(
        () =>
            options.defaultDate ??
            options.today ??
            options.now?.withTimeZone(timeZone).toPlainDate() ??
            Temporal.Now.plainDateISO(timeZone),
    );
    const [ownView, setOwnView] = useState<CalendarView>(options.defaultView ?? 'month');
    const date = usePlainDate(options.date ?? ownDate);
    const view = options.view ?? ownView;

    const events = useMemo(
        () => normalizeEvents(options.events ?? NO_EVENTS, { timeZone }),
        [options.events, timeZone],
    );
    const range = useMemo(() => periodRange(date, view, weekStartsOn), [date, view, weekStartsOn]);

    const live: Live<T> = {
        options,
        date,
        view,
        weekStartsOn,
        timeZone,
        locale,
        labels,
        today,
        events,
        range,
    };
    const [, rerender] = useReducer((count: number) => count + 1, 0);
    const [model] = useState(() => createCalendarModel(live, { setOwnDate, setOwnView, rerender }));

    useLayoutEffect(() => {
        model.update(live);
    });

    const { controller, store, actions } = model;

    useLayoutEffect(() => {
        model.committed();
    });

    useEffect(
        () =>
            createClock(() => {
                const current = model.current();

                if (current.options.now === undefined) {
                    setClock(Temporal.Now.zonedDateTimeISO(current.timeZone));
                }
            }),
        [model],
    );

    useEffect(() => () => controller.dispose(), [controller]);

    // A shorter view can leave the focused day off screen, so the roving tab stop would vanish.
    useLayoutEffect(() => {
        const { focusedDate } = store.getState();

        if (
            Temporal.PlainDate.compare(focusedDate, range.start) < 0 ||
            Temporal.PlainDate.compare(focusedDate, range.end) > 0
        ) {
            store.setFocus({ focusedDate: date });
        }
    }, [store, range, date]);

    const preview = useStoreSelector(store, selectPreview<T>, samePreview<T>);
    const displayEvents = useMemo(
        () => controller.displayEvents(previewState(preview), events),
        [controller, preview, events],
    );
    const { getResourceIds } = options;
    const displayResourceIds = useCallback(
        (event: T) => controller.displayResourceIds(event, previewState(preview), getResourceIds),
        [controller, preview, getResourceIds],
    );

    const {
        resources,
        fixedWeeks = false,
        maxLanes,
        unassigned = false,
        slotMinMinutes = 0,
        slotMaxMinutes = 24 * 60,
        slotMinutes = 60,
        ganttScale = 'week',
        ganttLinks = NO_LINKS,
        editable = false,
        selectable = false,
    } = options;

    const calendar: CalendarContextValue<T> = useMemo(
        () =>
            withLazy(
                {
                    date,
                    view,
                    weekStartsOn,
                    timeZone,
                    locale,
                    labels,
                    now,
                    today,
                    events,
                    resources,
                    range,
                    visibleRange:
                        view === 'month'
                            ? visibleMonthRange(date, weekStartsOn, fixedWeeks)
                            : range,
                    title: periodTitle(date, view, weekStartsOn, locale),
                    editable,
                    selectable,
                    ...actions,
                    displayResourceIds,
                    canEdit: controller.canEdit,
                    isDragging: controller.isDragging,
                    selectedRange: controller.selectedRange,
                    startPointerDrag: controller.startPointerDrag,
                    startSelection: controller.startSelection,
                    handleEventKeydown: controller.handleEventKeydown,
                },
                {
                    grid: () =>
                        createMonthGrid({
                            date,
                            events: displayEvents,
                            weekStartsOn,
                            fixedWeeks,
                            maxLanes,
                            today,
                        }),
                    resourceGrid: () =>
                        createResourceGrid({
                            ...range,
                            resources: resources ?? [],
                            events: displayEvents,
                            getResourceIds: displayResourceIds,
                            unassigned,
                            today,
                        }),
                    timeGrid: () =>
                        createTimeGrid({
                            ...range,
                            events: displayEvents,
                            slotMinMinutes,
                            slotMaxMinutes,
                            today,
                        }),
                    timeline: () =>
                        createTimeline({
                            ...range,
                            events: displayEvents,
                            resources,
                            getResourceIds: displayResourceIds,
                            unassigned,
                            slotMinMinutes,
                            slotMaxMinutes,
                            slotMinutes,
                            today,
                        }),
                    gantt: () =>
                        createGantt({
                            events: displayEvents,
                            rangeEvents: events,
                            scale: ganttScale,
                            weekStartsOn,
                            today,
                            links: ganttLinks,
                        }),
                },
            ),
        [
            date,
            view,
            weekStartsOn,
            timeZone,
            locale,
            labels,
            now,
            today,
            events,
            resources,
            range,
            fixedWeeks,
            maxLanes,
            unassigned,
            slotMinMinutes,
            slotMaxMinutes,
            slotMinutes,
            ganttScale,
            ganttLinks,
            editable,
            selectable,
            actions,
            controller,
            displayEvents,
            displayResourceIds,
        ],
    );

    /** `attach` is the callback ref for the root element, which scopes drops and refocusing. */
    return { calendar, store, attach: model.attach };
}
