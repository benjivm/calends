import {
    defaultLabels,
    normalizeEvents,
    type CalendarEventInput,
    type CalendarLabels,
} from '@calends/core';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import {
    createInteractions,
    type EventDropDetail,
    type InteractionOptions,
    type KeyboardAxes,
    type RangeSelectDetail,
} from './interactions.js';

const date = (value: string) => Temporal.PlainDate.from(value);
const timeZone = 'America/Chicago';
const monthAxes: KeyboardAxes = { horizontal: 'day', vertical: 'week' };

/** happy-dom has no layout, so tests say what's under the pointer. */
let underPointer: Element[] = [];

beforeEach(() => {
    underPointer = [];
    document.elementsFromPoint = () => underPointer;
});

afterEach(() => {
    document.body.replaceChildren();
});

/**
 * Two weeks of day cells, Sunday Oct 11 to Saturday Oct 24, with event 1 drawn in Oct 14's cell,
 * and a button outside the calendar.
 */
function setup(
    options: Partial<InteractionOptions<CalendarEventInput>> = {},
    axes: KeyboardAxes = monthAxes,
) {
    const root = document.createElement('div');
    const outside = document.createElement('button');
    const cells = new Map<string, HTMLElement>();

    for (let day = date('2026-10-11'); day.day <= 24; day = day.add({ days: 1 })) {
        const cell = document.createElement('div');

        cell.dataset.drop = 'day';
        cell.dataset.date = day.toString();
        cell.setAttribute('role', 'gridcell');
        cells.set(day.toString(), cell);
        root.append(cell);
    }

    const bar = document.createElement('div');
    const handle = document.createElement('button');

    bar.dataset.eventId = '1';
    bar.append(handle);
    cells.get('2026-10-14')!.append(bar);
    document.body.append(root, outside);

    const events = normalizeEvents([{ id: 1, start: '2026-10-14' }], { timeZone });
    const drops: EventDropDetail[] = [];
    const resizes: EventDropDetail[] = [];
    const selections: RangeSelectDetail[] = [];
    const left: string[] = [];
    const interactions = createInteractions<CalendarEventInput>({
        events: () => events,
        timeZone: () => timeZone,
        locale: () => 'en-US',
        labels: () => defaultLabels,
        rangeStart: () => date('2026-10-11'),
        rangeEnd: () => date('2026-10-24'),
        editable: () => true,
        selectable: () => true,
        onEventDrop: (detail) => drops.push(detail),
        onEventResize: (detail) => resizes.push(detail),
        onRangeSelect: (detail) => selections.push(detail),
        onLeaveRange: (day) => left.push(day.toString()),
        root: () => root,
        afterRender: () => Promise.resolve(),
        ...options,
    });

    onTestFinished(() => {
        interactions.dispose();
    });

    bar.addEventListener('pointerdown', (event) => {
        interactions.startPointerDrag(event, events[0], 'move');
    });
    handle.addEventListener('keydown', (event) => {
        interactions.handleEventKeydown(event, events[0], axes);
    });
    root.addEventListener('pointerdown', interactions.startSelection);

    const cell = (day: string) => cells.get(day)!;
    const startDay = () => interactions.getState().drag?.preview.start.toString();

    return {
        interactions,
        root,
        outside,
        bar,
        handle,
        cell,
        startDay,
        drops,
        resizes,
        selections,
        left,
    };
}

function pointer(type: string, init: PointerEventInit = {}) {
    return new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        button: 0,
        pointerType: 'mouse',
        ...init,
    });
}

function key(target: EventTarget, name: string, init: KeyboardEventInit = {}) {
    const event = new KeyboardEvent('keydown', {
        key: name,
        bubbles: true,
        cancelable: true,
        ...init,
    });

    target.dispatchEvent(event);

    return event;
}

describe('pointer drag', () => {
    it('previews under the pointer and reports the drop on release', () => {
        const { interactions, bar, cell, startDay, drops } = setup();

        underPointer = [cell('2026-10-14')];
        bar.dispatchEvent(pointer('pointerdown'));
        expect(interactions.getState().drag?.started).toBe(false);

        underPointer = [cell('2026-10-16')];
        window.dispatchEvent(pointer('pointermove', { clientX: 20 }));

        expect(startDay()).toBe('2026-10-16');
        expect(interactions.isDragging(interactions.displayEvents()[0])).toBe(true);
        expect(interactions.displayEvents()[0].start.toString()).toBe('2026-10-16');

        window.dispatchEvent(pointer('pointerup'));

        expect(interactions.getState().drag).toBeNull();
        expect(drops).toHaveLength(1);
        expect(drops[0].start.toString()).toBe('2026-10-16');
        expect(drops[0].previousStart.toString()).toBe('2026-10-14');
    });

    it('waits for the pointer to pass the drag threshold', () => {
        const { interactions, bar, cell } = setup();

        underPointer = [cell('2026-10-14')];
        bar.dispatchEvent(pointer('pointerdown'));
        underPointer = [cell('2026-10-15')];
        window.dispatchEvent(pointer('pointermove', { clientX: 2 }));

        expect(interactions.getState().drag?.started).toBe(false);
    });

    it('drops nothing when Escape cancels, or when the event lands where it started', () => {
        const { bar, cell, drops } = setup();

        underPointer = [cell('2026-10-14')];
        bar.dispatchEvent(pointer('pointerdown'));
        underPointer = [cell('2026-10-16')];
        window.dispatchEvent(pointer('pointermove', { clientX: 20 }));
        key(window, 'Escape');

        underPointer = [cell('2026-10-14')];
        bar.dispatchEvent(pointer('pointerdown'));
        window.dispatchEvent(pointer('pointermove', { clientX: 20 }));
        window.dispatchEvent(pointer('pointerup'));

        expect(drops).toHaveLength(0);
    });

    it('ignores drop targets outside its root', () => {
        const { interactions, bar, cell } = setup();
        const elsewhere = document.createElement('div');

        elsewhere.dataset.drop = 'day';
        elsewhere.dataset.date = '2026-10-20';
        document.body.append(elsewhere);

        underPointer = [cell('2026-10-14')];
        bar.dispatchEvent(pointer('pointerdown'));
        underPointer = [elsewhere];
        window.dispatchEvent(pointer('pointermove', { clientX: 20 }));

        expect(interactions.getState().drag?.started).toBe(false);
    });

    it('does nothing while the calendar is not editable', () => {
        const { interactions, bar, cell } = setup({ editable: () => false });

        underPointer = [cell('2026-10-14')];
        bar.dispatchEvent(pointer('pointerdown'));

        expect(interactions.getState().drag).toBeNull();
    });
    it('swallows only the click that ends a drag', () => {
        vi.useFakeTimers();

        const { bar, cell } = setup();
        const click = () => {
            const event = new MouseEvent('click', { bubbles: true, cancelable: true });

            bar.dispatchEvent(event);

            return event.defaultPrevented;
        };

        underPointer = [cell('2026-10-14')];
        bar.dispatchEvent(pointer('pointerdown'));
        underPointer = [cell('2026-10-16')];
        window.dispatchEvent(pointer('pointermove', { clientX: 20 }));
        window.dispatchEvent(pointer('pointerup'));

        expect(click()).toBe(true);
        expect(click()).toBe(false);

        // With no click right after the drag, a later one goes through.
        bar.dispatchEvent(pointer('pointerdown'));
        window.dispatchEvent(pointer('pointermove', { clientX: 20 }));
        window.dispatchEvent(pointer('pointerup'));
        vi.advanceTimersByTime(0);
        vi.useRealTimers();

        expect(click()).toBe(false);
    });
});

describe('pointer drag across resources', () => {
    it('moves an event to the row it is dropped in, but a resize keeps its row', () => {
        const { interactions, root, bar, cell, drops, resizes } = setup();
        const handle = document.createElement('span');
        const otherRow = document.createElement('div');

        cell('2026-10-14').dataset.resourceId = 'ana';
        otherRow.dataset.drop = 'day';
        otherRow.dataset.date = '2026-10-15';
        otherRow.dataset.resourceId = 'ben';
        root.append(otherRow);
        bar.append(handle);
        handle.addEventListener('pointerdown', (event) => {
            interactions.startPointerDrag(event, interactions.displayEvents()[0], 'resize-end');
        });

        underPointer = [cell('2026-10-14')];
        handle.dispatchEvent(pointer('pointerdown'));
        underPointer = [otherRow];
        window.dispatchEvent(pointer('pointermove', { clientX: 20 }));
        window.dispatchEvent(pointer('pointerup'));

        expect(resizes).toHaveLength(1);
        expect(resizes[0].end.toString()).toBe('2026-10-15');
        expect(resizes[0]).not.toHaveProperty('resourceId');

        underPointer = [cell('2026-10-14')];
        bar.dispatchEvent(pointer('pointerdown'));
        underPointer = [otherRow];
        window.dispatchEvent(pointer('pointermove', { clientX: 20 }));
        window.dispatchEvent(pointer('pointerup'));

        expect(drops).toHaveLength(1);
        expect(drops[0]).toMatchObject({ resourceId: 'ben', previousResourceId: 'ana' });
    });
});

describe('touch', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it('lifts an event after a long press, but lets a finger that moves first scroll', () => {
        vi.useFakeTimers();

        const { interactions, bar, cell } = setup();
        const touch = (type: string, init: PointerEventInit = {}) =>
            pointer(type, { pointerType: 'touch', pointerId: 7, ...init });

        underPointer = [cell('2026-10-14')];
        bar.dispatchEvent(touch('pointerdown'));
        window.dispatchEvent(touch('pointermove', { clientY: 30 }));
        vi.advanceTimersByTime(1000);

        expect(interactions.getState().drag).toBeNull();

        bar.dispatchEvent(touch('pointerdown'));
        vi.advanceTimersByTime(500);

        expect(interactions.getState().drag?.started).toBe(true);
        window.dispatchEvent(touch('pointercancel'));
    });
});

describe('range select', () => {
    it('selects the days dragged across and reports them on release', () => {
        const { interactions, cell, selections } = setup();

        underPointer = [cell('2026-10-16')];
        cell('2026-10-16').dispatchEvent(pointer('pointerdown'));
        underPointer = [cell('2026-10-13')];
        window.dispatchEvent(pointer('pointermove', { clientX: 20 }));

        const range = interactions.selectedRange();

        expect(range?.kind).toBe('day');
        expect(range?.startDate.toString()).toBe('2026-10-13');
        expect(range?.endDate.toString()).toBe('2026-10-16');

        window.dispatchEvent(pointer('pointerup'));

        expect(interactions.selectedRange()).toBeNull();
        expect(selections).toEqual([
            {
                start: date('2026-10-13'),
                end: date('2026-10-16'),
                allDay: true,
                resourceId: undefined,
            },
        ]);
    });

    it('leaves presses on events to the event', () => {
        const { interactions, bar, cell } = setup({ editable: () => false });

        underPointer = [cell('2026-10-14')];
        bar.dispatchEvent(pointer('pointerdown'));

        expect(interactions.getState().selection).toBeNull();
    });
});

describe('keyboard moves', () => {
    it('picks up with Space, moves with arrows, and drops with Space, announcing each step', () => {
        const { interactions, handle, startDay, drops } = setup();
        const announcement = () => interactions.getState().announcement;

        key(handle, ' ');
        expect(announcement()).toBe(defaultLabels.pickedUp());

        key(window, 'ArrowRight');
        expect(startDay()).toBe('2026-10-15');
        expect(announcement()).toBe('Thu, Oct 15 to Thu, Oct 15');

        key(window, 'ArrowDown');
        expect(startDay()).toBe('2026-10-22');

        key(window, ' ');
        expect(interactions.getState().drag).toBeNull();
        expect(drops).toHaveLength(1);
        expect(drops[0].start.toString()).toBe('2026-10-22');
        expect(announcement()).toBe('Dropped. Thu, Oct 22 to Thu, Oct 22.');
    });

    it('stretches the end with Shift and reports a pure stretch as a resize', () => {
        const { handle, drops, resizes } = setup();

        key(handle, ' ');
        key(window, 'ArrowRight', { shiftKey: true });
        key(window, 'Enter');

        expect(drops).toHaveLength(0);
        expect(resizes).toHaveLength(1);
        expect(resizes[0].start.toString()).toBe('2026-10-14');
        expect(resizes[0].end.toString()).toBe('2026-10-15');
    });

    it('reads held keys on the window before anything inside the calendar sees them', () => {
        const { handle, startDay } = setup();
        const inner = vi.fn();

        key(handle, ' ');
        handle.addEventListener('keydown', inner);
        key(handle, 'ArrowRight');

        expect(startDay()).toBe('2026-10-15');
        expect(inner).not.toHaveBeenCalled();
    });

    it('puts the event back on Escape, Tab, or a press outside the calendar', () => {
        for (const cancel of ['Escape', 'Tab', 'press'] as const) {
            const { interactions, handle, outside, drops } = setup();

            key(handle, ' ');
            key(window, 'ArrowRight');

            if (cancel === 'press') outside.dispatchEvent(pointer('pointerdown'));
            else key(window, cancel);

            expect(interactions.getState().drag).toBeNull();
            expect(interactions.getState().announcement).toBe(defaultLabels.cancelled());
            expect(drops).toHaveLength(0);

            document.body.replaceChildren();
        }
    });

    it('keeps Escape to itself, so a dialog around the calendar stays open', () => {
        const { interactions, handle } = setup();
        const dialog = vi.fn();

        key(handle, ' ');
        document.addEventListener('keydown', dialog);
        key(handle, 'Escape');
        document.removeEventListener('keydown', dialog);

        expect(interactions.getState().drag).toBeNull();
        expect(dialog).not.toHaveBeenCalled();
    });

    it('asks to page when the event leaves the period, unless the axes say not to', () => {
        const paged = setup();

        key(paged.handle, ' ');
        key(window, 'ArrowDown');
        key(window, 'ArrowDown');
        expect(paged.left).toEqual(['2026-10-28']);
        paged.interactions.dispose();
        document.body.replaceChildren();

        const fixed = setup({}, { ...monthAxes, pages: false });

        key(fixed.handle, ' ');
        key(window, 'ArrowDown');
        key(window, 'ArrowDown');
        expect(fixed.startDay()).toBe('2026-10-28');
        expect(fixed.left).toEqual([]);
    });

    it('refocuses the moved event only once the binding has rendered', async () => {
        let rendered!: () => void;
        const { handle } = setup({
            afterRender: () => new Promise<void>((resolve) => (rendered = resolve)),
        });

        key(handle, ' ');
        key(window, 'ArrowRight');
        await Promise.resolve();
        expect(document.activeElement).not.toBe(handle);

        rendered();
        await Promise.resolve();
        await Promise.resolve();
        expect(document.activeElement).toBe(handle);
    });

    it('uses the labels it is given', () => {
        const labels: CalendarLabels = { ...defaultLabels, pickedUp: () => 'Aufgenommen' };
        const { interactions, handle } = setup({ labels: () => labels });

        key(handle, ' ');

        expect(interactions.getState().announcement).toBe('Aufgenommen');
    });
});

describe('store', () => {
    it('notifies subscribers of each change until they unsubscribe', () => {
        const { interactions, handle } = setup();
        const listener = vi.fn();
        const unsubscribe = interactions.subscribe(listener);

        key(handle, ' ');
        expect(listener).toHaveBeenCalled();

        listener.mockClear();
        unsubscribe();
        key(window, 'ArrowRight');
        expect(listener).not.toHaveBeenCalled();
    });

    it('hands out a new state object per change, so bindings can compare snapshots', () => {
        const { interactions, handle } = setup();
        const before = interactions.getState();

        key(handle, ' ');

        expect(interactions.getState()).not.toBe(before);
        expect(before.drag).toBeNull();
    });

    it('stops reading held keys once disposed', () => {
        const { interactions, handle, startDay } = setup();

        key(handle, ' ');
        interactions.dispose();
        key(window, 'ArrowRight');

        expect(startDay()).toBe('2026-10-14');
    });

    it('ends a pointer gesture once disposed, without reporting it', () => {
        const { interactions, bar, cell, drops } = setup();

        underPointer = [cell('2026-10-14')];
        bar.dispatchEvent(pointer('pointerdown'));
        underPointer = [cell('2026-10-16')];
        window.dispatchEvent(pointer('pointermove', { clientX: 20 }));
        interactions.dispose();
        window.dispatchEvent(pointer('pointermove', { clientX: 40 }));
        window.dispatchEvent(pointer('pointerup'));

        expect(drops).toHaveLength(0);
    });

    it('stops swallowing the click that would end a drag once disposed', () => {
        vi.useFakeTimers();

        const { interactions, bar, cell } = setup();

        underPointer = [cell('2026-10-14')];
        bar.dispatchEvent(pointer('pointerdown'));
        underPointer = [cell('2026-10-16')];
        window.dispatchEvent(pointer('pointermove', { clientX: 20 }));
        window.dispatchEvent(pointer('pointerup'));
        interactions.dispose();
        // Real timers drop the fake queue, so only dispose can remove the swallower now.
        vi.useRealTimers();

        const click = new MouseEvent('click', { bubbles: true, cancelable: true });

        document.body.dispatchEvent(click);

        expect(click.defaultPrevented).toBe(false);
    });
});
