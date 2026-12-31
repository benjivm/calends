import { afterEach, describe, expect, it } from 'vitest';
import { focusCell, focusTarget } from './focus.js';

afterEach(() => {
    document.body.replaceChildren();
});

describe('focusTarget', () => {
    it('is the element itself when it takes focus, else the first focusable thing inside', () => {
        const button = document.createElement('button');
        const wrapper = document.createElement('div');
        const link = Object.assign(document.createElement('a'), { href: '#' });

        wrapper.append(link);

        expect(focusTarget(button)).toBe(button);
        expect(focusTarget(wrapper)).toBe(link);
        expect(focusTarget(document.createElement('div'))).toBeNull();
        expect(focusTarget(null)).toBeNull();
    });
});

describe('focusCell', () => {
    it('looks the cell up only after the binding has rendered it', async () => {
        const grid = document.createElement('div');

        document.body.append(grid);

        await focusCell(grid, '[data-date="2026-10-15"]', () => {
            const cell = document.createElement('div');

            cell.tabIndex = 0;
            cell.dataset.date = '2026-10-15';
            grid.append(cell);

            return Promise.resolve();
        });

        expect((document.activeElement as HTMLElement).dataset.date).toBe('2026-10-15');
    });
});
