import { useState, type ReactNode } from 'react';
import type { CalendarEvent, CalendarEventInput, CalendarView } from '@calends/core';
import { act, render, type RenderResult } from '@testing-library/react';
import { CalendarHeading } from './CalendarHeading.js';
import { CalendarRoot, type CalendarRootProps } from './CalendarRoot.js';
import { EventBar, type EventBarProps } from './EventBar.js';
import { EventResizeHandle } from './EventResizeHandle.js';
import { MonthDay } from './MonthDay.js';
import { MonthDayMore } from './MonthDayMore.js';
import { MonthGrid } from './MonthGrid.js';
import { MonthWeek } from './MonthWeek.js';

export interface TestEvent extends CalendarEventInput {
    title: string;
    resourceIds?: string[];
}

export const date = (value: string) => Temporal.PlainDate.from(value);

/** Wednesday, October 14, 2026; the month grid runs Sunday Sep 27 to Saturday Oct 31. */
export const TODAY = date('2026-10-14');

type HostProps = Omit<CalendarRootProps<TestEvent>, 'date' | 'view'> & {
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

/** Gridcell for a date, found through the attribute drops resolve from. */
export function cell(value: string, within: ParentNode = document): HTMLElement {
    const element = within.querySelector<HTMLElement>(`[role="gridcell"][data-date="${value}"]`);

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
