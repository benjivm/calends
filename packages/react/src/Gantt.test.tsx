import { roundedPath, routeGanttLink } from '@calends/core';
import { act, fireEvent } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import {
    date,
    dispatch,
    eventElement,
    installPointerStub,
    layOut,
    pointer,
    pointerOver,
    pressOnWindow,
    renderGantt,
    settle,
    withIntents,
    type HostProps,
    type TestEvent,
    type ViewResult,
} from './test-harness.js';

/**
 * Fitted to a week scale, the axis pads two weeks either side and snaps to whole weeks:
 * Sunday Sep 27 to Saturday Nov 7, 42 days.
 */
const TASKS: TestEvent[] = [
    { id: 'design', title: 'Design', start: '2026-10-14', end: '2026-10-16' },
    { id: 'build', title: 'Build', start: '2026-10-19', end: '2026-10-23' },
    { id: 'test', title: 'Test', start: '2026-10-21', end: '2026-10-23' },
];

const LINKS = [
    { id: 'design-build', from: 'design', to: 'build' },
    { id: 'build-test', from: 'build', to: 'test', kind: 'related' as const },
];

const style = (element: Element, name: string) =>
    (element as HTMLElement).style.getPropertyValue(name);

const root = () => document.querySelector<HTMLElement>('[data-scale]')!;
const tracks = () => [...document.querySelectorAll<HTMLElement>('[data-drop="dayaxis"]')];
const today = () =>
    document.querySelector<HTMLElement>('[data-testid="rows"] > [aria-hidden="true"]:not(svg)');

describe('Gantt layout', () => {
    it('fits the axis to the tasks and exposes its length', () => {
        renderGantt({ events: TASKS });
        const [track] = tracks();

        expect(root().getAttribute('data-scale')).toBe('week');
        expect(style(root(), '--axis-days')).toBe('42');
        expect(track.dataset.axisStart).toBe('2026-09-27');
        expect(track.dataset.axisDays).toBe('42');
    });

    it('places each bar in days from the axis start, and as a percentage of the axis', () => {
        renderGantt({ events: TASKS });
        const design = eventElement('design');

        expect(style(design, '--bar-start')).toBe('17');
        expect(style(design, '--bar-end')).toBe('20');
        expect(style(design, '--bar-offset')).toBe(`${String((17 / 42) * 100)}%`);
        expect(style(design, '--bar-length')).toBe(`${String((3 / 42) * 100)}%`);
    });

    it('draws one row per task, in the order given, tagged with its event', () => {
        renderGantt({ events: [...TASKS].reverse() });

        expect(
            [...document.querySelectorAll('[data-row-event-id]')].map((row) =>
                row.getAttribute('data-row-event-id'),
            ),
        ).toEqual(['test', 'build', 'design']);
    });

    it('follows the scale', () => {
        renderGantt({ events: TASKS, ganttScale: 'day' });

        expect(root().getAttribute('data-scale')).toBe('day');
        // A week of padding either side: Oct 7 to Oct 30.
        expect(tracks()[0].dataset.axisStart).toBe('2026-10-07');
        expect(style(root(), '--axis-days')).toBe('24');
    });
});

describe('GanttToday', () => {
    it('marks today as one day on the axis', () => {
        renderGantt({ events: TASKS });
        const line = today()!;

        expect(style(line, '--today')).toBe('17');
        expect(style(line, '--today-offset')).toBe(`${String((17 / 42) * 100)}%`);
        expect(style(line, '--today-length')).toBe(`${String((1 / 42) * 100)}%`);
    });

    it('renders nothing when today is off the axis', () => {
        renderGantt({ events: TASKS, today: date('2027-01-04') });

        expect(today()).toBeNull();
    });
});

describe('GanttLinks', () => {
    /** Lets the measuring frame run, then renders what it set. */
    const frame = () =>
        act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));

    /** The SVG's box starts at (100, 50); bars are 10px a day and rows 40px tall below it. */
    const ORIGIN = { left: 100, top: 50 };

    function barBox(bar: HTMLElement, rowIndex: number) {
        return {
            left: Number(style(bar, '--bar-start')) * 10,
            right: Number(style(bar, '--bar-end')) * 10,
            top: rowIndex * 40 + 10,
            bottom: rowIndex * 40 + 30,
        };
    }

    /** Reads the bar's variables on each call, so a re-render moves its box. */
    function layOutGantt() {
        layOut(document.querySelector('svg')!, { ...ORIGIN, width: 420, height: 120 });

        document.querySelectorAll<HTMLElement>('[data-row-event-id]').forEach((row, index) => {
            layOut(row, {
                left: ORIGIN.left,
                top: ORIGIN.top + index * 40,
                width: 420,
                height: 40,
            });

            row.querySelectorAll<HTMLElement>('[data-event-id]').forEach((bar) => {
                bar.getBoundingClientRect = () => {
                    const box = barBox(bar, index);

                    return {
                        left: ORIGIN.left + box.left,
                        right: ORIGIN.left + box.right,
                        top: ORIGIN.top + box.top,
                        bottom: ORIGIN.top + box.bottom,
                    } as DOMRect;
                };
            });
        });
    }

    async function mountLinked(props: Partial<HostProps> = {}): Promise<ViewResult> {
        const calendar = renderGantt({ events: TASKS, ganttLinks: LINKS, ...props });

        layOutGantt();
        await frame();

        return calendar;
    }

    const link = (id: string) => document.querySelector(`[data-link-id="${id}"]`)!;
    const path = (id: string) => link(id).getAttribute('d');
    const linkIds = () =>
        [...document.querySelectorAll('[data-link-id]')].map((item) =>
            item.getAttribute('data-link-id'),
        );

    /** The route between two rows' bars, in the SVG's own coordinates. */
    function expectedPath(fromIndex: number, toIndex: number) {
        const bars = [...document.querySelectorAll<HTMLElement>('[data-event-id]')];
        const from = barBox(bars[fromIndex], fromIndex);
        const to = barBox(bars[toIndex], toIndex);
        const gutterY = to.top > from.top ? (fromIndex + 1) * 40 : fromIndex * 40;

        return roundedPath(routeGanttLink(from, to, { gap: 12, gutterY }), 6);
    }

    it('routes each link between the rendered bars, measured from the overlay', async () => {
        await mountLinked();

        expect(linkIds()).toHaveLength(2);
        expect(path('design-build')).toBe(expectedPath(0, 1));
        expect(path('build-test')).toBe(expectedPath(1, 2));
    });

    it('measures again when the tasks change', async () => {
        const calendar = await mountLinked();
        const before = path('design-build');

        calendar.setProps({
            events: TASKS.map((task) =>
                task.id === 'build' ? { ...task, start: '2026-10-20', end: '2026-10-24' } : task,
            ),
        });
        layOutGantt();
        await frame();

        expect(path('design-build')).not.toBe(before);
        expect(path('design-build')).toBe(expectedPath(0, 1));
    });

    it('draws nothing for a link whose bar is not rendered', async () => {
        await mountLinked({
            ganttLinks: [...LINKS, { id: 'design-ghost', from: 'design', to: 'ghost' }],
        });

        expect(linkIds()).toEqual(['design-build', 'build-test']);
    });

    it('lights a hovered bar’s links and dims the rest', async () => {
        await mountLinked();

        expect(link('design-build').hasAttribute('data-dimmed')).toBe(false);

        // React builds onPointerEnter and onPointerLeave from pointerover and pointerout.
        fireEvent.pointerOver(eventElement('design'));

        expect(link('design-build').getAttribute('data-highlighted')).toBe('');
        expect(link('build-test').getAttribute('data-dimmed')).toBe('');

        fireEvent.pointerOut(eventElement('design'));

        expect(link('design-build').hasAttribute('data-highlighted')).toBe(false);
        expect(link('build-test').hasAttribute('data-dimmed')).toBe(false);
    });
});

describe('Gantt interactions', () => {
    beforeEach(installPointerStub);

    /** Ten pixels a day, each track 40px below the last. */
    function mountEditable(props: Partial<HostProps> = {}) {
        const calendar = withIntents(renderGantt, {
            events: TASKS,
            editable: true,
            selectable: true,
            ...props,
        });

        tracks().forEach((track, index) => {
            layOut(track, { top: index * 40, width: 420, height: 40 });
        });

        return calendar;
    }

    function press(grab: Element, track: HTMLElement, fromX: number, toX: number) {
        pointerOver(grab, track);
        dispatch(grab, pointer('pointerdown', { clientX: fromX, clientY: 20 }));
        pointerOver(track);
        dispatch(window, pointer('pointermove', { clientX: toX, clientY: 20 }));
    }

    const release = () => {
        dispatch(window, pointer('pointerup'));
    };

    it('moves a bar by the days the pointer crosses, keeping the axis still', () => {
        const calendar = mountEditable();

        press(eventElement('design'), tracks()[0], 175, 405);
        expect(style(eventElement('design'), '--bar-start')).toBe('40');
        expect(style(root(), '--axis-days')).toBe('42');

        release();

        expect(calendar.drops()).toHaveLength(1);
        expect(calendar.drops()[0].start.toString()).toBe('2026-11-06');
        expect(calendar.drops()[0].end.toString()).toBe('2026-11-08');
        expect(calendar.drops()[0].allDay).toBe(true);
    });

    it('resizes from the end handle', () => {
        const calendar = mountEditable();
        const handle = eventElement('design').querySelector('[data-edge="end"]')!;

        press(handle, tracks()[0], 195, 215);
        release();

        expect(calendar.resizes()).toHaveLength(1);
        expect(calendar.resizes()[0].start.toString()).toBe('2026-10-14');
        expect(calendar.resizes()[0].end.toString()).toBe('2026-10-18');
    });

    it('moves a day at a time with Left and Right, and ignores Up and Down', async () => {
        const calendar = mountEditable();
        const button = eventElement('design').querySelector('button')!;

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
        expect(style(eventElement('design'), '--bar-start')).toBe('18');

        await pressOnWindow(' ');

        expect(calendar.drops()[0].start.toString()).toBe('2026-10-15');
        expect(calendar.drops()[0].resourceId).toBeUndefined();
    });

    it('selects whole days along a track', () => {
        const calendar = mountEditable();
        const [track] = tracks();

        pointerOver(track);
        dispatch(track, pointer('pointerdown', { clientX: 15, clientY: 20 }));
        dispatch(window, pointer('pointermove', { clientX: 45, clientY: 20 }));
        release();

        expect(calendar.selections()).toHaveLength(1);
        expect(calendar.selections()[0].start.toString()).toBe('2026-09-28');
        expect(calendar.selections()[0].end.toString()).toBe('2026-10-01');
        expect(calendar.selections()[0].allDay).toBe(true);
    });
});
