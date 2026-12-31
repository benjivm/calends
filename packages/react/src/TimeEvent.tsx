import { memo, type ReactNode } from 'react';
import type { CalendarEvent, TimedEventLayout } from '@calends/core';
import { percent, type KeyboardAxes } from '@calends/dom';
import { useCalendarContext } from './context.js';
import { Primitive, type PrimitiveElementProps } from './Primitive.js';
import { cssVars, dataFlag } from './style.js';
import { EventPrimitiveContext, eventProps, useEventState } from './useEventState.js';

export type TimeEventProps = PrimitiveElementProps<{
    layout: TimedEventLayout;
    children?:
        ReactNode | ((props: { event: CalendarEvent; layout: TimedEventLayout }) => ReactNode);
}>;

const TIME_AXES: KeyboardAxes = { horizontal: 'day', vertical: 'minutes' };

/**
 * Exposes its placement as CSS variables: `--event-offset` and `--event-length` as percentages
 * of the window for `top` and `height`, the same in minutes, and its column.
 */
export const TimeEvent = memo(function TimeEvent({
    layout,
    children,
    style,
    ...props
}: TimeEventProps) {
    const { timeGrid } = useCalendarContext('TimeEvent');
    const { event } = layout;
    const state = useEventState('TimeEvent', event, { axes: TIME_AXES });

    return (
        <EventPrimitiveContext value={state.context}>
            <Primitive
                {...props}
                style={{
                    ...style,
                    ...cssVars({
                        '--event-start': layout.startMinutes,
                        '--event-end': layout.endMinutes,
                        '--event-offset': percent(layout.startMinutes, timeGrid.windowMinutes),
                        '--event-length': percent(
                            layout.endMinutes - layout.startMinutes,
                            timeGrid.windowMinutes,
                        ),
                        '--event-column': layout.column,
                        '--event-columns': layout.columnCount,
                    }),
                }}
                data-event-id={event.id}
                data-starts-before={dataFlag(layout.startsBefore)}
                data-ends-after={dataFlag(layout.endsAfter)}
                {...eventProps(state, props)}
            >
                {typeof children === 'function' ? children({ event, layout }) : children}
            </Primitive>
        </EventPrimitiveContext>
    );
});
