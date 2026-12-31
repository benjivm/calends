import { act, fireEvent } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import {
    date,
    dispatch,
    eventElement,
    installPointerStub,
    layOutMinutes,
    pointer,
    pointerOver,
    renderWeek,
} from './test-harness.js';

const column = (value: string) =>
    document.querySelector<HTMLElement>(`[data-drop="time"][data-date="${value}"]`)!;

const focusable = () =>
    [...document.querySelectorAll<HTMLElement>('[data-drop="time"][tabindex="0"]')].map(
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

const active = () => document.activeElement as HTMLElement;
const focusedDay = () => active().dataset.date;
const focusedEvent = () => active().closest<HTMLElement>('[data-event-id]')?.dataset.eventId;

const EVENTS = [
    { id: 'standup', title: 'Standup', start: '2026-10-14T09:00', end: '2026-10-14T09:15' },
    { id: 'review', title: 'Review', start: '2026-10-14T13:00', end: '2026-10-14T14:00' },
];

describe('TimeGrid keyboard', () => {
    it('makes only the focused day tabbable, and labels it with its event count', () => {
        renderWeek({ events: EVENTS });

        expect(focusable()).toEqual(['2026-10-14']);
        expect(column('2026-10-14').getAttribute('data-focused')).toBe('');
        expect(column('2026-10-14').getAttribute('aria-label')).toBe(
            'Wednesday, October 14, 2026, 2 events',
        );
    });

    it('moves between days with Left and Right, paging past the week', async () => {
        renderWeek();

        focus(column('2026-10-14'));
        await press('ArrowRight');
        expect(focusedDay()).toBe('2026-10-15');

        await press('End');
        expect(focusedDay()).toBe('2026-10-17');

        await press('ArrowRight');
        expect(focusedDay()).toBe('2026-10-18');
        expect(focusable()).toEqual(['2026-10-18']);

        await press('Home');
        expect(focusedDay()).toBe('2026-10-18');

        await press('PageUp');
        expect(focusedDay()).toBe('2026-10-11');
    });

    it('steps into and through a day of events with Down and Up', async () => {
        renderWeek({ events: EVENTS });

        focus(column('2026-10-14'));
        await press('ArrowDown');
        expect(focusedEvent()).toBe('standup');

        await press('ArrowDown');
        expect(focusedEvent()).toBe('review');

        await press('ArrowDown');
        expect(focusedEvent()).toBe('review');

        await press('ArrowUp');
        await press('ArrowUp');
        expect(focusedDay()).toBe('2026-10-14');
        expect(focusedEvent()).toBeUndefined();

        await press('ArrowUp');
        expect(focusedEvent()).toBe('review');
    });

    it('goes from an event to the next or previous day with Left and Right', async () => {
        renderWeek({ events: EVENTS });

        focus(column('2026-10-14'));
        await press('ArrowDown');
        await press('ArrowRight');
        expect(focusedDay()).toBe('2026-10-15');

        await press('ArrowLeft');
        await press('ArrowDown');
        await press('ArrowLeft');
        expect(focusedDay()).toBe('2026-10-13');
    });

    it('leaves keys alone inside an event, away from its focus target', async () => {
        renderWeek({ events: EVENTS });
        const input = document.createElement('input');

        eventElement('standup').append(input);
        focus(input);
        await press('ArrowDown');

        expect(active()).toBe(input);
    });

    it('leaves the keys to a picked-up event', async () => {
        renderWeek({ events: EVENTS, editable: true });

        focus(column('2026-10-14'));
        await press('ArrowDown');
        await press(' ');
        await press('ArrowDown');

        expect(focusedEvent()).toBe('standup');
        expect(eventElement('standup').hasAttribute('data-dragging')).toBe(true);
    });

    it('keeps the tab stop on the column when an event inside it takes focus', async () => {
        renderWeek({ events: EVENTS });

        focus(column('2026-10-14'));
        await press('ArrowRight');
        focus(eventElement('standup').querySelector('button')!);

        expect(focusable()).toEqual(['2026-10-15']);
    });
});

describe('NowIndicator', () => {
    const now = (value: string) => Temporal.ZonedDateTime.from(`${value}[America/Chicago]`);
    const lines = () => [
        ...document.querySelectorAll<HTMLElement>(
            '[data-drop="time"] > [aria-hidden="true"]:not([data-testid="selection"])',
        ),
    ];

    it('renders only in today’s column, at now in minutes and as a share of the window', () => {
        renderWeek({
            now: now('2026-10-14T12:00'),
            slotMinMinutes: 8 * 60,
            slotMaxMinutes: 18 * 60,
        });
        const [line] = lines();

        expect(lines()).toHaveLength(1);
        expect(line.parentElement?.dataset.date).toBe('2026-10-14');
        expect(line.style.getPropertyValue('--now')).toBe('240');
        expect(line.style.getPropertyValue('--now-offset')).toBe('40%');
    });

    it('hides outside the visible hours, and follows the now prop', () => {
        const calendar = renderWeek({
            now: now('2026-10-14T07:00'),
            slotMinMinutes: 8 * 60,
            slotMaxMinutes: 18 * 60,
        });

        expect(lines()).toHaveLength(0);

        calendar.setProps({ now: now('2026-10-14T08:30') });
        expect(lines()[0].style.getPropertyValue('--now')).toBe('30');

        calendar.setProps({ now: now('2026-10-14T19:00') });
        expect(lines()).toHaveLength(0);
    });

    it('follows now’s date rather than the today prop', () => {
        renderWeek({ now: now('2026-10-16T12:00'), today: date('2026-10-14') });
        const [line] = lines();

        expect(lines()).toHaveLength(1);
        expect(line.parentElement?.dataset.date).toBe('2026-10-16');
        expect(document.querySelector('[data-today]')?.getAttribute('data-date')).toBe(
            '2026-10-14',
        );
    });

    it('renders nowhere when now is outside the week', () => {
        renderWeek({ now: now('2026-10-14T12:00'), date: date('2026-10-21') });

        expect(lines()).toHaveLength(0);
    });
});

describe('TimeSelection', () => {
    beforeEach(installPointerStub);

    const selections = () => [
        ...document.querySelectorAll<HTMLElement>('[data-testid="selection"]'),
    ];

    it('renders only in the selected day, in minutes from the window top and as a share of it', () => {
        renderWeek({ selectable: true, slotMinMinutes: 8 * 60, slotMaxMinutes: 18 * 60 });
        const wednesday = column('2026-10-14');

        expect(selections()).toHaveLength(0);

        // The column spans the 600-minute window over 1440px, so 1440px is 18:00.
        layOutMinutes(wednesday);
        pointerOver(wednesday);
        dispatch(wednesday, pointer('pointerdown', { clientY: 240 }));
        dispatch(window, pointer('pointermove', { clientY: 480 }));

        const [selection] = selections();

        expect(selections()).toHaveLength(1);
        expect(selection.parentElement).toBe(wednesday);
        expect(selection.getAttribute('aria-hidden')).toBe('true');
        expect(selection.style.getPropertyValue('--selection-start')).toBe('90');
        expect(selection.style.getPropertyValue('--selection-end')).toBe('210');
        expect(selection.style.getPropertyValue('--selection-offset')).toBe('15%');
        expect(selection.style.getPropertyValue('--selection-length')).toBe('20%');

        dispatch(window, pointer('pointerup'));
        expect(selections()).toHaveLength(0);
    });
});
