# @calends/core

## 0.6.1

No changes in this release.

## 0.6.0

### Minor Changes

- 921a96f: Add `@calends/dom`, the framework-free interaction layer (drag, resize, range select, keyboard moves, grid focus,
  the minute clock, and Gantt link measuring) that `@calends/vue` now runs on. Core gains the grids' key maps:
  `monthGridKeyTarget`, `timeGridKeyTarget`, and `resourceGridKeyTarget`. No change for Vue apps; `@calends/vue` still
  exports `DropTarget`, `EventDropDetail`, `RangeSelectDetail`, `KeyboardAxes`, and `DragState`.
- 26ae0b3: Accessible names and keyboard-move announcements can be translated. `CalendarRoot` (and `useCalendar`) take
  `labels`, a partial `CalendarLabels` merged over `defaultLabels` from `@calends/core`, for the day cells, "+N more",
  resource cells, the unassigned timeline row, and the live region.

## 0.5.0

### Minor Changes

- 2fb7484: Paging months from a month's last day lands on the next month's last day, so Jan 31 goes to Feb 28 and then Mar 31
  instead of drifting to Mar 28. Any other day is kept, clamped to a shorter month. This changes the `v-model:date`
  values the previous and next buttons produce.

### Patch Changes

- 9774488: Fix time grid and timeline layout edge cases: an event that ends exactly where the visible window starts is no longer
  drawn as a zero-length piece at the top; an event across the fall-back hour (01:45 EDT to 01:15 EST) draws for its
  real duration instead of vanishing from the time grid or getting a negative length on the timeline;
  `createTimeGrid` and `createTimeline` throw a `RangeError` when `slotMaxMinutes` isn't greater than
  `slotMinMinutes`, and `createTimeline` when `slotMinutes` isn't positive (it looped forever); and ISO strings with a
  space separator and an offset, such as `'2026-11-02 09:00Z'`, parse as instants instead of throwing.
- 2fb7484: A Gantt dependency between two all-day tasks is a conflict when the successor starts on the predecessor's last day.
  Timed tasks still only conflict when the successor starts on an earlier day.

## 0.4.1

No changes in this release.

## 0.4.0

### Minor Changes

- c2a9cef: - `CalendarRoot` takes a `now` prop that replaces the clock, so a server and a browser can render the same now line and past events. `today` and the starting `date` follow it, and the starting `date` now honors `today` and `time-zone`.
    - Time-positioned primitives expose ready-made percentages: `--event-offset` and `--event-length` on `TimeEvent` and `TimelineEvent`, `--selection-offset` and `--selection-length` on the selections, `--now-offset` on `NowIndicator` and `TimelineNow`, `--bar-offset` and `--bar-length` on `GanttBar`, and `--today-offset` and `--today-length` on `GanttToday`. The minute and day properties are unchanged.
    - Without `Temporal`, the calendar throws an error that points at the polyfill docs instead of a bare `ReferenceError`. Core exports the check as `assertTemporal`.

## 0.3.0

### Minor Changes

- 43f17f9: Gantt links now leave through the predecessor's top or bottom edge instead of its end, so a line no longer runs through a name drawn beside a short bar. `routeGanttLink` takes the two bars' boxes (`{ left, right, top, bottom }`) instead of two points. Links take an optional `label`, and `GanttLinks` gives each one a `labelPoint` where a right-aligned label ends, just before the arrow. The `GanttCalendar` recipe draws it.

## 0.2.0

### Minor Changes

- 717e2e6: Double-bookings in the resource view are now time-aware. Two timed events on the same day only count (`hasOverlap`, `overlapDays`, and `data-overlap`) when their times overlap, so a morning job and an afternoon job no longer show as double-booked. All-day events still overlap anything on their days. Resource cells have a new `hasOverlap` field.

## 0.1.0

### Minor Changes

- 907217e: Initial release: headless month, time grid, resource, timeline, and Gantt layouts on native Temporal, with unstyled Vue primitives, drag, resize, range select, and keyboard moves.
