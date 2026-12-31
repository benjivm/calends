'use client';

import { useState, type ReactNode } from 'react';
import { cssVars } from '@calends/react';

export interface CalendarSource {
    id: string;
    label: string;
    /** Any CSS color, like `var(--chart-1)`. Give the source's events the same `color`. */
    color?: string;
}

export interface CalendarSourcesProps<S extends CalendarSource> {
    sources: readonly S[];
    /** The ids switched off, controlled. Pair it with `onHiddenChange`, or use `defaultHidden`. */
    hidden?: readonly string[];
    defaultHidden?: readonly string[];
    onHiddenChange?: (hidden: string[]) => void;
    /** Names the group for screen readers. */
    label?: string;
    /** Replaces a source's label inside its toggle. */
    renderSource?: (props: { source: S; visible: boolean }) => ReactNode;
}

const NONE: readonly string[] = [];

/**
 * A legend of calendar sources, each a toggle. It only tracks which are hidden: the app filters
 * its events with `hidden`, so a source's events can keep loading while it's off.
 */
export function CalendarSources<S extends CalendarSource>({
    sources,
    hidden: controlledHidden,
    defaultHidden = NONE,
    onHiddenChange,
    label = 'Calendars',
    renderSource,
}: CalendarSourcesProps<S>) {
    const [ownHidden, setOwnHidden] = useState(defaultHidden);
    const hidden = controlledHidden ?? ownHidden;

    function toggle(id: string) {
        const next = hidden.includes(id) ? hidden.filter((other) => other !== id) : [...hidden, id];

        setOwnHidden(next);
        onHiddenChange?.(next);
    }

    return (
        <div
            role="group"
            aria-label={label}
            className="flex flex-wrap items-center gap-1.5"
        >
            {sources.map((source) => {
                const visible = !hidden.includes(source.id);

                return (
                    <button
                        key={source.id}
                        type="button"
                        aria-pressed={visible}
                        style={cssVars({ '--source-color': source.color })}
                        className="group inline-flex h-8 items-center gap-2 rounded-md border border-border bg-background px-2.5 text-sm font-medium text-foreground shadow-xs outline-none [--source-color:var(--primary)] hover:bg-accent hover:text-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-[pressed=false]:text-muted-foreground"
                        onClick={() => {
                            toggle(source.id);
                        }}
                    >
                        <span
                            aria-hidden="true"
                            className="flex size-3.5 items-center justify-center rounded-sm border-2 border-(--source-color) bg-(--source-color) text-background group-aria-[pressed=false]:bg-transparent"
                        >
                            <svg
                                className="size-2.5 group-aria-[pressed=false]:hidden"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="4"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            >
                                <path d="M20 6 9 17l-5-5" />
                            </svg>
                        </span>
                        {renderSource ? renderSource({ source, visible }) : source.label}
                    </button>
                );
            })}
        </div>
    );
}
