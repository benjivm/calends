import type { ReactNode } from 'react';
import type { CalendarResource, TimelineItem, TimelineRow as TimelineRowData } from '@calends/core';
import { useCalendarContext } from './context.js';
import { Primitive, type PrimitiveElementProps } from './Primitive.js';
import { cssVars, dataFlag } from './style.js';

export type TimelineRowProps = PrimitiveElementProps<{
    row: TimelineRowData;
    children?:
        | ReactNode
        | ((props: {
              row: TimelineRowData;
              resource: CalendarResource | null;
              items: TimelineItem[];
          }) => ReactNode);
}>;

export function TimelineRow({ row, children, style, ...props }: TimelineRowProps) {
    const { labels, resources } = useCalendarContext('TimelineRow');
    // Without `resources`, the single row holds every event rather than the leftovers.
    const isUnassigned = !!resources && !row.resource;

    return (
        <Primitive
            role="group"
            aria-label={isUnassigned ? labels.unassigned() : undefined}
            {...props}
            style={{ ...style, ...cssVars({ '--row-lanes': Math.max(row.laneCount, 1) }) }}
            data-unassigned={dataFlag(isUnassigned)}
            data-idle={dataFlag(!row.items.length)}
        >
            {typeof children === 'function'
                ? children({ row, resource: row.resource, items: row.items })
                : children}
        </Primitive>
    );
}
