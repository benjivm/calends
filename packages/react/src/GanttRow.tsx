import type { ReactNode } from 'react';
import type { CalendarEvent, GanttRow as GanttRowData } from '@calends/core';
import { Primitive, type PrimitiveElementProps } from './Primitive.js';

export type GanttRowProps = PrimitiveElementProps<{
    row: GanttRowData;
    children?: ReactNode | ((props: { row: GanttRowData; event: CalendarEvent }) => ReactNode);
}>;

export function GanttRow({ row, children, ...props }: GanttRowProps) {
    return (
        <Primitive
            role="group"
            {...props}
            data-row-event-id={row.event.id}
        >
            {typeof children === 'function' ? children({ row, event: row.event }) : children}
        </Primitive>
    );
}
