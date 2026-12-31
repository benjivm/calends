import { createContext, use, useMemo, type KeyboardEvent, type PointerEvent } from 'react';
import type { CalendarEvent, ResourceId } from '@calends/core';
import type { KeyboardAxes } from '@calends/dom';
import { useCalendarContext, useCalendarState, useCalendarStore } from './context.js';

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
