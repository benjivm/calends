import type { TimelineRow } from '@calends/core';
import { useCalendarContext } from './context.js';
import { Primitive, type PrimitiveElementProps } from './Primitive.js';

export type TimelineTrackProps = PrimitiveElementProps<{ row: TimelineRow }>;

/** A row's time axis: events, selections, and drops are measured against its width. */
export function TimelineTrack({ row, ...props }: TimelineTrackProps) {
    const { timeline, resources } = useCalendarContext('TimelineTrack');

    return (
        <Primitive
            {...props}
            data-drop="axis"
            data-axis-minutes={timeline.axisMinutes}
            data-resource-id={resources ? String(row.resource?.id ?? '') : undefined}
        />
    );
}
