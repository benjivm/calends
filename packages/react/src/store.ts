import type { CalendarEventInput } from '@calends/core';
import type { Interactions, InteractionState } from '@calends/dom';

/** Focus and hover, which change too often to sit in context beside the layouts. */
export interface FocusState {
    /** The day holding the roving tab stop. */
    focusedDate: Temporal.PlainDate;
    /** Row index of the focused resource cell, alongside `focusedDate`. */
    focusedRow: number;
    /** The event under the pointer or focus, so every segment of it can highlight together. */
    highlightedEventId: string | number | null;
}

export type CalendarState<T extends CalendarEventInput = CalendarEventInput> = InteractionState<T> &
    FocusState;

export interface CalendarStore<T extends CalendarEventInput = CalendarEventInput> {
    /** The same object until something changes, as `useSyncExternalStore` needs. */
    getState: () => CalendarState<T>;
    subscribe: (listener: () => void) => () => void;
    setFocus: (patch: Partial<FocusState>) => void;
}

/** One store over the interaction controller's state and the focus state. */
export function createCalendarStore<T extends CalendarEventInput>(
    interactions: Interactions<T>,
    initial: FocusState,
): CalendarStore<T> {
    let focus = initial;
    let merged: CalendarState<T> | undefined;
    let mergedFrom: InteractionState<T> | undefined;
    const listeners = new Set<() => void>();

    function getState() {
        const current = interactions.getState();

        if (!merged || mergedFrom !== current) {
            merged = { ...current, ...focus };
            mergedFrom = current;
        }

        return merged;
    }

    function setFocus(patch: Partial<FocusState>) {
        const changed = (Object.keys(patch) as (keyof FocusState)[]).some(
            (key) => !Object.is(patch[key], focus[key]),
        );

        if (!changed) return;

        focus = { ...focus, ...patch };
        merged = undefined;
        listeners.forEach((listener) => {
            listener();
        });
    }

    function subscribe(listener: () => void) {
        listeners.add(listener);
        const unsubscribe = interactions.subscribe(listener);

        return () => {
            listeners.delete(listener);
            unsubscribe();
        };
    }

    return { getState, subscribe, setFocus };
}

/** A start and end on an axis, as the selection and now primitives place themselves. */
export interface Span {
    start: number;
    end: number;
}

export const sameSpan = (a: Span | null, b: Span | null) =>
    a === b || (!!a && !!b && a.start === b.start && a.end === b.end);
