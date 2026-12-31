import {
    memo,
    type FocusEvent,
    type KeyboardEvent,
    type PointerEvent,
    type ReactNode,
} from 'react';
import type { CalendarEvent, EventSegment, ResourceId } from '@calends/core';
import type { KeyboardAxes } from '@calends/dom';
import { composeHandlers, Primitive, type PrimitiveElementProps } from './Primitive.js';
import { cssVars, dataFlag } from './style.js';
import { EventPrimitiveContext, useEventState } from './useEventState.js';

export type EventBarProps = PrimitiveElementProps<{
    segment: EventSegment;
    /**
     * How arrow keys move it once picked up.
     * @defaultValue `{ horizontal: 'day', vertical: 'week' }`, as a month grid moves
     */
    keyboardAxes?: KeyboardAxes;
    /** The resource row it's drawn in, so moving it can change resource. */
    resourceId?: ResourceId | null;
    children?: ReactNode | ((props: { event: CalendarEvent; segment: EventSegment }) => ReactNode);
}>;

const MONTH_AXES: KeyboardAxes = { horizontal: 'day', vertical: 'week' };

/**
 * Exposes its placement as CSS variables (column, span, and lane) rather than inline geometry, so
 * the recipe decides how bars are drawn.
 */
export const EventBar = memo(function EventBar({
    segment,
    keyboardAxes = MONTH_AXES,
    resourceId,
    children,
    style,
    onPointerEnter,
    onPointerLeave,
    onFocus,
    onBlur,
    onPointerDown,
    onKeyDown,
    ...props
}: EventBarProps) {
    const { event } = segment;
    const state = useEventState('EventBar', event, { axes: keyboardAxes, resourceId });

    return (
        <EventPrimitiveContext value={state.context}>
            <Primitive
                {...props}
                style={{
                    ...style,
                    ...cssVars({
                        '--event-column': segment.column,
                        '--event-span': segment.span,
                        '--event-lane': segment.lane,
                    }),
                }}
                data-event-id={event.id}
                data-all-day={dataFlag(event.allDay)}
                data-continues-before={dataFlag(segment.continuesBefore)}
                data-continues-after={dataFlag(segment.continuesAfter)}
                data-past={dataFlag(state.isPast)}
                data-highlighted={dataFlag(state.isHighlighted)}
                data-editable={dataFlag(state.isEditable)}
                data-dragging={dataFlag(state.isDragging)}
                onPointerEnter={composeHandlers<PointerEvent<HTMLElement>>(
                    onPointerEnter,
                    state.highlight,
                )}
                onPointerLeave={composeHandlers<PointerEvent<HTMLElement>>(
                    onPointerLeave,
                    state.unhighlight,
                )}
                onFocus={composeHandlers<FocusEvent<HTMLElement>>(onFocus, state.highlight)}
                onBlur={composeHandlers<FocusEvent<HTMLElement>>(onBlur, state.unhighlight)}
                onPointerDown={composeHandlers(onPointerDown, state.onPointerDown)}
                onKeyDown={composeHandlers<KeyboardEvent<HTMLElement>>(onKeyDown, state.onKeyDown)}
            >
                {typeof children === 'function' ? children({ event, segment }) : children}
            </Primitive>
        </EventPrimitiveContext>
    );
});
