import type { FocusEvent, ReactNode } from 'react';
import type { EventSegment, MonthDay as MonthDayData } from '@calends/core';
import { useCalendarContext, useCalendarState } from './context.js';
import { composeHandlers, Primitive, type PrimitiveElementProps } from './Primitive.js';
import { dataFlag } from './style.js';

export interface MonthDayRenderProps {
    day: MonthDayData;
    segments: EventSegment[];
    coveringSegments: EventSegment[];
    hiddenCount: number;
}

export type MonthDayProps = PrimitiveElementProps<{
    day: MonthDayData;
    children?: ReactNode | ((props: MonthDayRenderProps) => ReactNode);
}>;

export function MonthDay({ day, children, onFocus, ...props }: MonthDayProps) {
    const calendar = useCalendarContext('MonthDay');
    const isFocused = useCalendarState((state) => state.focusedDate.equals(day.date));
    const isSelected = useCalendarState((state) => {
        const range = calendar.selectedRange(state);

        return (
            range?.kind === 'day' &&
            Temporal.PlainDate.compare(day.date, range.startDate) >= 0 &&
            Temporal.PlainDate.compare(day.date, range.endDate) <= 0
        );
    });

    return (
        <Primitive
            role="gridcell"
            tabIndex={isFocused ? 0 : -1}
            aria-label={calendar.labels.day({
                date: day.date,
                eventCount: day.eventCount,
                locale: calendar.locale,
            })}
            aria-current={day.isToday ? 'date' : undefined}
            {...props}
            data-date={day.date.toString()}
            data-today={dataFlag(day.isToday)}
            data-outside={dataFlag(day.isOutside)}
            data-weekend={dataFlag(day.isWeekend)}
            data-focused={dataFlag(isFocused)}
            data-overflow={dataFlag(day.hiddenCount > 0)}
            data-selected={dataFlag(isSelected)}
            data-drop="day"
            onFocus={composeHandlers(onFocus, (event: FocusEvent<HTMLElement>) => {
                // React's focus events bubble, so ignore focus landing on an event inside the cell.
                if (event.target === event.currentTarget) calendar.setFocusedDate(day.date);
            })}
        >
            {typeof children === 'function'
                ? children({
                      day,
                      segments: day.segments,
                      coveringSegments: day.coveringSegments,
                      hiddenCount: day.hiddenCount,
                  })
                : children}
        </Primitive>
    );
}
