import { memo, type ReactNode } from 'react';
import type { CalendarEvent, GanttRow } from '@calends/core';
import { percent, type KeyboardAxes } from '@calends/dom';
import { useCalendarContext } from './context.js';
import { Primitive, type PrimitiveElementProps } from './Primitive.js';
import { cssVars, dataFlag } from './style.js';
import { EventPrimitiveContext, eventProps, useEventState } from './useEventState.js';

export type GanttBarProps = PrimitiveElementProps<{
    row: GanttRow;
    children?: ReactNode | ((props: { event: CalendarEvent; row: GanttRow }) => ReactNode);
}>;

const GANTT_AXES: KeyboardAxes = { horizontal: 'day', vertical: 'none', pages: false };

/**
 * Exposes its placement as `--bar-offset` and `--bar-length` (percentages of the axis), and
 * `--bar-start` and `--bar-end` in days from its start.
 */
export const GanttBar = memo(function GanttBar({ row, children, style, ...props }: GanttBarProps) {
    const { gantt } = useCalendarContext('GanttBar');
    const { event } = row;
    const state = useEventState('GanttBar', event, { axes: GANTT_AXES });

    return (
        <EventPrimitiveContext value={state.context}>
            <Primitive
                {...props}
                style={{
                    ...style,
                    ...cssVars({
                        '--bar-start': row.startOffset,
                        '--bar-end': row.endOffset,
                        '--bar-offset': percent(row.startOffset, gantt.axisDays),
                        '--bar-length': percent(row.endOffset - row.startOffset, gantt.axisDays),
                    }),
                }}
                data-event-id={event.id}
                data-continues-before={dataFlag(row.continuesBefore)}
                data-continues-after={dataFlag(row.continuesAfter)}
                {...eventProps(state, props)}
            >
                {typeof children === 'function' ? children({ event, row }) : children}
            </Primitive>
        </EventPrimitiveContext>
    );
});
