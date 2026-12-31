import type { ReactNode } from 'react';
import { isWeekend } from '@calends/core';
import { useCalendarContext } from './context.js';
import { Primitive, type PrimitiveElementProps } from './Primitive.js';
import { dataFlag } from './style.js';

export type MonthWeekdayProps = PrimitiveElementProps<{
    date: Temporal.PlainDate;
    /** Defaults to the short weekday name. */
    children?: ReactNode | ((props: { label: string; longLabel: string }) => ReactNode);
}>;

export function MonthWeekday({ date, children, ...props }: MonthWeekdayProps) {
    const { locale } = useCalendarContext('MonthWeekday');
    const label = date.toLocaleString(locale, { weekday: 'short' });
    const longLabel = date.toLocaleString(locale, { weekday: 'long' });

    return (
        <Primitive
            role="columnheader"
            aria-label={longLabel}
            {...props}
            data-weekend={dataFlag(isWeekend(date))}
        >
            {typeof children === 'function' ? children({ label, longLabel }) : (children ?? label)}
        </Primitive>
    );
}
