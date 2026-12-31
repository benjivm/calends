import {
    computed,
    nextTick,
    onScopeDispose,
    shallowRef,
    toValue,
    type ComputedRef,
    type MaybeRefOrGetter,
} from 'vue';
import type {
    CalendarEvent,
    CalendarEventInput,
    CalendarLabels,
    CalendarResource,
    ResourceId,
} from '@calends/core';
import { createInteractions, type EventDropDetail, type RangeSelectDetail } from '@calends/dom';

export type {
    DragState,
    DropTarget,
    EventDropDetail,
    KeyboardAxes,
    RangeSelectDetail,
    SelectedRange,
} from '@calends/dom';

export interface InteractionOptions<T extends CalendarEventInput> {
    events: ComputedRef<CalendarEvent<T>[]>;
    resources: MaybeRefOrGetter<readonly CalendarResource[] | undefined>;
    getResourceIds?: (event: T) => readonly ResourceId[] | null | undefined;
    timeZone: ComputedRef<string>;
    locale: ComputedRef<string | undefined>;
    labels: ComputedRef<CalendarLabels>;
    rangeStart: ComputedRef<Temporal.PlainDate>;
    rangeEnd: ComputedRef<Temporal.PlainDate>;
    slotMinMinutes: MaybeRefOrGetter<number | undefined>;
    slotMaxMinutes: MaybeRefOrGetter<number | undefined>;
    editable?: MaybeRefOrGetter<boolean | undefined>;
    selectable?: MaybeRefOrGetter<boolean | undefined>;
    snapMinutes?: MaybeRefOrGetter<number | undefined>;
    canEdit?: (event: T) => boolean;
    onEventDrop?: (detail: EventDropDetail<T>) => void;
    onEventResize?: (detail: EventDropDetail<T>) => void;
    onRangeSelect?: (detail: RangeSelectDetail) => void;
    /** Called when a held event moves out of the period, so the view can page to it. */
    onLeaveRange?: (date: Temporal.PlainDate) => void;
    /** Limits drop targets and refocusing to this element, so calendars on one page stay apart. */
    root?: MaybeRefOrGetter<HTMLElement | null | undefined>;
}

/**
 * `@calends/dom`'s interaction controller, with its store in a ref. The derived values read
 * `state.value` first, so Vue tracks the store as well as the options' own refs.
 */
export function useInteractions<T extends CalendarEventInput>(options: InteractionOptions<T>) {
    const controller = createInteractions<T>({
        events: () => options.events.value,
        resources: () => toValue(options.resources),
        getResourceIds: options.getResourceIds,
        timeZone: () => options.timeZone.value,
        locale: () => options.locale.value,
        labels: () => options.labels.value,
        rangeStart: () => options.rangeStart.value,
        rangeEnd: () => options.rangeEnd.value,
        slotMinMinutes: () => toValue(options.slotMinMinutes),
        slotMaxMinutes: () => toValue(options.slotMaxMinutes),
        editable: () => toValue(options.editable),
        selectable: () => toValue(options.selectable),
        snapMinutes: () => toValue(options.snapMinutes),
        canEdit: options.canEdit,
        onEventDrop: options.onEventDrop,
        onEventResize: options.onEventResize,
        onRangeSelect: options.onRangeSelect,
        onLeaveRange: options.onLeaveRange,
        root: () => toValue(options.root),
        afterRender: () => nextTick(),
    });

    const state = shallowRef(controller.getState());
    const unsubscribe = controller.subscribe(() => {
        state.value = controller.getState();
    });

    onScopeDispose(() => {
        unsubscribe();
        controller.dispose();
    });

    return {
        editable: computed(() => toValue(options.editable) ?? false),
        selectable: computed(() => toValue(options.selectable) ?? false),
        drag: computed(() => state.value.drag),
        selectedRange: computed(() => controller.selectedRange(state.value)),
        announcement: computed(() => state.value.announcement),
        displayEvents: computed(() => controller.displayEvents(state.value)),
        displayResourceIds: (event: T) => controller.displayResourceIds(event, state.value),
        canEdit: controller.canEdit,
        isDragging: (event: CalendarEvent<T>) => controller.isDragging(event, state.value),
        startPointerDrag: controller.startPointerDrag,
        startSelection: controller.startSelection,
        handleEventKeydown: controller.handleEventKeydown,
    };
}
