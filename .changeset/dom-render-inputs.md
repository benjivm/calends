---
'@calends/dom': patch
---

`displayEvents` and `displayResourceIds` take the events and `getResourceIds` to use, for a binding
that renders before its option getters catch up.
