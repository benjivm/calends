# @calends/dom

## 0.6.1

### Patch Changes

- @calends/core@0.6.1

## 0.6.0

### Minor Changes

- 921a96f: Add `@calends/dom`, the framework-free interaction layer (drag, resize, range select, keyboard moves, grid focus,
  the minute clock, and Gantt link measuring) that `@calends/vue` now runs on. Core gains the grids' key maps:
  `monthGridKeyTarget`, `timeGridKeyTarget`, and `resourceGridKeyTarget`. No change for Vue apps; `@calends/vue` still
  exports `DropTarget`, `EventDropDetail`, `RangeSelectDetail`, `KeyboardAxes`, and `DragState`.

### Patch Changes

- 1c02724: A calendar unmounted right after a drag no longer swallows the next click on the page.
- 450ba42: `displayEvents` and `displayResourceIds` take the events and `getResourceIds` to use, for a binding
  that renders before its option getters catch up.
- Updated dependencies [921a96f]
- Updated dependencies [26ae0b3]
    - @calends/core@0.6.0
