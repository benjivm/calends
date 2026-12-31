import type { ReactNode } from 'react';
import type { CalendarResource, ResourceRow as ResourceRowData } from '@calends/core';
import { Primitive, type PrimitiveElementProps } from './Primitive.js';

export type ResourceLabelProps = PrimitiveElementProps<{
    row: ResourceRowData;
    children?:
        | ReactNode
        | ((props: {
              row: ResourceRowData;
              resource: CalendarResource | null;
              busyDays: number;
              overlapDays: number;
          }) => ReactNode);
}>;

export function ResourceLabel({ row, children, ...props }: ResourceLabelProps) {
    return (
        <Primitive
            role="rowheader"
            {...props}
        >
            {typeof children === 'function'
                ? children({
                      row,
                      resource: row.resource,
                      busyDays: row.busyDays,
                      overlapDays: row.overlapDays,
                  })
                : children}
        </Primitive>
    );
}
