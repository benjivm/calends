import {
    createContext,
    use,
    useMemo,
    type FocusEvent,
    type HTMLAttributes,
    type KeyboardEvent,
    type PointerEvent,
} from 'react';
import type { CalendarEvent, ResourceId } from '@calends/core';
import type { KeyboardAxes } from '@calends/dom';
import { useCalendarContext, useCalendarState, useCalendarStore } from './context.js';
import { composeHandlers } from './Primitive.js';
import { dataFlag } from './style.js';

interface EventPrimitiveContextValue {
    event: CalendarEvent;
}

/** The event an event primitive draws, for the parts inside it, like `EventResizeHandle`. */
export const EventPrimitiveContext = createContext<EventPrimitiveContextValue | null>(null);

/** The event of the nearest event primitive (`EventBar`, `TimeEvent`, …). */
export function useEventPrimitive(component = 'useEventPrimitive'): EventPrimitiveContextValue {
    const context = use(EventPrimitiveContext);

    if (!context) throw new Error(`<${component}> must be used inside an event primitive.`);

    return context;
}

/**
 * Past, highlighted, editable, and dragging state shared by every way of drawing an event, plus
 * its pointer and key handlers. Highlighting goes through the store, so every piece of one event
 * (each week's bar, each day of an overnight event) lights up together, and nothing else re-renders.
 */
export function useEventState(
    component: string,
    event: CalendarEvent,
    interaction: { axes: KeyboardAxes; resourceId?: ResourceId | null },
) {
    const calendar = useCalendarContext(component);
    const store = useCalendarStore(component);
    const { id } = event;
    const isHighlighted = useCalendarState((state) => state.highlightedEventId === id);
    const isDragging = useCalendarState((state) => calendar.isDragging(event, state));
    const isEditable = calendar.canEdit(event);
    const isPast = event.allDay
        ? Temporal.PlainDate.compare(event.endDate, calendar.today) < 0
        : Temporal.ZonedDateTime.compare(event.end as Temporal.ZonedDateTime, calendar.now) < 0;
    const context = useMemo(() => ({ event }), [event]);

    function highlight() {
        calendar.setHighlightedEventId(id);
    }

    function unhighlight() {
        if (store.getState().highlightedEventId === id) calendar.setHighlightedEventId(null);
    }

    function onPointerDown(pointerEvent: PointerEvent<HTMLElement>) {
        const native = pointerEvent.nativeEvent;

        calendar.startPointerDrag(native, event, 'move');

        // Touch has no hover to end, and a drag replaces the element before its pointerleave.
        if (native.pointerType === 'touch') {
            const clear = (up: globalThis.PointerEvent) => {
                if (up.pointerId !== native.pointerId) return;

                window.removeEventListener('pointerup', clear);
                window.removeEventListener('pointercancel', clear);
                unhighlight();
            };

            window.addEventListener('pointerup', clear);
            window.addEventListener('pointercancel', clear);
        }
    }

    function onKeyDown(keyboardEvent: KeyboardEvent<HTMLElement>) {
        calendar.handleEventKeydown(
            keyboardEvent.nativeEvent,
            event,
            interaction.axes,
            interaction.resourceId,
        );
    }

    return {
        context,
        isHighlighted,
        isPast,
        isEditable,
        isDragging,
        highlight,
        unhighlight,
        onPointerDown,
        onKeyDown,
    };
}

type EventHandlerProps = Pick<
    HTMLAttributes<HTMLElement>,
    'onPointerEnter' | 'onPointerLeave' | 'onFocus' | 'onBlur' | 'onPointerDown' | 'onKeyDown'
>;

/**
 * The state attributes and handlers every event primitive renders. Spread after the app's props:
 * each handler runs the app's first, then ours unless it called `preventDefault()`.
 */
export function eventProps(state: ReturnType<typeof useEventState>, app: EventHandlerProps) {
    return {
        'data-past': dataFlag(state.isPast),
        'data-highlighted': dataFlag(state.isHighlighted),
        'data-editable': dataFlag(state.isEditable),
        'data-dragging': dataFlag(state.isDragging),
        onPointerEnter: composeHandlers<PointerEvent<HTMLElement>>(
            app.onPointerEnter,
            state.highlight,
        ),
        onPointerLeave: composeHandlers<PointerEvent<HTMLElement>>(
            app.onPointerLeave,
            state.unhighlight,
        ),
        // React's focus events bubble, so these are Vue's focusin and focusout.
        onFocus: composeHandlers<FocusEvent<HTMLElement>>(app.onFocus, state.highlight),
        onBlur: composeHandlers<FocusEvent<HTMLElement>>(app.onBlur, state.unhighlight),
        onPointerDown: composeHandlers(app.onPointerDown, state.onPointerDown),
        onKeyDown: composeHandlers(app.onKeyDown, state.onKeyDown),
    };
}
