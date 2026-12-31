'use client';

import {
    useEffect,
    useImperativeHandle,
    useLayoutEffect,
    useRef,
    useState,
    type ReactNode,
    type Ref,
} from 'react';
import type {
    CalendarEventInput,
    GanttColumn,
    GanttLinkInput,
    GanttRow as GanttRowData,
    GanttScale,
    WeekDay,
} from '@calends/core';
import {
    CalendarRoot,
    cssVars,
    EventResizeHandle,
    Gantt,
    GanttBar,
    GanttLinks,
    GanttRow,
    GanttToday,
    GanttTrack,
    type EventDropDetail,
} from '@calends/react';

export interface GanttCalendarEvent extends CalendarEventInput {
    title?: string;
    /** Any CSS color, like `var(--chart-1)`, to tint the default bar. Defaults to `primary`. */
    color?: string;
}

/** What the `ref` exposes, for driving the chart from a page's own toolbar. */
export interface GanttCalendarHandle {
    /** Scrolls so `date` sits a third of the way into the visible track. */
    scrollToDate: (date: Temporal.PlainDate | string) => void;
    scrollToToday: () => void;
    /** Scrolls so a row's bar starts a fixed distance past the label column. */
    scrollRowIntoView: (row: GanttRowData) => void;
}

export interface GanttCalendarProps<T extends GanttCalendarEvent> {
    events?: readonly T[];
    /**
     * Lines between rows, by event id. A `dependency` (the default) runs from `from`'s end to
     * `to`'s start with an arrow, and turns red when `to` starts before `from` ends; a
     * `related` link is dashed with no arrow. A `label` is drawn on the line.
     */
    links?: readonly GanttLinkInput[];
    /** The zoom, controlled. Pair it with `onScaleChange`, or use `defaultScale` instead. */
    scale?: GanttScale;
    /** @defaultValue "week" */
    defaultScale?: GanttScale;
    onScaleChange?: (scale: GanttScale) => void;
    /** Names what a row is, for the header count: "12 projects". */
    rowNoun?: string;
    weekStartsOn?: WeekDay;
    timeZone?: string;
    locale?: string;
    labelWidth?: string;
    /**
     * Shows the Today button and zoom control above the chart. Turn it off to put them in a
     * page's own toolbar, driving `scale` and the `ref`'s `scrollToToday`.
     */
    showToolbar?: boolean;
    /** Hovering or focusing a row's label smoothly scrolls its bar into view. */
    scrollOnHover?: boolean;
    rowHeight?: string;
    barHeight?: string;
    /** Lets bars be moved and resized by days; handle `onEventDrop` and `onEventResize`. */
    editable?: boolean;
    canEdit?: (event: T) => boolean;
    /** Swaps the rows for placeholders while the events load; the axis and zoom stay usable. */
    loading?: boolean;
    onEventDrop?: (detail: EventDropDetail<T>) => void;
    onEventResize?: (detail: EventDropDetail<T>) => void;
    ref?: Ref<GanttCalendarHandle>;
    /** Sits at the far end of the toolbar. */
    toolbar?: ReactNode;
    /** Replaces the row count above the labels. */
    renderLabelHeading?: (props: { count: number }) => ReactNode;
    /** Replaces a row's label in the pinned left column. */
    renderLabel?: (props: { event: T; row: GanttRowData }) => ReactNode;
    /**
     * Replaces a bar's content. It renders inside the positioned bar, which carries the state
     * attributes for `in-data-*` styling. `fitsLabel(text)` says whether a name goes inside the bar
     * or beside it. Pad the bar only when the name fits: padding can't shrink, so on a bar
     * narrower than it the content overflows and covers the gap before a name placed beside it.
     */
    renderBar?: (props: {
        event: T;
        row: GanttRowData;
        fitsLabel: (text: string) => boolean;
    }) => ReactNode;
}

const scales: { value: GanttScale; label: string }[] = [
    { value: 'day', label: 'Day' },
    { value: 'week', label: 'Week' },
    { value: 'month', label: 'Month' },
];

/** Rem per day at each zoom; keep in step with `dayWidths` below. */
const dayWidthRem: Record<GanttScale, number> = { day: 2.5, week: 1, month: 0.25 };

const dayWidths: Record<GanttScale, string> = {
    day: '[--day-width:2.5rem]',
    week: '[--day-width:1rem]',
    month: '[--day-width:0.25rem]',
};

/** How far past the label column a revealed bar's start lands, in rem. */
const revealInsetRem = 3;

/** Placeholder rows: a label width and a bar as `[start, length]` fractions of the axis. */
const skeletonRows = [
    { label: 'w-40', bar: [0.08, 0.3] },
    { label: 'w-32', bar: [0.18, 0.42] },
    { label: 'w-48', bar: [0.3, 0.22] },
    { label: 'w-36', bar: [0.36, 0.38] },
    { label: 'w-44', bar: [0.5, 0.26] },
];

const NO_LINKS: readonly GanttLinkInput[] = [];

const titleOf = (row: GanttRowData) =>
    (row.event.source as GanttCalendarEvent).title ?? String(row.event.id);

function scrollToDate(container: HTMLElement | null, date: Temporal.PlainDate | string) {
    const axis = container?.querySelector<HTMLElement>('[data-gantt-axis]');

    if (!container || !axis) return;

    const start = Temporal.PlainDate.from(axis.dataset.axisStart!);
    const fraction =
        start.until(Temporal.PlainDate.from(date)).days / Number(axis.dataset.axisDays);
    const label = container.querySelector<HTMLElement>('[data-label-column]')?.offsetWidth ?? 0;
    const visibleTrack = container.clientWidth - label;

    container.scrollLeft = Math.max(axis.offsetWidth * fraction - visibleTrack / 3, 0);
}

const scrollToToday = (container: HTMLElement | null) => {
    scrollToDate(container, Temporal.Now.plainDateISO());
};

function scrollRowIntoView(container: HTMLElement | null, row: GanttRowData) {
    const axis = container?.querySelector<HTMLElement>('[data-gantt-axis]');

    if (!container || !axis) return;

    const dayWidth = axis.offsetWidth / Number(axis.dataset.axisDays);
    const inset = revealInsetRem * parseFloat(getComputedStyle(document.documentElement).fontSize);
    const left = Math.max(row.startOffset * dayWidth - inset, 0);

    if (Math.abs(container.scrollLeft - left) < 1) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    container.scrollTo({ left, behavior: reduceMotion ? 'auto' : 'smooth' });
}

/**
 * One row per task across a continuous date axis, zoomable by day, week, or month. Rows keep the
 * order of `events`. `renderLabel` fills the pinned left column, and `renderBar` the bar.
 */
export function GanttCalendar<T extends GanttCalendarEvent>({
    events = [],
    links = NO_LINKS,
    scale: controlledScale,
    defaultScale = 'week',
    onScaleChange,
    rowNoun = 'tasks',
    weekStartsOn = 7,
    timeZone,
    locale,
    labelWidth = '16rem',
    showToolbar = true,
    scrollOnHover,
    rowHeight = '2.75rem',
    barHeight = '1.75rem',
    editable,
    canEdit,
    loading,
    onEventDrop,
    onEventResize,
    ref,
    toolbar,
    renderLabelHeading,
    renderLabel,
    renderBar,
}: GanttCalendarProps<T>) {
    const [ownScale, setOwnScale] = useState(defaultScale);
    const scale = controlledScale ?? ownScale;
    const scrollerRef = useRef<HTMLDivElement>(null);
    const revealTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

    useImperativeHandle(
        ref,
        () => ({
            scrollToDate: (date) => {
                scrollToDate(scrollerRef.current, date);
            },
            scrollToToday: () => {
                scrollToToday(scrollerRef.current);
            },
            scrollRowIntoView: (row) => {
                scrollRowIntoView(scrollerRef.current, row);
            },
        }),
        [],
    );

    // Zooming moves today, and so does the axis refitting to the loaded events.
    useLayoutEffect(() => {
        if (!loading) scrollToToday(scrollerRef.current);
    }, [scale, loading]);

    useEffect(() => () => clearTimeout(revealTimerRef.current), []);

    function setScale(next: GanttScale) {
        setOwnScale(next);
        onScaleChange?.(next);
    }

    /** A short hover intent, so sweeping the pointer down the list doesn't chain scrolls. */
    function revealRow(row: GanttRowData) {
        if (!scrollOnHover) return;

        clearTimeout(revealTimerRef.current);
        revealTimerRef.current = setTimeout(() => {
            scrollRowIntoView(scrollerRef.current, row);
        }, 150);
    }

    const cancelReveal = () => {
        clearTimeout(revealTimerRef.current);
    };

    /**
     * Whether `text` fits inside the row's bar at the current zoom, estimated at text-xs (about
     * 6.5px a character) with the bar's padding; when it doesn't, the label goes beside the bar.
     */
    const fitsLabel = (row: GanttRowData, text: string) =>
        (row.endOffset - row.startOffset) * dayWidthRem[scale] * 16 >= text.length * 6.5 + 20;

    const groupLabel = (group: GanttColumn) =>
        scale === 'month'
            ? String(group.start.year)
            : group.start.toLocaleString(locale, { month: 'long', year: 'numeric' });

    function columnLabel(column: GanttColumn) {
        if (scale === 'day') return String(column.start.day);
        if (scale === 'week') {
            return column.start.toLocaleString(locale, { month: 'short', day: 'numeric' });
        }

        return column.start.toLocaleString(locale, { month: 'short' });
    }

    return (
        <CalendarRoot
            events={events}
            ganttScale={scale}
            ganttLinks={links}
            weekStartsOn={weekStartsOn}
            timeZone={timeZone}
            locale={locale}
            editable={editable}
            canEdit={canEdit}
            onEventDrop={onEventDrop}
            onEventResize={onEventResize}
            className="flex flex-col gap-3"
        >
            {showToolbar && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            className="inline-flex h-8 items-center rounded-md border border-border bg-background px-3 text-sm font-medium shadow-xs outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
                            onClick={() => {
                                scrollToToday(scrollerRef.current);
                            }}
                        >
                            Today
                        </button>

                        <div
                            role="group"
                            aria-label="Zoom"
                            className="inline-flex h-8 items-center rounded-md bg-muted p-0.5 text-sm"
                        >
                            {scales.map((option) => (
                                <button
                                    key={option.value}
                                    type="button"
                                    aria-pressed={scale === option.value}
                                    className="h-7 rounded-sm px-2.5 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-xs"
                                    onClick={() => {
                                        setScale(option.value);
                                    }}
                                >
                                    {option.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {toolbar}
                </div>
            )}

            <Gantt
                aria-busy={loading || undefined}
                className={`overflow-hidden rounded-lg border border-border bg-card text-card-foreground shadow-xs ${dayWidths[scale]}`}
                style={cssVars({
                    '--label-width': labelWidth,
                    '--row-height': rowHeight,
                    '--bar-height': barHeight,
                })}
            >
                {({ gantt, rows, columns, groups }) => (
                    <div
                        ref={scrollerRef}
                        className="overflow-x-auto"
                    >
                        <div className="relative min-w-[calc(var(--label-width)+var(--axis-days)*var(--day-width))]">
                            <div className="grid grid-cols-[var(--label-width)_minmax(0,1fr)] border-b border-border bg-muted">
                                <div
                                    data-label-column
                                    className="sticky left-0 z-20 flex items-end border-r border-border bg-muted px-3 py-1.5 text-sm font-semibold text-foreground shadow-[6px_0_8px_-6px_rgb(0_0_0/0.12)]"
                                >
                                    {loading ? (
                                        <span
                                            className="h-4 w-24 animate-pulse rounded-sm bg-accent motion-reduce:animate-none"
                                            aria-hidden="true"
                                        />
                                    ) : renderLabelHeading ? (
                                        renderLabelHeading({ count: rows.length })
                                    ) : (
                                        `${rows.length} ${rowNoun}`
                                    )}
                                </div>

                                <div
                                    data-gantt-axis
                                    data-axis-start={gantt.start.toString()}
                                    data-axis-days={gantt.axisDays}
                                    className="relative h-12"
                                >
                                    <div className="relative h-6 border-b border-border">
                                        {groups.map((group) => (
                                            <div
                                                key={group.start.toString()}
                                                className="absolute inset-y-0 left-[calc(var(--offset)/var(--axis-days)*100%)] flex w-[calc(var(--days)/var(--axis-days)*100%)] items-center border-l border-border text-xs font-medium whitespace-nowrap text-foreground/80 first:border-l-0"
                                                style={cssVars({
                                                    '--offset': group.offset,
                                                    '--days': group.days,
                                                })}
                                            >
                                                {/* Pinned beside the name column while its span is in view. */}
                                                <span className="sticky left-[calc(var(--label-width)+0.5rem)] px-2">
                                                    {groupLabel(group)}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="relative h-6">
                                        {columns.map((column) => (
                                            <div
                                                key={column.start.toString()}
                                                data-today={column.isToday ? '' : undefined}
                                                data-weekend={column.isWeekend ? '' : undefined}
                                                className="absolute inset-y-0 left-[calc(var(--offset)/var(--axis-days)*100%)] flex w-[calc(var(--days)/var(--axis-days)*100%)] items-center justify-center overflow-hidden border-l border-border text-xs whitespace-nowrap text-muted-foreground first:border-l-0 data-today:font-semibold data-today:text-primary"
                                                style={cssVars({
                                                    '--offset': column.offset,
                                                    '--days': column.days,
                                                })}
                                            >
                                                {columnLabel(column)}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <div className="relative">
                                <div className="pointer-events-none absolute inset-y-0 right-0 left-(--label-width)">
                                    {columns.map((column) => (
                                        <div
                                            key={column.start.toString()}
                                            data-weekend={column.isWeekend ? '' : undefined}
                                            className="absolute inset-y-0 left-[calc(var(--offset)/var(--axis-days)*100%)] w-[calc(var(--days)/var(--axis-days)*100%)] border-l border-border/60 first:border-l-0 data-weekend:bg-muted/50"
                                            style={cssVars({
                                                '--offset': column.offset,
                                                '--days': column.days,
                                            })}
                                        />
                                    ))}
                                    <GanttToday className="absolute inset-y-0 left-[calc(var(--today-offset)+var(--today-length)/2)] z-15 w-0.5 bg-red-500" />
                                </div>

                                {!loading &&
                                    rows.map((row) => (
                                        <GanttRow
                                            key={row.event.id}
                                            row={row}
                                            className="group/row grid min-h-(--row-height) grid-cols-[var(--label-width)_minmax(0,1fr)] border-b border-border last:border-b-0 hover:bg-muted/40"
                                        >
                                            <div
                                                className="sticky left-0 z-20 flex min-w-0 items-center border-r border-border bg-card shadow-[6px_0_8px_-6px_rgb(0_0_0/0.12)] group-hover/row:bg-muted"
                                                onPointerEnter={() => {
                                                    revealRow(row);
                                                }}
                                                onPointerLeave={cancelReveal}
                                                onFocus={() => {
                                                    revealRow(row);
                                                }}
                                            >
                                                {renderLabel ? (
                                                    renderLabel({
                                                        event: row.event.source as T,
                                                        row,
                                                    })
                                                ) : (
                                                    <span className="truncate px-3 text-sm font-medium text-foreground">
                                                        {titleOf(row)}
                                                    </span>
                                                )}
                                            </div>

                                            <GanttTrack className="relative">
                                                <GanttBar
                                                    row={row}
                                                    className="absolute top-1/2 left-(--bar-offset) z-10 h-(--bar-height) w-[max(var(--bar-length),0.5rem)] -translate-y-1/2 rounded-md data-continues-after:rounded-r-none data-continues-before:rounded-l-none data-dragging:pointer-events-none data-dragging:z-30 data-dragging:shadow-lg data-editable:cursor-grab data-editable:select-none data-editable:[-webkit-touch-callout:none]"
                                                >
                                                    {renderBar ? (
                                                        renderBar({
                                                            event: row.event.source as T,
                                                            row,
                                                            fitsLabel: (text) =>
                                                                fitsLabel(row, text),
                                                        })
                                                    ) : (
                                                        <BarLabel
                                                            row={row}
                                                            fits={fitsLabel(row, titleOf(row))}
                                                            editable={editable}
                                                        />
                                                    )}
                                                    {!row.continuesBefore && (
                                                        <EventResizeHandle
                                                            edge="start"
                                                            className="absolute inset-y-0 left-0 z-10 w-1.5 cursor-ew-resize pointer-coarse:w-3"
                                                        />
                                                    )}
                                                    {!row.continuesAfter && (
                                                        <EventResizeHandle
                                                            edge="end"
                                                            className="absolute inset-y-0 right-0 z-10 w-1.5 cursor-ew-resize pointer-coarse:w-3"
                                                        />
                                                    )}
                                                </GanttBar>
                                            </GanttTrack>
                                        </GanttRow>
                                    ))}

                                {/* Above the row tints, below the bars (z-10) and the pinned labels (z-20). */}
                                {!loading && links.length > 0 && (
                                    <GanttLinks className="pointer-events-none absolute inset-0 z-5 size-full overflow-visible">
                                        {({ links: drawn }) =>
                                            drawn.map((item) => (
                                                <g
                                                    key={item.link.id}
                                                    data-kind={item.link.kind}
                                                    data-conflict={
                                                        item.link.conflict ? '' : undefined
                                                    }
                                                    data-highlighted={
                                                        item.highlighted ? '' : undefined
                                                    }
                                                    data-dimmed={item.dimmed ? '' : undefined}
                                                    className="group/link text-muted-foreground transition-opacity data-conflict:text-red-500 data-dimmed:opacity-25 motion-reduce:transition-none dark:data-conflict:text-red-400 [&[data-highlighted]:not([data-conflict])]:text-primary"
                                                >
                                                    <path
                                                        d={item.path}
                                                        fill="none"
                                                        stroke="currentColor"
                                                        strokeLinejoin="round"
                                                        className="stroke-[1.5] group-data-highlighted/link:stroke-2 group-data-[kind=related]/link:[stroke-dasharray:4_3]"
                                                    />
                                                    {item.link.kind === 'dependency' && (
                                                        <path
                                                            d={item.arrow}
                                                            fill="currentColor"
                                                        />
                                                    )}
                                                    {/* The card-colored stroke under the fill clears the line behind the text. */}
                                                    {item.link.label && (
                                                        <text
                                                            x={item.labelPoint.x}
                                                            y={item.labelPoint.y}
                                                            textAnchor="end"
                                                            dominantBaseline="central"
                                                            className="fill-current stroke-card stroke-4 text-[0.6875rem] font-medium [paint-order:stroke] [stroke-linejoin:round]"
                                                        >
                                                            {item.link.label}
                                                        </text>
                                                    )}
                                                </g>
                                            ))
                                        }
                                    </GanttLinks>
                                )}

                                {loading &&
                                    skeletonRows.map((skeleton) => (
                                        <div
                                            key={skeleton.label}
                                            className="grid min-h-(--row-height) grid-cols-[var(--label-width)_minmax(0,1fr)] border-b border-border last:border-b-0"
                                            aria-hidden="true"
                                        >
                                            <div className="sticky left-0 z-20 flex min-w-0 flex-col justify-center gap-2 border-r border-border bg-card px-3 shadow-[6px_0_8px_-6px_rgb(0_0_0/0.12)]">
                                                <span
                                                    className={`h-3.5 animate-pulse rounded-sm bg-muted motion-reduce:animate-none ${skeleton.label}`}
                                                />
                                                <span className="h-2.5 w-20 animate-pulse rounded-sm bg-muted motion-reduce:animate-none" />
                                            </div>

                                            <div className="relative">
                                                <span
                                                    className="absolute top-1/2 left-[calc(var(--start)*100%)] z-10 h-(--bar-height) w-[calc(var(--length)*100%)] -translate-y-1/2 animate-pulse rounded-md bg-muted motion-reduce:animate-none"
                                                    style={cssVars({
                                                        '--start': skeleton.bar[0],
                                                        '--length': skeleton.bar[1],
                                                    })}
                                                />
                                            </div>
                                        </div>
                                    ))}
                            </div>
                        </div>
                    </div>
                )}
            </Gantt>
        </CalendarRoot>
    );
}

function BarLabel({
    row,
    fits,
    editable,
}: {
    row: GanttRowData;
    fits: boolean;
    editable: boolean | undefined;
}) {
    const title = titleOf(row);

    return (
        <>
            <div
                tabIndex={editable ? 0 : undefined}
                style={cssVars({ '--event-color': (row.event.source as GanttCalendarEvent).color })}
                aria-label={title}
                className={`flex h-full items-center truncate rounded-[inherit] bg-(--event-color)/10 text-xs font-medium text-foreground outline-none [--event-color:var(--primary)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset in-data-highlighted:bg-(--event-color)/20 ${fits ? 'px-2' : ''}`}
            >
                {fits && title}
            </div>
            {!fits && (
                <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-full ml-2 -translate-y-1/2 text-xs font-medium whitespace-nowrap text-foreground/80"
                >
                    {title}
                </span>
            )}
        </>
    );
}
