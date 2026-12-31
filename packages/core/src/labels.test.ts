import { describe, expect, it } from 'vitest';
import { defaultLabels, resolveLabels } from './labels.js';

const date = Temporal.PlainDate.from('2026-10-14');
const locale = 'en-US';

describe('defaultLabels', () => {
    it('names a day with its event count, leaving the count off an empty day', () => {
        expect(defaultLabels.day({ date, eventCount: 2, locale })).toBe(
            'Wednesday, October 14, 2026, 2 events',
        );
        expect(defaultLabels.day({ date, eventCount: 1, locale })).toBe(
            'Wednesday, October 14, 2026, 1 event',
        );
        expect(defaultLabels.day({ date, eventCount: 0, locale })).toBe(
            'Wednesday, October 14, 2026',
        );
    });

    it('formats dates in the given locale', () => {
        expect(defaultLabels.day({ date, eventCount: 0, locale: 'de-DE' })).toBe(
            'Mittwoch, 14. Oktober 2026',
        );
    });

    it('reads a resource cell as its event count, or free', () => {
        expect(defaultLabels.resourceDay({ eventCount: 2 })).toBe('2 events');
        expect(defaultLabels.resourceDay({ eventCount: 0 })).toBe('free');
    });

    it('describes all-day and timed ranges', () => {
        expect(defaultLabels.range({ start: date, end: date.add({ days: 1 }), locale })).toBe(
            'Wed, Oct 14 to Thu, Oct 15',
        );

        const start = Temporal.ZonedDateTime.from('2026-10-14T09:00[America/Chicago]');

        expect(defaultLabels.range({ start, end: start.add({ hours: 1 }), locale })).toBe(
            'Wed, Oct 14, 9:00 AM to Wed, Oct 14, 10:00 AM',
        );
    });
});

describe('resolveLabels', () => {
    it('returns the defaults without overrides', () => {
        expect(resolveLabels()).toBe(defaultLabels);
    });

    it('replaces only the labels given', () => {
        const labels = resolveLabels({ moreCount: ({ hiddenCount }) => `${hiddenCount} weitere` });

        expect(labels.moreCount({ hiddenCount: 3 })).toBe('3 weitere');
        expect(labels.unassigned()).toBe('Unassigned');
        expect(labels.showMore).toBe(defaultLabels.showMore);
    });

    it('keeps the default for a label set to undefined', () => {
        expect(resolveLabels({ unassigned: undefined }).unassigned()).toBe('Unassigned');
    });
});
