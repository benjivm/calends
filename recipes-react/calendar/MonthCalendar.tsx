'use client';

import type { ReactNode } from 'react';
import type {
    CalendarEvent,
    CalendarEventInput,
    EventSegment,
    MonthDay as MonthDayData,
    WeekDay,
} from '@calends/core';
import {
    CalendarRoot,
    cssVars,
    EventBar,
    EventResizeHandle,
    MonthDay,
    MonthDayMore,
    MonthGrid,
    MonthWeek,
    MonthWeekday,
    useCalendar,
    type EventDropDetail,
    type RangeSelectDetail,
} from '@calends/react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { CalendarToolbar } from './CalendarToolbar';

export interface MonthCalendarEvent extends CalendarEventInput {
    title?: string;
    /** Any CSS color, like `var(--chart-1)`, to tint the default bar. Defaults to `primary`. */
    color?: string;
}

type RenderEvent<T> = (props: { event: T; segment: EventSegment }) => ReactNode;

export interface MonthCalendarProps<T extends MonthCalendarEvent> {
    events?: readonly T[];
    /** The month shown, controlled. Pair it with `onDateChange`, or use `defaultDate` instead. */
    date?: Temporal.PlainDate;
    defaultDate?: Temporal.PlainDate;
    onDateChange?: (date: Temporal.PlainDate) => void;
    weekStartsOn?: WeekDay;
    timeZone?: string;
    locale?: string;
    /** Lanes per week, counting the "+N more" lane that busy weeks give up a lane for. */
    maxLanes?: number;
    /** Show every event, ignoring `maxLanes`, so busy weeks grow instead of overflowing. */
    showAllEvents?: boolean;
    /** Lets events be moved and resized; handle `onEventDrop` and `onEventResize` to commit. */
    editable?: boolean;
    /** Lets people drag across empty days to select a range; handle `onRangeSelect`. */
    selectable?: boolean;
    snapMinutes?: number;
    canEdit?: (event: T) => boolean;
    /** Shows placeholder bars while events load; the grid and its navigation stay usable. */
    loading?: boolean;
    onEventDrop?: (detail: EventDropDetail<T>) => void;
    onEventResize?: (detail: EventDropDetail<T>) => void;
    onRangeSelect?: (detail: RangeSelectDetail) => void;
    /** Sits at the far end of the toolbar. */
    toolbar?: ReactNode;
    /** Replaces a bar's content. It renders inside the bar, so style it with `in-data-*` variants. */
    renderEvent?: RenderEvent<T>;
}

/** Placeholder bars as `[firstDay, days, lane]`, varied by week so the grid doesn't look tiled. */
const skeletonWeeks = [
    [
        [0, 3, 0],
        [4, 2, 0],
        [1, 4, 1],
    ],
    [
        [2, 4, 0],
        [0, 2, 1],
        [5, 2, 1],
    ],
    [
        [0, 5, 0],
        [3, 3, 1],
    ],
    [
        [1, 2, 0],
        [4, 3, 0],
        [2, 4, 1],
    ],
];

/**
 * A styled month view. Bars sit in their start day and stretch with `--event-span`; their state
 * attributes (`data-past`, `data-highlighted`, `data-dragging`, …) are on the bar, so
 * `renderEvent` styles itself with `in-data-*` variants and should fill the bar.
 */
export function MonthCalendar<T extends MonthCalendarEvent>({
    events = [],
    date,
    defaultDate,
    onDateChange,
    weekStartsOn = 7,
    timeZone,
    locale,
    maxLanes = 5,
    showAllEvents,
    editable,
    selectable,
    snapMinutes = 15,
    canEdit,
    loading,
    onEventDrop,
    onEventResize,
    onRangeSelect,
    toolbar,
    renderEvent,
}: MonthCalendarProps<T>) {
    return (
        <CalendarRoot
            date={date}
            defaultDate={defaultDate}
            onDateChange={onDateChange}
            events={events}
            weekStartsOn={weekStartsOn}
            timeZone={timeZone}
            locale={locale}
            maxLanes={showAllEvents ? undefined : maxLanes}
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

            <MonthGrid
                aria-busy={loading || undefined}
                className="overflow-hidden rounded-lg border border-border bg-card text-card-foreground shadow-xs"
            >
                {({ weekdays, weeks }) => (
                    <>
                        <div
                            role="row"
                            className="grid grid-cols-7 border-b border-border bg-muted"
                        >
                            {weekdays.map((weekday) => (
                                <MonthWeekday
                                    key={weekday.dayOfWeek}
                                    date={weekday}
                                    className="px-2 py-1.5 text-xs font-medium text-muted-foreground"
                                />
                            ))}
                        </div>

                        {weeks.map((week, weekIndex) => (
                            <MonthWeek
                                key={week.start.toString()}
                                week={week}
                                className="relative grid min-h-[max(7rem,calc(2rem+var(--week-lanes)*1.625rem+0.375rem))] grid-cols-7 border-b border-border last:border-b-0"
                            >
                                {week.days.map((day) => (
                                    <MonthDay
                                        key={day.date.toString()}
                                        day={day}
                                        className="group relative border-r border-border px-1 pt-1 outline-none last:border-r-0 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset data-outside:bg-muted/50 data-selected:bg-primary/10"
                                    >
                                        <span className="inline-flex size-6 items-center justify-center rounded-full text-sm text-foreground/80 group-data-outside:text-muted-foreground group-data-today:bg-primary group-data-today:font-semibold group-data-today:text-primary-foreground">
                                            {day.date.day}
                                        </span>

                                        {day.segments.map((segment) => (
                                            <EventBar
                                                key={segment.event.id}
                                                segment={segment}
                                                className="absolute top-[calc(2rem+var(--event-lane)*1.625rem)] left-(--inset-start) z-10 h-6 w-[calc(var(--event-span)*100%+(var(--event-span)-1)*1px-var(--inset-start)-var(--inset-end))] rounded-sm [--inset-end:0.25rem] [--inset-start:0.25rem] data-continues-after:rounded-r-none data-continues-after:[--inset-end:-1px] data-continues-before:rounded-l-none data-continues-before:[--inset-start:0px] data-dragging:pointer-events-none data-dragging:z-30 data-dragging:shadow-lg data-editable:cursor-grab data-editable:select-none data-editable:[-webkit-touch-callout:none] data-past:opacity-60"
                                            >
                                                {renderEvent ? (
                                                    renderEvent({
                                                        event: segment.event.source as T,
                                                        segment,
                                                    })
                                                ) : (
                                                    <EventLabel
                                                        event={segment.event}
                                                        editable={editable}
                                                        className="in-data-continues-before:border-l-0"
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

                                        {day.hiddenCount > 0 && (
                                            <DayOverflow
                                                day={day}
                                                editable={editable}
                                                renderEvent={renderEvent}
                                            />
                                        )}
                                    </MonthDay>
                                ))}

                                {loading && (
                                    <div
                                        className="pointer-events-none absolute inset-0 grid grid-cols-7"
                                        aria-hidden="true"
                                    >
                                        {skeletonWeeks[weekIndex % skeletonWeeks.length].map(
                                            ([firstDay, days, lane]) => (
                                                <span
                                                    key={`${firstDay}-${lane}`}
                                                    style={{
                                                        gridColumn: `${firstDay + 1} / span ${days}`,
                                                        ...cssVars({ '--event-lane': lane }),
                                                    }}
                                                    className="row-start-1 mx-1 mt-[calc(2rem+var(--event-lane)*1.625rem)] h-6 animate-pulse self-start rounded-sm bg-muted motion-reduce:animate-none"
                                                />
                                            ),
                                        )}
                                    </div>
                                )}
                            </MonthWeek>
                        ))}
                    </>
                )}
            </MonthGrid>
        </CalendarRoot>
    );
}

function EventLabel({
    event,
    editable,
    className = '',
}: {
    event: CalendarEvent;
    editable: boolean | undefined;
    className?: string;
}) {
    const source = event.source as MonthCalendarEvent;

    return (
        <div
            tabIndex={editable ? 0 : undefined}
            style={cssVars({ '--event-color': source.color })}
            className={`h-full truncate rounded-[inherit] border-l-3 border-l-(--event-color) bg-(--event-color)/10 px-1.5 text-xs leading-6 text-foreground outline-none [--event-color:var(--primary)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset in-data-highlighted:bg-(--event-color)/20 ${className}`}
        >
            {source.title ?? event.id}
        </div>
    );
}

/**
 * The "+N more" button and the popover listing every event on the day. `MonthDayMore` wraps the
 * trigger rather than the other way round, since Radix composes with `asChild` and Base UI with
 * `render`, so this works with whichever popover the app has.
 */
function DayOverflow<T extends MonthCalendarEvent>({
    day,
    editable,
    renderEvent,
}: {
    day: MonthDayData;
    editable: boolean | undefined;
    renderEvent: RenderEvent<T> | undefined;
}) {
    const { labels, locale } = useCalendar();

    return (
        <Popover>
            <MonthDayMore
                asChild
                day={day}
            >
                <PopoverTrigger className="absolute top-[calc(2rem+var(--week-visible-lanes)*1.625rem)] right-1 left-1 z-10 h-6 rounded-sm px-1.5 text-left text-xs font-medium text-muted-foreground outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring">
                    {labels.moreCount({ hiddenCount: day.hiddenCount })}
                </PopoverTrigger>
            </MonthDayMore>

            <PopoverContent
                align="start"
                sideOffset={4}
            >
                <div className="px-1 text-xs font-medium text-muted-foreground">
                    {day.date.toLocaleString(locale, { dateStyle: 'full' })}
                </div>

                <ul className="flex max-h-80 flex-col gap-1 overflow-y-auto">
                    {day.coveringSegments.map((segment) => (
                        <li key={segment.event.id}>
                            <EventBar
                                segment={segment}
                                className="relative h-6 rounded-sm data-past:opacity-60"
                            >
                                {renderEvent ? (
                                    renderEvent({ event: segment.event.source as T, segment })
                                ) : (
                                    <EventLabel
                                        event={segment.event}
                                        editable={editable}
                                    />
                                )}
                            </EventBar>
                        </li>
                    ))}
                </ul>
            </PopoverContent>
        </Popover>
    );
}
