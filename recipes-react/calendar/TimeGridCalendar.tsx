'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import type {
    CalendarEvent,
    CalendarEventInput,
    EventSegment,
    TimedEventLayout,
    WeekDay,
} from '@calends/core';
import {
    CalendarRoot,
    cssVars,
    EventBar,
    EventResizeHandle,
    NowIndicator,
    TimeColumn,
    TimeEvent,
    TimeGrid,
    TimeSelection,
    type EventDropDetail,
    type RangeSelectDetail,
} from '@calends/react';
import { CalendarToolbar } from './CalendarToolbar';

export interface TimeGridCalendarEvent extends CalendarEventInput {
    title?: string;
    /** Any CSS color, like `var(--chart-1)`, to tint the default bar. Defaults to `primary`. */
    color?: string;
}

export interface TimeGridCalendarProps<T extends TimeGridCalendarEvent> {
    events?: readonly T[];
    /** The date shown, controlled. Pair it with `onDateChange`, or use `defaultDate` instead. */
    date?: Temporal.PlainDate;
    defaultDate?: Temporal.PlainDate;
    onDateChange?: (date: Temporal.PlainDate) => void;
    /** Week or day, controlled. Pair it with `onViewChange`, or use `defaultView` instead. */
    view?: 'week' | 'day';
    /** @defaultValue "week" */
    defaultView?: 'week' | 'day';
    onViewChange?: (view: 'week' | 'day') => void;
    /** Makes the week's day headers buttons that open that day; handle `onViewChange` to come back. */
    drillDown?: boolean;
    /** First and last hour drawn each day. */
    startHour?: number;
    endHour?: number;
    /** Hour the body scrolls to when it first renders. */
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
    /** Replaces a timed event's content. It renders inside the event: style it with `in-data-*`. */
    renderEvent?: (props: { event: T; layout: TimedEventLayout; timeLabel: string }) => ReactNode;
    /** Replaces an all-day bar's content, the same way. */
    renderAllDayEvent?: (props: { event: T; segment: EventSegment }) => ReactNode;
}

/** Too short for two lines, so the title and time share one. */
const isShort = (layout: TimedEventLayout) => layout.endMinutes - layout.startMinutes < 45;

/**
 * A week or day of hours, with all-day events in a row above them. `renderEvent` and
 * `renderAllDayEvent` render inside the positioned event, which carries the state attributes:
 * style their content with `in-data-*` variants.
 */
export function TimeGridCalendar<T extends TimeGridCalendarEvent>({
    events = [],
    date,
    defaultDate,
    onDateChange,
    view,
    defaultView = 'week',
    onViewChange,
    drillDown,
    startHour = 0,
    endHour = 24,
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
    renderEvent,
    renderAllDayEvent,
}: TimeGridCalendarProps<T>) {
    const bodyRef = useRef<HTMLDivElement>(null);

    // Not on paging, which keeps the reader's scroll position.
    useLayoutEffect(() => {
        const window = (endHour - startHour) * 60;
        // Half an hour early, so the target hour's label isn't clipped at the top edge.
        const offset = (scrollToHour - startHour) * 60 - 30;

        if (bodyRef.current && offset > 0) {
            bodyRef.current.scrollTop = (bodyRef.current.scrollHeight * offset) / window;
        }
    }, [startHour, endHour, scrollToHour]);

    const hourLabel = (minutes: number) =>
        Temporal.PlainTime.from({ hour: minutes / 60 }).toLocaleString(locale, {
            hour: 'numeric',
        });

    const timeLabel = (event: CalendarEvent) =>
        event.start.toLocaleString(locale, { hour: 'numeric', minute: '2-digit' });

    return (
        <CalendarRoot
            date={date}
            defaultDate={defaultDate}
            onDateChange={onDateChange}
            view={view}
            defaultView={defaultView}
            onViewChange={(next) => {
                // The root's view can also be `month`, which this recipe doesn't draw.
                if (next !== 'month') onViewChange?.(next);
            }}
            events={events}
            weekStartsOn={weekStartsOn}
            timeZone={timeZone}
            locale={locale}
            slotMinMinutes={startHour * 60}
            slotMaxMinutes={endHour * 60}
            editable={editable}
            selectable={selectable}
            snapMinutes={snapMinutes}
            canEdit={canEdit}
            onEventDrop={onEventDrop}
            onEventResize={onEventResize}
            onRangeSelect={onRangeSelect}
            className="flex flex-col gap-3"
        >
            {({ view: currentView, goToDay }) => {
                const linksDays = drillDown && currentView === 'week';

                return (
                    <>
                        <CalendarToolbar>{toolbar}</CalendarToolbar>

                        <TimeGrid className="flex flex-col overflow-hidden rounded-lg border border-border bg-card text-card-foreground shadow-xs [--gutter:4rem] [--hour-height:3rem]">
                            {({ days, allDay, hours }) => (
                                <>
                                    <div className="grid grid-cols-[var(--gutter)_repeat(var(--day-count),minmax(0,1fr))] border-b border-border bg-muted">
                                        <div className="border-r border-border" />
                                        {days.map((day) => {
                                            const Header = linksDays ? 'button' : 'div';

                                            return (
                                                <Header
                                                    key={day.date.toString()}
                                                    type={linksDays ? 'button' : undefined}
                                                    aria-label={
                                                        linksDays
                                                            ? `Open ${day.date.toLocaleString(locale, { dateStyle: 'full' })}`
                                                            : undefined
                                                    }
                                                    data-today={day.isToday ? '' : undefined}
                                                    className={`group flex items-baseline gap-1.5 border-r border-border px-2 py-1.5 text-left text-xs text-muted-foreground outline-none last:border-r-0 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset ${linksDays ? 'hover:bg-accent hover:text-accent-foreground' : ''}`}
                                                    onClick={
                                                        linksDays
                                                            ? () => {
                                                                  goToDay(day.date);
                                                              }
                                                            : undefined
                                                    }
                                                >
                                                    <span className="font-medium">
                                                        {day.date.toLocaleString(locale, {
                                                            weekday: 'short',
                                                        })}
                                                    </span>
                                                    <span className="text-sm text-foreground/80 group-data-today:inline-flex group-data-today:size-6 group-data-today:items-center group-data-today:justify-center group-data-today:rounded-full group-data-today:bg-primary group-data-today:font-semibold group-data-today:text-primary-foreground">
                                                        {day.date.day}
                                                    </span>
                                                </Header>
                                            );
                                        })}
                                    </div>

                                    <div className="grid grid-cols-[var(--gutter)_repeat(var(--day-count),minmax(0,1fr))] border-b border-border">
                                        <div className="flex items-center justify-end border-r border-border px-2 text-xs text-muted-foreground">
                                            All day
                                        </div>
                                        <div className="relative col-[2/-1] min-h-[calc(max(var(--all-day-lanes),1)*1.625rem+0.5rem)]">
                                            {/* Plain cells, but with the drop attributes, so all-day bars can be dragged along the row. */}
                                            <div className="absolute inset-0 grid grid-cols-[repeat(var(--day-count),minmax(0,1fr))]">
                                                {days.map((day) => (
                                                    <div
                                                        key={day.date.toString()}
                                                        data-drop="day"
                                                        data-date={day.date.toString()}
                                                        className="border-r border-border last:border-r-0"
                                                    />
                                                ))}
                                            </div>

                                            {allDay.segments.map((segment) => (
                                                <EventBar
                                                    key={segment.event.id}
                                                    segment={segment}
                                                    keyboardAxes={{
                                                        horizontal: 'day',
                                                        vertical: 'none',
                                                    }}
                                                    className="absolute top-[calc(0.25rem+var(--event-lane)*1.625rem)] left-[calc(var(--event-column)/var(--day-count)*100%+0.25rem)] z-10 h-6 w-[calc(var(--event-span)/var(--day-count)*100%-0.5rem)] rounded-sm data-continues-after:rounded-r-none data-continues-before:rounded-l-none data-dragging:pointer-events-none data-dragging:z-30 data-dragging:shadow-lg data-editable:cursor-grab data-editable:select-none data-editable:[-webkit-touch-callout:none] data-past:opacity-60"
                                                >
                                                    {renderAllDayEvent ? (
                                                        renderAllDayEvent({
                                                            event: segment.event.source as T,
                                                            segment,
                                                        })
                                                    ) : (
                                                        <AllDayLabel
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
                                        </div>
                                    </div>

                                    <div
                                        ref={bodyRef}
                                        className="max-h-[36rem] overflow-y-auto"
                                    >
                                        <div className="grid h-[calc(var(--window-minutes)/60*var(--hour-height))] grid-cols-[var(--gutter)_repeat(var(--day-count),minmax(0,1fr))]">
                                            <div className="relative border-r border-border">
                                                {hours.slice(1).map((minutes) => (
                                                    <span
                                                        key={minutes}
                                                        className="absolute top-[calc((var(--hour)-var(--first-hour))/60*var(--hour-height))] right-2 -translate-y-1/2 text-xs text-muted-foreground"
                                                        style={cssVars({
                                                            '--hour': minutes,
                                                            '--first-hour': hours[0],
                                                        })}
                                                    >
                                                        {hourLabel(minutes)}
                                                    </span>
                                                ))}
                                            </div>

                                            {days.map((day) => (
                                                <TimeColumn
                                                    key={day.date.toString()}
                                                    day={day}
                                                    className="relative border-r border-border bg-[linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-size-[100%_var(--hour-height)] outline-none last:border-r-0 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset data-today:bg-primary/4 data-weekend:bg-muted/50"
                                                >
                                                    {day.events.map((layout) => (
                                                        <TimeEvent
                                                            key={layout.event.id}
                                                            layout={layout}
                                                            className="absolute top-(--event-offset) left-[calc(var(--event-column)*(100%-0.5rem)/var(--event-columns)+1px)] z-10 h-[calc(var(--event-length)-2px)] min-h-5 w-[calc((100%-0.5rem)/var(--event-columns)-2px)] rounded-sm data-dragging:pointer-events-none data-dragging:z-30 data-dragging:shadow-lg data-editable:cursor-grab data-editable:select-none data-editable:[-webkit-touch-callout:none] data-ends-after:rounded-b-none data-past:opacity-60 data-starts-before:rounded-t-none"
                                                        >
                                                            {renderEvent ? (
                                                                renderEvent({
                                                                    event: layout.event.source as T,
                                                                    layout,
                                                                    timeLabel: timeLabel(
                                                                        layout.event,
                                                                    ),
                                                                })
                                                            ) : (
                                                                <TimedLabel
                                                                    layout={layout}
                                                                    timeLabel={timeLabel(
                                                                        layout.event,
                                                                    )}
                                                                    editable={editable}
                                                                />
                                                            )}
                                                            {!layout.startsBefore && (
                                                                <EventResizeHandle
                                                                    edge="start"
                                                                    className="absolute inset-x-0 top-0 z-10 h-1.5 cursor-ns-resize pointer-coarse:h-2.5"
                                                                />
                                                            )}
                                                            {!layout.endsAfter && (
                                                                <EventResizeHandle
                                                                    edge="end"
                                                                    className="absolute inset-x-0 bottom-0 z-10 h-1.5 cursor-ns-resize pointer-coarse:h-2.5"
                                                                />
                                                            )}
                                                        </TimeEvent>
                                                    ))}

                                                    <TimeSelection
                                                        day={day}
                                                        className="pointer-events-none absolute inset-x-1 top-(--selection-offset) z-5 h-(--selection-length) rounded-sm bg-primary/15 ring-1 ring-primary/40 ring-inset"
                                                    />

                                                    <NowIndicator
                                                        day={day}
                                                        className="pointer-events-none absolute inset-x-0 top-(--now-offset) z-20 h-0.5 bg-red-500 before:absolute before:-top-[3px] before:-left-1 before:size-2 before:rounded-full before:bg-red-500"
                                                    />
                                                </TimeColumn>
                                            ))}
                                        </div>
                                    </div>
                                </>
                            )}
                        </TimeGrid>
                    </>
                );
            }}
        </CalendarRoot>
    );
}

function AllDayLabel({ event, editable }: { event: CalendarEvent; editable: boolean | undefined }) {
    const source = event.source as TimeGridCalendarEvent;

    return (
        <div
            tabIndex={editable ? 0 : undefined}
            style={cssVars({ '--event-color': source.color })}
            className="h-full truncate rounded-[inherit] border-l-3 border-l-(--event-color) bg-(--event-color)/10 px-1.5 text-xs leading-6 text-foreground outline-none [--event-color:var(--primary)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset in-data-highlighted:bg-(--event-color)/20"
        >
            {source.title ?? event.id}
        </div>
    );
}

function TimedLabel({
    layout,
    timeLabel,
    editable,
}: {
    layout: TimedEventLayout;
    timeLabel: string;
    editable: boolean | undefined;
}) {
    const source = layout.event.source as TimeGridCalendarEvent;

    return (
        <div
            tabIndex={editable ? 0 : undefined}
            style={cssVars({ '--event-color': source.color })}
            className={`flex h-full overflow-hidden rounded-[inherit] border-l-3 border-l-(--event-color) bg-(--event-color)/10 px-1.5 text-xs leading-tight text-foreground outline-none [--event-color:var(--primary)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset in-data-highlighted:bg-(--event-color)/20 ${isShort(layout) ? 'items-center gap-1.5 py-0' : 'flex-col py-0.5'}`}
        >
            <span className="min-w-0 truncate font-semibold">
                {source.title ?? layout.event.id}
            </span>
            <span className="min-w-0 shrink-[100] truncate text-muted-foreground">{timeLabel}</span>
        </div>
    );
}
