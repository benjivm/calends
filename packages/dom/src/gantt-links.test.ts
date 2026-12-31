import { createGantt, normalizeEvents } from '@calends/core';
import { afterEach, describe, expect, it } from 'vitest';
import { measureGanttLinks } from './gantt-links.js';

const geometry = { gap: 12, radius: 6, arrowSize: 5 };

function layOut(element: Element, left: number, top: number, width: number, height: number) {
    element.getBoundingClientRect = () =>
        ({ left, top, width, height, right: left + width, bottom: top + height }) as DOMRect;
}

afterEach(() => {
    document.body.replaceChildren();
});

/** Two rows 40px tall, with bars at the given lefts and widths, under an overlay at (100, 50). */
function render(bars: Record<string, [number, number]>) {
    const container = document.createElement('div');
    const overlay = document.createElementNS('http://www.w3.org/2000/svg', 'svg');

    layOut(overlay, 100, 50, 800, 80);
    container.append(overlay);

    Object.entries(bars).forEach(([id, [left, width]], index) => {
        const row = document.createElement('div');
        const bar = document.createElement('div');

        row.dataset.rowEventId = id;
        bar.dataset.eventId = id;
        layOut(row, 100, 50 + index * 40, 800, 40);
        layOut(bar, 100 + left, 50 + index * 40 + 8, width, 24);
        row.append(bar);
        container.append(row);
    });

    document.body.append(container);

    return overlay;
}

const gantt = createGantt({
    events: normalizeEvents(
        [
            { id: 'a', start: '2026-10-12', end: '2026-10-14' },
            { id: 'b', start: '2026-10-15', end: '2026-10-16' },
        ],
        { timeZone: 'UTC' },
    ),
    links: [{ id: 1, from: 'a', to: 'b' }],
});

describe('measureGanttLinks', () => {
    it('routes each link between its rendered bars, in the overlay’s coordinates', () => {
        const [measured] = measureGanttLinks(
            render({ a: [0, 120], b: [200, 80] }),
            gantt.links,
            geometry,
        );

        expect(measured.link).toBe(gantt.links[0]);
        // Leaves the predecessor's bottom edge `gap` in from its start (bar a is 0–120 by 8–32)...
        expect(measured.path).toMatch(/^M 108 32 /);
        expect(measured.arrow).not.toBe('');
        // ...and arrives at the middle of the successor, in the next row (48–72).
        expect(measured.labelPoint.y).toBe(60);
    });

    it('leaves out a link whose bars are not rendered', () => {
        expect(measureGanttLinks(render({ a: [0, 120] }), gantt.links, geometry)).toEqual([]);
    });
});
