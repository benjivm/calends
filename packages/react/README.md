# @calends/react

Headless React calendar primitives from [Calends](https://github.com/benjivm/calends): month, week and
day time grid, resource, timeline, and Gantt views, with drag, resize, and range select, on native
`Temporal`. They ship no CSS. State is exposed as data attributes and layout as CSS custom
properties, the same ones [`@calends/vue`](https://www.npmjs.com/package/@calends/vue) renders, so
you style them with Tailwind (`data-today:…`) or plain attribute selectors.

```sh
npm install @calends/react @calends/core
```

`react` and `react-dom` 19 are the peer dependencies. The bundle starts with `'use client'`, so it
works in Next.js server components without a wrapper.

## Requirements

- React 19.
- A runtime with native `Temporal`. No polyfill is bundled.
- For types, TypeScript 6.0 or later with `ESNext` (or `esnext.temporal`) in `lib`.

## Example

```tsx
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
                                                {({ event }) => (event.source as Meeting).title}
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

`date` and `view` are controlled with `onDateChange` and `onViewChange`, or left to the root with
`defaultDate` and `defaultView`. Layouts reach you as render-function children (`{({ weeks }) => …}`);
plain nodes work too. Inside the views, events are typed as plain `CalendarEventInput`, so cast an event's `source` back
to your own type to read your fields. Custom properties of your own go through `cssVars`, since React's
`CSSProperties` doesn't type them: `style={cssVars({ '--event-color': color })}`.

## Components

| View        | Primitives                                                                                      |
| ----------- | ----------------------------------------------------------------------------------------------- |
| Shared      | `CalendarRoot`, `CalendarNav`, `CalendarHeading`                                                |
| Month       | `MonthGrid`, `MonthWeekday`, `MonthWeek`, `MonthDay`, `MonthDayMore`, `EventBar`                |
| Time grid   | `TimeGrid`, `TimeColumn`, `TimeEvent`, `TimeSelection`, `NowIndicator`                          |
| Resources   | `ResourceGrid`, `ResourceRow`, `ResourceLabel`, `ResourceCell`, `ResourceDayHeader`             |
| Timeline    | `Timeline`, `TimelineRow`, `TimelineTrack`, `TimelineEvent`, `TimelineSelection`, `TimelineNow` |
| Gantt       | `Gantt`, `GanttRow`, `GanttTrack`, `GanttBar`, `GanttToday`, `GanttLinks`                       |
| Interaction | `EventResizeHandle`                                                                             |
| Hooks       | `useCalendar`, `useCalendarState`, `useEventPrimitive`                                          |

`useCalendar()` reads the calendar below a root: its options, layouts, and navigation.
`useCalendarState(selector)` reads focus, hover, and drag state, and re-renders only when what the
selector returns changes, so hovering one event doesn't re-render the others.

## Interactions

Set `editable` and `selectable` on `CalendarRoot` (with `snapMinutes` and `canEdit` to tune them).
The calendar never changes your `events`. It reports the intent, and you commit it:

- `onEventDrop` and `onEventResize` get the event, its new `start` and `end`, the previous ones, and
  a `resourceId` when it moved rows.
- `onRangeSelect` gets the selected `start`, `end`, `allDay`, and `resourceId`.

The keyboard works too: Space picks an event up, arrows move it, Shift with arrows changes its end,
Space drops it, and Escape or Tab cancels. Each move is announced in a live region.

## Server rendering

Nothing reads the clock or `window` during render. The current time still comes from whichever
machine renders, so a server and a browser can disagree about today and where the now line sits.
Pass `timeZone` and a `now` both share to `CalendarRoot`, or render the calendar on the client only.
See [Server rendering](https://benjivm.github.io/calends/guide/getting-started#server-rendering).

## License

MIT
