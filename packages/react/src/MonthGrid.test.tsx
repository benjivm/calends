import { StrictMode } from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CalendarRoot } from './CalendarRoot.js';
import { EventBar } from './EventBar.js';
import { MonthDay } from './MonthDay.js';
import { MonthDayMore } from './MonthDayMore.js';
import { MonthGrid } from './MonthGrid.js';
import { MonthWeek } from './MonthWeek.js';
import { MonthWeekday } from './MonthWeekday.js';
import {
    cell,
    date,
    eventElement,
    eventElements,
    MonthCalendar,
    renderMonth,
    TODAY,
    type TestEvent,
} from './test-harness.js';

const focusable = () =>
    [...document.querySelectorAll<HTMLElement>('[role="gridcell"][tabindex="0"]')].map(
        (day) => day.dataset.date,
    );

/** Keys go to whatever has focus; refocusing waits for a render, which `act` flushes. */
async function press(key: string, init: KeyboardEventInit = {}) {
    await act(async () => {
        fireEvent.keyDown(document.activeElement!, { key, ...init });
        await Promise.resolve();
    });
}

const focus = (element: HTMLElement) => {
    act(() => {
        element.focus();
    });
};

const focused = () => (document.activeElement as HTMLElement | null)?.dataset.date;
const heading = () => document.querySelector('h2')?.textContent;
const moreButtons = () => [
    ...document.querySelectorAll<HTMLElement>('[role="gridcell"] button[aria-label^="Show all"]'),
];

describe('MonthGrid keyboard', () => {
    it('makes only the focused day tabbable', () => {
        renderMonth();

        expect(focusable()).toEqual(['2026-10-14']);
        expect(cell('2026-10-14').getAttribute('data-focused')).toBe('');
    });

    it('moves focus by day and week with the arrow keys', async () => {
        renderMonth();

        focus(cell('2026-10-14'));
        await press('ArrowRight');
        expect(focused()).toBe('2026-10-15');

        await press('ArrowDown');
        expect(focused()).toBe('2026-10-22');

        await press('ArrowUp');
        await press('ArrowLeft');
        expect(focused()).toBe('2026-10-14');
        expect(focusable()).toEqual(['2026-10-14']);
    });

    it('jumps to the ends of the week with Home and End, honoring weekStartsOn', async () => {
        renderMonth({ weekStartsOn: 1 });

        focus(cell('2026-10-14'));
        await press('Home');
        expect(focused()).toBe('2026-10-12');

        await press('End');
        expect(focused()).toBe('2026-10-18');
    });

    it('pages to the next month when focus leaves this one', async () => {
        const onDateChange = vi.fn();

        renderMonth({ date: date('2026-10-31'), onDateChange });

        focus(cell('2026-10-31'));
        await press('ArrowRight');

        expect(onDateChange).toHaveBeenLastCalledWith(date('2026-11-01'));
        expect(heading()).toBe('November 2026');
        expect(focused()).toBe('2026-11-01');
    });

    it('pages to the previous month when focus moves onto an outside day', async () => {
        const onDateChange = vi.fn();

        renderMonth({ date: date('2026-10-01'), onDateChange });

        focus(cell('2026-10-01'));
        await press('ArrowLeft');

        expect(focused()).toBe('2026-09-30');
        expect(onDateChange).toHaveBeenLastCalledWith(date('2026-09-30'));
        expect(heading()).toBe('September 2026');
    });

    it('pages by month with PageUp and PageDown, and by year with Shift', async () => {
        renderMonth();

        focus(cell('2026-10-14'));
        await press('PageDown');
        expect(focused()).toBe('2026-11-14');

        await press('PageUp', { shiftKey: true });
        expect(focused()).toBe('2025-11-14');
        expect(heading()).toBe('November 2025');
    });

    it('pages on its own when the date is uncontrolled', async () => {
        render(
            <CalendarRoot
                defaultDate={date('2026-10-31')}
                today={TODAY}
                locale="en-US"
            >
                <MonthCalendar />
            </CalendarRoot>,
        );

        focus(cell('2026-10-31'));
        await press('ArrowRight');

        expect(heading()).toBe('November 2026');
        expect(focused()).toBe('2026-11-01');
    });

    it('leaves keys alone when they come from inside an event', async () => {
        renderMonth({
            events: [{ id: 1, title: 'Offsite', start: '2026-10-14' }] satisfies TestEvent[],
        });

        focus(eventElement(1).querySelector('button')!);
        await press('ArrowRight');

        expect(document.activeElement?.closest('[data-event-id]')).not.toBeNull();
        expect(focusable()).toEqual(['2026-10-14']);
    });

    it('moves the tab stop to a day focused by pointer, without paging', () => {
        const onDateChange = vi.fn();

        renderMonth({ onDateChange });

        focus(cell('2026-09-30'));

        expect(focusable()).toEqual(['2026-09-30']);
        expect(onDateChange).not.toHaveBeenCalled();
        expect(heading()).toBe('October 2026');
    });

    it('keeps the tab stop when focus lands on an event inside another day', () => {
        renderMonth({
            events: [{ id: 1, title: 'Offsite', start: '2026-10-20' }] satisfies TestEvent[],
        });

        focus(eventElement(1).querySelector('button')!);

        expect(focusable()).toEqual(['2026-10-14']);
    });

    it('skips its own key handling when the app calls preventDefault', async () => {
        renderMonth({
            children: (
                <MonthGrid
                    onKeyDown={(event) => {
                        event.preventDefault();
                    }}
                >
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
                                    />
                                ))}
                            </MonthWeek>
                        ))
                    }
                </MonthGrid>
            ),
        });

        focus(cell('2026-10-14'));
        await press('ArrowRight');

        expect(focused()).toBe('2026-10-14');
    });

    it('names the grid after the period and the cells after their day', () => {
        renderMonth({
            events: [{ id: 1, title: 'Offsite', start: '2026-10-14' }] satisfies TestEvent[],
        });

        expect(document.querySelector('[role="grid"]')?.getAttribute('aria-label')).toBe(
            'October 2026',
        );
        expect(cell('2026-10-14').getAttribute('aria-label')).toBe(
            'Wednesday, October 14, 2026, 1 event',
        );
        expect(cell('2026-10-14').getAttribute('aria-current')).toBe('date');
        expect(cell('2026-10-14').getAttribute('data-today')).toBe('');
        expect(cell('2026-09-27').getAttribute('data-outside')).toBe('');
        expect(cell('2026-10-17').getAttribute('data-weekend')).toBe('');
        expect(cell('2026-10-15').hasAttribute('data-today')).toBe(false);
    });
});

describe('MonthGrid events', () => {
    it('places a bar in its start day with its span and lane as CSS variables', () => {
        renderMonth({
            events: [{ id: 1, title: 'Offsite', start: '2026-10-13', end: '2026-10-15' }],
        });
        const bar = eventElement(1);

        expect(bar.closest('[role="gridcell"]')?.getAttribute('data-date')).toBe('2026-10-13');
        expect(bar.style.getPropertyValue('--event-span')).toBe('3');
        expect(bar.style.getPropertyValue('--event-lane')).toBe('0');
        expect(bar.hasAttribute('data-all-day')).toBe(true);
    });

    it('splits a multi-week event and highlights every piece together', () => {
        renderMonth({
            events: [{ id: 1, title: 'Trip', start: '2026-10-16', end: '2026-10-20' }],
        });
        const pieces = eventElements(1);
        const highlighted = () => pieces.map((piece) => piece.getAttribute('data-highlighted'));

        expect(pieces).toHaveLength(2);
        expect(pieces[0].getAttribute('data-continues-after')).toBe('');
        expect(pieces[1].getAttribute('data-continues-before')).toBe('');

        fireEvent.pointerEnter(pieces[0]);
        expect(highlighted()).toEqual(['', '']);

        fireEvent.pointerLeave(pieces[0]);
        expect(highlighted()).toEqual([null, null]);
    });

    it('highlights an event while something inside it has focus', () => {
        renderMonth({
            events: [{ id: 1, title: 'Trip', start: '2026-10-16', end: '2026-10-20' }],
        });
        const pieces = eventElements(1);

        focus(pieces[1].querySelector('button')!);
        expect(pieces[0].getAttribute('data-highlighted')).toBe('');

        act(() => {
            (document.activeElement as HTMLElement).blur();
        });
        expect(pieces[0].hasAttribute('data-highlighted')).toBe(false);
    });

    it('marks events that ended before today as past', () => {
        renderMonth({
            events: [
                { id: 'old', title: 'Old', start: '2026-10-12' },
                { id: 'new', title: 'New', start: '2026-10-14' },
            ],
        });

        expect(eventElement('old').hasAttribute('data-past')).toBe(true);
        expect(eventElement('new').hasAttribute('data-past')).toBe(false);
    });

    it('marks bars editable only when the calendar and canEdit allow it', () => {
        renderMonth({
            editable: true,
            canEdit: (event) => event.id !== 'locked',
            events: [
                { id: 'open', title: 'Open', start: '2026-10-12' },
                { id: 'locked', title: 'Locked', start: '2026-10-14' },
            ],
        });

        expect(eventElement('open').getAttribute('data-editable')).toBe('');
        expect(eventElement('locked').hasAttribute('data-editable')).toBe(false);
    });

    it('re-renders only the hovered event on hover', () => {
        const renders = new Map<string | number, number>();

        render(
            <CalendarRoot
                date={TODAY}
                today={TODAY}
                events={[
                    { id: 1, start: '2026-10-16', end: '2026-10-20' },
                    { id: 2, start: '2026-10-14' },
                ]}
            >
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
                                                segment={segment}
                                            >
                                                {({ event }) => {
                                                    renders.set(
                                                        event.id,
                                                        (renders.get(event.id) ?? 0) + 1,
                                                    );

                                                    return null;
                                                }}
                                            </EventBar>
                                        ))}
                                    </MonthDay>
                                ))}
                            </MonthWeek>
                        ))
                    }
                </MonthGrid>
            </CalendarRoot>,
        );

        const before = new Map(renders);

        fireEvent.pointerEnter(eventElements(1)[0]);

        // Both pieces of event 1 re-render, once each; event 2's bar doesn't.
        expect(renders.get(1)! - before.get(1)!).toBe(2);
        expect(renders.get(2)).toBe(before.get(2));
    });

    it('works under StrictMode', async () => {
        render(
            <StrictMode>
                <CalendarRoot
                    date={TODAY}
                    today={TODAY}
                    locale="en-US"
                    events={[{ id: 1, start: '2026-10-16', end: '2026-10-20' }]}
                >
                    <MonthCalendar />
                </CalendarRoot>
            </StrictMode>,
        );

        fireEvent.pointerEnter(eventElements(1)[0]);
        expect(eventElements(1)[1].getAttribute('data-highlighted')).toBe('');

        focus(cell('2026-10-14'));
        await press('ArrowRight');
        expect(focused()).toBe('2026-10-15');
    });
});

describe('MonthWeek and MonthWeekday', () => {
    it('exposes lane counts as CSS variables and flags overflowing weeks', () => {
        renderMonth({
            maxLanes: 2,
            events: [
                { id: 1, title: 'One', start: '2026-10-14' },
                { id: 2, title: 'Two', start: '2026-10-14' },
                { id: 3, title: 'Three', start: '2026-10-14' },
            ],
        });
        const week = cell('2026-10-14').closest<HTMLElement>('[role="row"]')!;
        const quiet = cell('2026-10-21').closest<HTMLElement>('[role="row"]')!;

        expect(week.style.getPropertyValue('--week-lanes')).toBe('2');
        expect(week.style.getPropertyValue('--week-visible-lanes')).toBe('1');
        expect(week.getAttribute('data-overflow')).toBe('');
        expect(quiet.hasAttribute('data-overflow')).toBe(false);
    });

    it('labels weekday headers short, with the long name for screen readers', () => {
        render(
            <CalendarRoot
                date={TODAY}
                today={TODAY}
                locale="en-US"
            >
                <MonthGrid>
                    {({ weekdays }) =>
                        weekdays.map((day) => (
                            <MonthWeekday
                                key={day.toString()}
                                date={day}
                            />
                        ))
                    }
                </MonthGrid>
            </CalendarRoot>,
        );
        const headers = [...document.querySelectorAll('[role="columnheader"]')];

        expect(headers.map((header) => header.textContent)).toEqual([
            'Sun',
            'Mon',
            'Tue',
            'Wed',
            'Thu',
            'Fri',
            'Sat',
        ]);
        expect(headers[0].getAttribute('aria-label')).toBe('Sunday');
        expect(headers[0].getAttribute('data-weekend')).toBe('');
        expect(headers[1].hasAttribute('data-weekend')).toBe(false);
    });
});

describe('MonthDayMore', () => {
    const busyDay: TestEvent[] = [
        { id: 1, title: 'One', start: '2026-10-14' },
        { id: 2, title: 'Two', start: '2026-10-14' },
        { id: 3, title: 'Three', start: '2026-10-14' },
    ];

    it('shows "+N more" for events past maxLanes, labelled with the full count', () => {
        renderMonth({ events: busyDay, maxLanes: 2 });
        const more = moreButtons();

        expect(more).toHaveLength(1);
        expect(more[0].textContent).toBe('+2 more');
        expect(more[0].getAttribute('aria-label')).toBe('Show all 3 events on October 14');
        expect(more[0].getAttribute('type')).toBe('button');
        expect(cell('2026-10-14').hasAttribute('data-overflow')).toBe(true);
        expect(document.querySelectorAll('[data-event-id]')).toHaveLength(1);
    });

    it('takes labels from the root, keeping the defaults for the rest', () => {
        renderMonth({
            events: busyDay,
            maxLanes: 2,
            labels: { moreCount: ({ hiddenCount }) => `${hiddenCount} weitere` },
        });
        const [more] = moreButtons();

        expect(more.textContent).toBe('2 weitere');
        expect(more.getAttribute('aria-label')).toBe('Show all 3 events on October 14');
        expect(cell('2026-10-14').getAttribute('aria-label')).toBe(
            'Wednesday, October 14, 2026, 3 events',
        );
    });

    it('renders nothing when every event fits', () => {
        renderMonth({ events: busyDay });

        expect(moreButtons()).toHaveLength(0);
        expect(document.querySelectorAll('[data-event-id]')).toHaveLength(3);
    });

    it('draws a lone hidden bar in the "+N more" lane instead of "+1 more"', () => {
        const { unmount } = renderMonth({ events: busyDay.slice(0, 2), maxLanes: 1 });

        expect(moreButtons().map((more) => more.textContent)).toEqual(['+2 more']);
        unmount();

        renderMonth({
            events: [
                { id: 1, title: 'One', start: '2026-10-14' },
                { id: 2, title: 'Two', start: '2026-10-14' },
                { id: 3, title: 'Three', start: '2026-10-15' },
            ] satisfies TestEvent[],
            maxLanes: 2,
        });

        expect(moreButtons()).toHaveLength(0);
        expect(document.querySelectorAll('[data-event-id]')).toHaveLength(3);
    });

    it('takes a render function for its content', () => {
        renderMonth({
            events: busyDay,
            maxLanes: 2,
            children: (
                <MonthGrid>
                    {({ weeks }) =>
                        weeks.map((week) =>
                            week.days.map((day) => (
                                <MonthDayMore
                                    key={day.date.toString()}
                                    day={day}
                                >
                                    {({ hiddenCount, eventCount }) =>
                                        `${hiddenCount} of ${eventCount}`
                                    }
                                </MonthDayMore>
                            )),
                        )
                    }
                </MonthGrid>
            ),
        });

        expect(document.querySelector('[data-calendar-control]')?.textContent).toBe('2 of 3');
    });
});
