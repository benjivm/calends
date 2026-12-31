# Calends

Headless calendar for Vue and React: a framework-free core built on native `Temporal`, and unstyled
primitives for each framework that expose their state as data attributes. It ships no CSS, so you
style it with Tailwind (or anything else) against `data-today`, `data-outside`, `data-highlighted`,
and friends. Styled, copy-in recipes for both come as a shadcn registry. See the
[docs](https://benjivm.github.io/calends/).

| Package                                   | What it is                                                                                                                              |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| [`@calends/core`](packages/core#readme)   | Plain TS. Month grid, time grid, resource, timeline, and Gantt layouts; navigation; drag/resize date math. No framework or DOM imports. |
| [`@calends/dom`](packages/dom#readme)     | The framework-free browser layer the bindings share: drag, resize, range select, keyboard moves, focus, and the clock.                  |
| [`@calends/vue`](packages/vue#readme)     | Headless Vue primitives (`CalendarRoot`, `MonthGrid`, `TimeGrid`, `ResourceGrid`, `Timeline`, `Gantt`, …). Peer dep: `vue`.             |
| [`@calends/react`](packages/react#readme) | The same primitives for React 19, with the same data attributes and CSS variables. Peer deps: `react`, `react-dom`.                     |

Requires a runtime with native `Temporal`. No polyfill is bundled.

## Development

```sh
pnpm install
pnpm test        # vitest: core in node; dom, vue, react, and the React recipes in happy-dom
pnpm typecheck
pnpm build       # core, then dom, then vue and react
pnpm lint        # ESLint (type-aware, so build first) and knip
pnpm format      # prettier (format:check to verify)
pnpm docs:dev    # the docs site, with live demos from recipes/
```

Releases use changesets. Add one with `pnpm changeset` alongside the change. On `main`, the Release
workflow keeps a "Version Packages" pull request up to date, and merging it publishes to npm from CI
with provenance.

## License

MIT
