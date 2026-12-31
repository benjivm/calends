# @calends/react

Headless React calendar primitives for [Calends](https://github.com/benjivm/calends), on native
`Temporal`. They render the same data attributes, CSS variables, ARIA, and intents as
[`@calends/vue`](https://www.npmjs.com/package/@calends/vue), and ship no CSS.

Not released yet: this package is being built.

```tsx
import { useState } from 'react';
import { CalendarHeading, CalendarNav, CalendarRoot } from '@calends/react';

export function Calendar() {
    const [date, setDate] = useState(() => Temporal.Now.plainDateISO());

    return (
        <CalendarRoot
            date={date}
            onDateChange={setDate}
        >
            <CalendarNav action="prev">Previous</CalendarNav>
            <CalendarHeading />
            <CalendarNav action="next">Next</CalendarNav>
        </CalendarRoot>
    );
}
```

`date` and `view` are controlled with `onDateChange` and `onViewChange`, or left to the root with
`defaultDate` and `defaultView`. Read the calendar below a root with `useCalendar()`, and focus,
hover, and drag state with `useCalendarState(selector)`, which re-renders only when the selection
changes.

## Requirements

- React 19.
- A runtime with native `Temporal`. No polyfill is bundled.
- For types, TypeScript 6.0 or later with `ESNext` (or `esnext.temporal`) in `lib`.
