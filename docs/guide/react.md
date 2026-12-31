<script setup>
import ReactMonthDemo from '../demos/ReactMonthDemo.vue';
</script>

# React

`@calends/react` is the same headless primitives as `@calends/vue`, for React 19: the same
components, props, data attributes, CSS variables, ARIA, and keyboard handling, on the same core.
Everything in [Styling](/guide/styling) and [Interactions](/guide/interactions) applies as written.

```sh
npm install @calends/react @calends/core
```

`react` and `react-dom` 19 are the peer dependencies. The bundle starts with `'use client'`, so the
primitives work inside Next.js server components without a wrapper of your own.

<ClientOnly>
    <ReactMonthDemo />
</ClientOnly>

That's the React **`MonthCalendar` recipe**, with the same classes as the Vue one on the
[month view](/views/month) page.

## From the Vue examples

The rest of this site writes its examples in Vue. They translate one to one:

| Vue                                              | React                                                                                               |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| `v-model:date`                                   | `date` and `onDateChange`, or `defaultDate` to leave it uncontrolled                                |
| `v-model:view`                                   | `view` and `onViewChange`, or `defaultView`                                                         |
| `@event-drop`, `@event-resize`, `@range-select`  | `onEventDrop`, `onEventResize`, `onRangeSelect`, with the same details                              |
| Kebab-case props (`week-starts-on`, `max-lanes`) | camelCase (`weekStartsOn`, `maxLanes`)                                                              |
| A scoped slot (`v-slot="{ weeks }"`)             | `children` as a function: `{({ weeks }) => …}`, or plain nodes                                      |
| `as` / `as-child`                                | `as` / `asChild`                                                                                    |
| `injectCalendarContext()`                        | `useCalendar()`                                                                                     |
| `:style="{ '--event-color': color }"`            | `style={cssVars({ '--event-color': color })}`, since `CSSProperties` doesn't type custom properties |

A boolean data attribute renders as `data-today=""` and is left off when false, as in Vue, so the
same `data-today:` variants style both.

Your handlers compose with the primitives' own. On `EventBar`, for example, your `onPointerDown`
runs first, and calling `event.preventDefault()` in it stops the drag from starting.

## State and re-renders

`CalendarRoot` keeps two things apart, so hovering a bar doesn't re-render the whole calendar:

- **The layouts** (`grid`, `timeGrid`, `resourceGrid`, `timeline`, `gantt`) and the inputs, from
  `useCalendar()`. They change when the events, the date, the view, or a drag preview do. Pass your
  event type to get it back on `event.source`: `useCalendar<Meeting>()`.
- **Focus, hover, and drag state**, from `useCalendarState(selector)`. A component re-renders only
  when what its selector returns changes:

```tsx
function Highlighted({ id }: { id: string }) {
    const highlighted = useCalendarState((state) => state.highlightedEventId === id);

    return highlighted ? <span>Hovered</span> : null;
}
```

| `useCalendarState` field | What it is                                                     |
| ------------------------ | -------------------------------------------------------------- |
| `highlightedEventId`     | The event under the pointer or focus.                          |
| `focusedDate`            | The day holding the roving tab stop.                           |
| `focusedRow`             | The focused resource row, beside `focusedDate`.                |
| `drag`                   | The drag or resize in progress, with its `preview`, or `null`. |
| `selection`              | The range being selected, or `null`.                           |
| `announcement`           | What the live region last said.                                |

`useEventPrimitive()` gives the event of the nearest `EventBar`, `TimeEvent`, `TimelineEvent`, or
`GanttBar`, for parts you build inside one.

## Recipes

The recipes are a shadcn/ui registry too. They render the same markup as the Vue ones, with slots as
`render*` props and `toolbar`, and the `v-model`s as controlled-or-default pairs, like
`CalendarRoot`'s:

```sh
npx shadcn@latest add https://benjivm.github.io/calends/r/react/month-calendar.json
```

```tsx
<MonthCalendar
    events={events}
    editable
    onEventDrop={({ event, start, end }) => move(event.id, start, end)}
    toolbar={<Button onClick={create}>New event</Button>}
    renderEvent={({ event }) => <span className="truncate">{event.title}</span>}
/>
```

The month recipe's "+N more" list uses your app's shadcn/ui `popover`, so it's built on whichever
of Base UI or Radix you chose. See [Theming the recipes](/guide/theming) for the rest.

## Server rendering

As in Vue, nothing reads the clock or the window during render. The starting date comes from
`today`, then `now`, then the clock, once. To hydrate without a mismatch, pass the same `timeZone`
and `now` to the server and client render, as [Server rendering](/guide/getting-started#server-rendering)
describes, or render the calendar on the client only.
