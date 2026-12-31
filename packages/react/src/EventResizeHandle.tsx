import type { MouseEvent, PointerEvent } from 'react';
import { useCalendarContext } from './context.js';
import { composeHandlers, Primitive, type PrimitiveElementProps } from './Primitive.js';
import { useEventPrimitive } from './useEventState.js';

export type EventResizeHandleProps = PrimitiveElementProps<{
    edge: 'start' | 'end';
}>;

/**
 * Drags one edge of the event it sits in. Renders nothing unless the event is editable; the
 * recipe positions it (`data-edge` says which).
 */
export function EventResizeHandle({
    edge,
    as = 'span',
    onPointerDown,
    onClick,
    ...props
}: EventResizeHandleProps) {
    const calendar = useCalendarContext('EventResizeHandle');
    const { event } = useEventPrimitive('EventResizeHandle');

    if (!calendar.canEdit(event)) return null;

    return (
        <Primitive
            aria-hidden="true"
            {...props}
            as={as}
            data-calendar-control=""
            data-edge={edge}
            onPointerDown={composeHandlers(
                onPointerDown,
                (pointerEvent: PointerEvent<HTMLElement>) => {
                    calendar.startPointerDrag(
                        pointerEvent.nativeEvent,
                        event,
                        edge === 'start' ? 'resize-start' : 'resize-end',
                    );
                    // The controller stops the native event, which doesn't stop React's own propagation
                    // to the event primitive's move handler.
                    pointerEvent.stopPropagation();
                },
            )}
            onClick={composeHandlers(onClick, (clickEvent: MouseEvent<HTMLElement>) => {
                clickEvent.preventDefault();
                clickEvent.stopPropagation();
            })}
        />
    );
}
