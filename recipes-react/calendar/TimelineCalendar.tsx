'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import type {
    CalendarEvent,
    CalendarEventInput,
    CalendarResource,
    ResourceId,
    TimelineItem,
    TimelineRow as TimelineRowData,
    WeekDay,
} from '@calends/core';
import {
    CalendarRoot,
    cssVars,
    EventResizeHandle,
    Timeline,
    TimelineEvent,
    TimelineNow,
    TimelineRow,
    TimelineSelection,
    TimelineTrack,
    type EventDropDetail,
    type RangeSelectDetail,
} from '@calends/react';
import { CalendarToolbar } from './CalendarToolbar';

export interface TimelineCalendarEvent extends CalendarEventInput {
    title?: string;
    /** Any CSS color, like `var(--chart-1)`, to tint the default bar. Defaults to `primary`. */
    color?: string;
}

export interface TimelineCalendarResource extends CalendarResource {
    title?: string;
    name?: string;
}

export interface TimelineCalendarProps<
    T extends TimelineCalendarEvent,
    R extends TimelineCalendarResource,
> {
    events?: readonly T[];
    resources?: readonly R[];
    getResourceIds?: (event: T) => readonly ResourceId[] | null | undefined;
    resourceLabel?: (resource: R) => string;
    resourceHeading?: string;
    /** Names a trailing row for events that match no resource; leave unset to drop them. */
    unassignedLabel?: string;
    view?: 'day' | 'week';
    /** The date shown, controlled. Pair it with `onDateChange`, or use `defaultDate` instead. */
    date?: Temporal.PlainDate;
    defaultDate?: Temporal.PlainDate;
    onDateChange?: (date: Temporal.PlainDate) => void;
    /** First and last hour on each day's stretch of the axis. */
    startHour?: number;
    endHour?: number;
    slotMinutes?: number;
    /** Hour the track scrolls to when it first renders, on today if it's in view. */
    scrollToHour?: number;
    weekStartsOn?: WeekDay;
    timeZone?: string;
    locale?: string;
    /** Lets events be moved and resized; handle `onEventDrop` and `onEventResize` to commit. */
    editable?: boolean;
    /** Lets people click or drag across empty hours to select a range; handle `onRangeSelect`. */
    selectable?: boolean;
    snapMinutes?: number;
    canEdit?: (event: T) => boolean;
    onEventDrop?: (detail: EventDropDetail<T>) => void;
    onEventResize?: (detail: EventDropDetail<T>) => void;
    onRangeSelect?: (detail: RangeSelectDetail) => void;
    /** Sits at the far end of the toolbar. */
    toolbar?: ReactNode;
    /** Replaces a row's label. */
    renderResource?: (props: { resource: R | null; row: TimelineRowData }) => ReactNode;
    /** Replaces an event's content. It renders inside the event: style it with `in-data-*`. */
    renderEvent?: (props: {
        event: T;
        item: TimelineItem;
        resource: R | null;
        timeLabel: string;
    }) => ReactNode;
}

const defaultResourceLabel = (resource: TimelineCalendarResource) =>
    resource.title ?? resource.name ?? String(resource.id);

/**
 * Hours run left to right across a day or week, with one row per resource, or a single row when
 * `resources` is left unset. `renderEvent` renders inside the positioned event, which carries the
 * state attributes: style its content with `in-data-*` variants.
 */
export function TimelineCalendar<
    T extends TimelineCalendarEvent,
    R extends TimelineCalendarResource,
>({
    events = [],
    resources,
    getResourceIds,
    resourceLabel = defaultResourceLabel,
    resourceHeading = 'Resource',
    unassignedLabel,
    view = 'day',
    date,
    defaultDate,
    onDateChange,
    startHour = 0,
    endHour = 24,
    slotMinutes = 60,
    scrollToHour = 7,
    weekStartsOn = 7,
    timeZone,
    locale,
    editable,
    selectable,
    snapMinutes = 15,
    canEdit,
    onEventDrop,
    onEventResize,
    onRangeSelect,
    toolbar,
    renderResource,
    renderEvent,
}: TimelineCalendarProps<T, R>) {
    const scrollerRef = useRef<HTMLDivElement>(null);

    // Scrolls the track to `scrollToHour`, on today when it's in view: on mount and when the view
    // changes, not when paging.
    useLayoutEffect(() => {
        const container = scrollerRef.current;
        const day =
            container?.querySelector<HTMLElement>('[data-day][data-today]') ??
            container?.querySelector<HTMLElement>('[data-day]');
        const label = container?.querySelector<HTMLElement>('[data-label-column]');

        if (!container || !day) return;

        const containerLeft = container.getBoundingClientRect().left;
        const dayBox = day.getBoundingClientRect();
        const fraction = (scrollToHour - startHour) / (endHour - startHour);
        const target = dayBox.left - containerLeft + container.scrollLeft + dayBox.width * fraction;

        container.scrollLeft = Math.max(target - (label?.offsetWidth ?? 0) - 16, 0);
    }, [view, startHour, endHour, scrollToHour]);

    // Inside the views the resource type is erased, so the recipe restores its own.
    const resourceOf = (row: TimelineRowData) => row.resource as R | null;

    const labelFor = (row: TimelineRowData) => {
        const resource = resourceOf(row);

        return resource ? resourceLabel(resource) : unassignedLabel;
    };

    const slotLabel = (minutes: number) =>
        Temporal.PlainTime.from({
            hour: Math.floor(minutes / 60),
            minute: minutes % 60,
        }).toLocaleString(locale, {
            hour: 'numeric',
            minute: minutes % 60 ? '2-digit' : undefined,
        });

    const timeLabel = (event: CalendarEvent) =>
        event.allDay
            ? 'All day'
            : event.start.toLocaleString(locale, { hour: 'numeric', minute: '2-digit' });

    return (
        <CalendarRoot
            date={date}
            defaultDate={defaultDate}
            onDateChange={onDateChange}
            view={view}
            events={events}
            resources={resources}
            getResourceIds={getResourceIds}
            unassigned={Boolean(unassignedLabel)}
            weekStartsOn={weekStartsOn}
            timeZone={timeZone}
            locale={locale}
            slotMinMinutes={startHour * 60}
            slotMaxMinutes={endHour * 60}
            slotMinutes={slotMinutes}
            editable={editable}
            selectable={selectable}
            snapMinutes={snapMinutes}
            canEdit={canEdit}
            onEventDrop={onEventDrop}
            onEventResize={onEventResize}
            onRangeSelect={onRangeSelect}
            className="flex flex-col gap-3"
        >
            <CalendarToolbar>{toolbar}</CalendarToolbar>

            <Timeline
                className={`overflow-hidden rounded-lg border border-border bg-card text-card-foreground shadow-xs [--slot-width:4rem] ${resources ? '[--label-width:12rem]' : '[--label-width:0rem]'}`}
            >
                {({ days, rows }) => (
                    <div
                        ref={scrollerRef}
                        className="overflow-x-auto"
                    >
                        <div className="relative min-w-[calc(var(--label-width)+var(--slot-count)*var(--slot-width))]">
                            <div className="grid grid-cols-[var(--label-width)_minmax(0,1fr)] border-b border-border bg-muted">
                                <div
                                    data-label-column
                                    className={`sticky left-0 z-20 row-span-2 flex items-end bg-muted text-xs font-medium text-muted-foreground ${resources ? 'border-r border-border px-3 py-1.5' : ''}`}
                                >
                                    {resources && resourceHeading}
                                </div>

                                <div className="relative h-7 border-b border-border">
                                    {days.map((day) => (
                                        <div
                                            key={day.date.toString()}
                                            data-day
                                            data-today={day.isToday ? '' : undefined}
                                            className="absolute inset-y-0 left-[calc(var(--day-offset)/var(--axis-minutes)*100%)] flex w-[calc(var(--window-minutes)/var(--axis-minutes)*100%)] items-center gap-1.5 border-l border-border px-2 text-xs font-medium text-foreground/80 first:border-l-0 data-today:text-primary"
                                            style={cssVars({ '--day-offset': day.offset })}
                                        >
                                            {day.date.toLocaleString(locale, {
                                                weekday: 'short',
                                                month: 'short',
                                                day: 'numeric',
                                            })}
                                        </div>
                                    ))}
                                </div>

                                <div className="relative h-6">
                                    {days.map((day) =>
                                        day.slots.map((slot) => (
                                            <span
                                                key={`${day.date.toString()}-${slot}`}
                                                className="absolute top-1 left-[calc((var(--day-offset)+var(--slot)-var(--slot-min))/var(--axis-minutes)*100%)] pl-1 text-xs text-muted-foreground"
                                                style={cssVars({
                                                    '--day-offset': day.offset,
                                                    '--slot': slot,
                                                    '--slot-min': day.slots[0],
                                                })}
                                            >
                                                {slotLabel(slot)}
                                            </span>
                                        )),
                                    )}
                                </div>
                            </div>

                            {rows.map((row) => (
                                <TimelineRow
                                    key={row.resource?.id ?? 'unassigned'}
                                    row={row}
                                    aria-label={labelFor(row)}
                                    className="grid min-h-[calc(var(--row-lanes)*1.625rem+0.5rem)] grid-cols-[var(--label-width)_minmax(0,1fr)] border-b border-border last:border-b-0"
                                >
                                    <div
                                        className={`sticky left-0 z-20 flex min-w-0 items-center bg-card ${resources ? 'border-r border-border px-3' : ''}`}
                                    >
                                        {resources &&
                                            (renderResource ? (
                                                renderResource({ resource: resourceOf(row), row })
                                            ) : (
                                                <span
                                                    className={`truncate text-sm font-medium ${row.resource ? 'text-foreground' : 'text-muted-foreground italic'}`}
                                                >
                                                    {labelFor(row)}
                                                </span>
                                            ))}
                                    </div>

                                    <TimelineTrack
                                        row={row}
                                        className="relative bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px)] bg-size-[calc(100%/var(--slot-count))_100%]"
                                    >
                                        {row.items.map((item) => (
                                            <TimelineEvent
                                                key={item.event.id}
                                                item={item}
                                                resourceId={
                                                    resources
                                                        ? (row.resource?.id ?? null)
                                                        : undefined
                                                }
                                                className="absolute top-[calc(0.25rem+var(--event-lane)*1.625rem)] left-[calc(var(--event-offset)+1px)] z-10 h-6 w-[max(calc(var(--event-length)-2px),0.75rem)] rounded-sm data-dragging:pointer-events-none data-dragging:z-30 data-dragging:shadow-lg data-editable:cursor-grab data-editable:select-none data-editable:[-webkit-touch-callout:none] data-ends-after:rounded-r-none data-past:opacity-60 data-starts-before:rounded-l-none"
                                            >
                                                {renderEvent ? (
                                                    renderEvent({
                                                        event: item.event.source as T,
                                                        item,
                                                        resource: resourceOf(row),
                                                        timeLabel: timeLabel(item.event),
                                                    })
                                                ) : (
                                                    <EventLabel
                                                        event={item.event}
                                                        timeLabel={timeLabel(item.event)}
                                                        editable={editable}
                                                    />
                                                )}
                                                {!item.startsBefore && (
                                                    <EventResizeHandle
                                                        edge="start"
                                                        className="absolute inset-y-0 left-0 z-10 w-1.5 cursor-ew-resize pointer-coarse:w-3"
                                                    />
                                                )}
                                                {!item.endsAfter && (
                                                    <EventResizeHandle
                                                        edge="end"
                                                        className="absolute inset-y-0 right-0 z-10 w-1.5 cursor-ew-resize pointer-coarse:w-3"
                                                    />
                                                )}
                                            </TimelineEvent>
                                        ))}

                                        <TimelineSelection
                                            row={row}
                                            className="pointer-events-none absolute inset-y-1 left-(--selection-offset) z-5 w-(--selection-length) rounded-sm bg-primary/15 ring-1 ring-primary/40 ring-inset"
                                        />
                                    </TimelineTrack>
                                </TimelineRow>
                            ))}

                            <div className="pointer-events-none absolute inset-y-0 right-0 left-(--label-width)">
                                <TimelineNow className="absolute inset-y-0 left-(--now-offset) z-15 w-0.5 bg-red-500" />
                            </div>
                        </div>
                    </div>
                )}
            </Timeline>
        </CalendarRoot>
    );
}

function EventLabel({
    event,
    timeLabel,
    editable,
}: {
    event: CalendarEvent;
    timeLabel: string;
    editable: boolean | undefined;
}) {
    const source = event.source as TimelineCalendarEvent;

    return (
        <div
            tabIndex={editable ? 0 : undefined}
            style={cssVars({ '--event-color': source.color })}
            className="flex h-full items-center gap-1.5 overflow-hidden rounded-[inherit] border-l-3 border-l-(--event-color) bg-(--event-color)/10 px-1.5 text-xs leading-6 whitespace-nowrap text-foreground outline-none [--event-color:var(--primary)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset in-data-highlighted:bg-(--event-color)/20"
        >
            <span className="min-w-0 truncate font-semibold">{source.title ?? event.id}</span>
            <span className="min-w-0 shrink-[100] truncate text-muted-foreground">{timeLabel}</span>
        </div>
    );
}
