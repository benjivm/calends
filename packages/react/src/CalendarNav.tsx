import type { MouseEvent } from 'react';
import { isSamePeriod } from '@calends/core';
import { useCalendarContext } from './context.js';
import { composeHandlers, Primitive, type PrimitiveElementProps } from './Primitive.js';
import { dataFlag } from './style.js';

export type CalendarNavProps = PrimitiveElementProps<{ action: 'prev' | 'next' | 'today' }>;

export function CalendarNav({ as = 'button', action, onClick, ...props }: CalendarNavProps) {
    const calendar = useCalendarContext('CalendarNav');
    const showsToday =
        action === 'today' &&
        isSamePeriod(calendar.date, calendar.today, calendar.view, calendar.weekStartsOn);

    function run() {
        if (action === 'prev') {
            calendar.prev();
        } else if (action === 'next') {
            calendar.next();
        } else {
            calendar.goToToday();
        }
    }

    return (
        <Primitive
            type={as === 'button' ? 'button' : undefined}
            {...props}
            as={as}
            data-action={action}
            data-current={dataFlag(showsToday)}
            onClick={composeHandlers<MouseEvent<HTMLElement>>(onClick, run)}
        />
    );
}
