import { act, fireEvent } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import {
    cell,
    dispatch,
    eventElement,
    installPointerStub,
    pointer,
    pointerOver,
    renderResources,
    withIntents,
    type TestEvent,
} from './test-harness.js';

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

const focused = () => {
    const element = document.activeElement as HTMLElement;

    return `${element.dataset.row ?? ''}:${element.dataset.date ?? ''}`;
};

const rowCell = (value: string, row: number) => cell(value, document, row);
const rows = () => [...document.querySelectorAll('[role="row"]')];

describe('ResourceGrid keyboard', () => {
    it('makes one cell tabbable: the focused date in the focused row', () => {
        renderResources();

        expect(
            [...document.querySelectorAll<HTMLElement>('[role="gridcell"][tabindex="0"]')].map(
                (day) => `${day.dataset.row ?? ''}:${day.dataset.date ?? ''}`,
            ),
        ).toEqual(['0:2026-10-14']);
    });

    it('moves across days and down rows, clamping at the last row', async () => {
        renderResources();

        focus(rowCell('2026-10-14', 0));
        await press('ArrowRight');
        expect(focused()).toBe('0:2026-10-15');

        await press('ArrowDown');
        await press('ArrowDown');
        expect(focused()).toBe('1:2026-10-15');

        await press('ArrowUp');
        expect(focused()).toBe('0:2026-10-15');
    });

    it('jumps to the ends of the period with Home and End, and of the rows with Ctrl', async () => {
        renderResources();

        focus(rowCell('2026-10-14', 0));
        await press('End');
        expect(focused()).toBe('0:2026-10-17');

        await press('Home');
        expect(focused()).toBe('0:2026-10-11');

        await press('End', { ctrlKey: true });
        expect(focused()).toBe('1:2026-10-11');
    });

    it('pages to the next week when focus leaves this one, keeping the row', async () => {
        const calendar = withIntents(renderResources);

        focus(rowCell('2026-10-17', 1));
        await press('ArrowRight');

        expect(calendar.dates().at(-1)).toBe('2026-10-18');
        expect(focused()).toBe('1:2026-10-18');
    });

    it('takes the tab stop to a cell focused by pointer, row and all', () => {
        renderResources();

        focus(rowCell('2026-10-16', 1));

        expect(rowCell('2026-10-16', 1).tabIndex).toBe(0);
        expect(rowCell('2026-10-14', 0).tabIndex).toBe(-1);
    });

    it('keeps the tab stop where it is when an event inside a cell takes focus', () => {
        renderResources({
            events: [{ id: 1, title: 'Install', start: '2026-10-16', resourceIds: ['bo'] }],
        });

        focus(eventElement(1).querySelector('button')!);

        expect(rowCell('2026-10-14', 0).tabIndex).toBe(0);
        expect(rowCell('2026-10-16', 1).tabIndex).toBe(-1);
    });
});

describe('ResourceGrid state', () => {
    beforeEach(installPointerStub);

    const events: TestEvent[] = [
        { id: 1, title: 'Install', start: '2026-10-13', end: '2026-10-14', resourceIds: ['ana'] },
        { id: 2, title: 'Repair', start: '2026-10-14', resourceIds: ['ana'] },
    ];

    it('marks busy and double-booked cells, and idle rows', () => {
        renderResources({ events });

        expect(rowCell('2026-10-13', 0).hasAttribute('data-busy')).toBe(true);
        expect(rowCell('2026-10-13', 0).hasAttribute('data-overlap')).toBe(false);
        expect(rowCell('2026-10-14', 0).hasAttribute('data-overlap')).toBe(true);
        expect(rows()[0].getAttribute('data-overlap')).toBe('');
        expect(rows()[1].getAttribute('data-idle')).toBe('');
    });

    it('marks a day with two jobs at different times as busy, not double-booked', () => {
        renderResources({
            events: [
                {
                    id: 1,
                    title: 'Install',
                    start: '2026-10-14T07:00',
                    end: '2026-10-14T11:30',
                    resourceIds: ['ana'],
                },
                {
                    id: 2,
                    title: 'Repair',
                    start: '2026-10-14T12:30',
                    end: '2026-10-14T16:00',
                    resourceIds: ['ana'],
                },
            ] satisfies TestEvent[],
        });

        expect(rowCell('2026-10-14', 0).hasAttribute('data-busy')).toBe(true);
        expect(rowCell('2026-10-14', 0).hasAttribute('data-overlap')).toBe(false);
        expect(rows()[0].hasAttribute('data-overlap')).toBe(false);
    });

    it('marks the selection only in the row it was dragged in', () => {
        renderResources({ selectable: true });

        pointerOver(rowCell('2026-10-14', 1));
        dispatch(rowCell('2026-10-14', 1), pointer('pointerdown'));
        pointerOver(rowCell('2026-10-15', 1));
        dispatch(window, pointer('pointermove'));

        expect(
            [...document.querySelectorAll<HTMLElement>('[data-selected]')].map(
                (day) => `${day.dataset.row ?? ''}:${day.dataset.date ?? ''}`,
            ),
        ).toEqual(['1:2026-10-14', '1:2026-10-15']);

        dispatch(window, pointer('pointerup'));
    });

    it('labels each cell with its date and event count', () => {
        renderResources({ events });

        expect(rowCell('2026-10-14', 0).getAttribute('aria-label')).toBe(
            'Wednesday, October 14, 2026, 2 events',
        );
        expect(rowCell('2026-10-14', 1).getAttribute('aria-label')).toBe(
            'Wednesday, October 14, 2026, free',
        );
    });
});
