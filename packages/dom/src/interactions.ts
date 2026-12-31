import {
    daysBetween,
    moveEvent,
    orderedRange,
    resizeEvent,
    snapMinutes,
    wallMinutes,
    withTimes,
    type CalendarEvent,
    type CalendarEventInput,
    type CalendarLabels,
    type CalendarResource,
    type EventDelta,
    type EventTimes,
    type ResourceId,
} from '@calends/core';
import { focusTarget } from './focus.js';

/** What sits under the pointer: a day cell, a point in a day's hours, or a point on a timeline. */
export interface DropTarget {
    kind: 'day' | 'time' | 'axis' | 'dayaxis';
    date: Temporal.PlainDate;
    /** Wall-clock minutes from midnight, for `time` and `axis` targets. */
    minutes: number | null;
    /** Present only on targets inside a resource row; null for the unassigned row. */
    resourceId?: ResourceId | null;
}

export interface EventDropDetail<T extends CalendarEventInput = CalendarEventInput> {
    event: T;
    start: Temporal.PlainDate | Temporal.ZonedDateTime;
    end: Temporal.PlainDate | Temporal.ZonedDateTime;
    previousStart: Temporal.PlainDate | Temporal.ZonedDateTime;
    previousEnd: Temporal.PlainDate | Temporal.ZonedDateTime;
    allDay: boolean;
    /** Set only when the event moved to another resource row (null for unassigned). */
    resourceId?: ResourceId | null;
    previousResourceId?: ResourceId | null;
}

export interface RangeSelectDetail {
    start: Temporal.PlainDate | Temporal.ZonedDateTime;
    /** Inclusive last day for all-day ranges, exclusive end time for timed ones. */
    end: Temporal.PlainDate | Temporal.ZonedDateTime;
    allDay: boolean;
    resourceId?: ResourceId | null;
}

/** How arrow keys move a picked-up event in each layout. */
export interface KeyboardAxes {
    horizontal: 'day' | 'minutes';
    vertical: 'week' | 'minutes' | 'resource' | 'none';
    /** Resource ids in row order, for `vertical: 'resource'`. */
    resourceOrder?: readonly (ResourceId | null)[];
    /**
     * Pages the view along with an event moved out of the period (default true). Off for the Gantt,
     * whose axis fits its tasks instead.
     */
    pages?: boolean;
}

/** Options are getters, so each binding can hand over its own reactive values. */
export interface InteractionOptions<T extends CalendarEventInput> {
    events: () => readonly CalendarEvent<T>[];
    resources?: () => readonly CalendarResource[] | undefined;
    getResourceIds?: (event: T) => readonly ResourceId[] | null | undefined;
    timeZone: () => string;
    locale: () => string | undefined;
    labels: () => CalendarLabels;
    rangeStart: () => Temporal.PlainDate;
    rangeEnd: () => Temporal.PlainDate;
    slotMinMinutes?: () => number | undefined;
    slotMaxMinutes?: () => number | undefined;
    editable?: () => boolean | undefined;
    selectable?: () => boolean | undefined;
    snapMinutes?: () => number | undefined;
    canEdit?: (event: T) => boolean;
    onEventDrop?: (detail: EventDropDetail<T>) => void;
    onEventResize?: (detail: EventDropDetail<T>) => void;
    onRangeSelect?: (detail: RangeSelectDetail) => void;
    /** Called when a held event moves out of the period, so the view can page to it. */
    onLeaveRange?: (date: Temporal.PlainDate) => void;
    /** Limits drop targets and refocusing to this element, so calendars on one page stay apart. */
    root?: () => HTMLElement | null | undefined;
    /**
     * Resolves once the binding has rendered the latest state: Vue's `nextTick`, or a React layout
     * effect. Refocusing waits for it, since a keyboard move re-renders the event elsewhere.
     */
    afterRender: () => Promise<void>;
}

type DragKind = 'move' | 'resize-start' | 'resize-end';

export interface DragState<T extends CalendarEventInput> {
    kind: DragKind;
    event: CalendarEvent<T>;
    origin: DropTarget;
    started: boolean;
    keyboard: boolean;
    pointer: { x: number; y: number };
    preview: EventTimes;
    resourceId: ResourceId | null | undefined;
    /** Keyboard only: accumulated movement, and a separate end-edge resize from Shift. */
    moveDelta: EventDelta;
    endDelta: EventDelta;
    axes?: KeyboardAxes;
}

export interface InteractionState<T extends CalendarEventInput> {
    drag: DragState<T> | null;
    selection: { anchor: DropTarget; current: DropTarget } | null;
    /** The live region's text during a keyboard move. */
    announcement: string;
}

interface RangeDetail {
    resourceId: ResourceId | null | undefined;
    startDate: Temporal.PlainDate;
    endDate: Temporal.PlainDate;
    detail: RangeSelectDetail;
}

/**
 * The selection in a form the layouts can draw: whole days for cells, a minute range on the
 * anchor's day for time columns, and axis minutes for timelines.
 */
export type SelectedRange =
    | (RangeDetail & { kind: 'day' | 'dayaxis' })
    | (RangeDetail & { kind: 'time' | 'axis'; startMinutes: number; endMinutes: number });

const DRAG_THRESHOLD = 4;

const DAY_MINUTES = 24 * 60;

const LONG_PRESS_MS = 500;

/** How far a finger can wander during a long press before it counts as a scroll. */
const LONG_PRESS_SLOP = 10;

/** How close to a scroll container's edge a drag starts scrolling it, and how fast, per frame. */
const SCROLL_EDGE = 40;
const SCROLL_SPEED = 16;

/** A press on any of these inside a day is meant for it, not the start of a range selection. */
const NOT_SELECTION =
    '[data-event-id], [data-calendar-control], a[href], button, input, select, textarea';

/** The element's scrollable ancestors, nearest first, ending with the page. */
function scrollContainers(element: Element | null): Element[] {
    const page = document.scrollingElement ?? document.documentElement;
    const containers: Element[] = [];

    for (let node = element?.parentElement; node && node !== page; node = node.parentElement) {
        const { overflowX, overflowY } = getComputedStyle(node);

        if (/auto|scroll|overlay/.test(overflowX + overflowY)) {
            containers.push(node);
        }
    }

    return [...containers, page];
}

/** Scroll speed toward `start` (negative) or `end` near either edge, full speed past it. */
function edgeSpeed(position: number, start: number, end: number): number {
    const edge = Math.min(SCROLL_EDGE, (end - start) / 4);

    if (position < start + edge)
        return -SCROLL_SPEED * Math.min((start + edge - position) / edge, 1);
    if (position > end - edge) return SCROLL_SPEED * Math.min((position - end + edge) / edge, 1);

    return 0;
}

/**
 * Scrolls each container the point is near the edge of, along the axes it's inside on the
 * other side of. Returns whether anything moved.
 */
function scrollTowards(containers: Element[], x: number, y: number): boolean {
    const page = document.scrollingElement ?? document.documentElement;
    let scrolled = false;

    for (const container of containers) {
        const rect =
            container === page
                ? { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight }
                : container.getBoundingClientRect();
        const dx = y >= rect.top && y <= rect.bottom ? edgeSpeed(x, rect.left, rect.right) : 0;
        const dy = x >= rect.left && x <= rect.right ? edgeSpeed(y, rect.top, rect.bottom) : 0;
        const left = clamp(
            container.scrollLeft + dx,
            container.scrollWidth - container.clientWidth,
        );
        const top = clamp(
            container.scrollTop + dy,
            container.scrollHeight - container.clientHeight,
        );

        if (left !== container.scrollLeft || top !== container.scrollTop) {
            container.scrollLeft = left;
            container.scrollTop = top;
            scrolled = true;
        }
    }

    return scrolled;
}

const clamp = (value: number, max: number) => Math.round(Math.min(Math.max(value, 0), max));

interface PointerGesture {
    /** The press counts: at once for a mouse or pen, after a long press for touch. */
    begin: () => void;
    move: (x: number, y: number) => void;
    end: (cancelled: boolean) => void;
}

/**
 * Pointer drag, resize, range select, and keyboard moves for one calendar, reading the data
 * attributes the primitives render. State lives in a small store: read it with `getState()` and
 * `subscribe`, and pass it to the derived helpers so a binding's own reactivity tracks it.
 */
export function createInteractions<T extends CalendarEventInput>(options: InteractionOptions<T>) {
    let store: InteractionState<T> = { drag: null, selection: null, announcement: '' };
    const listeners = new Set<() => void>();

    function setState(patch: Partial<InteractionState<T>>) {
        store = { ...store, ...patch };
        listeners.forEach((listener) => {
            listener();
        });
    }

    const getState = () => store;

    function subscribe(listener: () => void): () => void {
        listeners.add(listener);

        return () => listeners.delete(listener);
    }

    const editable = () => options.editable?.() ?? false;
    const selectable = () => options.selectable?.() ?? false;
    const snap = () => options.snapMinutes?.() ?? 15;
    const slotMin = () => options.slotMinMinutes?.() ?? 0;
    const slotMax = () => options.slotMaxMinutes?.() ?? 24 * 60;

    function canEdit(event: CalendarEvent<T>): boolean {
        return editable() && (options.canEdit?.(event.source) ?? true);
    }

    function resourceFromAttribute(value: string | undefined): ResourceId | null | undefined {
        if (value === undefined) return undefined;
        if (value === '') return null;

        const match = (options.resources?.() ?? []).find(
            (resource) => String(resource.id) === value,
        );

        return match ? match.id : value;
    }

    /** Finds the drop target under a point, from the data attributes the primitives render. */
    function resolveTarget(x: number, y: number): DropTarget | null {
        const root = options.root?.();

        for (const element of document.elementsFromPoint(x, y)) {
            // A bar's DOM parent is its start-day cell, not the day under the pointer, so look past events.
            if ((element as HTMLElement).closest('[data-event-id]')) continue;

            const host = (element as HTMLElement).closest<HTMLElement>('[data-drop]');

            if (!host || (root && !root.contains(host))) continue;

            const kind = host.dataset.drop as DropTarget['kind'];
            const resourceId = resourceFromAttribute(host.dataset.resourceId);
            const rect = host.getBoundingClientRect();
            const window = slotMax() - slotMin();

            // A Gantt track: days across, its first day and length on the element itself.
            if (kind === 'dayaxis') {
                const axisDays = Number(host.dataset.axisDays);
                const along = Math.min(Math.max((x - rect.left) / rect.width, 0), 0.9999);

                return {
                    kind,
                    date: Temporal.PlainDate.from(host.dataset.axisStart!).add({
                        days: Math.floor(along * axisDays),
                    }),
                    minutes: null,
                    resourceId,
                };
            }

            if (kind === 'axis') {
                const axisMinutes = Number(host.dataset.axisMinutes);
                const along =
                    Math.min(Math.max((x - rect.left) / rect.width, 0), 0.9999) * axisMinutes;
                const dayIndex = Math.floor(along / window);

                return {
                    kind,
                    date: options.rangeStart().add({ days: dayIndex }),
                    minutes: slotMin() + (along - dayIndex * window),
                    resourceId,
                };
            }

            const date = Temporal.PlainDate.from(host.dataset.date!);

            if (kind === 'time') {
                const fraction = Math.min(Math.max((y - rect.top) / rect.height, 0), 1);

                return { kind, date, minutes: slotMin() + fraction * window, resourceId };
            }

            return { kind, date, minutes: null, resourceId };
        }

        return null;
    }

    function deltaBetween(origin: DropTarget, target: DropTarget): EventDelta {
        const days = daysBetween(origin.date, target.date);
        const minutes =
            origin.minutes !== null && target.minutes !== null
                ? snapMinutes(target.minutes - origin.minutes, snap())
                : 0;

        return { days, minutes };
    }

    function applyDrag(state: DragState<T>, target: DropTarget) {
        const delta = deltaBetween(state.origin, target);
        const preview =
            state.kind === 'move'
                ? moveEvent(state.event, delta)
                : resizeEvent(
                      state.event,
                      state.kind === 'resize-start' ? 'start' : 'end',
                      delta,
                      snap(),
                  );
        const resourceId =
            state.kind === 'move' &&
            target.resourceId !== undefined &&
            state.origin.resourceId !== undefined
                ? target.resourceId
                : state.origin.resourceId;

        setState({ drag: { ...state, started: true, preview, resourceId } });
    }

    /** The events with the dragged one at its preview position, for every layout to render. */
    /**
     * `events` defaults to the option's; a binding that renders before its getters catch up (React)
     * passes the ones it's rendering.
     */
    function displayEvents(
        current = store,
        events: readonly CalendarEvent<T>[] = options.events(),
    ): readonly CalendarEvent<T>[] {
        const held = current.drag;

        if (!held?.started) return events;

        return events.map((event) =>
            event.id === held.event.id ? withTimes(event, held.preview) : event,
        );
    }

    /** Resource ids with the dragged event moved to its preview row. */
    function displayResourceIds(
        event: T,
        current = store,
        getResourceIds = options.getResourceIds,
    ): readonly ResourceId[] | null | undefined {
        const ids = getResourceIds?.(event);
        const state = current.drag;

        if (
            !state?.started ||
            state.event.source !== event ||
            state.resourceId === state.origin.resourceId
        ) {
            return ids;
        }

        const others = (ids ?? []).filter((id) => id !== state.origin.resourceId);

        return state.resourceId === null || state.resourceId === undefined
            ? others
            : [...new Set([...others, state.resourceId])];
    }

    function isDragging(event: CalendarEvent<T>, current = store): boolean {
        return Boolean(current.drag?.started && current.drag.event.id === event.id);
    }

    function changed(state: DragState<T>): boolean {
        return (
            !state.preview.start.equals(state.event.start as never) ||
            !state.preview.end.equals(state.event.end as never) ||
            state.resourceId !== state.origin.resourceId
        );
    }

    function commit(state: DragState<T>) {
        if (!changed(state)) return;

        const detail: EventDropDetail<T> = {
            event: state.event.source,
            start: state.preview.start,
            end: state.preview.end,
            previousStart: state.event.start,
            previousEnd: state.event.end,
            allDay: state.event.allDay,
        };

        if (state.resourceId !== state.origin.resourceId) {
            detail.resourceId = state.resourceId;
            detail.previousResourceId = state.origin.resourceId;
        }

        if (state.kind === 'move') {
            options.onEventDrop?.(detail);
        } else {
            options.onEventResize?.(detail);
        }
    }

    /** Removes a click swallower still waiting, so a calendar that unmounts doesn't eat one. */
    let stopSwallowing: (() => void) | null = null;

    function swallowNextClick() {
        stopSwallowing?.();

        const swallow = (event: MouseEvent) => {
            event.preventDefault();
            event.stopPropagation();
            stop();
        };
        // If no click follows (the pointer left the element), don't eat a later one.
        const timer = setTimeout(() => {
            stop();
        }, 0);

        function stop() {
            window.removeEventListener('click', swallow, { capture: true });
            clearTimeout(timer);
            stopSwallowing = null;
        }

        window.addEventListener('click', swallow, { capture: true });
        stopSwallowing = stop;
    }

    /** Ends the pointer gesture under way, from a pending long press to a drag. */
    let releasePointer: (() => void) | null = null;

    /**
     * Follows one pointer until it lifts, is cancelled, or Escape is pressed, ignoring any other
     * (like a second finger). Touch begins only after a long press, since it can't tell a drag
     * from a scroll at pointerdown: a finger that moves first scrolls the page as usual. Until
     * it lifts, a held touch can't scroll, select text, open the context menu, or start a
     * native drag. Once the pointer moves, nearing a scroll container's edge scrolls it.
     */
    function trackPointer(pointerEvent: PointerEvent, gesture: PointerGesture) {
        const { pointerId, clientX, clientY } = pointerEvent;
        // Touch events stay with the element they started on, even once a drag re-renders it
        // out of the document, where they no longer reach the window.
        const origin = pointerEvent.target as Element;
        const containers = scrollContainers(origin);
        const blocked = ['contextmenu', 'selectstart', 'dragstart'] as const;
        let begun = false;
        let moved = false;
        let last = { x: clientX, y: clientY };
        let frame = 0;
        let timer: ReturnType<typeof setTimeout> | undefined;

        const blockScroll = (touch: Event) => begun && touch.cancelable && touch.preventDefault();
        const block = (event: Event) => event.preventDefault();

        const scroll = () => {
            frame = 0;

            if (!scrollTowards(containers, last.x, last.y)) return;

            // The content moved under a still pointer, so what it's over has changed.
            gesture.move(last.x, last.y);
            frame = requestAnimationFrame(scroll);
        };

        const onMove = (move: PointerEvent) => {
            if (move.pointerId !== pointerId) return;

            const distance = Math.hypot(move.clientX - clientX, move.clientY - clientY);

            last = { x: move.clientX, y: move.clientY };

            if (!begun) {
                if (distance > LONG_PRESS_SLOP) stop(true);

                return;
            }

            moved ||= distance >= DRAG_THRESHOLD;
            gesture.move(last.x, last.y);

            if (moved && !frame) {
                frame = requestAnimationFrame(scroll);
            }
        };

        const onUp = (up: PointerEvent) => up.pointerId === pointerId && stop(false);
        const onCancel = (cancel: PointerEvent) => cancel.pointerId === pointerId && stop(true);
        const onEscape = (key: KeyboardEvent) => key.key === 'Escape' && stop(true);

        function stop(cancelled: boolean) {
            clearTimeout(timer);
            cancelAnimationFrame(frame);
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            window.removeEventListener('pointercancel', onCancel);
            window.removeEventListener('keydown', onEscape);
            window.removeEventListener('touchmove', blockScroll);
            origin.removeEventListener('touchmove', blockScroll);
            blocked.forEach((type) => window.removeEventListener(type, block, true));
            releasePointer = null;

            if (begun) gesture.end(cancelled);
        }

        function begin() {
            begun = true;
            gesture.begin();
        }

        releasePointer = () => stop(true);
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onCancel);
        window.addEventListener('keydown', onEscape);

        if (pointerEvent.pointerType !== 'touch') {
            begin();

            return;
        }

        // Registered now, not when the press fires: a browser decides at touchstart whether
        // the touch's moves can be cancelled at all.
        window.addEventListener('touchmove', blockScroll, { passive: false });
        origin.addEventListener('touchmove', blockScroll, { passive: false });
        blocked.forEach((type) => window.addEventListener(type, block, true));
        timer = setTimeout(begin, LONG_PRESS_MS);
    }

    function startPointerDrag(pointerEvent: PointerEvent, event: CalendarEvent<T>, kind: DragKind) {
        if (pointerEvent.button !== 0 || !canEdit(event)) return;

        if (kind !== 'move') {
            pointerEvent.stopPropagation();
        }

        if (releasePointer || store.drag) return;

        const origin = resolveTarget(pointerEvent.clientX, pointerEvent.clientY);

        if (!origin) return;

        const touch = pointerEvent.pointerType === 'touch';

        // Stops the browser's own link drag and text selection, which would cancel the pointer.
        // Touch keeps its default, so a swipe that starts on an event still scrolls.
        if (!touch) {
            pointerEvent.preventDefault();
        }

        const pressed: DragState<T> = {
            kind,
            event,
            origin,
            started: false,
            keyboard: false,
            pointer: { x: pointerEvent.clientX, y: pointerEvent.clientY },
            preview: { start: event.start, end: event.end },
            resourceId: origin.resourceId,
            moveDelta: {},
            endDelta: {},
        };

        trackPointer(pointerEvent, {
            begin() {
                setState({ drag: pressed });

                // A long press has already told the drag apart from a tap, so lift it right away.
                if (touch) applyDrag(pressed, origin);
            },
            move(x, y) {
                const state = store.drag;

                if (!state) return;

                const distance = Math.hypot(x - state.pointer.x, y - state.pointer.y);

                if (!state.started && distance < DRAG_THRESHOLD) return;

                const target = resolveTarget(x, y);

                if (target) {
                    applyDrag(state, target);
                }
            },
            end(cancelled) {
                const state = store.drag;
                setState({ drag: null });

                if (state?.started) {
                    swallowNextClick();

                    if (!cancelled) commit(state);
                }
            },
        });
    }

    function startSelection(pointerEvent: PointerEvent) {
        const element = pointerEvent.target as HTMLElement | null;

        if (
            !selectable() ||
            pointerEvent.button !== 0 ||
            releasePointer ||
            store.drag ||
            element?.closest(NOT_SELECTION)
        ) {
            return;
        }

        const anchor = resolveTarget(pointerEvent.clientX, pointerEvent.clientY);

        if (!anchor) return;

        // Stops text selection while dragging, which also skips the click's focus, so focus by hand.
        if (pointerEvent.pointerType !== 'touch') {
            pointerEvent.preventDefault();
        }

        trackPointer(pointerEvent, {
            begin() {
                element?.closest<HTMLElement>('[role="gridcell"]')?.focus({ preventScroll: true });
                setState({ selection: { anchor, current: anchor } });
            },
            move(x, y) {
                const target = resolveTarget(x, y);

                if (target && target.kind === anchor.kind) {
                    setState({ selection: { anchor, current: target } });
                }
            },
            end(cancelled) {
                const range = selectedRange();
                setState({ selection: null });

                if (!cancelled && range) {
                    options.onRangeSelect?.(range.detail);
                }
            },
        });
    }

    const toZoned = (date: Temporal.PlainDate, minutes: number) =>
        date.toPlainDateTime({ hour: 0 }).add({ minutes }).toZonedDateTime(options.timeZone());

    function selectedRange(current = store): SelectedRange | null {
        const { selection } = current;

        if (!selection) return null;

        const { anchor } = selection;

        if (anchor.kind === 'day' || anchor.kind === 'dayaxis') {
            const [startDate, endDate] = orderedRange(anchor.date, selection.current.date);

            return {
                kind: anchor.kind,
                resourceId: anchor.resourceId,
                startDate,
                endDate,
                detail: {
                    start: startDate,
                    end: endDate,
                    allDay: true,
                    resourceId: anchor.resourceId,
                },
            };
        }

        const step = snap();
        const absolute = (target: DropTarget) =>
            daysBetween(options.rangeStart(), target.date) * 24 * 60 + target.minutes!;
        const sameDay = anchor.kind === 'time';
        const [low, high] = orderedRange(
            sameDay ? anchor.minutes! : absolute(anchor),
            sameDay ? selection.current.minutes! : absolute(selection.current),
        );
        const startAt = Math.floor(low / step) * step;
        const endAt = Math.max(Math.ceil(high / step) * step, startAt + step);

        const startDate = sameDay
            ? anchor.date
            : options.rangeStart().add({ days: Math.floor(startAt / 1440) });
        const startMinutes = sameDay ? startAt : startAt % 1440;
        const endDate = sameDay
            ? anchor.date
            : options.rangeStart().add({ days: Math.floor(endAt / 1440) });
        const endMinutes = sameDay ? endAt : endAt % 1440;

        return {
            kind: anchor.kind,
            resourceId: anchor.resourceId,
            startDate,
            endDate,
            startMinutes,
            endMinutes,
            detail: {
                start: toZoned(startDate, startMinutes),
                end: toZoned(endDate, endMinutes),
                allDay: false,
                resourceId: anchor.resourceId,
            },
        };
    }

    function describe({ start, end }: EventTimes): string {
        return options.labels().range({ start, end, locale: options.locale() });
    }

    function startDayOf(times: EventTimes): Temporal.PlainDate {
        return times.start instanceof Temporal.PlainDate ? times.start : times.start.toPlainDate();
    }

    async function refocus(event: CalendarEvent<T>) {
        await options.afterRender();

        focusTarget(
            (options.root?.() ?? document).querySelector(
                `[data-event-id="${CSS.escape(String(event.id))}"]`,
            ),
        )?.focus();
    }

    /**
     * A start stepped out of the visible hours jumps to the next day's first slot, or back to the
     * previous day's last one, so the event doesn't vanish into hours nothing draws.
     */
    function skipHiddenHours(
        event: CalendarEvent<T>,
        delta: EventDelta,
        sign: number,
        step: number,
    ): number {
        const origin = wallMinutes(event.start as Temporal.ZonedDateTime);
        const at = origin + (delta.days ?? 0) * DAY_MINUTES + (delta.minutes ?? 0);
        const day = Math.floor(at / DAY_MINUTES);
        const minutes = at - day * DAY_MINUTES;

        if (minutes >= slotMin() && minutes < slotMax()) {
            return delta.minutes ?? 0;
        }

        const target =
            sign > 0
                ? (minutes < slotMin() ? day : day + 1) * DAY_MINUTES + slotMin()
                : (minutes >= slotMax() ? day : day - 1) * DAY_MINUTES +
                  Math.max(slotMin(), slotMax() - step);

        return (delta.minutes ?? 0) + target - at;
    }

    function keyboardPreview(state: DragState<T>): DragState<T> {
        const moved = moveEvent(state.event, state.moveDelta);
        const preview =
            state.endDelta.days || state.endDelta.minutes
                ? resizeEvent(withTimes(state.event, moved), 'end', state.endDelta, snap())
                : moved;

        return { ...state, preview };
    }

    /** A move that also stretched is still a move: the drop's detail carries the new end. */
    function isPureStretch(state: DragState<T>): boolean {
        const { moveDelta, endDelta } = state;

        return (
            !moveDelta.days &&
            !moveDelta.minutes &&
            state.resourceId === state.origin.resourceId &&
            Boolean(endDelta.days || endDelta.minutes)
        );
    }

    let releaseKeyboard: (() => void) | null = null;

    function endKeyboardDrag() {
        releaseKeyboard?.();
        releaseKeyboard = null;
    }

    function cancelKeyboardDrag() {
        endKeyboardDrag();
        setState({ drag: null, announcement: options.labels().cancelled() });
    }

    /** Outside the calendar, except `body`, where focus briefly lands while the event re-renders. */
    function isOutside(target: EventTarget | null): boolean {
        const root = options.root?.();

        return (
            !!root && target instanceof Node && target !== document.body && !root.contains(target)
        );
    }

    function handleHeldKey(keyboardEvent: KeyboardEvent) {
        const state = store.drag;

        if (!state?.keyboard) {
            endKeyboardDrag();

            return;
        }

        if (isOutside(keyboardEvent.target)) return;

        const event = state.event;
        const axes = state.axes!;

        // Focus still moves on, so the window stops reading keys typed elsewhere.
        if (keyboardEvent.key === 'Tab') {
            cancelKeyboardDrag();

            return;
        }

        if (keyboardEvent.key === 'Escape') {
            keyboardEvent.preventDefault();
            keyboardEvent.stopPropagation();
            cancelKeyboardDrag();
            void refocus(event);

            return;
        }

        if (keyboardEvent.key === ' ' || keyboardEvent.key === 'Enter') {
            keyboardEvent.preventDefault();
            keyboardEvent.stopPropagation();
            setState({ drag: null });
            endKeyboardDrag();
            commit({ ...state, kind: isPureStretch(state) ? 'resize-end' : 'move' });
            setState({
                announcement: options.labels().dropped({ range: describe(state.preview) }),
            });
            void refocus(event);

            return;
        }

        const directions: Partial<Record<string, [number, 'horizontal' | 'vertical']>> = {
            ArrowLeft: [-1, 'horizontal'],
            ArrowRight: [1, 'horizontal'],
            ArrowUp: [-1, 'vertical'],
            ArrowDown: [1, 'vertical'],
        };
        const direction = directions[keyboardEvent.key];

        if (!direction) return;

        keyboardEvent.preventDefault();
        keyboardEvent.stopPropagation();

        const [sign, axis] = direction;
        const unit = axis === 'horizontal' ? axes.horizontal : axes.vertical;
        const resizing = keyboardEvent.shiftKey;
        const delta = { ...(resizing ? state.endDelta : state.moveDelta) };
        const step = event.allDay ? 0 : snap();
        let next: DragState<T> = state;

        if (unit === 'day') {
            delta.days = (delta.days ?? 0) + sign;
        } else if (unit === 'week') {
            delta.days = (delta.days ?? 0) + sign * 7;
        } else if (unit === 'minutes' && step) {
            delta.minutes = (delta.minutes ?? 0) + sign * step;

            if (!resizing) {
                delta.minutes = skipHiddenHours(event, delta, sign, step);
            }
        } else if (unit === 'resource' && axes.resourceOrder && !resizing) {
            const order = axes.resourceOrder;
            const index = order.indexOf(state.resourceId ?? null);

            next = {
                ...state,
                resourceId: order[Math.min(Math.max(index + sign, 0), order.length - 1)],
            };
        } else {
            return;
        }

        if (unit !== 'resource') {
            next = resizing ? { ...next, endDelta: delta } : { ...next, moveDelta: delta };
        }

        next = keyboardPreview(next);
        setState({ drag: next });
        setState({ announcement: options.labels().moved({ range: describe(next.preview) }) });

        const startDay = startDayOf(next.preview);

        if (
            axes.pages !== false &&
            (Temporal.PlainDate.compare(startDay, options.rangeStart()) < 0 ||
                Temporal.PlainDate.compare(startDay, options.rangeEnd()) > 0)
        ) {
            options.onLeaveRange?.(startDay);
        }

        void refocus(event);
    }

    /**
     * Space picks an event up; then arrows move it (Shift+arrows stretch its end), Space or
     * Enter drops it, and Escape or Tab puts it back, as does a press outside the calendar. While
     * it's held, keys are read on the window: each move re-renders the event in its new cell,
     * which briefly takes focus away.
     */
    function handleEventKeydown(
        keyboardEvent: KeyboardEvent,
        event: CalendarEvent<T>,
        axes: KeyboardAxes,
        resourceId?: ResourceId | null,
    ) {
        if (keyboardEvent.key !== ' ' || store.drag || !canEdit(event)) return;

        keyboardEvent.preventDefault();
        setState({
            drag: {
                kind: 'move',
                event,
                origin: { kind: 'day', date: event.startDate, minutes: null, resourceId },
                started: true,
                keyboard: true,
                pointer: { x: 0, y: 0 },
                preview: { start: event.start, end: event.end },
                resourceId,
                moveDelta: { days: 0, minutes: 0 },
                endDelta: { days: 0, minutes: 0 },
                axes,
            },
        });
        setState({ announcement: options.labels().pickedUp() });

        const cancelOnOutsidePress = (pointerEvent: PointerEvent) => {
            if (isOutside(pointerEvent.target)) cancelKeyboardDrag();
        };

        window.addEventListener('keydown', handleHeldKey, { capture: true });
        window.addEventListener('pointerdown', cancelOnOutsidePress, { capture: true });
        releaseKeyboard = () => {
            window.removeEventListener('keydown', handleHeldKey, { capture: true });
            window.removeEventListener('pointerdown', cancelOnOutsidePress, { capture: true });
        };
    }

    /** Ends any gesture or held key under way and drops the listeners. */
    function dispose() {
        releasePointer?.();
        stopSwallowing?.();
        endKeyboardDrag();
        listeners.clear();
    }

    return {
        getState,
        subscribe,
        dispose,
        selectedRange,
        displayEvents,
        displayResourceIds,
        canEdit,
        isDragging,
        startPointerDrag,
        startSelection,
        handleEventKeydown,
    };
}

export type Interactions<T extends CalendarEventInput> = ReturnType<typeof createInteractions<T>>;
