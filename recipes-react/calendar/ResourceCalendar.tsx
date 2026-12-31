'use client';

import type { ReactNode } from 'react';
import type {
    CalendarEvent,
    CalendarEventInput,
    CalendarResource,
    EventSegment,
    ResourceId,
    ResourceRow as ResourceRowData,
    WeekDay,
} from '@calends/core';
import {
    CalendarRoot,
    cssVars,
    EventBar,
    EventResizeHandle,
    ResourceCell,
    ResourceDayHeader,
    ResourceGrid,
    ResourceLabel,
    ResourceRow,
    type EventDropDetail,
    type RangeSelectDetail,
} from '@calends/react';
import { CalendarToolbar } from './CalendarToolbar';

export interface ResourceCalendarEvent extends CalendarEventInput {
    title?: string;
    /** Any CSS color, like `var(--chart-1)`, to tint the default bar. Defaults to `primary`. */
    color?: string;
}

export interface ResourceCalendarResource extends CalendarResource {
    title?: string;
    name?: string;
}

export interface ResourceCalendarProps<
    T extends ResourceCalendarEvent,
    R extends ResourceCalendarResource,
> {
    events?: readonly T[];
    resources?: readonly R[];
    /** Which resources an event belongs to. One with several shows in each of their rows. */
    getResourceIds: (event: T) => readonly ResourceId[] | null | undefined;
    resourceLabel?: (resource: R) => string;
    resourceHeading?: string;
    /** Names a trailing row for events that match no resource; leave unset to drop them. */
    unassignedLabel?: string;
    period?: 'week' | 'month';
    /** The date shown, controlled. Pair it with `onDateChange`, or use `defaultDate` instead. */
    date?: Temporal.PlainDate;
    defaultDate?: Temporal.PlainDate;
    onDateChange?: (date: Temporal.PlainDate) => void;
    weekStartsOn?: WeekDay;
    timeZone?: string;
    locale?: string;
    /** Lets events be moved and resized; handle `onEventDrop` and `onEventResize` to commit. */
    editable?: boolean;
    /** Lets people click or drag across empty days to select a range; handle `onRangeSelect`. */
    selectable?: boolean;
    snapMinutes?: number;
    canEdit?: (event: T) => boolean;
    /** Swaps the rows for placeholders while resources or events load; navigation stays usable. */
    loading?: boolean;
    onEventDrop?: (detail: EventDropDetail<T>) => void;
    onEventResize?: (detail: EventDropDetail<T>) => void;
    onRangeSelect?: (detail: RangeSelectDetail) => void;
    /** Sits at the far end of the toolbar. */
    toolbar?: ReactNode;
    /** Replaces a row's label. */
    renderResource?: (props: { resource: R | null; row: ResourceRowData }) => ReactNode;
    /** Replaces a bar's content. It renders inside the bar, so style it with `in-data-*` variants. */
    renderEvent?: (props: { event: T; segment: EventSegment; resource: R | null }) => ReactNode;
}

const defaultResourceLabel = (resource: ResourceCalendarResource) =>
    resource.title ?? resource.name ?? String(resource.id);

const bookedSummary = (row: ResourceRowData) =>
    row.busyDays ? `${row.busyDays} ${row.busyDays === 1 ? 'day' : 'days'} booked` : 'Free';

/**
 * Placeholder rows: a label width and bars as `[start, length]` fractions of the range, so they
 * scale from a week to a month.
 */
const skeletonRows = [
    { key: 1, label: 'w-28', bars: [[0, 0.43]] },
    {
        key: 2,
        label: 'w-36',
        bars: [
            [0.14, 0.29],
            [0.57, 0.43],
        ],
    },
    { key: 3, label: 'w-24', bars: [] },
    { key: 4, label: 'w-32', bars: [[0.29, 0.57]] },
    {
        key: 5,
        label: 'w-28',
        bars: [
            [0, 0.29],
            [0.71, 0.29],
        ],
    },
];

const skeletonColumn = ([start, length]: number[], dayCount: number) => {
    const first = Math.min(Math.round(start * dayCount), dayCount - 1);
    const span = Math.max(Math.round(length * dayCount), 1);

    return `${first + 2} / span ${Math.min(span, dayCount - first)}`;
};

/**
 * One row per resource across the days of a week or month, in the order of `resources`, idle ones
 * included. Like `MonthCalendar`, `renderEvent` renders inside the positioned bar: style it from
 * the bar's state with `in-data-*` variants.
 */
export function ResourceCalendar<
    T extends ResourceCalendarEvent,
    R extends ResourceCalendarResource,
>({
    events = [],
    resources = [],
    getResourceIds,
    resourceLabel = defaultResourceLabel,
    resourceHeading = 'Resource',
    unassignedLabel,
    period = 'week',
    date,
    defaultDate,
    onDateChange,
    weekStartsOn = 7,
    timeZone,
    locale,
    editable,
    selectable,
    snapMinutes = 15,
    canEdit,
    loading,
    onEventDrop,
    onEventResize,
    onRangeSelect,
    toolbar,
    renderResource,
    renderEvent,
}: ResourceCalendarProps<T, R>) {
    // Inside the views the resource type is erased, so the recipe restores its own.
    const resourceOf = (row: ResourceRowData) => row.resource as R | null;

    const labelFor = (row: ResourceRowData) => {
        const resource = resourceOf(row);

        return resource ? resourceLabel(resource) : unassignedLabel;
    };

    return (
        <CalendarRoot
            date={date}
            defaultDate={defaultDate}
            onDateChange={onDateChange}
            view={period}
            events={events}
            resources={resources}
            getResourceIds={getResourceIds}
            unassigned={Boolean(unassignedLabel)}
            weekStartsOn={weekStartsOn}
            timeZone={timeZone}
            locale={locale}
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

            <ResourceGrid
                aria-busy={loading || undefined}
                className={`overflow-x-auto rounded-lg border border-border bg-card text-card-foreground shadow-xs [--label-width:13rem] ${period === 'month' ? '[--day-min:2.5rem]' : '[--day-min:6rem]'}`}
            >
                {({ days, rows }) => {
                    const resourceOrder = rows.map((row) => row.resource?.id ?? null);

                    return (
                        <div className="min-w-[calc(var(--label-width)+var(--day-count)*var(--day-min))]">
                            <div
                                role="row"
                                className="grid grid-cols-[var(--label-width)_repeat(var(--day-count),minmax(var(--day-min),1fr))] border-b border-border bg-muted"
                            >
                                <div
                                    role="columnheader"
                                    className="sticky left-0 z-20 flex items-end border-r border-border bg-muted px-3 py-1.5 text-xs font-medium text-muted-foreground"
                                >
                                    {resourceHeading}
                                </div>
                                {days.map((day) => (
                                    <ResourceDayHeader
                                        key={day.date.toString()}
                                        day={day}
                                        className={`group flex border-r border-border py-1 text-xs text-muted-foreground last:border-r-0 ${period === 'month' ? 'flex-col items-center leading-tight' : 'items-baseline gap-1.5 px-2'}`}
                                    >
                                        {({ weekday }) => (
                                            <>
                                                <span className="font-medium">
                                                    {period === 'month'
                                                        ? weekday.slice(0, 2)
                                                        : weekday}
                                                </span>
                                                <span className="text-sm text-foreground/80 group-data-today:inline-flex group-data-today:size-6 group-data-today:items-center group-data-today:justify-center group-data-today:rounded-full group-data-today:bg-primary group-data-today:font-semibold group-data-today:text-primary-foreground">
                                                    {day.date.day}
                                                </span>
                                            </>
                                        )}
                                    </ResourceDayHeader>
                                ))}
                            </div>

                            {!loading &&
                                rows.map((row, rowIndex) => (
                                    <ResourceRow
                                        key={row.resource?.id ?? 'unassigned'}
                                        row={row}
                                        className="grid min-h-[calc(var(--row-lanes)*1.625rem+0.5rem)] grid-cols-[var(--label-width)_repeat(var(--day-count),minmax(var(--day-min),1fr))] border-b border-border last:border-b-0"
                                    >
                                        <ResourceLabel
                                            row={row}
                                            className="sticky left-0 z-20 flex min-w-0 flex-col justify-center border-r border-border bg-card px-3 py-1"
                                        >
                                            {renderResource ? (
                                                renderResource({ resource: resourceOf(row), row })
                                            ) : (
                                                <RowSummary
                                                    row={row}
                                                    label={labelFor(row)}
                                                />
                                            )}
                                        </ResourceLabel>

                                        {row.cells.map((cell) => (
                                            <ResourceCell
                                                key={cell.date.toString()}
                                                cell={cell}
                                                rowIndex={rowIndex}
                                                resourceLabel={labelFor(row)}
                                                resourceId={row.resource?.id ?? null}
                                                className="relative border-r border-border outline-none last:border-r-0 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset data-overlap:bg-red-500/8 data-selected:bg-primary/10 data-today:bg-primary/4 data-weekend:bg-muted/50"
                                            >
                                                {cell.segments.map((segment) => (
                                                    <EventBar
                                                        key={segment.event.id}
                                                        segment={segment}
                                                        resourceId={row.resource?.id ?? null}
                                                        keyboardAxes={{
                                                            horizontal: 'day',
                                                            vertical: 'resource',
                                                            resourceOrder,
                                                        }}
                                                        className="absolute top-[calc(0.25rem+var(--event-lane)*1.625rem)] left-(--inset-start) z-10 h-6 w-[calc(var(--event-span)*100%+(var(--event-span)-1)*1px-var(--inset-start)-var(--inset-end))] rounded-sm [--inset-end:0.25rem] [--inset-start:0.25rem] data-continues-after:rounded-r-none data-continues-after:[--inset-end:-1px] data-continues-before:rounded-l-none data-continues-before:[--inset-start:0px] data-dragging:pointer-events-none data-dragging:z-30 data-dragging:shadow-lg data-editable:cursor-grab data-editable:select-none data-editable:[-webkit-touch-callout:none] data-past:opacity-60"
                                                    >
                                                        {renderEvent ? (
                                                            renderEvent({
                                                                event: segment.event.source as T,
                                                                segment,
                                                                resource: resourceOf(row),
                                                            })
                                                        ) : (
                                                            <EventLabel
                                                                event={segment.event}
                                                                editable={editable}
                                                            />
                                                        )}
                                                        {!segment.continuesBefore && (
                                                            <EventResizeHandle
                                                                edge="start"
                                                                className="absolute inset-y-0 left-0 z-10 w-1.5 cursor-ew-resize pointer-coarse:w-3"
                                                            />
                                                        )}
                                                        {!segment.continuesAfter && (
                                                            <EventResizeHandle
                                                                edge="end"
                                                                className="absolute inset-y-0 right-0 z-10 w-1.5 cursor-ew-resize pointer-coarse:w-3"
                                                            />
                                                        )}
                                                    </EventBar>
                                                ))}
                                            </ResourceCell>
                                        ))}
                                    </ResourceRow>
                                ))}

                            {loading &&
                                skeletonRows.map((skeleton) => (
                                    <div
                                        key={skeleton.key}
                                        className="grid min-h-[calc(1.625rem+0.5rem)] grid-cols-[var(--label-width)_repeat(var(--day-count),minmax(var(--day-min),1fr))] border-b border-border last:border-b-0"
                                        aria-hidden="true"
                                    >
                                        <div className="sticky left-0 z-20 col-start-1 row-start-1 flex flex-col justify-center gap-1.5 border-r border-border bg-card px-3 py-2">
                                            <span
                                                className={`h-3.5 animate-pulse rounded-sm bg-muted motion-reduce:animate-none ${skeleton.label}`}
                                            />
                                            <span className="h-2.5 w-16 animate-pulse rounded-sm bg-muted motion-reduce:animate-none" />
                                        </div>
                                        {days.map((day, dayIndex) => (
                                            <div
                                                key={day.date.toString()}
                                                style={{ gridColumn: dayIndex + 2 }}
                                                className={`row-start-1 border-r border-border last:border-r-0 ${day.isWeekend ? 'bg-muted/50' : ''}`}
                                            />
                                        ))}
                                        {skeleton.bars.map((bar) => (
                                            <span
                                                key={bar[0]}
                                                style={{
                                                    gridColumn: skeletonColumn(bar, days.length),
                                                }}
                                                className="row-start-1 mx-1 h-6 animate-pulse self-center rounded-sm bg-muted motion-reduce:animate-none"
                                            />
                                        ))}
                                    </div>
                                ))}
                        </div>
                    );
                }}
            </ResourceGrid>
        </CalendarRoot>
    );
}

function RowSummary({ row, label }: { row: ResourceRowData; label: string | undefined }) {
    return (
        <>
            <span
                className={`truncate text-sm font-medium ${row.resource ? 'text-foreground' : 'text-muted-foreground italic'}`}
            >
                {label}
            </span>
            <span
                className={`truncate text-xs whitespace-nowrap ${row.busyDays ? 'text-muted-foreground' : 'text-green-700 dark:text-green-400'}`}
            >
                {bookedSummary(row)}
                {row.overlapDays > 0 && (
                    <span className="font-medium text-red-600 dark:text-red-400">
                        {' '}
                        · {row.overlapDays} double-booked
                    </span>
                )}
            </span>
        </>
    );
}

function EventLabel({ event, editable }: { event: CalendarEvent; editable: boolean | undefined }) {
    const source = event.source as ResourceCalendarEvent;

    return (
        <div
            tabIndex={editable ? 0 : undefined}
            style={cssVars({ '--event-color': source.color })}
            className="h-full truncate rounded-[inherit] bg-(--event-color)/10 px-1.5 text-xs leading-6 text-foreground outline-none [--event-color:var(--primary)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset in-data-highlighted:bg-(--event-color)/20"
        >
            {source.title ?? event.id}
        </div>
    );
}
