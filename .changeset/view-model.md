---
'@calends/vue': minor
---

`CalendarRoot` takes `v-model:view`, and its slot and `useCalendar` gain `view`, `setView(view)`, and
`goToDay(date)`, which opens a date in the day view. Without a bound view the root keeps its own, starting on `month`.
`useCalendar`'s `view` option is now a writable `Ref` rather than a getter. Switching to a shorter view moves the
roving focus back on screen.
