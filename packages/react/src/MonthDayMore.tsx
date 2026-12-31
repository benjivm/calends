import type { ReactNode } from 'react';
import type { MonthDay as MonthDayData } from '@calends/core';
import { useCalendarContext } from './context.js';
import { Primitive, type PrimitiveElementProps } from './Primitive.js';

export type MonthDayMoreProps = PrimitiveElementProps<{
    day: MonthDayData;
    /** Defaults to the `moreCount` label, "+3 more". */
    children?: ReactNode | ((props: { hiddenCount: number; eventCount: number }) => ReactNode);
}>;

/** Renders nothing on days where every event fits, so the recipe can place it unconditionally. */
export function MonthDayMore({ as = 'button', day, children, ...props }: MonthDayMoreProps) {
    const { labels, locale } = useCalendarContext('MonthDayMore');
    const { hiddenCount, eventCount } = day;

    if (!hiddenCount) return null;

    return (
        <Primitive
            type={as === 'button' ? 'button' : undefined}
            aria-label={labels.showMore({ date: day.date, eventCount, locale })}
            {...props}
            as={as}
            data-calendar-control=""
        >
            {typeof children === 'function'
                ? children({ hiddenCount, eventCount })
                : (children ?? labels.moreCount({ hiddenCount }))}
        </Primitive>
    );
}
