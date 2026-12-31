import type { ReactNode } from 'react';
import type { ResourceDay } from '@calends/core';
import { useCalendarContext } from './context.js';
import { Primitive, type PrimitiveElementProps } from './Primitive.js';
import { dataFlag } from './style.js';

export type ResourceDayHeaderProps = PrimitiveElementProps<{
    day: ResourceDay;
    /** Defaults to the short weekday and the day of the month, "Wed 14". */
    children?: ReactNode | ((props: { day: ResourceDay; weekday: string }) => ReactNode);
}>;

export function ResourceDayHeader({ day, children, ...props }: ResourceDayHeaderProps) {
    const { locale } = useCalendarContext('ResourceDayHeader');
    const weekday = day.date.toLocaleString(locale, { weekday: 'short' });

    return (
        <Primitive
            role="columnheader"
            aria-label={day.date.toLocaleString(locale, { dateStyle: 'full' })}
            {...props}
            data-today={dataFlag(day.isToday)}
            data-weekend={dataFlag(day.isWeekend)}
        >
            {typeof children === 'function'
                ? children({ day, weekday })
                : (children ?? `${weekday} ${String(day.date.day)}`)}
        </Primitive>
    );
}
