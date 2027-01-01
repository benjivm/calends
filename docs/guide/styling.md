# Styling

The primitives ship no CSS, in Vue or React. They render the structure, roles, and ARIA attributes, and describe
everything else in two ways:

- **State** as data attributes, present (`data-today=""`) or absent. With Tailwind, style them with
  `data-today:bg-primary`; elsewhere, with `[data-today] { … }`.
- **Layout** as CSS custom properties, like `--event-span` or `--event-start`. The primitives never
  set geometry themselves, so you decide how a bar's span or an event's minutes become `width` and
  `top`.

The only inline styles are those custom properties, and the visually hidden live region on
`CalendarRoot`.

Both bindings render the same attributes and variables, so everything on this page applies to either.

## Patterns

**Events sit inside their cell.** A month bar renders inside the gridcell of the day it starts, and
spans across with `--event-span`, so the ARIA grid stays intact and screen readers find events in
their day. Position bars absolutely in a `relative` cell:

::: code-group

```vue [Vue]
<EventBar
    :segment="segment"
    class="absolute top-[calc(2rem+var(--event-lane)*1.625rem)] h-6 w-[calc(var(--event-span)*100%)]"
/>
```

```tsx [React]
<EventBar
    segment={segment}
    className="absolute top-[calc(2rem+var(--event-lane)*1.625rem)] h-6 w-[calc(var(--event-span)*100%)]"
/>
```

:::

**Style content from the event's state.** State attributes sit on the event primitive itself. Content
inside it (its slot in Vue, its children in React) reads them with Tailwind's `in-*` variant, like `in-data-highlighted:bg-primary/20`, or
with `[data-highlighted] .title` in plain CSS. Cells work the same way with `group` and
`group-data-today:`.

**Highlighting is shared.** Hovering or focusing any piece of an event (each week of a multi-week
bar, each day of an overnight event) sets `data-highlighted` on every piece.

**Make touch targets bigger.** On touch, a long press picks up an event or starts a selection, so a
swipe still scrolls. Handles sized for a mouse are too small for a finger: widen them with Tailwind's
`pointer-coarse:` variant, like `w-1.5 pointer-coarse:w-3`. iOS opens a callout on a long-pressed
link or image, which only CSS can stop, so give editable events `select-none` and
`[-webkit-touch-callout:none]`.

## State attributes

### Events

`EventBar` (also exported as `MonthEvent`), `TimeEvent`, `TimelineEvent`, and `GanttBar`.

| Attribute               | Set when                                                                              | On                           |
| ----------------------- | ------------------------------------------------------------------------------------- | ---------------------------- |
| `data-event-id`         | Always: the event's `id`.                                                             | all                          |
| `data-past`             | It ended before now (timed) or before today (all-day).                                | all                          |
| `data-highlighted`      | The pointer or focus is on any piece of the same event.                               | all                          |
| `data-editable`         | The calendar is `editable` and `can-edit` (`canEdit`) allows it.                      | all                          |
| `data-dragging`         | It's being moved or resized, by pointer or keyboard. On touch, from the long press.   | all                          |
| `data-all-day`          | It's an all-day event.                                                                | `EventBar`, `TimelineEvent`  |
| `data-continues-before` | This piece isn't the start: it began in an earlier week, or before the visible range. | `EventBar`, `GanttBar`       |
| `data-continues-after`  | This piece isn't the end.                                                             | `EventBar`, `GanttBar`       |
| `data-starts-before`    | It began before this day's (or row's) visible window.                                 | `TimeEvent`, `TimelineEvent` |
| `data-ends-after`       | It continues past the visible window.                                                 | `TimeEvent`, `TimelineEvent` |

`EventResizeHandle` renders only for editable events, with `data-edge="start"` or `"end"`.

### Days and cells

| Attribute       | Set when                                                                                                                                                                          | On                                                            |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `data-date`     | Always: the ISO date, like `2026-10-14`.                                                                                                                                          | `MonthDay`, `ResourceCell`, `TimeColumn`                      |
| `data-today`    | It's today.                                                                                                                                                                       | `MonthDay`, `ResourceCell`, `ResourceDayHeader`, `TimeColumn` |
| `data-weekend`  | It's a Saturday or Sunday.                                                                                                                                                        | the above, and `MonthWeekday`                                 |
| `data-outside`  | It belongs to the previous or next month.                                                                                                                                         | `MonthDay`                                                    |
| `data-focused`  | It's the grid's focus position (the one cell with `tabindex=0`).                                                                                                                  | `MonthDay`, `ResourceCell`, `TimeColumn`                      |
| `data-selected` | It's inside the range being selected.                                                                                                                                             | `MonthDay`, `ResourceCell`                                    |
| `data-overflow` | Some of its events are hidden behind "+N more"; on a week, it needs more lanes than `max-lanes` (`maxLanes`).                                                                     | `MonthDay`, `MonthWeek`                                       |
| `data-busy`     | It has at least one event.                                                                                                                                                        | `ResourceCell`                                                |
| `data-overlap`  | Two of its events are booked at the same time, like a double-booked technician. Timed events count only when their times overlap; an all-day event overlaps anything on its days. | `ResourceCell`, and `ResourceRow` when any day does           |

### Rows and containers

| Attribute         | Set when                                                                                                            | On                           |
| ----------------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| `data-view`       | Always: `month`, `week`, or `day`.                                                                                  | `CalendarRoot`               |
| `data-action`     | Always: `prev`, `next`, or `today`.                                                                                 | `CalendarNav`                |
| `data-current`    | It's the `today` button and today is already in view.                                                               | `CalendarNav`                |
| `data-unassigned` | It's the row for events with no matching resource. A timeline without `resources` has one row, and it isn't marked. | `ResourceRow`, `TimelineRow` |
| `data-idle`       | It has no events in the visible range.                                                                              | `ResourceRow`, `TimelineRow` |
| `data-scale`      | Always: `day`, `week`, or `month`.                                                                                  | `Gantt`                      |

Attributes like `data-drop`, `data-resource-id`, `data-axis-start`, and `data-row-event-id` are how
drag and drop finds its targets. They're stable, but they're plumbing, not styling hooks.

## CSS custom properties

### Month and resources

| Property               | Meaning                                               | On             |
| ---------------------- | ----------------------------------------------------- | -------------- |
| `--event-column`       | The bar's first day, as a column from 0.              | `EventBar`     |
| `--event-span`         | How many days the bar covers in this week (or range). | `EventBar`     |
| `--event-lane`         | Its stacking lane, from 0.                            | `EventBar`     |
| `--week-lanes`         | Lanes the week draws, including the "+N more" lane.   | `MonthWeek`    |
| `--week-visible-lanes` | Lanes of bars, where "+N more" goes.                  | `MonthWeek`    |
| `--day-count`          | Days in the range, for sizing columns.                | `ResourceGrid` |
| `--row-lanes`          | Lanes the row needs (at least 1), for its height.     | `ResourceRow`  |

### Time grid

The `-offset` and `-length` properties are percentages of the visible window, ready for `top` and
`height`. The minute properties count from the top of the window (`slot-min-minutes` in Vue, `slotMinMinutes` in React), for anything
the percentages don't cover.

| Property             | Meaning                                      | On              |
| -------------------- | -------------------------------------------- | --------------- |
| `--day-count`        | Columns shown: 7 for a week, 1 for a day.    | `TimeGrid`      |
| `--window-minutes`   | Minutes in each day's visible window.        | `TimeGrid`      |
| `--all-day-lanes`    | Lanes in the all-day row.                    | `TimeGrid`      |
| `--event-offset`     | Where it starts, as a percentage.            | `TimeEvent`     |
| `--event-length`     | How long it runs, as a percentage.           | `TimeEvent`     |
| `--event-start`      | Where it starts, in minutes.                 | `TimeEvent`     |
| `--event-end`        | Where it ends, in minutes.                   | `TimeEvent`     |
| `--event-column`     | Its column among overlapping events, from 0. | `TimeEvent`     |
| `--event-columns`    | How many columns its overlap cluster shares. | `TimeEvent`     |
| `--now-offset`       | The current time, as a percentage.           | `NowIndicator`  |
| `--now`              | The current time, in minutes.                | `NowIndicator`  |
| `--selection-offset` | The selection's start, as a percentage.      | `TimeSelection` |
| `--selection-length` | The selection's length, as a percentage.     | `TimeSelection` |
| `--selection-start`  | The selection's start, in minutes.           | `TimeSelection` |
| `--selection-end`    | The selection's end, in minutes.             | `TimeSelection` |

### Timeline

The `-offset` and `-length` properties are percentages of the whole axis, ready for `left` and
`width`. Minutes here are along the axis too: each day contributes one window of `--window-minutes`.

| Property             | Meaning                                  | On                  |
| -------------------- | ---------------------------------------- | ------------------- |
| `--axis-minutes`     | Length of the axis, in minutes.          | `Timeline`          |
| `--window-minutes`   | Minutes per day on the axis.             | `Timeline`          |
| `--slot-minutes`     | Minutes per header slot.                 | `Timeline`          |
| `--slot-count`       | Header slots across the axis.            | `Timeline`          |
| `--row-lanes`        | Lanes the row needs (at least 1).        | `TimelineRow`       |
| `--event-offset`     | Where it starts, as a percentage.        | `TimelineEvent`     |
| `--event-length`     | How long it runs, as a percentage.       | `TimelineEvent`     |
| `--event-start`      | Where it starts, in axis minutes.        | `TimelineEvent`     |
| `--event-end`        | Where it ends, in axis minutes.          | `TimelineEvent`     |
| `--event-lane`       | Its stacking lane, from 0.               | `TimelineEvent`     |
| `--now-offset`       | The current time, as a percentage.       | `TimelineNow`       |
| `--now`              | The current time, in axis minutes.       | `TimelineNow`       |
| `--selection-offset` | The selection's start, as a percentage.  | `TimelineSelection` |
| `--selection-length` | The selection's length, as a percentage. | `TimelineSelection` |
| `--selection-start`  | The selection's start, in axis minutes.  | `TimelineSelection` |
| `--selection-end`    | The selection's end, in axis minutes.    | `TimelineSelection` |

### Gantt

| Property         | Meaning                                            | On           |
| ---------------- | -------------------------------------------------- | ------------ |
| `--axis-days`    | Days on the axis.                                  | `Gantt`      |
| `--bar-offset`   | Where the bar starts, as a percentage of the axis. | `GanttBar`   |
| `--bar-length`   | How long it runs, as a percentage of the axis.     | `GanttBar`   |
| `--bar-start`    | Where the bar starts, in days from the axis start. | `GanttBar`   |
| `--bar-end`      | Where it ends, in days (exclusive).                | `GanttBar`   |
| `--today-offset` | Where today starts, as a percentage of the axis.   | `GanttToday` |
| `--today-length` | One day, as a percentage of the axis.              | `GanttToday` |
| `--today`        | Today, in days from the axis start.                | `GanttToday` |
