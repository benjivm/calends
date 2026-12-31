import { act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import {
    announcement,
    cell,
    dispatch,
    eventElement,
    installPointerStub,
    layOutMinutes,
    MonthCalendar,
    pointer,
    pointerOver,
    pressOnWindow,
    renderGantt,
    renderMonth,
    renderResources,
    renderTimeline,
    renderWeek,
    settle,
    withIntents,
    type HostProps,
    type TestEvent,
} from './test-harness.js';

const allDay: TestEvent[] = [{ id: 1, title: 'Offsite', start: '2026-10-14' }];

const timed: TestEvent[] = [
    { id: 1, title: 'Standup', start: '2026-10-14T09:00:00', end: '2026-10-14T10:00:00' },
];

const assigned: TestEvent[] = [
    { id: 1, title: 'Install', start: '2026-10-14', resourceIds: ['ana'] },
];

const mountMonth = (props: Partial<HostProps> = {}) => withIntents(renderMonth, props);
const mountWeek = (props: Partial<HostProps> = {}) => withIntents(renderWeek, props);
const mountResources = (props: Partial<HostProps> = {}) => withIntents(renderResources, props);
const mountTimeline = (props: Partial<HostProps> = {}) => withIntents(renderTimeline, props);
const mountGantt = (props: Partial<HostProps> = {}) => withIntents(renderGantt, props);

const rowOf = (id: string | number) =>
    eventElement(id).closest('[data-row]')?.getAttribute('data-row');

type Calendar = ReturnType<typeof mountMonth>;

/** Wall-clock text, so assertions don't depend on the zone's offset formatting. */
const wall = (value: Temporal.PlainDate | Temporal.ZonedDateTime) =>
    value instanceof Temporal.ZonedDateTime ? value.toPlainDateTime().toString() : value.toString();

const startDayOf = (id: string | number, within: ParentNode = document) =>
    eventElement(id, within)
        .closest('[role="gridcell"], [data-drop="time"]')
        ?.getAttribute('data-date');

const selectedDays = () =>
    [...document.querySelectorAll('[data-selected]')].map((day) => day.getAttribute('data-date'));

async function pickUp(id: string | number, within: ParentNode = document) {
    const button = eventElement(id, within).querySelector('button')!;

    act(() => {
        button.focus();
    });
    dispatch(button, new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
    await settle();
}

describe('keyboard moves', () => {
    it('picks up with Space, moves with arrows, and drops with Space', async () => {
        const calendar = mountMonth({ events: allDay, editable: true });

        await pickUp(1);
        expect(announcement()).toMatch(/^Picked up\./);

        await pressOnWindow('ArrowRight');
        expect(startDayOf(1)).toBe('2026-10-15');
        expect(eventElement(1).hasAttribute('data-dragging')).toBe(true);
        expect(announcement()).toBe('Thu, Oct 15 to Thu, Oct 15');

        await pressOnWindow('ArrowDown');
        await pressOnWindow(' ');

        const drops = calendar.drops();

        expect(drops).toHaveLength(1);
        expect(drops[0]).toMatchObject({ event: allDay[0], allDay: true });
        expect(wall(drops[0].start)).toBe('2026-10-22');
        expect(wall(drops[0].end)).toBe('2026-10-22');
        expect(wall(drops[0].previousStart)).toBe('2026-10-14');
        expect(announcement()).toBe('Dropped. Thu, Oct 22 to Thu, Oct 22.');
    });

    it('announces with the labels given, keeping the defaults for the rest', async () => {
        mountMonth({
            events: allDay,
            editable: true,
            labels: { dropped: ({ range }) => `Abgelegt: ${range}` },
        });

        await pickUp(1);
        expect(announcement()).toMatch(/^Picked up\./);

        await pressOnWindow('ArrowRight');
        await pressOnWindow(' ');
        expect(announcement()).toBe('Abgelegt: Thu, Oct 15 to Thu, Oct 15');
    });

    it('never changes the events prop: the preview goes away once the app has the intent', async () => {
        const calendar = mountMonth({ events: allDay, editable: true });

        await pickUp(1);
        await pressOnWindow('ArrowRight');
        await pressOnWindow('Enter');

        expect(calendar.drops()).toHaveLength(1);
        expect(startDayOf(1)).toBe('2026-10-14');
        expect(eventElement(1).hasAttribute('data-dragging')).toBe(false);
    });

    it('stretches the end with Shift+arrows and reports a resize', async () => {
        const calendar = mountMonth({ events: allDay, editable: true });

        await pickUp(1);
        await pressOnWindow('ArrowRight', { shiftKey: true });
        await pressOnWindow('ArrowRight', { shiftKey: true });
        await pressOnWindow(' ');

        expect(calendar.drops()).toHaveLength(0);
        expect(calendar.resizes()).toHaveLength(1);
        expect(wall(calendar.resizes()[0].start)).toBe('2026-10-14');
        expect(wall(calendar.resizes()[0].end)).toBe('2026-10-16');
    });

    it('reports a move that also stretched as a drop, with the new end', async () => {
        const calendar = mountMonth({ events: allDay, editable: true });

        await pickUp(1);
        await pressOnWindow('ArrowRight');
        await pressOnWindow('ArrowRight', { shiftKey: true });
        await pressOnWindow(' ');

        expect(calendar.resizes()).toHaveLength(0);
        expect(calendar.drops()).toHaveLength(1);
        expect(wall(calendar.drops()[0].start)).toBe('2026-10-15');
        expect(wall(calendar.drops()[0].end)).toBe('2026-10-16');
    });

    it('reports a change of row that also stretched as a drop', async () => {
        const calendar = mountResources({ events: assigned, editable: true });

        await pickUp(1);
        await pressOnWindow('ArrowDown');
        await pressOnWindow('ArrowRight', { shiftKey: true });
        await pressOnWindow(' ');

        expect(calendar.resizes()).toHaveLength(0);
        expect(calendar.drops()[0]).toMatchObject({ resourceId: 'bo', previousResourceId: 'ana' });
        expect(wall(calendar.drops()[0].end)).toBe('2026-10-15');
    });

    it('puts the event back on Escape and reports nothing', async () => {
        const calendar = mountMonth({ events: allDay, editable: true });

        await pickUp(1);
        await pressOnWindow('ArrowRight');
        await pressOnWindow('Escape');

        expect(calendar.drops()).toHaveLength(0);
        expect(startDayOf(1)).toBe('2026-10-14');
        expect(announcement()).toBe('Move cancelled.');
    });

    it('reports nothing when dropped where it started', async () => {
        const calendar = mountMonth({ events: allDay, editable: true });

        await pickUp(1);
        await pressOnWindow('ArrowRight');
        await pressOnWindow('ArrowLeft');
        await pressOnWindow(' ');

        expect(calendar.drops()).toHaveLength(0);
    });

    it('returns focus to the event after each move', async () => {
        mountMonth({ events: allDay, editable: true });

        await pickUp(1);
        await pressOnWindow('ArrowRight');

        expect(document.activeElement?.closest('[data-event-id]')).toBe(eventElement(1));
    });

    it('ignores Space unless the calendar is editable and canEdit allows the event', async () => {
        const readOnly = mountMonth({ events: allDay });

        await pickUp(1);
        await pressOnWindow('ArrowRight');
        expect(startDayOf(1)).toBe('2026-10-14');
        expect(eventElement(1).hasAttribute('data-editable')).toBe(false);
        readOnly.unmount();

        mountMonth({ events: allDay, editable: true, canEdit: () => false });

        await pickUp(1);
        await pressOnWindow('ArrowRight');
        expect(startDayOf(1)).toBe('2026-10-14');
        expect(eventElement(1).hasAttribute('data-editable')).toBe(false);
    });

    it('renders no resize handle unless the event is editable', () => {
        const readOnly = mountMonth({ events: allDay });

        expect(eventElement(1).querySelector('[data-edge]')).toBeNull();
        readOnly.unmount();

        mountMonth({ events: allDay, editable: true });

        const handle = eventElement(1).querySelector('[data-edge="end"]');

        expect(handle?.tagName).toBe('SPAN');
        expect(handle?.getAttribute('aria-hidden')).toBe('true');
        expect(handle?.hasAttribute('data-calendar-control')).toBe(true);
    });

    it('moves timed events by the snap interval on the vertical axis', async () => {
        const calendar = mountWeek({ events: timed, editable: true, snapMinutes: 30 });

        await pickUp(1);
        await pressOnWindow('ArrowDown');
        await pressOnWindow('ArrowRight');
        await pressOnWindow(' ');

        expect(wall(calendar.drops()[0].start)).toBe('2026-10-15T09:30:00');
        expect(wall(calendar.drops()[0].end)).toBe('2026-10-15T10:30:00');
        expect(calendar.drops()[0].allDay).toBe(false);
    });

    it('moves between resource rows with up and down', async () => {
        const calendar = mountResources({ events: assigned, editable: true });

        await pickUp(1);
        await pressOnWindow('ArrowDown');
        expect(rowOf(1)).toBe('1');

        await pressOnWindow(' ');
        expect(calendar.drops()[0]).toMatchObject({ resourceId: 'bo', previousResourceId: 'ana' });
        expect(wall(calendar.drops()[0].start)).toBe('2026-10-14');
    });
});

describe('pointer drags', () => {
    beforeEach(installPointerStub);

    /** Presses on the event over `from`, then moves over `to` far enough to start a drag. */
    function dragTo(
        id: string | number,
        from: Element,
        to: Element,
        { fromY = 0, toY = 0, handle = false } = {},
    ) {
        const bar = eventElement(id);
        const grab = handle ? bar.querySelector('[data-edge="end"]')! : bar;

        pointerOver(bar, from);
        dispatch(grab, pointer('pointerdown', { clientX: 0, clientY: fromY }));
        pointerOver(to);
        dispatch(window, pointer('pointermove', { clientX: 40, clientY: toY }));
    }

    it('moves an event to the day under the pointer and reports it on release', () => {
        const calendar = mountMonth({ events: allDay, editable: true });

        dragTo(1, cell('2026-10-14'), cell('2026-10-16'));
        expect(startDayOf(1)).toBe('2026-10-16');
        expect(eventElement(1).hasAttribute('data-dragging')).toBe(true);

        dispatch(window, pointer('pointerup'));

        expect(calendar.drops()).toHaveLength(1);
        expect(wall(calendar.drops()[0].start)).toBe('2026-10-16');
        expect(wall(calendar.drops()[0].previousStart)).toBe('2026-10-14');
        expect(eventElement(1).hasAttribute('data-dragging')).toBe(false);
    });

    it('measures from the day grabbed, not the day the bar starts in', () => {
        const calendar = mountMonth({
            events: [{ id: 1, title: 'Trip', start: '2026-10-13', end: '2026-10-15' }],
            editable: true,
        });

        // The bar's DOM parent is its start day (the 13th), but it's grabbed over the 15th.
        dragTo(1, cell('2026-10-15'), cell('2026-10-16'));
        dispatch(window, pointer('pointerup'));

        expect(wall(calendar.drops()[0].start)).toBe('2026-10-14');
        expect(wall(calendar.drops()[0].end)).toBe('2026-10-16');
    });

    it('treats a press that barely moves as a click, not a drag', () => {
        const calendar = mountMonth({ events: allDay, editable: true });
        const bar = eventElement(1);

        pointerOver(bar, cell('2026-10-14'));
        dispatch(bar, pointer('pointerdown', { clientX: 0, clientY: 0 }));
        pointerOver(cell('2026-10-16'));
        dispatch(window, pointer('pointermove', { clientX: 2, clientY: 1 }));
        dispatch(window, pointer('pointerup'));

        expect(calendar.drops()).toHaveLength(0);
        expect(startDayOf(1)).toBe('2026-10-14');
    });

    it('drops nothing when the browser cancels the pointer', () => {
        const calendar = mountMonth({ events: allDay, editable: true });

        dragTo(1, cell('2026-10-14'), cell('2026-10-16'));
        dispatch(window, pointer('pointercancel'));

        expect(startDayOf(1)).toBe('2026-10-14');

        dispatch(window, pointer('pointerup'));
        expect(calendar.drops()).toHaveLength(0);
    });

    it('drops nothing when Escape is pressed mid-drag', () => {
        const calendar = mountMonth({ events: allDay, editable: true });

        dragTo(1, cell('2026-10-14'), cell('2026-10-16'));
        dispatch(window, new KeyboardEvent('keydown', { key: 'Escape' }));
        dispatch(window, pointer('pointerup'));

        expect(calendar.drops()).toHaveLength(0);
        expect(startDayOf(1)).toBe('2026-10-14');
    });

    it('resizes from the end handle and reports a resize', () => {
        const calendar = mountMonth({ events: allDay, editable: true });

        dragTo(1, cell('2026-10-14'), cell('2026-10-17'), { handle: true });
        dispatch(window, pointer('pointerup'));

        expect(calendar.drops()).toHaveLength(0);
        expect(wall(calendar.resizes()[0].start)).toBe('2026-10-14');
        expect(wall(calendar.resizes()[0].end)).toBe('2026-10-17');
    });

    it("lets an app's preventDefault on a handle keep the resize from starting", () => {
        const calendar = mountMonth({ events: allDay, editable: true });
        const bar = eventElement(1);
        const handle = bar.querySelector('[data-edge="end"]')!;

        handle.addEventListener('pointerdown', (event) => {
            event.preventDefault();
        });
        pointerOver(bar, cell('2026-10-14'));
        dispatch(handle, pointer('pointerdown', { clientX: 0 }));
        pointerOver(cell('2026-10-17'));
        dispatch(window, pointer('pointermove', { clientX: 40 }));
        dispatch(window, pointer('pointerup'));

        expect(calendar.resizes()).toHaveLength(0);
        // Nor does the press fall through to the bar and start a move.
        expect(calendar.drops()).toHaveLength(0);
    });

    it("keeps a press or click on a handle from reaching the event's own handlers", () => {
        const onPointerDown = vi.fn();
        const onClick = vi.fn();

        mountMonth({
            events: allDay,
            editable: true,
            children: <MonthCalendar barProps={{ onPointerDown, onClick }} />,
        });

        const handle = eventElement(1).querySelector('[data-edge="end"]')!;
        const click = new MouseEvent('click', { bubbles: true, cancelable: true });

        // The click alone, since a press could leave the controller swallowing the next click.
        dispatch(handle, click);
        pointerOver(eventElement(1), cell('2026-10-14'));
        dispatch(handle, pointer('pointerdown'));
        dispatch(window, pointer('pointerup'));

        expect(onPointerDown).not.toHaveBeenCalled();
        expect(onClick).not.toHaveBeenCalled();
        expect(click.defaultPrevented).toBe(true);
    });

    it('reads minutes from the pointer height in a time column', () => {
        const calendar = mountWeek({ events: timed, editable: true });
        const [wednesday, thursday] = ['2026-10-14', '2026-10-15'].map((value) =>
            document.querySelector<HTMLElement>(`[data-drop="time"][data-date="${value}"]`)!,
        );

        layOutMinutes(wednesday);
        layOutMinutes(thursday);

        // Grabbed at 9:20, released at 10:35: an hour and a quarter later, snapped to 15 minutes.
        dragTo(1, wednesday, thursday, { fromY: 560, toY: 635 });
        dispatch(window, pointer('pointerup'));

        expect(wall(calendar.drops()[0].start)).toBe('2026-10-15T10:15:00');
        expect(wall(calendar.drops()[0].end)).toBe('2026-10-15T11:15:00');
    });

    it('moves an event to another resource row', () => {
        const calendar = mountResources({ events: assigned, editable: true });

        dragTo(1, cell('2026-10-14', document, 0), cell('2026-10-15', document, 1));
        expect(rowOf(1)).toBe('1');

        dispatch(window, pointer('pointerup'));

        expect(calendar.drops()[0]).toMatchObject({ resourceId: 'bo', previousResourceId: 'ana' });
        expect(wall(calendar.drops()[0].start)).toBe('2026-10-15');
    });

    it('swallows the click that ends a drag, so a link in the event does not open', () => {
        mountMonth({ events: allDay, editable: true });
        let clicks = 0;
        // On the document: the bar's element is replaced each time it renders in another cell.
        const count = () => clicks++;

        document.addEventListener('click', count);
        dragTo(1, cell('2026-10-14'), cell('2026-10-16'));
        dispatch(window, pointer('pointerup'));

        const click = new MouseEvent('click', { bubbles: true, cancelable: true });

        dispatch(eventElement(1), click);
        document.removeEventListener('click', count);

        expect(click.defaultPrevented).toBe(true);
        expect(clicks).toBe(0);
    });
});

describe('touch', () => {
    beforeEach(() => {
        installPointerStub();
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    const touch = (type: string, init: PointerEventInit = {}) =>
        pointer(type, { pointerType: 'touch', ...init });

    const touchmove = () => new Event('touchmove', { bubbles: true, cancelable: true });

    /** Advances fake time inside `act`, so a long press that fires renders. */
    const wait = (ms: number) => {
        act(() => {
            vi.advanceTimersByTime(ms);
        });
    };

    it('lets a swipe scroll: moving before the long press starts no drag', () => {
        const calendar = mountMonth({ events: allDay, editable: true });
        const bar = eventElement(1);

        pointerOver(bar, cell('2026-10-14'));
        dispatch(bar, touch('pointerdown'));
        pointerOver(cell('2026-10-16'));
        dispatch(window, touch('pointermove', { clientX: 40 }));

        const scroll = touchmove();
        dispatch(bar, scroll);
        wait(1000);
        dispatch(window, touch('pointerup'));

        expect(scroll.defaultPrevented).toBe(false);
        expect(calendar.drops()).toHaveLength(0);
        expect(eventElement(1).hasAttribute('data-dragging')).toBe(false);
    });

    it('lifts an event on a long press, then drags it without scrolling', () => {
        const calendar = mountMonth({ events: allDay, editable: true });
        const bar = eventElement(1);

        pointerOver(bar, cell('2026-10-14'));
        dispatch(bar, touch('pointerdown'));
        wait(500);

        expect(eventElement(1).hasAttribute('data-dragging')).toBe(true);

        pointerOver(cell('2026-10-16'));
        dispatch(window, touch('pointermove', { clientX: 40 }));

        // The bar has moved to another cell, so the touch's own element is out of the document.
        const scroll = touchmove();
        dispatch(bar, scroll);
        dispatch(window, touch('pointerup'));

        expect(scroll.defaultPrevented).toBe(true);
        expect(wall(calendar.drops()[0].start)).toBe('2026-10-16');
    });

    it('keeps the context menu shut during a long press', () => {
        mountMonth({ events: allDay, editable: true });
        const bar = eventElement(1);

        pointerOver(bar, cell('2026-10-14'));
        dispatch(bar, touch('pointerdown'));

        const menu = new Event('contextmenu', { bubbles: true, cancelable: true });
        dispatch(bar, menu);
        dispatch(window, touch('pointerup'));

        const later = new Event('contextmenu', { bubbles: true, cancelable: true });
        dispatch(bar, later);

        expect(menu.defaultPrevented).toBe(true);
        expect(later.defaultPrevented).toBe(false);
    });

    it('leaves touches on events alone when the calendar is not editable', () => {
        mountMonth({ events: allDay });
        const bar = eventElement(1);

        pointerOver(bar, cell('2026-10-14'));
        dispatch(bar, touch('pointerdown'));

        const menu = new Event('contextmenu', { bubbles: true, cancelable: true });
        dispatch(bar, menu);

        expect(menu.defaultPrevented).toBe(false);
    });

    it('resizes from a handle after a long press', () => {
        const calendar = mountMonth({ events: allDay, editable: true });
        const bar = eventElement(1);

        pointerOver(bar, cell('2026-10-14'));
        dispatch(bar.querySelector('[data-edge="end"]')!, touch('pointerdown'));
        wait(500);
        pointerOver(cell('2026-10-17'));
        dispatch(window, touch('pointermove', { clientX: 40 }));
        dispatch(window, touch('pointerup'));

        expect(calendar.drops()).toHaveLength(0);
        expect(wall(calendar.resizes()[0].end)).toBe('2026-10-17');
    });

    it('selects a range after a long press on a day', () => {
        const calendar = mountMonth({ selectable: true });
        const anchor = cell('2026-10-15');

        pointerOver(anchor);
        dispatch(anchor, touch('pointerdown'));
        wait(500);

        expect(selectedDays()).toEqual(['2026-10-15']);

        pointerOver(cell('2026-10-17'));
        dispatch(window, touch('pointermove', { clientX: 40 }));
        dispatch(window, touch('pointerup'));

        expect(wall(calendar.selections()[0].start)).toBe('2026-10-15');
        expect(wall(calendar.selections()[0].end)).toBe('2026-10-17');
    });

    it('ignores a second finger, so lifting it does not end the drag', () => {
        const calendar = mountMonth({ events: allDay, editable: true });
        const bar = eventElement(1);

        pointerOver(bar, cell('2026-10-14'));
        dispatch(bar, touch('pointerdown', { pointerId: 1 }));
        wait(500);

        pointerOver(cell('2026-10-20'));
        dispatch(cell('2026-10-20'), touch('pointerdown', { pointerId: 2 }));
        dispatch(window, touch('pointermove', { pointerId: 2, clientX: 80 }));
        dispatch(window, touch('pointerup', { pointerId: 2 }));

        expect(eventElement(1).hasAttribute('data-dragging')).toBe(true);

        pointerOver(cell('2026-10-16'));
        dispatch(window, touch('pointermove', { pointerId: 1, clientX: 40 }));
        dispatch(window, touch('pointerup', { pointerId: 1 }));

        expect(calendar.drops()).toHaveLength(1);
        expect(wall(calendar.drops()[0].start)).toBe('2026-10-16');
    });

    it('clears the highlight when the finger lifts after a drag', () => {
        mountMonth({ events: allDay, editable: true });
        const bar = eventElement(1);

        pointerOver(bar, cell('2026-10-14'));
        // React builds onPointerEnter from pointerover, not the native pointerenter.
        dispatch(bar, touch('pointerover'));
        dispatch(bar, touch('pointerdown'));
        wait(500);
        pointerOver(cell('2026-10-16'));
        dispatch(window, touch('pointermove', { clientX: 40 }));

        expect(eventElement(1).hasAttribute('data-highlighted')).toBe(true);

        dispatch(window, touch('pointerup'));

        expect(eventElement(1).hasAttribute('data-highlighted')).toBe(false);
    });

    it('drops a pending long press when the calendar unmounts', () => {
        const calendar = mountMonth({ events: allDay, editable: true });
        const bar = eventElement(1);

        pointerOver(bar, cell('2026-10-14'));
        dispatch(bar, touch('pointerdown'));
        calendar.unmount();
        vi.advanceTimersByTime(500);

        const menu = new Event('contextmenu', { bubbles: true, cancelable: true });
        window.dispatchEvent(menu);

        expect(menu.defaultPrevented).toBe(false);
    });

    it('selects nothing from a tap', () => {
        const calendar = mountMonth({ selectable: true });
        const anchor = cell('2026-10-15');

        pointerOver(anchor);
        dispatch(anchor, touch('pointerdown'));
        wait(100);
        dispatch(window, touch('pointerup'));
        wait(1000);

        expect(calendar.selections()).toHaveLength(0);
        expect(selectedDays()).toEqual([]);
    });
});

describe('auto-scroll', () => {
    beforeEach(() => {
        installPointerStub();
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    const wait = (ms: number) => {
        act(() => {
            vi.advanceTimersByTime(ms);
        });
    };

    /** Makes the calendar a 400px-tall scroll box over 1440px of content. */
    function scrollBox(calendar: Calendar) {
        const element = calendar.container.firstElementChild as HTMLElement;

        element.style.overflowY = 'auto';
        element.getBoundingClientRect = () =>
            ({ top: 100, left: 0, right: 300, bottom: 500, width: 300, height: 400 }) as DOMRect;
        Object.defineProperty(element, 'scrollHeight', { value: 1440 });
        Object.defineProperty(element, 'clientHeight', { value: 400 });

        return element;
    }

    it('scrolls a container while a drag nears its edge, and keeps the target current', () => {
        const calendar = mountMonth({ events: allDay, editable: true });
        const box = scrollBox(calendar);
        const bar = eventElement(1);

        pointerOver(bar, cell('2026-10-14'));
        dispatch(bar, pointer('pointerdown', { clientX: 150, clientY: 300 }));
        pointerOver(cell('2026-10-21'));
        dispatch(window, pointer('pointermove', { clientX: 150, clientY: 495 }));
        wait(100);

        expect(box.scrollTop).toBeGreaterThan(0);

        // Scrolling brings another day under the still pointer.
        pointerOver(cell('2026-10-28'));
        wait(50);
        dispatch(window, pointer('pointerup'));

        expect(wall(calendar.drops()[0].start)).toBe('2026-10-28');
    });

    it('does not scroll on a press that has not moved', () => {
        const calendar = mountMonth({ events: allDay, editable: true });
        const box = scrollBox(calendar);
        const bar = eventElement(1);

        pointerOver(bar, cell('2026-10-14'));
        dispatch(bar, pointer('pointerdown', { clientX: 150, clientY: 495 }));
        wait(200);
        dispatch(window, pointer('pointerup', { clientX: 150, clientY: 495 }));

        expect(box.scrollTop).toBe(0);
    });

    it('stops scrolling when the drag ends', () => {
        const calendar = mountMonth({ events: allDay, editable: true });
        const box = scrollBox(calendar);
        const bar = eventElement(1);

        pointerOver(bar, cell('2026-10-14'));
        dispatch(bar, pointer('pointerdown', { clientX: 150, clientY: 300 }));
        pointerOver(cell('2026-10-21'));
        dispatch(window, pointer('pointermove', { clientX: 150, clientY: 495 }));
        wait(50);
        dispatch(window, pointer('pointerup'));

        const stoppedAt = box.scrollTop;
        wait(200);

        expect(box.scrollTop).toBe(stoppedAt);
    });
});

describe('range select', () => {
    beforeEach(installPointerStub);

    it('selects whole days across cells and reports an all-day range', () => {
        const calendar = mountMonth({ selectable: true });
        const anchor = cell('2026-10-15');

        pointerOver(anchor);
        dispatch(anchor, pointer('pointerdown'));
        pointerOver(cell('2026-10-13'));
        dispatch(window, pointer('pointermove'));

        expect(selectedDays()).toEqual(['2026-10-13', '2026-10-14', '2026-10-15']);

        dispatch(window, pointer('pointerup'));

        expect(calendar.selections()).toHaveLength(1);
        expect(wall(calendar.selections()[0].start)).toBe('2026-10-13');
        expect(wall(calendar.selections()[0].end)).toBe('2026-10-15');
        expect(calendar.selections()[0].allDay).toBe(true);
        expect(selectedDays()).toEqual([]);
    });

    it('selects snapped minutes in a time column', () => {
        const calendar = mountWeek({ selectable: true });
        const column = document.querySelector<HTMLElement>(
            '[data-drop="time"][data-date="2026-10-14"]',
        )!;

        layOutMinutes(column);
        pointerOver(column);
        // 9:12 floors to 9:00 (rounding would give 9:15), and 10:50 ceils to 11:00.
        dispatch(column, pointer('pointerdown', { clientY: 552 }));
        dispatch(window, pointer('pointermove', { clientY: 650 }));
        dispatch(window, pointer('pointerup'));

        expect(wall(calendar.selections()[0].start)).toBe('2026-10-14T09:00:00');
        expect(wall(calendar.selections()[0].end)).toBe('2026-10-14T11:00:00');
        expect(calendar.selections()[0].allDay).toBe(false);
    });

    it('carries the resource row of the selection', () => {
        const calendar = mountResources({ selectable: true });
        const anchor = cell('2026-10-14', document, 1);

        pointerOver(anchor);
        dispatch(anchor, pointer('pointerdown'));
        dispatch(window, pointer('pointerup'));

        expect(calendar.selections()[0]).toMatchObject({ allDay: true, resourceId: 'bo' });
    });

    it('starts nothing from an event, or when the calendar is not selectable', () => {
        const fromEvent = mountMonth({ selectable: true, events: allDay });
        const bar = eventElement(1);

        pointerOver(bar, cell('2026-10-14'));
        dispatch(bar, pointer('pointerdown'));
        dispatch(window, pointer('pointerup'));
        fromEvent.unmount();

        const off = mountMonth();
        const anchor = cell('2026-10-14');

        pointerOver(anchor);
        dispatch(anchor, pointer('pointerdown'));
        dispatch(window, pointer('pointerup'));

        expect(fromEvent.selections()).toHaveLength(0);
        expect(off.selections()).toHaveLength(0);
    });

    it('starts nothing from "+N more" or other controls inside a day', () => {
        const calendar = mountMonth({
            selectable: true,
            maxLanes: 2,
            events: [
                { id: 1, title: 'One', start: '2026-10-14' },
                { id: 2, title: 'Two', start: '2026-10-14' },
                { id: 3, title: 'Three', start: '2026-10-14' },
            ],
        });
        const more = document.querySelector('button[aria-label^="Show all"]')!;

        pointerOver(more, cell('2026-10-14'));
        dispatch(more, pointer('pointerdown'));
        dispatch(window, pointer('pointerup'));

        expect(calendar.selections()).toHaveLength(0);
    });

    it('starts nothing from a resize handle', () => {
        const calendar = mountMonth({ selectable: true, editable: true, events: allDay });
        const bar = eventElement(1);

        pointerOver(bar, cell('2026-10-14'));
        dispatch(bar.querySelector('[data-edge="end"]')!, pointer('pointerdown'));
        dispatch(window, pointer('pointerup'));

        expect(calendar.selections()).toHaveLength(0);
    });

    it('cancels on Escape', () => {
        const calendar = mountMonth({ selectable: true });
        const anchor = cell('2026-10-14');

        pointerOver(anchor);
        dispatch(anchor, pointer('pointerdown'));
        dispatch(window, new KeyboardEvent('keydown', { key: 'Escape' }));
        dispatch(window, pointer('pointerup'));

        expect(calendar.selections()).toHaveLength(0);
    });
});

describe('two calendars on one page', () => {
    beforeEach(installPointerStub);

    it("drops nothing when an event is dragged over the other calendar's days", () => {
        const a = mountMonth({ events: allDay, editable: true });
        const b = mountMonth({ events: [], editable: true });
        const bar = eventElement(1, a.container);

        pointerOver(bar, cell('2026-10-14', a.container));
        dispatch(bar, pointer('pointerdown', { clientX: 0, clientY: 0 }));
        pointerOver(cell('2026-10-16', b.container));
        dispatch(window, pointer('pointermove', { clientX: 40, clientY: 0 }));

        expect(startDayOf(1, a.container)).toBe('2026-10-14');

        dispatch(window, pointer('pointerup'));

        expect(a.drops()).toHaveLength(0);
        expect(b.drops()).toHaveLength(0);
    });

    it('keeps focus in its own calendar when the other shows the same event', async () => {
        // Rendered first, so its copy of the event comes first in the document.
        const other = mountMonth({ events: allDay, editable: true });
        const calendar = mountMonth({ events: allDay, editable: true });

        await pickUp(1, calendar.container);
        await pressOnWindow('ArrowRight');

        expect(document.activeElement?.closest('[data-event-id]')).toBe(
            eventElement(1, calendar.container),
        );
        expect(other.container.contains(document.activeElement)).toBe(false);
    });
});

describe('while an event is held', () => {
    /** A field beside the calendar, removed again after the test. */
    function outsideInput() {
        const input = document.createElement('input');

        document.body.append(input);
        onTestFinished(() => {
            input.remove();
        });

        return input;
    }

    it('puts it back on Tab and lets focus move on', async () => {
        const calendar = mountMonth({ events: allDay, editable: true });

        await pickUp(1);
        await pressOnWindow('ArrowRight');

        const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });

        dispatch(document.activeElement!, tab);

        expect(tab.defaultPrevented).toBe(false);
        expect(startDayOf(1)).toBe('2026-10-14');
        expect(announcement()).toBe('Move cancelled.');

        await pressOnWindow(' ');
        expect(calendar.drops()).toHaveLength(0);
    });

    it('leaves keys typed outside the calendar alone', async () => {
        const calendar = mountMonth({ events: allDay, editable: true });
        const input = outsideInput();

        await pickUp(1);
        act(() => {
            input.focus();
        });

        const space = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });

        dispatch(input, space);

        expect(space.defaultPrevented).toBe(false);
        expect(calendar.drops()).toHaveLength(0);
        expect(eventElement(1).hasAttribute('data-dragging')).toBe(true);
    });

    it('still reads arrows when focus has dropped to the body mid-re-render', async () => {
        mountMonth({ events: allDay, editable: true });

        await pickUp(1);
        act(() => {
            (document.activeElement as HTMLElement).blur();
        });
        dispatch(
            document.body,
            new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
        );
        await settle();

        expect(startDayOf(1)).toBe('2026-10-15');
    });

    it('puts it back on a press outside the calendar', async () => {
        const calendar = mountMonth({ events: allDay, editable: true });
        const input = outsideInput();

        await pickUp(1);
        await pressOnWindow('ArrowRight');
        dispatch(input, new PointerEvent('pointerdown', { bubbles: true }));

        expect(startDayOf(1)).toBe('2026-10-14');
        expect(announcement()).toBe('Move cancelled.');

        await pressOnWindow(' ');
        expect(calendar.drops()).toHaveLength(0);
    });
});

describe('moving a held event out of view', () => {
    it('pages the week along with it and keeps focus on it', async () => {
        const calendar = mountWeek({
            events: [
                {
                    id: 1,
                    title: 'Review',
                    start: '2026-10-17T09:00:00',
                    end: '2026-10-17T10:00:00',
                },
            ],
            editable: true,
        });

        await pickUp(1);
        await pressOnWindow('ArrowRight');

        expect(calendar.dates()).toEqual(['2026-10-18']);
        expect(startDayOf(1)).toBe('2026-10-18');
        expect(document.activeElement?.closest('[data-event-id]')).toBe(eventElement(1));

        await pressOnWindow(' ');
        expect(wall(calendar.drops()[0].start)).toBe('2026-10-18T09:00:00');
    });

    it("steps a timeline event past the visible hours into the next day's", async () => {
        const calendar = mountTimeline({
            events: [
                { id: 1, title: 'Close', start: '2026-10-14T17:00:00', end: '2026-10-14T18:00:00' },
            ],
            editable: true,
            snapMinutes: 30,
            slotMinMinutes: 8 * 60,
            slotMaxMinutes: 18 * 60,
        });

        await pickUp(1);
        await pressOnWindow('ArrowRight');
        expect(calendar.dates()).toEqual([]);

        await pressOnWindow('ArrowRight');
        expect(calendar.dates()).toEqual(['2026-10-15']);
        expect(announcement()).toBe('Thu, Oct 15, 8:00 AM to Thu, Oct 15, 9:00 AM');
        expect(document.activeElement?.closest('[data-event-id]')).toBe(eventElement(1));

        await pressOnWindow('ArrowLeft');
        expect(calendar.dates()).toEqual(['2026-10-15', '2026-10-14']);
        expect(announcement()).toBe('Wed, Oct 14, 5:30 PM to Wed, Oct 14, 6:30 PM');

        await pressOnWindow('ArrowRight');
        await pressOnWindow(' ');
        expect(wall(calendar.drops()[0].start)).toBe('2026-10-15T08:00:00');
        expect(wall(calendar.drops()[0].end)).toBe('2026-10-15T09:00:00');
    });

    it('leaves the date alone in a Gantt, whose axis fits its tasks', async () => {
        const calendar = mountGantt({
            events: [{ id: 1, title: 'Launch', start: '2026-10-31' }],
            editable: true,
        });

        await pickUp(1);
        await pressOnWindow('ArrowRight');
        await pressOnWindow(' ');

        expect(calendar.dates()).toEqual([]);
        expect(wall(calendar.drops()[0].start)).toBe('2026-11-01');
    });
});
