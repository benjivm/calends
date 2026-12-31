import { useMemo, type ReactNode } from 'react';
import type { CalendarEventInput, CalendarView } from '@calends/core';
import {
    CalendarContext,
    CalendarStoreContext,
    useCalendarState,
    type CalendarContextValue,
} from './context.js';
import { composeRefs, Primitive, type PrimitiveElementProps } from './Primitive.js';
import { visuallyHidden } from './style.js';
import { useCalendarRoot, type CalendarOptions } from './useCalendarRoot.js';

export interface CalendarRootRenderProps {
    date: Temporal.PlainDate;
    view: CalendarView;
    title: string;
    visibleRange: { start: Temporal.PlainDate; end: Temporal.PlainDate };
    prev: () => void;
    next: () => void;
    goToToday: () => void;
    setView: (view: CalendarView) => void;
    goToDay: (date: Temporal.PlainDate) => void;
}

export type CalendarRootProps<T extends CalendarEventInput> = PrimitiveElementProps<
    CalendarOptions<T> & {
        children?: ReactNode | ((props: CalendarRootRenderProps) => ReactNode);
    }
>;

/** Its own component, so an announcement re-renders the live region and nothing else. */
function Announcement() {
    return useCalendarState((state) => state.announcement);
}

export function CalendarRoot<T extends CalendarEventInput>({
    date,
    defaultDate,
    onDateChange,
    view,
    defaultView,
    onViewChange,
    events,
    weekStartsOn,
    timeZone,
    locale,
    labels,
    fixedWeeks,
    maxLanes,
    today,
    now,
    resources,
    getResourceIds,
    unassigned,
    slotMinMinutes,
    slotMaxMinutes,
    slotMinutes,
    ganttScale,
    ganttLinks,
    editable,
    selectable,
    snapMinutes,
    canEdit,
    onEventDrop,
    onEventResize,
    onRangeSelect,
    as = 'div',
    asChild = false,
    ref,
    children,
    ...attributes
}: CalendarRootProps<T>) {
    const { calendar, store, attach } = useCalendarRoot<T>({
        date,
        defaultDate,
        onDateChange,
        view,
        defaultView,
        onViewChange,
        events,
        weekStartsOn,
        timeZone,
        locale,
        labels,
        fixedWeeks,
        maxLanes,
        today,
        now,
        resources,
        getResourceIds,
        unassigned,
        slotMinMinutes,
        slotMaxMinutes,
        slotMinutes,
        ganttScale,
        ganttLinks,
        editable,
        selectable,
        snapMinutes,
        canEdit,
        onEventDrop,
        onEventResize,
        onRangeSelect,
    });
    const composedRef = useMemo(() => composeRefs(attach, ref), [attach, ref]);

    return (
        <CalendarStoreContext value={store}>
            <CalendarContext value={calendar as unknown as CalendarContextValue}>
                <Primitive
                    {...attributes}
                    ref={composedRef}
                    as={as}
                    asChild={asChild}
                    data-view={calendar.view}
                >
                    {typeof children === 'function'
                        ? children({
                              date: calendar.date,
                              view: calendar.view,
                              title: calendar.title,
                              visibleRange: calendar.visibleRange,
                              prev: calendar.prev,
                              next: calendar.next,
                              goToToday: calendar.goToToday,
                              setView: calendar.setView,
                              goToDay: calendar.goToDay,
                          })
                        : children}
                    {!asChild && (
                        <div
                            aria-live="polite"
                            style={visuallyHidden}
                        >
                            <Announcement />
                        </div>
                    )}
                </Primitive>
            </CalendarContext>
        </CalendarStoreContext>
    );
}
