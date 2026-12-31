import { StrictMode } from 'react';
import { createMonthGrid } from '@calends/core';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CalendarHeading } from './CalendarHeading.js';
import { CalendarNav } from './CalendarNav.js';
import { CalendarRoot, type CalendarRootRenderProps } from './CalendarRoot.js';
import { useCalendar, useCalendarState } from './context.js';
import { date, Host, TODAY } from './test-harness.js';

vi.mock('@calends/core', async (importOriginal) => {
    const core = await importOriginal<typeof import('@calends/core')>();

    return { ...core, createMonthGrid: vi.fn(core.createMonthGrid) };
});

function Navigation() {
    return (
        <>
            <CalendarHeading />
            <CalendarNav action="prev">Previous</CalendarNav>
            <CalendarNav action="today">Today</CalendarNav>
            <CalendarNav action="next">Next</CalendarNav>
        </>
    );
}

const heading = () => screen.getByRole('heading').textContent;
const nav = (action: string) => document.querySelector<HTMLElement>(`[data-action="${action}"]`)!;
const root = () => document.querySelector<HTMLElement>('[data-view]')!;
const click = (selector: string) => {
    fireEvent.click(document.querySelector(selector)!);
};

/** Shows the focused date, which decides where the roving tab stop sits, and can move it. */
function FocusedDate() {
    const calendar = useCalendar();
    const focused = useCalendarState((state) => state.focusedDate.toString());

    return (
        <>
            <output>{focused}</output>
            <button
                id="focus-later"
                onClick={() => calendar.focusDate(date('2026-10-28'))}
            />
        </>
    );
}

/** Buttons for the view controls, as an app's toolbar would use them. */
function ViewControls() {
    const { view, setView, goToDay } = useCalendar();

    return (
        <>
            <CalendarHeading />
            <span id="view">{view}</span>
            <FocusedDate />
            <button
                id="week"
                onClick={() => setView('week')}
            />
            <button
                id="open"
                onClick={() => goToDay(date('2026-10-20'))}
            />
        </>
    );
}

/** Renders a root whose render prop records the `visibleRange` it's given. */
function visibleRange(props: Partial<Parameters<typeof CalendarRoot>[0]>) {
    let range: CalendarRootRenderProps['visibleRange'] | undefined;

    const { unmount } = render(
        <CalendarRoot
            date={date('2026-10-14')}
            today={TODAY}
            {...props}
        >
            {(slot) => {
                range = slot.visibleRange;

                return null;
            }}
        </CalendarRoot>,
    );
    unmount();

    return { start: range?.start.toString(), end: range?.end.toString() };
}

describe('CalendarRoot', () => {
    it('provides the calendar to its children', () => {
        render(
            <Host>
                <Navigation />
            </Host>,
        );

        expect(heading()).toBe('October 2026');
        expect(root().dataset.view).toBe('month');
    });

    it('pages by the view with date and onDateChange', () => {
        const onDateChange = vi.fn();

        render(
            <Host
                onDateChange={onDateChange}
                parentView="week"
            >
                <Navigation />
            </Host>,
        );

        fireEvent.click(nav('next'));
        expect(onDateChange).toHaveBeenLastCalledWith(date('2026-11-15'));
        expect(heading()).toBe('November 2026');

        click('#parent-view');
        fireEvent.click(nav('prev'));
        expect(onDateChange).toHaveBeenLastCalledWith(date('2026-11-08'));
        // Intl puts thin spaces around the range dash.
        expect(heading()).toMatch(/^Nov 8\s–\s14, 2026$/);
    });

    it('stays on a controlled date until the parent changes it', () => {
        const onDateChange = vi.fn();

        render(
            <CalendarRoot
                date={date('2026-10-15')}
                today={TODAY}
                locale="en-US"
                onDateChange={onDateChange}
            >
                <Navigation />
            </CalendarRoot>,
        );

        fireEvent.click(nav('next'));

        expect(onDateChange).toHaveBeenLastCalledWith(date('2026-11-15'));
        expect(heading()).toBe('October 2026');
    });

    it('pages on its own from defaultDate', () => {
        render(
            <CalendarRoot
                defaultDate={date('2026-10-15')}
                today={TODAY}
                locale="en-US"
            >
                <Navigation />
            </CalendarRoot>,
        );

        fireEvent.click(nav('next'));

        expect(heading()).toBe('November 2026');
    });

    it('switches views with view and onViewChange, keeping the date', () => {
        const onDateChange = vi.fn();
        const onViewChange = vi.fn();

        render(
            <Host
                onDateChange={onDateChange}
                onViewChange={onViewChange}
            >
                <ViewControls />
            </Host>,
        );

        click('#week');

        expect(onViewChange).toHaveBeenLastCalledWith('week');
        expect(onDateChange).not.toHaveBeenCalled();
        expect(screen.getByText('week').id).toBe('view');
        expect(root().dataset.view).toBe('week');
        expect(heading()).toMatch(/^Oct 11\s–\s17, 2026$/);
    });

    it('opens a day in the day view with goToDay', () => {
        const onDateChange = vi.fn();
        const onViewChange = vi.fn();

        render(
            <Host
                view="week"
                onDateChange={onDateChange}
                onViewChange={onViewChange}
            >
                <ViewControls />
            </Host>,
        );

        click('#open');

        expect(onViewChange).toHaveBeenLastCalledWith('day');
        expect(onDateChange).toHaveBeenLastCalledWith(date('2026-10-20'));
        expect(screen.getByRole('status').textContent).toBe('2026-10-20');
        expect(heading()).toMatch(/October 20, 2026/);
    });

    it('keeps its own view when none is controlled', () => {
        const onViewChange = vi.fn();

        render(
            <Host
                ownView
                onViewChange={onViewChange}
            >
                <ViewControls />
            </Host>,
        );

        expect(root().dataset.view).toBe('month');

        click('#open');

        expect(root().dataset.view).toBe('day');
        expect(onViewChange).toHaveBeenLastCalledWith('day');
    });

    it('pages by a view set earlier in the same handler', () => {
        function WeekThenNext() {
            const { setView, next } = useCalendar();

            return (
                <button
                    id="week-then-next"
                    onClick={() => {
                        setView('week');
                        next();
                    }}
                />
            );
        }

        const onDateChange = vi.fn();

        render(
            <Host onDateChange={onDateChange}>
                <WeekThenNext />
            </Host>,
        );

        click('#week-then-next');

        expect(onDateChange).toHaveBeenLastCalledWith(date('2026-10-22'));
    });

    it('follows a view changed by the parent', () => {
        render(
            <Host parentView="day">
                <ViewControls />
            </Host>,
        );

        click('#parent-view');

        expect(root().dataset.view).toBe('day');
        expect(heading()).toMatch(/October 15, 2026/);
    });

    it('brings focus back on screen when a shorter view leaves it off', () => {
        render(
            <Host>
                <ViewControls />
            </Host>,
        );

        click('#focus-later');
        expect(screen.getByRole('status').textContent).toBe('2026-10-28');

        click('#week');

        expect(screen.getByRole('status').textContent).toBe('2026-10-15');
    });

    it('returns to today, and marks the today button while the view shows it', () => {
        const onDateChange = vi.fn();

        render(
            <Host onDateChange={onDateChange}>
                <Navigation />
            </Host>,
        );

        expect(nav('today').dataset.current).toBe('');

        fireEvent.click(nav('next'));
        expect(nav('today').dataset.current).toBeUndefined();

        fireEvent.click(nav('today'));
        expect(onDateChange).toHaveBeenLastCalledWith(TODAY);
        expect(nav('today').dataset.current).toBe('');
    });

    it('follows a date changed by the parent', () => {
        render(
            <Host parentDate={date('2027-02-03')}>
                <Navigation />
            </Host>,
        );

        click('#parent-date');

        expect(heading()).toBe('February 2027');
    });

    it('starts on today when no date is given', () => {
        render(
            <CalendarRoot
                today={date('2027-02-03')}
                locale="en-US"
            >
                <Navigation />
            </CalendarRoot>,
        );

        expect(heading()).toBe('February 2027');
    });

    it('takes today from now, in the calendar time zone', () => {
        render(
            <CalendarRoot
                timeZone="America/New_York"
                now={Temporal.ZonedDateTime.from('2027-05-31T23:30[America/Chicago]')}
                locale="en-US"
            >
                <Navigation />
            </CalendarRoot>,
        );

        expect(heading()).toBe('June 2027');
    });

    it('gives the render prop the days on screen in every view', () => {
        expect(visibleRange({ view: 'month' })).toEqual({
            start: '2026-09-27',
            end: '2026-10-31',
        });
        expect(visibleRange({ view: 'month', fixedWeeks: true })).toEqual({
            start: '2026-09-27',
            end: '2026-11-07',
        });
        expect(visibleRange({ view: 'week' })).toEqual({ start: '2026-10-11', end: '2026-10-17' });
        expect(visibleRange({ view: 'day' })).toEqual({ start: '2026-10-14', end: '2026-10-14' });
    });

    it('builds no month grid outside the month view', () => {
        function TimeGridDays() {
            return useCalendar().timeGrid.days.length;
        }

        vi.mocked(createMonthGrid).mockClear();
        render(
            <Host view="week">
                <TimeGridDays />
            </Host>,
        );

        expect(createMonthGrid).not.toHaveBeenCalled();
        expect(root().textContent).toContain('7');
    });

    it('renders nav controls as buttons that never submit a form', () => {
        render(
            <Host>
                <Navigation />
            </Host>,
        );

        expect(nav('next').tagName).toBe('BUTTON');
        expect(nav('next').getAttribute('type')).toBe('button');
    });

    it("skips a nav control's action when the app's handler calls preventDefault", () => {
        render(
            <Host>
                <CalendarHeading />
                <CalendarNav
                    action="next"
                    onClick={(event) => event.preventDefault()}
                />
            </Host>,
        );

        fireEvent.click(nav('next'));

        expect(heading()).toBe('October 2026');
    });

    it('keeps a polite live region for keyboard move announcements', () => {
        render(
            <Host>
                <Navigation />
            </Host>,
        );

        expect(document.querySelector('div[aria-live="polite"]')).not.toBeNull();
    });

    it('names the missing root when a primitive is used outside one', () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});

        expect(() => render(<CalendarHeading />)).toThrow(
            '<CalendarHeading> must be used inside <CalendarRoot>.',
        );

        vi.restoreAllMocks();
    });

    it('works under StrictMode, which mounts effects twice', () => {
        render(
            <StrictMode>
                <Host>
                    <ViewControls />
                </Host>
            </StrictMode>,
        );

        click('#focus-later');
        expect(screen.getByRole('status').textContent).toBe('2026-10-28');

        click('#week');
        expect(screen.getByRole('status').textContent).toBe('2026-10-15');
        expect(heading()).toMatch(/^Oct 11\s–\s17, 2026$/);
    });
});

describe('clock', () => {
    let current = Temporal.Instant.from('2026-11-12T10:00:45Z');

    function Now() {
        return <output>{useCalendar().now.toString()}</output>;
    }

    beforeEach(() => {
        vi.useFakeTimers();
        vi.spyOn(Temporal.Now, 'instant').mockImplementation(() => current);
        vi.spyOn(Temporal.Now, 'zonedDateTimeISO').mockImplementation((zone) =>
            current.toZonedDateTimeISO(zone ?? 'UTC'),
        );
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    const advance = (ms: number) => {
        current = current.add({ milliseconds: ms });
        act(() => {
            vi.advanceTimersByTime(ms);
        });
    };
    const shown = () => screen.getByRole('status').textContent;

    it('ticks on the minute boundary, then every minute, and stops on unmount', () => {
        current = Temporal.Instant.from('2026-11-12T10:00:45Z');
        const { unmount } = render(
            <StrictMode>
                <CalendarRoot timeZone="UTC">
                    <Now />
                </CalendarRoot>
            </StrictMode>,
        );

        // StrictMode's second mount must not leave a second timer behind.
        expect(vi.getTimerCount()).toBe(1);

        advance(14_999);
        expect(shown()).toContain('T10:00:45');

        advance(1);
        expect(shown()).toContain('T10:01:00');

        advance(60_000);
        expect(shown()).toContain('T10:02:00');

        unmount();
        expect(vi.getTimerCount()).toBe(0);
    });

    it('holds still while now is given', () => {
        render(
            <CalendarRoot
                timeZone="UTC"
                now={Temporal.ZonedDateTime.from('2026-11-12T08:00[UTC]')}
            >
                <Now />
            </CalendarRoot>,
        );

        advance(120_000);

        expect(shown()).toContain('T08:00:00');
    });
});
