# @calends/dom

The browser half of [Calends](https://github.com/benjivm/calends), a headless calendar: pointer drag,
resize, range select, keyboard moves and their announcements, grid focus, the minute clock, and Gantt
link measuring. It's plain TypeScript over the DOM, with no framework, so every binding shares one
implementation. It reads the data attributes the primitives render (`data-drop`, `data-date`,
`data-event-id`, `data-resource-id`, …).

You don't need to install it yourself: [`@calends/vue`](https://www.npmjs.com/package/@calends/vue)
and [`@calends/react`](https://www.npmjs.com/package/@calends/react) depend on it and re-export its
types. Use it directly to write a binding for another framework.

## The interaction controller

```ts
import { createInteractions } from '@calends/dom';

const interactions = createInteractions({
    events: () => events,
    timeZone: () => 'America/Chicago',
    locale: () => undefined,
    labels: () => defaultLabels,
    rangeStart: () => range.start,
    rangeEnd: () => range.end,
    editable: () => true,
    onEventDrop: (detail) => save(detail),
    root: () => calendarElement,
    // Resolves once the framework has rendered the latest state, before refocusing.
    afterRender: () => nextRender(),
});

const stop = interactions.subscribe(() => render(interactions.getState()));
```

Options are getters, so a binding passes its own reactive values. State (`drag`, `selection`,
`announcement`) lives in a small store: `getState()` returns a new object per change and
`subscribe(listener)` reports them, which suits `useSyncExternalStore` in React or a `shallowRef` in
Vue. Derived values (`displayEvents`, `isDragging`, `selectedRange`, `displayResourceIds`) take a
state snapshot, so the binding's own reactivity tracks it. Call `dispose()` when the calendar unmounts.
Interactions emit intent: the controller never changes `events`.

## Requirements

- A runtime with native `Temporal`. No polyfill is bundled.
- For types, TypeScript 6.0 or later with `ESNext` (or `esnext.temporal`) in `lib`.
