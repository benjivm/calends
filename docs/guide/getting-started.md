# Getting started

Calends is a core and a binding for each framework:

- **`@calends/core`** is plain TypeScript: layouts, navigation, and the date math behind drag and
  resize. It imports no framework.
- **`@calends/vue`** and **`@calends/react`** are the headless primitives built on it, with the
  same components, data attributes, and CSS variables. They share `@calends/dom`, the pointer and
  keyboard handling, which installs with them.

::: code-group

```sh [Vue]
npm install @calends/vue @calends/core
```

```sh [React]
npm install @calends/react @calends/core
```

:::

The only peer dependency is `vue` 3.5+, or `react` and `react-dom` 19. Every primitive takes `as`
and `as-child` (`asChild` in React), which work as they do in Reka UI and Radix. The examples on
this site are Vue where there's no tab; [React](/guide/react) lists how each one translates.

## Requirements

- **Native `Temporal` at runtime.** No polyfill is bundled. If you support browsers without it, load
  a polyfill yourself before the calendar runs. Without one, `CalendarRoot` throws an error that
  says so.
- **TypeScript 6.0 or later** for types, with `ESNext` (or `esnext.temporal`) in `lib`. The
  `Temporal` types come from TypeScript's own lib, which first has them in 6.0, rather than from a
  copy Calends ships. Plain JavaScript projects don't need it.

To polyfill only where it's needed, load one before your app mounts:

```ts
if (typeof Temporal === 'undefined') {
    await import('temporal-polyfill/global');
}
```

## A first calendar

`CalendarRoot` holds the state and provides it to every primitive inside it. The primitives render
the structure and ARIA roles and expose state as data attributes. You supply the markup's styling.

::: code-group

```vue [Vue]
<script setup lang="ts">
import { ref } from 'vue';
import {
    CalendarHeading,
    CalendarNav,
    CalendarRoot,
    EventBar,
    MonthDay,
    MonthGrid,
    MonthWeek,
    MonthWeekday,
} from '@calends/vue';

const date = ref(Temporal.Now.plainDateISO());
const events = [
    { id: 1, title: 'Offsite', start: '2026-10-12', end: '2026-10-14' },
    { id: 2, title: 'Standup', start: '2026-10-15T09:00:00', end: '2026-10-15T09:15:00' },
];
</script>

<template>
    <CalendarRoot
        v-model:date="date"
        :events="events"
        :max-lanes="4"
    >
        <header class="flex items-center gap-2">
            <CalendarNav action="prev">Previous</CalendarNav>
            <CalendarHeading />
            <CalendarNav action="today">Today</CalendarNav>
            <CalendarNav action="next">Next</CalendarNav>
        </header>

        <MonthGrid v-slot="{ weekdays, weeks }">
            <div
                role="row"
                class="grid grid-cols-7"
            >
                <MonthWeekday
                    v-for="weekday in weekdays"
                    :key="weekday.dayOfWeek"
                    :date="weekday"
                />
            </div>

            <MonthWeek
                v-for="week in weeks"
                :key="week.start.toString()"
                :week="week"
                class="grid grid-cols-7"
            >
                <MonthDay
                    v-for="day in week.days"
                    :key="day.date.toString()"
                    :day="day"
                    class="relative min-h-28 data-outside:opacity-50 data-today:font-bold"
                >
                    {{ day.date.day }}

                    <EventBar
                        v-for="segment in day.segments"
                        v-slot="{ event }"
                        :key="segment.event.id"
                        :segment="segment"
                        class="absolute top-[calc(1.75rem+var(--event-lane)*1.5rem)] h-5 w-[calc(var(--event-span)*100%)] data-highlighted:bg-blue-200"
                    >
                        {{ event.source.title }}
                    </EventBar>
                </MonthDay>
            </MonthWeek>
        </MonthGrid>
    </CalendarRoot>
</template>
```

```tsx [React]
import { useState } from 'react';
import {
    CalendarHeading,
    CalendarNav,
    CalendarRoot,
    EventBar,
    MonthDay,
    MonthGrid,
    MonthWeek,
    MonthWeekday,
} from '@calends/react';

interface Meeting {
    id: number;
    title: string;
    start: string;
    end: string;
}

const events: Meeting[] = [
    { id: 1, title: 'Offsite', start: '2026-10-12', end: '2026-10-14' },
    { id: 2, title: 'Standup', start: '2026-10-15T09:00:00', end: '2026-10-15T09:15:00' },
];

export function Calendar() {
    const [date, setDate] = useState(() => Temporal.Now.plainDateISO());

    return (
        <CalendarRoot
            date={date}
            onDateChange={setDate}
            events={events}
            maxLanes={4}
        >
            <header className="flex items-center gap-2">
                <CalendarNav action="prev">Previous</CalendarNav>
                <CalendarHeading />
                <CalendarNav action="today">Today</CalendarNav>
                <CalendarNav action="next">Next</CalendarNav>
            </header>

            <MonthGrid>
                {({ weekdays, weeks }) => (
                    <>
                        <div
                            role="row"
                            className="grid grid-cols-7"
                        >
                            {weekdays.map((weekday) => (
                                <MonthWeekday
                                    key={weekday.dayOfWeek}
                                    date={weekday}
                                />
                            ))}
                        </div>

                        {weeks.map((week) => (
                            <MonthWeek
                                key={week.start.toString()}
                                week={week}
                                className="grid grid-cols-7"
                            >
                                {week.days.map((day) => (
                                    <MonthDay
                                        key={day.date.toString()}
                                        day={day}
                                        className="relative min-h-28 data-outside:opacity-50 data-today:font-bold"
                                    >
                                        {day.date.day}

                                        {day.segments.map((segment) => (
                                            <EventBar
                                                key={segment.event.id}
                                                segment={segment}
                                                className="absolute top-[calc(1.75rem+var(--event-lane)*1.5rem)] h-5 w-[calc(var(--event-span)*100%)] data-highlighted:bg-blue-200"
                                            >
                                                {(segment.event.source as Meeting).title}
                                            </EventBar>
                                        ))}
                                    </MonthDay>
                                ))}
                            </MonthWeek>
                        ))}
                    </>
                )}
            </MonthGrid>
        </CalendarRoot>
    );
}
```

:::

That's a working month view. For a finished one, start from a [recipe](/guide/theming): a styled,
copy-in component built on these primitives, like the one on the [month view](/views/month) page.

## Events

Pass any objects with an `id` and a `start`. Extra fields (like `title`) are left alone and come back
to you as `event.source`.

| Field    | Type                                    | Notes                                                                |
| -------- | --------------------------------------- | -------------------------------------------------------------------- |
| `id`     | `string \| number`                      | Required, and unique.                                                |
| `start`  | ISO string, `Date`, or a Temporal value | Required.                                                            |
| `end`    | Same as `start`, optional               | Inclusive last day for all-day events, exclusive end for timed ones. |
| `allDay` | `boolean`, optional                     | Defaults to true when `start` is a date with no time.                |

Strings with an offset or `Z` are instants, moved into the calendar's time zone. Strings without one
are wall-clock times already in it. A timed event that ends exactly at midnight doesn't spill into
the next day.

Calends doesn't expand recurring events. Pass the instances you want shown, for the range in view.
The month grid pads its weeks with days from the months either side, and `visibleMonthRange` covers
them (give it the same `week-starts-on` and `fixed-weeks` as the calendar). `CalendarRoot`'s slot has
the same range as `visible-range`, for whichever view is showing.

```ts
import { computed } from 'vue';
import { visibleMonthRange } from '@calends/core';

const events = computed(() => {
    const { start, end } = visibleMonthRange(date.value);
    const standups = [];

    for (let day = start; Temporal.PlainDate.compare(day, end) <= 0; day = day.add({ days: 1 })) {
        if (day.dayOfWeek === 1) {
            const at = day.toPlainDateTime('09:00');

            standups.push({
                id: `standup-${day}`,
                title: 'Standup',
                start: at.toString(),
                end: at.add({ minutes: 15 }).toString(),
            });
        }
    }

    return [...oneOffEvents.value, ...standups];
});
```

For RRULE strings, a library like `rrule` does the same job: expand the rule between the range's
ends, and give each instance its own `id`.

## `CalendarRoot` props

| Prop               | Type                                    | Default            | What it does                                                                                                      |
| ------------------ | --------------------------------------- | ------------------ | ----------------------------------------------------------------------------------------------------------------- |
| `v-model:date`     | `Temporal.PlainDate`                    | today              | Any day in the period shown.                                                                                      |
| `events`           | `readonly T[]`                          | `[]`               | See [Events](#events).                                                                                            |
| `v-model:view`     | `'month' \| 'week' \| 'day'`            | `'month'`          | The period navigation pages by. A month's last day pages to the next month's last day, so Jan 31 doesn't drift.   |
| `week-starts-on`   | `1`–`7` (ISO: 1 is Monday, 7 is Sunday) | `7`                |                                                                                                                   |
| `time-zone`        | IANA zone string                        | the runtime's zone | Where timed events are placed.                                                                                    |
| `locale`           | BCP 47 string                           | the runtime's      | For titles, weekday names, and labels.                                                                            |
| `labels`           | `Partial<CalendarLabels>`               | English            | Accessible names and keyboard announcements. See [Labels](#labels).                                               |
| `today`            | `Temporal.PlainDate`                    | from `now`         | Override for `data-today`, past events, and the today button. The now line stays on `now`'s date.                 |
| `now`              | `Temporal.ZonedDateTime`                | the clock          | Override for the current time, for the now line and past timed events. See [Server rendering](#server-rendering). |
| `fixed-weeks`      | `boolean`                               | `false`            | Always draw six weeks in the month grid.                                                                          |
| `max-lanes`        | `number`                                | unlimited          | Lanes per month week, counting the "+N more" lane.                                                                |
| `resources`        | `readonly { id }[]`                     |                    | Rows for the resource and timeline views.                                                                         |
| `get-resource-ids` | `(event: T) => ids`                     |                    | Which resources an event belongs to.                                                                              |
| `unassigned`       | `boolean`                               | `false`            | Adds a row for events that match no resource.                                                                     |
| `slot-min-minutes` | `number`                                | `0`                | Start of the time grid and timeline's daily window, in minutes from midnight.                                     |
| `slot-max-minutes` | `number`                                | `1440`             | End of that window.                                                                                               |
| `slot-minutes`     | `number`                                | `60`               | Minutes per timeline header slot.                                                                                 |
| `gantt-scale`      | `'day' \| 'week' \| 'month'`            | `'week'`           | Column width of the Gantt view.                                                                                   |
| `gantt-links`      | `readonly { id, from, to, kind? }[]`    |                    | Dependency and related lines between Gantt rows.                                                                  |
| `editable`         | `boolean`                               | `false`            | Lets events be moved and resized.                                                                                 |
| `selectable`       | `boolean`                               | `false`            | Lets people drag across empty space to select a range.                                                            |
| `snap-minutes`     | `number`                                | `15`               | What timed drags and selections snap to.                                                                          |
| `can-edit`         | `(event: T) => boolean`                 | all events         | Limits editing to some events.                                                                                    |
| `as` / `as-child`  |                                         | `'div'`            | The rendered element, as in Reka UI.                                                                              |

It emits `event-drop`, `event-resize`, and `range-select`. The calendar never changes `events`:
your app applies the change, then passes the updated events back in. See
[Interactions](/guide/interactions).

Its default slot gets:

| Slot prop       | Type                 | What it is                                                                                                      |
| --------------- | -------------------- | --------------------------------------------------------------------------------------------------------------- |
| `date`          | `Temporal.PlainDate` | The bound date.                                                                                                 |
| `title`         | `string`             | The period's title in `locale`, as `CalendarHeading` shows it.                                                  |
| `visible-range` | `{ start, end }`     | The first and last days on screen: whole weeks in the month view, the period otherwise. Use it to fetch events. |
| `prev` / `next` | `() => void`         | Page back or forward by the view.                                                                               |
| `go-to-today`   | `() => void`         | Jump to today.                                                                                                  |
| `view`          | `CalendarView`       | The bound view.                                                                                                 |
| `set-view`      | `(view) => void`     | Switch views, keeping the date.                                                                                 |
| `go-to-day`     | `(date) => void`     | Open a date in the day view, as when clicking a day in a month or week.                                         |

## Labels

`locale` formats dates, but the words around them (the day cells' accessible names, "+3 more", and
what a screen reader hears while an event moves) are English by default. Pass `labels` to replace
any of them; the ones you leave out keep `defaultLabels` from `@calends/core`. Each is a function,
so a translation decides its own plurals and word order:

```ts
import type { CalendarLabels } from '@calends/core';

const plural = new Intl.PluralRules('de-DE');

const labels: Partial<CalendarLabels> = {
    day: ({ date, eventCount, locale }) => {
        const day = date.toLocaleString(locale, { dateStyle: 'full' });

        if (!eventCount) return day;

        return `${day}, ${eventCount} ${plural.select(eventCount) === 'one' ? 'Termin' : 'Termine'}`;
    },
    moreCount: ({ hiddenCount }) => `+${hiddenCount} weitere`,
    unassigned: () => 'Nicht zugewiesen',
};
```

```html
<CalendarRoot
    locale="de-DE"
    :labels="labels"
/>
```

| Label                                                                 | Where it's used                                 | Default                                                                            |
| --------------------------------------------------------------------- | ----------------------------------------------- | ---------------------------------------------------------------------------------- |
| `day({ date, eventCount, locale })`                                   | `MonthDay`, `TimeColumn`                        | "Wednesday, October 14, 2026, 2 events"                                            |
| `showMore({ date, eventCount, locale })`                              | `MonthDayMore`'s `aria-label`                   | "Show all 5 events on October 14"                                                  |
| `moreCount({ hiddenCount })`                                          | `MonthDayMore`'s text, unless you fill its slot | "+3 more"                                                                          |
| `resourceDay({ eventCount })`                                         | `ResourceCell`, after the resource and date     | "2 events", or "free"                                                              |
| `unassigned()`                                                        | `TimelineRow`'s unassigned row                  | "Unassigned"                                                                       |
| `range({ start, end, locale })`                                       | the move announcements below                    | "Wed, Oct 14, 9:00 AM to Wed, Oct 14, 10:00 AM"                                    |
| `pickedUp()`, `moved({ range })`, `dropped({ range })`, `cancelled()` | the live region during a keyboard move          | "Picked up. Arrow keys move it, …", the range, "Dropped. …", and "Move cancelled." |

## Server rendering

By default, the current time comes from the rendering machine's clock and time zone, so a server
and a browser can disagree about today, which events are past, and where the now line sits. To
hydrate cleanly, pass `time-zone` and a `now` the server and the client share, or render the
calendar on the client only. `today` and the starting `date` follow `now` unless you set them.

With Nuxt, for example, `useState` carries the server's value to the client:

```ts
const timeZone = 'America/Chicago';
const nowIso = useState('calendar-now', () => Temporal.Now.zonedDateTimeISO(timeZone).toString());
const now = computed(() => Temporal.ZonedDateTime.from(nowIso.value));

const tick = () => (nowIso.value = Temporal.Now.zonedDateTimeISO(timeZone).toString());
let timer: ReturnType<typeof setInterval>;

onMounted(() => {
    tick();
    timer = setInterval(tick, 60_000);
});
onUnmounted(() => clearInterval(timer));
```

```html
<CalendarRoot
    :time-zone="timeZone"
    :now="now"
></CalendarRoot>
```

`now` replaces the clock, so the calendar stops ticking on its own. The update after mounting keeps
the now line moving.
