import { memo, useMemo, type ReactNode } from 'react';
import type { CalendarEvent, ResourceId, TimelineItem } from '@calends/core';
import { percent, type KeyboardAxes } from '@calends/dom';
import { useCalendarContext } from './context.js';
import { Primitive, type PrimitiveElementProps } from './Primitive.js';
import { cssVars, dataFlag } from './style.js';
import { EventPrimitiveContext, eventProps, useEventState } from './useEventState.js';

export type TimelineEventProps = PrimitiveElementProps<{
    item: TimelineItem;
    /** The row it's drawn in, so moving it can change resource. */
    resourceId?: ResourceId | null;
    children?: ReactNode | ((props: { event: CalendarEvent; item: TimelineItem }) => ReactNode);
}>;

/**
 * Exposes its placement as `--event-offset` and `--event-length` (percentages of the axis),
 * `--event-start` and `--event-end` (axis minutes), and `--event-lane`.
 */
export const TimelineEvent = memo(function TimelineEvent({
    item,
    resourceId,
    children,
    style,
    ...props
}: TimelineEventProps) {
    const { timeline } = useCalendarContext('TimelineEvent');
    const { event } = item;

    // Left and right move along the hours; up and down move between resource rows.
    const axes = useMemo<KeyboardAxes>(
        () => ({
            horizontal: 'minutes',
            vertical: 'resource',
            resourceOrder: timeline.rows.map((row) => row.resource?.id ?? null),
        }),
        [timeline],
    );
    const state = useEventState('TimelineEvent', event, { axes, resourceId });

    return (
        <EventPrimitiveContext value={state.context}>
            <Primitive
                {...props}
                style={{
                    ...style,
                    ...cssVars({
                        '--event-start': item.startOffset,
                        '--event-end': item.endOffset,
                        '--event-lane': item.lane,
                        '--event-offset': percent(item.startOffset, timeline.axisMinutes),
                        '--event-length': percent(
                            item.endOffset - item.startOffset,
                            timeline.axisMinutes,
                        ),
                    }),
                }}
                data-event-id={event.id}
                data-all-day={dataFlag(event.allDay)}
                data-starts-before={dataFlag(item.startsBefore)}
                data-ends-after={dataFlag(item.endsAfter)}
                {...eventProps(state, props)}
            >
                {typeof children === 'function' ? children({ event, item }) : children}
            </Primitive>
        </EventPrimitiveContext>
    );
});
