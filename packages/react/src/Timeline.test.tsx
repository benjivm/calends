import { periodTitle } from '@calends/core';
import { act } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import {
    dispatch,
    eventElement,
    installPointerStub,
    layOut,
    pointer,
    pointerOver,
    pressOnWindow,
    renderTimeline,
    RESOURCES,
    settle,
    TODAY,
    withIntents,
    type HostProps,
    type TestEvent,
} from './test-harness.js';

/** 8:00 to 18:00, so each day contributes a 600-minute window to the axis. */
const HOURS = { slotMinMinutes: 8 * 60, slotMaxMinutes: 18 * 60 };

const EVENTS: TestEvent[] = [
    { id: 'install', title: 'Install', start: '2026-10-14T09:00', end: '2026-10-14T10:30' },
    { id: 'repair', title: 'Repair', start: '2026-10-14T10:00', end: '2026-10-14T11:00' },
    { id: 'survey', title: 'Survey', start: '2026-10-14T13:00', end: '2026-10-14T14:00' },
];

const ASSIGNED: TestEvent[] = [
    {
        id: 'install',
        title: 'Install',
        start: '2026-10-14T09:00',
        end: '2026-10-14T10:00',
        resourceIds: ['ana'],
    },
];

const WITH_RESOURCES: Partial<HostProps> = {
    resources: RESOURCES,
    getResourceIds: (event) => event.resourceIds,
};

const style = (element: Element, name: string) =>
    (element as HTMLElement).style.getPropertyValue(name);

const root = () => document.querySelector<HTMLElement>('[role="group"]')!;
const rows = () => [...document.querySelectorAll<HTMLElement>('[role="group"] [role="group"]')];
const tracks = () => [...document.querySelectorAll<HTMLElement>('[data-drop="axis"]')];
const now = (value: string) => Temporal.ZonedDateTime.from(`${value}[America/Chicago]`);

/** Wall-clock text, so assertions don't depend on the zone's offset formatting. */
const wall = (value: Temporal.PlainDate | Temporal.ZonedDateTime) =>
    value instanceof Temporal.ZonedDateTime ? value.toPlainDateTime().toString() : value.toString();

describe('Timeline layout', () => {
    it('exposes the axis, window, and slots as variables, and labels itself with the period', () => {
        renderTimeline({ view: 'week', slotMinutes: 30, ...HOURS });

        expect(root().getAttribute('aria-label')).toBe(periodTitle(TODAY, 'week', 7, 'en-US'));

        expect(style(root(), '--axis-minutes')).toBe(String(7 * 600));
        expect(style(root(), '--window-minutes')).toBe('600');
        expect(style(root(), '--slot-minutes')).toBe('30');
        expect(style(root(), '--slot-count')).toBe(String((7 * 600) / 30));
    });

    it('places an event in axis minutes and as a percentage of the axis', () => {
        renderTimeline({ events: EVENTS, ...HOURS });
        const install = eventElement('install');

        expect(style(install, '--event-start')).toBe('60');
        expect(style(install, '--event-end')).toBe('150');
        expect(style(install, '--event-offset')).toBe('10%');
        expect(style(install, '--event-length')).toBe('15%');
    });

    it('offsets a later day of the week by whole windows', () => {
        renderTimeline({ view: 'week', events: EVENTS, ...HOURS });

        // Wednesday is the fourth day of a week starting Sunday.
        expect(style(eventElement('install'), '--event-start')).toBe(String(3 * 600 + 60));
    });

    it('puts overlapping events in separate lanes and sizes the row to fit', () => {
        renderTimeline({ events: EVENTS, ...HOURS });

        expect(style(eventElement('install'), '--event-lane')).toBe('0');
        expect(style(eventElement('repair'), '--event-lane')).toBe('1');
        expect(style(eventElement('survey'), '--event-lane')).toBe('0');
        expect(style(rows()[0], '--row-lanes')).toBe('2');
    });

    it('marks an event cut off by the hidden hours', () => {
        renderTimeline({
            events: [
                {
                    id: 'early',
                    title: 'Early',
                    start: '2026-10-14T07:00',
                    end: '2026-10-14T09:00',
                },
                { id: 'late', title: 'Late', start: '2026-10-14T17:00', end: '2026-10-14T19:00' },
            ] satisfies TestEvent[],
            ...HOURS,
        });
        const early = eventElement('early');
        const late = eventElement('late');

        expect(early.hasAttribute('data-starts-before')).toBe(true);
        expect(early.hasAttribute('data-ends-after')).toBe(false);
        expect(style(early, '--event-start')).toBe('0');
        expect(late.hasAttribute('data-ends-after')).toBe(true);
        expect(style(late, '--event-end')).toBe('600');
    });

    it('draws one row per resource, marking idle rows and tagging tracks for drops', () => {
        renderTimeline({ events: ASSIGNED, ...WITH_RESOURCES, ...HOURS });
        const [ana, bo] = rows();

        expect(tracks().map((track) => track.dataset.resourceId)).toEqual(['ana', 'bo']);
        expect(ana.hasAttribute('data-idle')).toBe(false);
        expect(bo.getAttribute('data-idle')).toBe('');
        expect(bo.hasAttribute('data-unassigned')).toBe(false);
    });

    it('leaves the single row of a calendar without resources unlabelled', () => {
        renderTimeline();
        const [row] = rows();

        expect(row.hasAttribute('data-unassigned')).toBe(false);
        expect(row.hasAttribute('aria-label')).toBe(false);
        expect(row.getAttribute('data-idle')).toBe('');
        expect(tracks()[0].dataset.resourceId).toBeUndefined();
    });

    it('marks the extra row for events with no matching resource as unassigned', () => {
        renderTimeline({
            events: [
                ...ASSIGNED,
                {
                    id: 'orphan',
                    title: 'Orphan',
                    start: '2026-10-14T11:00',
                    end: '2026-10-14T12:00',
                    resourceIds: ['cy'],
                },
            ],
            ...WITH_RESOURCES,
            unassigned: true,
            ...HOURS,
        });
        const extra = rows().at(-1)!;

        expect(rows()).toHaveLength(3);
        expect(rows()[0].hasAttribute('data-unassigned')).toBe(false);
        expect(extra.getAttribute('data-unassigned')).toBe('');
        expect(extra.getAttribute('aria-label')).toBe('Unassigned');
        expect(extra.contains(eventElement('orphan'))).toBe(true);
    });
});

describe('TimelineNow', () => {
    const line = () => root().querySelector<HTMLElement>(':scope > [aria-hidden="true"]');

    it('sits at now along the axis, in minutes and as a percentage', () => {
        renderTimeline({ view: 'week', now: now('2026-10-14T11:00'), ...HOURS });
        const offset = 3 * 600 + 180;

        expect(style(line()!, '--now')).toBe(String(offset));
        expect(style(line()!, '--now-offset')).toBe(`${String((offset / 4200) * 100)}%`);
    });

    it('reads now in the calendar time zone', () => {
        renderTimeline({ now: Temporal.ZonedDateTime.from('2026-10-14T16:00[UTC]'), ...HOURS });

        // 16:00 UTC is 11:00 in Chicago (CDT).
        expect(style(line()!, '--now')).toBe('180');
    });

    it('renders only while now is inside a visible day’s window', () => {
        const calendar = renderTimeline({ now: now('2026-10-14T07:59'), ...HOURS });

        expect(line()).toBeNull();

        calendar.setProps({ now: now('2026-10-14T18:00') });
        expect(line()).not.toBeNull();

        calendar.setProps({ now: now('2026-10-14T18:01') });
        expect(line()).toBeNull();

        calendar.setProps({ now: now('2026-10-15T12:00') });
        expect(line()).toBeNull();
    });
});

describe('Timeline interactions', () => {
    beforeEach(installPointerStub);

    /** One pixel per axis minute, each track 40px below the last. */
    function layOutTracks() {
        tracks().forEach((track, index) => {
            layOut(track, { top: index * 40, width: 600, height: 40 });
        });
    }

    function mountEditable(props: Partial<HostProps> = {}) {
        const calendar = withIntents(renderTimeline, {
            events: ASSIGNED,
            ...WITH_RESOURCES,
            editable: true,
            selectable: true,
            ...HOURS,
            ...props,
        });

        layOutTracks();

        return calendar;
    }

    function drag(
        grab: Element,
        from: { x: number; track: number },
        to: { x: number; track: number },
    ) {
        const fromY = from.track * 40 + 20;
        const toY = to.track * 40 + 20;

        pointerOver(grab, tracks()[from.track]);
        dispatch(grab, pointer('pointerdown', { clientX: from.x, clientY: fromY }));
        pointerOver(tracks()[to.track]);
        dispatch(window, pointer('pointermove', { clientX: to.x, clientY: toY }));
        dispatch(window, pointer('pointerup', { clientX: to.x, clientY: toY }));
    }

    it('moves an event along the hours by the pointer’s distance, snapped', () => {
        const calendar = mountEditable();

        drag(eventElement('install'), { x: 70, track: 0 }, { x: 162, track: 0 });

        expect(calendar.drops()).toHaveLength(1);
        expect(wall(calendar.drops()[0].start)).toBe('2026-10-14T10:30:00');
        expect(wall(calendar.drops()[0].end)).toBe('2026-10-14T11:30:00');
        expect(calendar.drops()[0].resourceId).toBeUndefined();
    });

    it('moves an event to the resource row under the pointer', () => {
        const calendar = mountEditable();

        drag(eventElement('install'), { x: 70, track: 0 }, { x: 70, track: 1 });

        expect(calendar.drops()[0]).toMatchObject({ resourceId: 'bo', previousResourceId: 'ana' });
        expect(wall(calendar.drops()[0].start)).toBe('2026-10-14T09:00:00');
    });

    it('resizes from the end handle', () => {
        const calendar = mountEditable();
        const handle = eventElement('install').querySelector('[data-edge="end"]')!;

        drag(handle, { x: 120, track: 0 }, { x: 180, track: 0 });

        expect(calendar.resizes()).toHaveLength(1);
        expect(wall(calendar.resizes()[0].start)).toBe('2026-10-14T09:00:00');
        expect(wall(calendar.resizes()[0].end)).toBe('2026-10-14T11:00:00');
    });

    it('moves by the snap interval with Left and Right, and between rows with Up and Down', async () => {
        const calendar = mountEditable({ snapMinutes: 30 });
        const button = eventElement('install').querySelector('button')!;

        act(() => {
            button.focus();
        });
        dispatch(
            button,
            new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }),
        );
        await settle();
        await pressOnWindow('ArrowRight');
        await pressOnWindow('ArrowDown');
        expect(eventElement('install').closest('[data-drop]')).toBe(tracks()[1]);

        await pressOnWindow(' ');

        expect(wall(calendar.drops()[0].start)).toBe('2026-10-14T09:30:00');
        expect(calendar.drops()[0].resourceId).toBe('bo');
    });

    it('drags out a selection in one row, then reports it with the row’s resource', () => {
        const calendar = mountEditable();
        const [, bo] = tracks();
        const selection = () => [
            ...document.querySelectorAll<HTMLElement>('[data-drop="axis"] > [aria-hidden="true"]'),
        ];

        pointerOver(bo);
        dispatch(bo, pointer('pointerdown', { clientX: 125, clientY: 50 }));
        dispatch(window, pointer('pointermove', { clientX: 230, clientY: 50 }));

        expect(selection()).toHaveLength(1);
        expect(selection()[0].parentElement).toBe(bo);
        expect(style(selection()[0], '--selection-start')).toBe('120');
        expect(style(selection()[0], '--selection-end')).toBe('240');
        expect(style(selection()[0], '--selection-offset')).toBe('20%');
        expect(style(selection()[0], '--selection-length')).toBe('20%');

        dispatch(window, pointer('pointerup', { clientX: 230, clientY: 50 }));

        expect(selection()).toHaveLength(0);
        expect(calendar.selections()).toHaveLength(1);
        expect(wall(calendar.selections()[0].start)).toBe('2026-10-14T10:00:00');
        expect(wall(calendar.selections()[0].end)).toBe('2026-10-14T12:00:00');
        expect(calendar.selections()[0]).toMatchObject({ allDay: false, resourceId: 'bo' });
    });
});
