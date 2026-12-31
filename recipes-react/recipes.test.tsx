import { createRef } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CalendarSources } from './calendar/CalendarSources';
import { GanttCalendar, type GanttCalendarHandle } from './calendar/GanttCalendar';
import { MonthCalendar } from './calendar/MonthCalendar';
import { ResourceCalendar } from './calendar/ResourceCalendar';
import { TimeGridCalendar } from './calendar/TimeGridCalendar';
import { TimelineCalendar } from './calendar/TimelineCalendar';

// Smoke tests: the primitives have their own suites, so these check each recipe renders and that
// its own wiring (the popover, drill-down, zoom, toggles) works.

const day = (value: string) => Temporal.PlainDate.from(value);
const october = day('2026-10-15');

const busyDay = Array.from({ length: 6 }, (_, index) => ({
    id: `busy-${index}`,
    title: `Busy ${index}`,
    start: '2026-10-14',
    end: '2026-10-14',
    allDay: true,
}));

const meetings = [
    { id: 'standup', title: 'Standup', start: '2026-10-14T09:00:00Z', end: '2026-10-14T09:30:00Z' },
];

describe('MonthCalendar', () => {
    it('renders the toolbar slot and each event title', () => {
        render(
            <MonthCalendar
                defaultDate={october}
                events={busyDay.slice(0, 2)}
                toolbar={<button type="button">Add</button>}
            />,
        );

        expect(screen.getByRole('button', { name: 'Add' })).toBeTruthy();
        expect(screen.getByText('Busy 0')).toBeTruthy();
        expect(screen.getByText('Busy 1')).toBeTruthy();
    });

    it('opens the app popover from "+N more", listing every event on the day', () => {
        render(
            <MonthCalendar
                defaultDate={october}
                events={busyDay}
                maxLanes={3}
            />,
        );

        const more = screen.getByRole('button', { name: 'Show all 6 events on October 14' });
        expect(more.textContent).toBe('+4 more');
        expect(more.hasAttribute('data-calendar-control')).toBe(true);

        fireEvent.click(more);

        const popover = document.querySelector<HTMLElement>('[data-slot="popover-content"]')!;
        expect(popover).toBeTruthy();
        expect(within(popover).getAllByText(/^Busy \d$/)).toHaveLength(6);
    });

    it('renders renderEvent in place of the default bar content', () => {
        render(
            <MonthCalendar
                defaultDate={october}
                events={busyDay.slice(0, 1)}
                renderEvent={({ event }) => <span>custom {event.title}</span>}
            />,
        );

        expect(screen.getByText('custom Busy 0')).toBeTruthy();
    });
});

describe('TimeGridCalendar', () => {
    it('opens a day from its header with drillDown', () => {
        const onViewChange = vi.fn();

        render(
            <TimeGridCalendar
                defaultDate={october}
                events={meetings}
                timeZone="UTC"
                drillDown
                onViewChange={onViewChange}
            />,
        );

        expect(screen.getByText('Standup')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', { name: 'Open Wednesday, October 14, 2026' }));

        expect(onViewChange).toHaveBeenCalledWith('day');
        expect(screen.queryByRole('button', { name: /^Open / })).toBeNull();
    });
});

describe('ResourceCalendar', () => {
    it('labels each row and marks the free ones', () => {
        render(
            <ResourceCalendar
                defaultDate={october}
                events={[{ ...busyDay[0], room: 'a' }]}
                resources={[
                    { id: 'a', name: 'Room A' },
                    { id: 'b', name: 'Room B' },
                ]}
                getResourceIds={(event) => [event.room]}
            />,
        );

        expect(screen.getByText('Room A')).toBeTruthy();
        expect(screen.getByText('1 day booked')).toBeTruthy();
        expect(screen.getByText('Free')).toBeTruthy();
    });
});

describe('TimelineCalendar', () => {
    it('draws one row per resource', () => {
        render(
            <TimelineCalendar
                defaultDate={day('2026-10-14')}
                events={[{ ...meetings[0], person: 'ana' }]}
                timeZone="UTC"
                resources={[{ id: 'ana', name: 'Ana' }]}
                getResourceIds={(event) => [event.person]}
            />,
        );

        expect(screen.getByText('Ana')).toBeTruthy();
        expect(screen.getByText('Standup')).toBeTruthy();
    });
});

describe('GanttCalendar', () => {
    const tasks = [
        { id: 'design', title: 'Design', start: '2026-10-01', end: '2026-10-09', allDay: true },
        { id: 'build', title: 'Build', start: '2026-10-12', end: '2026-10-30', allDay: true },
    ];

    it('zooms uncontrolled and reports the scale', () => {
        const onScaleChange = vi.fn();

        render(
            <GanttCalendar
                events={tasks}
                links={[{ id: 'design-build', from: 'design', to: 'build' }]}
                onScaleChange={onScaleChange}
            />,
        );

        expect(screen.getByText('2 tasks')).toBeTruthy();
        expect(screen.getByRole('button', { name: 'Week' }).getAttribute('aria-pressed')).toBe(
            'true',
        );

        fireEvent.click(screen.getByRole('button', { name: 'Month' }));

        expect(onScaleChange).toHaveBeenCalledWith('month');
        expect(screen.getByRole('button', { name: 'Month' }).getAttribute('aria-pressed')).toBe(
            'true',
        );
    });

    it('exposes its scroll helpers on the ref', () => {
        const ref = createRef<GanttCalendarHandle>();

        render(
            <GanttCalendar
                ref={ref}
                events={tasks}
            />,
        );

        expect(() => ref.current!.scrollToDate('2026-10-20')).not.toThrow();
    });
});

describe('CalendarSources', () => {
    it('toggles a source off and on when uncontrolled', () => {
        const onHiddenChange = vi.fn();

        render(
            <CalendarSources
                sources={[
                    { id: 'work', label: 'Work' },
                    { id: 'home', label: 'Home' },
                ]}
                onHiddenChange={onHiddenChange}
            />,
        );

        const work = screen.getByRole('button', { name: 'Work' });

        fireEvent.click(work);
        expect(onHiddenChange).toHaveBeenLastCalledWith(['work']);
        expect(work.getAttribute('aria-pressed')).toBe('false');

        fireEvent.click(work);
        expect(onHiddenChange).toHaveBeenLastCalledWith([]);
        expect(work.getAttribute('aria-pressed')).toBe('true');
    });
});
