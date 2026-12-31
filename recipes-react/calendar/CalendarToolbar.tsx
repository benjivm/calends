'use client';

import type { ReactNode } from 'react';
import { CalendarHeading, CalendarNav, useCalendar } from '@calends/react';

const iconButton =
    'inline-flex size-8 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50';

/** Today, previous, next, and the period title. `children` sit at the far end. */
export function CalendarToolbar({ children }: { children?: ReactNode }) {
    const { view } = useCalendar();

    return (
        <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
                <CalendarNav
                    action="today"
                    className="inline-flex h-8 items-center rounded-md border border-border bg-background px-3 text-sm font-medium shadow-xs outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                    Today
                </CalendarNav>

                <div className="flex items-center gap-1">
                    <CalendarNav
                        action="prev"
                        aria-label={`Previous ${view}`}
                        className={iconButton}
                    >
                        <svg
                            className="size-4"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                        >
                            <path d="m15 18-6-6 6-6" />
                        </svg>
                    </CalendarNav>
                    <CalendarNav
                        action="next"
                        aria-label={`Next ${view}`}
                        className={iconButton}
                    >
                        <svg
                            className="size-4"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                        >
                            <path d="m9 18 6-6-6-6" />
                        </svg>
                    </CalendarNav>
                </div>

                <CalendarHeading className="text-lg font-semibold text-foreground" />
            </div>

            {children}
        </div>
    );
}
