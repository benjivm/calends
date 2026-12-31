import { describe, expect, it } from 'vitest';
import { monthGridKeyTarget, resourceGridKeyTarget, timeGridKeyTarget } from './keyboard.js';

const date = (value: string) => Temporal.PlainDate.from(value);
const key = (name: string, modifiers: { shiftKey?: boolean; ctrlKey?: boolean } = {}) => ({
    key: name,
    ...modifiers,
});

/** Wednesday. */
const from = date('2026-10-14');

describe('monthGridKeyTarget', () => {
    it.each([
        ['ArrowLeft', '2026-10-13'],
        ['ArrowRight', '2026-10-15'],
        ['ArrowUp', '2026-10-07'],
        ['ArrowDown', '2026-10-21'],
        ['PageUp', '2026-09-14'],
        ['PageDown', '2026-11-14'],
    ])('moves %s to %s', (name, expected) => {
        expect(monthGridKeyTarget(key(name), from, 7)?.toString()).toBe(expected);
    });

    it('pages by year with Shift', () => {
        expect(monthGridKeyTarget(key('PageUp', { shiftKey: true }), from, 7)?.toString()).toBe(
            '2025-10-14',
        );
        expect(monthGridKeyTarget(key('PageDown', { shiftKey: true }), from, 7)?.toString()).toBe(
            '2027-10-14',
        );
    });

    it('goes to the week ends by weekStartsOn', () => {
        expect(monthGridKeyTarget(key('Home'), from, 7)?.toString()).toBe('2026-10-11');
        expect(monthGridKeyTarget(key('End'), from, 7)?.toString()).toBe('2026-10-17');
        expect(monthGridKeyTarget(key('Home'), from, 1)?.toString()).toBe('2026-10-12');
        expect(monthGridKeyTarget(key('End'), from, 1)?.toString()).toBe('2026-10-18');
    });

    it('clamps a month page to the shorter month', () => {
        expect(monthGridKeyTarget(key('PageDown'), date('2026-01-31'), 7)?.toString()).toBe(
            '2026-02-28',
        );
    });

    it('ignores other keys', () => {
        expect(monthGridKeyTarget(key('Enter'), from, 7)).toBeNull();
    });
});

describe('timeGridKeyTarget', () => {
    const week = {
        range: { start: date('2026-10-11'), end: date('2026-10-17') },
        view: 'week' as const,
    };

    it('steps by day and goes to the period ends', () => {
        expect(timeGridKeyTarget(key('ArrowLeft'), from, week)?.toString()).toBe('2026-10-13');
        expect(timeGridKeyTarget(key('ArrowRight'), from, week)?.toString()).toBe('2026-10-15');
        expect(timeGridKeyTarget(key('Home'), from, week)?.toString()).toBe('2026-10-11');
        expect(timeGridKeyTarget(key('End'), from, week)?.toString()).toBe('2026-10-17');
    });

    it('pages by the view', () => {
        expect(timeGridKeyTarget(key('PageDown'), from, week)?.toString()).toBe('2026-10-21');
        expect(
            timeGridKeyTarget(key('PageUp'), from, {
                range: { start: from, end: from },
                view: 'day',
            })?.toString(),
        ).toBe('2026-10-13');
    });

    it('leaves Up and Down to the column', () => {
        expect(timeGridKeyTarget(key('ArrowUp'), from, week)).toBeNull();
        expect(timeGridKeyTarget(key('ArrowDown'), from, week)).toBeNull();
    });
});

describe('resourceGridKeyTarget', () => {
    const options = {
        range: { start: date('2026-10-11'), end: date('2026-10-17') },
        view: 'week' as const,
        rowCount: 3,
    };
    const at = { date: from, row: 1 };
    const target = (name: string, modifiers = {}, cell = at) => {
        const result = resourceGridKeyTarget(key(name, modifiers), cell, options);

        return result && { date: result.date.toString(), row: result.row };
    };

    it('moves by day and row, staying inside the rows', () => {
        expect(target('ArrowLeft')).toEqual({ date: '2026-10-13', row: 1 });
        expect(target('ArrowUp')).toEqual({ date: '2026-10-14', row: 0 });
        expect(target('ArrowDown')).toEqual({ date: '2026-10-14', row: 2 });
        expect(target('ArrowUp', {}, { date: from, row: 0 })).toEqual({
            date: '2026-10-14',
            row: 0,
        });
        expect(target('ArrowDown', {}, { date: from, row: 2 })).toEqual({
            date: '2026-10-14',
            row: 2,
        });
    });

    it('goes to the period ends, or with Ctrl to the first and last rows', () => {
        expect(target('Home')).toEqual({ date: '2026-10-11', row: 1 });
        expect(target('End')).toEqual({ date: '2026-10-17', row: 1 });
        expect(target('Home', { ctrlKey: true })).toEqual({ date: '2026-10-14', row: 0 });
        expect(target('End', { ctrlKey: true })).toEqual({ date: '2026-10-14', row: 2 });
    });

    it('pages by the view, keeping the row', () => {
        expect(target('PageUp')).toEqual({ date: '2026-10-07', row: 1 });
    });
});
