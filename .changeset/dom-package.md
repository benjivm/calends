---
'@calends/dom': minor
'@calends/core': minor
'@calends/vue': patch
---

Add `@calends/dom`, the framework-free interaction layer (drag, resize, range select, keyboard moves, grid focus,
the minute clock, and Gantt link measuring) that `@calends/vue` now runs on. Core gains the grids' key maps:
`monthGridKeyTarget`, `timeGridKeyTarget`, and `resourceGridKeyTarget`. No change for Vue apps; `@calends/vue` still
exports `DropTarget`, `EventDropDetail`, `RangeSelectDetail`, `KeyboardAxes`, and `DragState`.
