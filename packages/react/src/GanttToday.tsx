import type { ReactNode } from 'react';
import { percent } from '@calends/dom';
import { useCalendarContext } from './context.js';
import { Primitive, type PrimitiveElementProps } from './Primitive.js';
import { cssVars } from './style.js';

export type GanttTodayProps = PrimitiveElementProps<{ children?: ReactNode }>;

/**
 * Renders only when today is on the axis; exposes `--today-offset` and `--today-length` (one
 * day) as percentages of the axis, and `--today` in days from its start.
 */
export function GanttToday({ style, ...props }: GanttTodayProps) {
    const { gantt } = useCalendarContext('GanttToday');

    if (gantt.todayOffset === null) return null;

    return (
        <Primitive
            aria-hidden="true"
            {...props}
            style={{
                ...style,
                ...cssVars({
                    '--today': gantt.todayOffset,
                    '--today-offset': percent(gantt.todayOffset, gantt.axisDays),
                    '--today-length': percent(1, gantt.axisDays),
                }),
            }}
        />
    );
}
