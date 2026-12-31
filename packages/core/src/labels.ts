export interface DayLabelContext {
    date: Temporal.PlainDate;
    eventCount: number;
    locale: string | undefined;
}

export interface RangeLabelContext {
    start: Temporal.PlainDate | Temporal.ZonedDateTime;
    end: Temporal.PlainDate | Temporal.ZonedDateTime;
    locale: string | undefined;
}

/**
 * The words the calendar reads out: accessible names and keyboard-move announcements. Functions
 * rather than strings, so a translation controls plurals and word order.
 */
export interface CalendarLabels {
    /** A month day or time column: "Wednesday, October 14, 2026, 2 events". */
    day: (context: DayLabelContext) => string;
    /** The "+N more" button's accessible name: "Show all 5 events on October 14". */
    showMore: (context: DayLabelContext) => string;
    /** The "+N more" button's text. */
    moreCount: (context: { hiddenCount: number }) => string;
    /** A resource cell's event count, after the resource and date: "2 events", or "free". */
    resourceDay: (context: { eventCount: number }) => string;
    /** The row for events with no resource. */
    unassigned: () => string;
    /** A held event's times, used by `moved` and `dropped`: "Wed, Oct 14, 9:00 AM to …". */
    range: (context: RangeLabelContext) => string;
    pickedUp: () => string;
    moved: (context: { range: string }) => string;
    dropped: (context: { range: string }) => string;
    cancelled: () => string;
}

const eventCount = (count: number) => `${count} ${count === 1 ? 'event' : 'events'}`;

function formatMoment(
    value: Temporal.PlainDate | Temporal.ZonedDateTime,
    locale: string | undefined,
) {
    return value instanceof Temporal.PlainDate
        ? value.toLocaleString(locale, { weekday: 'short', month: 'short', day: 'numeric' })
        : value.toLocaleString(locale, {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
          });
}

export const defaultLabels: CalendarLabels = {
    day: ({ date, eventCount: count, locale }) => {
        const day = date.toLocaleString(locale, { dateStyle: 'full' });

        return count ? `${day}, ${eventCount(count)}` : day;
    },
    showMore: ({ date, eventCount: count, locale }) =>
        `Show all ${count} events on ${date.toLocaleString(locale, { month: 'long', day: 'numeric' })}`,
    moreCount: ({ hiddenCount }) => `+${hiddenCount} more`,
    resourceDay: ({ eventCount: count }) => (count ? eventCount(count) : 'free'),
    unassigned: () => 'Unassigned',
    range: ({ start, end, locale }) =>
        `${formatMoment(start, locale)} to ${formatMoment(end, locale)}`,
    pickedUp: () =>
        'Picked up. Arrow keys move it, Shift with arrows changes its end, Space drops it, Escape cancels.',
    moved: ({ range }) => range,
    dropped: ({ range }) => `Dropped. ${range}.`,
    cancelled: () => 'Move cancelled.',
};

/** `defaultLabels` with the given ones in their place. A key set to `undefined` keeps its default. */
export function resolveLabels(overrides?: Partial<CalendarLabels>): CalendarLabels {
    if (!overrides) return defaultLabels;

    const entries = Object.entries(overrides) as [
        string,
        CalendarLabels[keyof CalendarLabels] | undefined,
    ][];
    const given = entries.filter(([, label]) => label !== undefined);

    return { ...defaultLabels, ...Object.fromEntries(given) };
}
