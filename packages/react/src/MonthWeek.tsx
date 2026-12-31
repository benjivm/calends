import type { ReactNode } from 'react';
import type { MonthDay as MonthDayData, MonthWeek as MonthWeekData } from '@calends/core';
import { Primitive, type PrimitiveElementProps } from './Primitive.js';
import { cssVars, dataFlag } from './style.js';

export type MonthWeekProps = PrimitiveElementProps<{
    week: MonthWeekData;
    children?: ReactNode | ((props: { week: MonthWeekData; days: MonthDayData[] }) => ReactNode);
}>;

export function MonthWeek({ week, children, style, ...props }: MonthWeekProps) {
    return (
        <Primitive
            role="row"
            {...props}
            style={{
                ...style,
                ...cssVars({
                    '--week-lanes': week.visibleLaneCount + (week.hasOverflow ? 1 : 0),
                    '--week-visible-lanes': week.visibleLaneCount,
                }),
            }}
            data-overflow={dataFlag(week.hasOverflow)}
        >
            {typeof children === 'function' ? children({ week, days: week.days }) : children}
        </Primitive>
    );
}
