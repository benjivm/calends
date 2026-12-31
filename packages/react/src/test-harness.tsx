import { useState, type ReactNode } from 'react';
import type {
    CalendarEvent,
    CalendarEventInput,
    CalendarResource,
    CalendarView,
} from '@calends/core';
import type { EventDropDetail, RangeSelectDetail } from '@calends/dom';
import { act, render, type RenderResult } from '@testing-library/react';
import { vi } from 'vitest';
import { CalendarHeading } from './CalendarHeading.js';
import { CalendarRoot, type CalendarRootProps } from './CalendarRoot.js';
import { EventBar, type EventBarProps } from './EventBar.js';
import { EventResizeHandle } from './EventResizeHandle.js';
import { Gantt } from './Gantt.js';
import { GanttBar } from './GanttBar.js';
import { GanttLinks } from './GanttLinks.js';
import { GanttRow } from './GanttRow.js';
import { GanttToday } from './GanttToday.js';
import { GanttTrack } from './GanttTrack.js';
import { MonthDay } from './MonthDay.js';
import { MonthDayMore } from './MonthDayMore.js';
import { MonthGrid } from './MonthGrid.js';
import { MonthWeek } from './MonthWeek.js';
import { NowIndicator } from './NowIndicator.js';
import { ResourceCell } from './ResourceCell.js';
import { ResourceGrid } from './ResourceGrid.js';
import { ResourceRow } from './ResourceRow.js';
import { TimeColumn } from './TimeColumn.js';
import { TimeEvent } from './TimeEvent.js';
import { TimeGrid } from './TimeGrid.js';
import { Timeline } from './Timeline.js';
import { TimelineEvent } from './TimelineEvent.js';
import { TimelineNow } from './TimelineNow.js';
import { TimelineRow } from './TimelineRow.js';
import { TimelineSelection } from './TimelineSelection.js';
import { TimelineTrack } from './TimelineTrack.js';
import { TimeSelection } from './TimeSelection.js';

export interface TestEvent extends CalendarEventInput {
    title: string;
    resourceIds?: string[];
}

export const date = (value: string) => Temporal.PlainDate.from(value);

/** Wednesday, October 14, 2026; the month grid runs Sunday Sep 27 to Saturday Oct 31. */
export const TODAY = date('2026-10-14');

export type HostProps = Omit<CalendarRootProps<TestEvent>, 'date' | 'view'> & {
    date?: Temporal.PlainDate;
    view?: CalendarView;
    /** Leaves the view uncontrolled, so the root keeps its own. */
    ownView?: boolean;
    /** What the parent's own `#parent-date` and `#parent-view` buttons set. */
    parentDate?: Temporal.PlainDate;
    parentView?: CalendarView;
    children?: ReactNode;
};

/**
 * A parent that controls `date` (and `view`, unless `ownView`) in its state, as an app would,
 * with buttons outside the root that change them.
 */
export function Host({
    date: initialDate = date('2026-10-15'),
    view: initialView = 'month',
    ownView = false,
    parentDate,
    parentView,
    onDateChange,
    onViewChange,
    children,
    ...props
}: HostProps) {
    const [value, setValue] = useState(initialDate);
    const [view, setView] = useState(initialView);

    return (
        <>
            <CalendarRoot
                today={TODAY}
                locale="en-US"
                {...props}
                date={value}
                onDateChange={(next) => {
                    setValue(next);
                    onDateChange?.(next);
                }}
                {...(!ownView && {
                    view,
                    onViewChange: (next: CalendarView) => {
                        setView(next);
                        onViewChange?.(next);
                    },
                })}
                {...(ownView && { onViewChange })}
            >
                {children}
            </CalendarRoot>
            {parentDate && (
                <button
                    id="parent-date"
                    onClick={() => setValue(parentDate)}
                />
            )}
            {parentView && (
                <button
                    id="parent-view"
                    onClick={() => setView(parentView)}
                />
            )}
        </>
    );
}

/** The title is a focusable button so keyboard tests can pick the event up. */
function EventContent({ event }: { event: CalendarEvent }) {
    return <button type="button">{(event.source as TestEvent).title}</button>;
}

/** A month view of every primitive, as a recipe would lay it out. */
export function MonthCalendar({ barProps }: { barProps?: Partial<EventBarProps> }) {
    return (
        <>
            <CalendarHeading />
            <MonthGrid>
                {({ weeks }) =>
                    weeks.map((week) => (
                        <MonthWeek
                            key={week.start.toString()}
                            week={week}
                        >
                            {week.days.map((day) => (
                                <MonthDay
                                    key={day.date.toString()}
                                    day={day}
                                >
                                    {day.segments.map((segment) => (
                                        <EventBar
                                            key={segment.event.id}
                                            {...barProps}
                                            segment={segment}
                                        >
                                            <EventContent event={segment.event} />
                                            <EventResizeHandle edge="end" />
                                        </EventBar>
                                    ))}
                                    <MonthDayMore day={day} />
                                </MonthDay>
                            ))}
                        </MonthWeek>
                    ))
                }
            </MonthGrid>
        </>
    );
}

/** `Host` around a month view, on today, in Chicago. */
export function renderMonth(props: Partial<HostProps> = {}): RenderResult {
    return render(
        <Host
            date={TODAY}
            timeZone="America/Chicago"
            {...props}
        >
            {props.children ?? <MonthCalendar />}
        </Host>,
    );
}

export interface ViewResult extends RenderResult {
    /** Re-renders with these props merged over the first ones, as Vue's `setProps` does. */
    setProps: (next: Partial<HostProps>) => void;
}

/** `Host` around `content`, on today, in Chicago, with `view` unless the props say otherwise. */
function renderView(
    view: CalendarView,
    content: (props: Partial<HostProps>) => ReactNode,
    props: Partial<HostProps>,
): ViewResult {
    let current = props;
    const element = () => (
        <Host
            date={TODAY}
            timeZone="America/Chicago"
            view={view}
            {...current}
        >
            {current.children ?? content(current)}
        </Host>
    );
    const result = render(element());

    return {
        ...result,
        setProps: (next) => {
            current = { ...current, ...next };
            result.rerender(element());
        },
    };
}

function WeekCalendar() {
    return (
        <TimeGrid>
            {({ days }) =>
                days.map((day) => (
                    <TimeColumn
                        key={day.date.toString()}
                        day={day}
                    >
                        {day.events.map((layout) => (
                            <TimeEvent
                                key={layout.event.id}
                                layout={layout}
                            >
                                <EventContent event={layout.event} />
                            </TimeEvent>
                        ))}
                        <NowIndicator day={day} />
                        <TimeSelection
                            day={day}
                            data-testid="selection"
                        />
                    </TimeColumn>
                ))
            }
        </TimeGrid>
    );
}

export const renderWeek = (props: Partial<HostProps> = {}) =>
    renderView('week', () => <WeekCalendar />, props);

export const RESOURCES: CalendarResource[] = [{ id: 'ana' }, { id: 'bo' }];

const resourceOrder = RESOURCES.map((resource) => resource.id);

function ResourceCalendar() {
    return (
        <ResourceGrid>
            {({ rows }) =>
                rows.map((row, rowIndex) => {
                    const resourceId = row.resource?.id ?? null;

                    return (
                        <ResourceRow
                            key={String(resourceId)}
                            row={row}
                        >
                            {row.cells.map((cell) => (
                                <ResourceCell
                                    key={cell.date.toString()}
                                    cell={cell}
                                    rowIndex={rowIndex}
                                    resourceId={resourceId}
                                >
                                    {cell.segments.map((segment) => (
                                        <EventBar
                                            key={segment.event.id}
                                            segment={segment}
                                            resourceId={resourceId}
                                            keyboardAxes={{
                                                horizontal: 'day',
                                                vertical: 'resource',
                                                resourceOrder,
                                            }}
                                        >
                                            <EventContent event={segment.event} />
                                        </EventBar>
                                    ))}
                                </ResourceCell>
                            ))}
                        </ResourceRow>
                    );
                })
            }
        </ResourceGrid>
    );
}

export const renderResources = (props: Partial<HostProps> = {}) =>
    renderView('week', () => <ResourceCalendar />, {
        resources: RESOURCES,
        getResourceIds: (event) => event.resourceIds,
        ...props,
    });

/** Without `hasResources`, the timeline is one row of every event, with no resource ids. */
function TimelineCalendar({ hasResources }: { hasResources: boolean }) {
    return (
        <Timeline>
            {({ rows }) => (
                <>
                    {rows.map((row) => (
                        <TimelineRow
                            key={String(row.resource?.id ?? null)}
                            row={row}
                        >
                            <TimelineTrack row={row}>
                                {row.items.map((item) => (
                                    <TimelineEvent
                                        key={item.event.id}
                                        item={item}
                                        resourceId={
                                            hasResources ? (row.resource?.id ?? null) : undefined
                                        }
                                    >
                                        <EventContent event={item.event} />
                                        <EventResizeHandle edge="end" />
                                    </TimelineEvent>
                                ))}
                                <TimelineSelection row={row} />
                            </TimelineTrack>
                        </TimelineRow>
                    ))}
                    <TimelineNow />
                </>
            )}
        </Timeline>
    );
}

export const renderTimeline = (props: Partial<HostProps> = {}) =>
    renderView('day', (current) => <TimelineCalendar hasResources={!!current.resources} />, props);

/** The rows and links share a box, as `GanttLinks` measures bars against its parent. */
function GanttCalendar() {
    return (
        <Gantt>
            {({ rows }) => (
                <div data-testid="rows">
                    <GanttToday />
                    {rows.map((row) => (
                        <GanttRow
                            key={row.event.id}
                            row={row}
                        >
                            <GanttTrack>
                                <GanttBar row={row}>
                                    <EventContent event={row.event} />
                                    <EventResizeHandle edge="end" />
                                </GanttBar>
                            </GanttTrack>
                        </GanttRow>
                    ))}
                    <GanttLinks>
                        {({ links }) =>
                            links.map((item) => (
                                <path
                                    key={item.link.id}
                                    data-link-id={item.link.id}
                                    data-highlighted={item.highlighted ? '' : undefined}
                                    data-dimmed={item.dimmed ? '' : undefined}
                                    d={item.path}
                                />
                            ))
                        }
                    </GanttLinks>
                </div>
            )}
        </Gantt>
    );
}

export const renderGantt = (props: Partial<HostProps> = {}) =>
    renderView('month', () => <GanttCalendar />, props);

/**
 * Renders a view with its intents and date changes collected, as Vue's tests read `emitted()`.
 * The props given win, so a test can pass its own handler.
 */
export function withIntents<R extends RenderResult>(
    renderCalendar: (props: Partial<HostProps>) => R,
    props: Partial<HostProps> = {},
) {
    const onEventDrop = vi.fn<(detail: EventDropDetail<TestEvent>) => void>();
    const onEventResize = vi.fn<(detail: EventDropDetail<TestEvent>) => void>();
    const onRangeSelect = vi.fn<(detail: RangeSelectDetail) => void>();
    const onDateChange = vi.fn<(value: Temporal.PlainDate) => void>();
    const result = renderCalendar({
        onEventDrop,
        onEventResize,
        onRangeSelect,
        onDateChange,
        ...props,
    });

    return {
        ...result,
        drops: () => onEventDrop.mock.calls.map(([detail]) => detail),
        resizes: () => onEventResize.mock.calls.map(([detail]) => detail),
        selections: () => onRangeSelect.mock.calls.map(([detail]) => detail),
        dates: () => onDateChange.mock.calls.map(([value]) => value.toString()),
    };
}

/** Gridcell for a date (and resource row), found through the attributes drops resolve from. */
export function cell(value: string, within: ParentNode = document, row?: number): HTMLElement {
    const rowSelector = row === undefined ? '' : `[data-row="${String(row)}"]`;
    const element = within.querySelector<HTMLElement>(
        `[role="gridcell"][data-date="${value}"]${rowSelector}`,
    );

    if (!element) throw new Error(`No gridcell for ${value}`);

    return element;
}

export function eventElements(id: string | number): HTMLElement[] {
    return [...document.querySelectorAll<HTMLElement>(`[data-event-id="${id}"]`)];
}

export const eventElement = (id: string | number, within: ParentNode = document): HTMLElement => {
    const element = within.querySelector<HTMLElement>(`[data-event-id="${id}"]`);

    if (!element) throw new Error(`No event ${id}`);

    return element;
};

/**
 * happy-dom has no layout, so `document.elementsFromPoint` doesn't exist. Tests say what's under
 * the pointer instead; `resolveTarget` reads the drop attributes from there.
 */
let underPointer: Element[] = [];

export function pointerOver(...elements: Element[]) {
    underPointer = elements;
}

export function installPointerStub() {
    underPointer = [];
    document.elementsFromPoint = () => underPointer;
}

/** Gives an element a box, in pixels from the viewport's top left. */
export function layOut(element: Element, { left = 0, top = 0, width = 100, height = 100 }) {
    element.getBoundingClientRect = () =>
        ({
            left,
            top,
            width,
            height,
            right: left + width,
            bottom: top + height,
            x: left,
            y: top,
        }) as DOMRect;
}

/** Gives a time column a layout: one pixel per minute from the top, so `clientY` is minutes. */
export function layOutMinutes(element: Element) {
    element.getBoundingClientRect = () =>
        ({ top: 0, left: 0, right: 100, bottom: 1440, width: 100, height: 1440 }) as DOMRect;
}

export function pointer(type: string, init: PointerEventInit = {}) {
    return new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        button: 0,
        pointerType: 'mouse',
        ...init,
    });
}

/** Dispatches inside `act`, so the store updates it causes render before the test reads the DOM. */
export function dispatch(target: EventTarget, event: Event) {
    act(() => {
        target.dispatchEvent(event);
    });
}

/** Lets the refocus after a keyboard move settle: it waits on a render, then a microtask. */
export async function settle() {
    await act(async () => {
        await Promise.resolve();
    });
}

/** Keys while an event is held are read on the window, wherever focus is. */
export async function pressOnWindow(key: string, init: KeyboardEventInit = {}) {
    dispatch(window, new KeyboardEvent('keydown', { key, bubbles: true, ...init }));
    await settle();
}

export function announcement(within: ParentNode = document): string {
    return within.querySelector('[aria-live="polite"]:not(h2)')?.textContent ?? '';
}
