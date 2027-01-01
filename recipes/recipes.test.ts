import { h } from 'vue';
import { enableAutoUnmount, mount, type BaseWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import CalendarSources from './calendar/CalendarSources.vue';
import GanttCalendar from './calendar/GanttCalendar.vue';
import MonthCalendar from './calendar/MonthCalendar.vue';
import ResourceCalendar from './calendar/ResourceCalendar.vue';
import TimeGridCalendar from './calendar/TimeGridCalendar.vue';
import TimelineCalendar from './calendar/TimelineCalendar.vue';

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

/** A button by its accessible name: its `aria-label`, or else its text. */
const button = (wrapper: BaseWrapper<Node>, name: string) =>
    wrapper
        .findAll('button')
        .find((found) => (found.attributes('aria-label') ?? found.text().trim()) === name);

enableAutoUnmount(afterEach);

describe('MonthCalendar', () => {
    it('renders the toolbar slot and each event title', () => {
        const wrapper = mount(MonthCalendar, {
            props: { date: october, events: busyDay.slice(0, 2) },
            slots: { toolbar: () => h('button', { type: 'button' }, 'Add') },
        });

        expect(button(wrapper, 'Add')).toBeTruthy();
        expect(wrapper.text()).toContain('Busy 0');
        expect(wrapper.text()).toContain('Busy 1');
    });

    it('opens the popover from "+N more", listing every event on the day', async () => {
        const wrapper = mount(MonthCalendar, {
            attachTo: document.body,
            props: { date: october, events: busyDay, maxLanes: 3 },
        });

        const more = button(wrapper, 'Show all 6 events on October 14')!;
        expect(more.text()).toBe('+4 more');
        expect(more.attributes('data-calendar-control')).toBeDefined();

        await more.trigger('click');

        const popover = document.querySelector<HTMLElement>('[role="dialog"]')!;
        expect(popover).toBeTruthy();
        expect(popover.textContent.match(/Busy \d/g)).toHaveLength(6);
    });

    it('renders the event slot in place of the default bar content', () => {
        const wrapper = mount(MonthCalendar, {
            props: { date: october, events: busyDay.slice(0, 1) },
            slots: {
                event: ({ event }: { event: { title?: string } }) =>
                    h('span', `custom ${event.title}`),
            },
        });

        expect(wrapper.text()).toContain('custom Busy 0');
    });
});

describe('TimeGridCalendar', () => {
    it('opens a day from its header with drill-down', async () => {
        const wrapper = mount(TimeGridCalendar, {
            props: {
                date: october,
                events: meetings,
                timeZone: 'UTC',
                drillDown: true,
                'onUpdate:view': (view: 'week' | 'day') => wrapper.setProps({ view }),
            },
        });

        expect(wrapper.text()).toContain('Standup');

        await button(wrapper, 'Open Wednesday, October 14, 2026')!.trigger('click');

        expect(wrapper.emitted('update:view')).toEqual([['day']]);
        expect(
            wrapper
                .findAll('button')
                .some((found) => found.attributes('aria-label')?.startsWith('Open ')),
        ).toBe(false);
    });
});

describe('ResourceCalendar', () => {
    it('labels each row and marks the free ones', () => {
        const wrapper = mount(ResourceCalendar, {
            props: {
                date: october,
                events: busyDay.slice(0, 1),
                resources: [
                    { id: 'a', name: 'Room A' },
                    { id: 'b', name: 'Room B' },
                ],
                getResourceIds: () => ['a'],
            },
        });

        expect(wrapper.text()).toContain('Room A');
        expect(wrapper.text()).toContain('1 day booked');
        expect(wrapper.text()).toContain('Free');
    });
});

describe('TimelineCalendar', () => {
    it('draws one row per resource', () => {
        const wrapper = mount(TimelineCalendar, {
            props: {
                date: day('2026-10-14'),
                events: meetings,
                timeZone: 'UTC',
                resources: [{ id: 'ana', name: 'Ana' }],
                getResourceIds: () => ['ana'],
            },
        });

        expect(wrapper.text()).toContain('Ana');
        expect(wrapper.text()).toContain('Standup');
    });
});

describe('GanttCalendar', () => {
    const tasks = [
        { id: 'design', title: 'Design', start: '2026-10-01', end: '2026-10-09', allDay: true },
        { id: 'build', title: 'Build', start: '2026-10-12', end: '2026-10-30', allDay: true },
    ];

    it('zooms uncontrolled and reports the scale', async () => {
        const wrapper = mount(GanttCalendar, {
            props: { events: tasks, links: [{ id: 'design-build', from: 'design', to: 'build' }] },
        });

        expect(wrapper.text()).toContain('2 tasks');
        expect(button(wrapper, 'Week')!.attributes('aria-pressed')).toBe('true');

        await button(wrapper, 'Month')!.trigger('click');

        expect(wrapper.emitted('update:scale')).toEqual([['month']]);
        expect(button(wrapper, 'Month')!.attributes('aria-pressed')).toBe('true');
    });

    it('exposes its scroll helpers', () => {
        const wrapper = mount(GanttCalendar, { props: { events: tasks } });
        // ESLint's type service can't read a generic SFC's exposed members; vue-tsc can.
        const gantt = wrapper.vm as unknown as { scrollToDate(date: string): void };

        expect(() => {
            gantt.scrollToDate('2026-10-20');
        }).not.toThrow();
    });
});

describe('CalendarSources', () => {
    it('toggles a source off and on when uncontrolled', async () => {
        const wrapper = mount(CalendarSources, {
            props: {
                sources: [
                    { id: 'work', label: 'Work' },
                    { id: 'home', label: 'Home' },
                ],
            },
        });

        const work = () => button(wrapper, 'Work')!;

        await work().trigger('click');
        expect(wrapper.emitted('update:hidden')?.at(-1)).toEqual([['work']]);
        expect(work().attributes('aria-pressed')).toBe('false');

        await work().trigger('click');
        expect(wrapper.emitted('update:hidden')?.at(-1)).toEqual([[]]);
        expect(work().attributes('aria-pressed')).toBe('true');
    });
});
