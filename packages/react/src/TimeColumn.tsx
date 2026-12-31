import type { FocusEvent, ReactNode } from 'react';
import type { TimedEventLayout, TimeGridDay } from '@calends/core';
import { useCalendarContext, useCalendarState } from './context.js';
import { composeHandlers, Primitive, type PrimitiveElementProps } from './Primitive.js';
import { dataFlag } from './style.js';

export type TimeColumnProps = PrimitiveElementProps<{
    day: TimeGridDay;
    children?: ReactNode | ((props: { day: TimeGridDay; events: TimedEventLayout[] }) => ReactNode);
}>;

export function TimeColumn({ day, children, onFocus, ...props }: TimeColumnProps) {
    const calendar = useCalendarContext('TimeColumn');
    const isFocused = useCalendarState((state) => state.focusedDate.equals(day.date));

    return (
        <Primitive
            role="group"
            tabIndex={isFocused ? 0 : -1}
            aria-label={calendar.labels.day({
                date: day.date,
                eventCount: day.events.length,
                locale: calendar.locale,
            })}
            aria-current={day.isToday ? 'date' : undefined}
            {...props}
            data-date={day.date.toString()}
            data-today={dataFlag(day.isToday)}
            data-weekend={dataFlag(day.isWeekend)}
            data-focused={dataFlag(isFocused)}
            data-drop="time"
            onFocus={composeHandlers(onFocus, (event: FocusEvent<HTMLElement>) => {
                // React's focus events bubble, so ignore focus landing on an event inside the column.
                if (event.target === event.currentTarget) calendar.setFocusedDate(day.date);
            })}
        >
            {typeof children === 'function' ? children({ day, events: day.events }) : children}
        </Primitive>
    );
}
