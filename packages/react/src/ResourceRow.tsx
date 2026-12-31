import type { ReactNode } from 'react';
import type {
    CalendarResource,
    ResourceCell as ResourceCellData,
    ResourceRow as ResourceRowData,
} from '@calends/core';
import { Primitive, type PrimitiveElementProps } from './Primitive.js';
import { cssVars, dataFlag } from './style.js';

export type ResourceRowProps = PrimitiveElementProps<{
    row: ResourceRowData;
    children?:
        | ReactNode
        | ((props: {
              row: ResourceRowData;
              resource: CalendarResource | null;
              cells: ResourceCellData[];
          }) => ReactNode);
}>;

export function ResourceRow({ row, children, style, ...props }: ResourceRowProps) {
    return (
        <Primitive
            role="row"
            {...props}
            style={{ ...style, ...cssVars({ '--row-lanes': Math.max(row.laneCount, 1) }) }}
            data-unassigned={dataFlag(!row.resource)}
            data-idle={dataFlag(!row.busyDays)}
            data-overlap={dataFlag(row.overlapDays > 0)}
        >
            {typeof children === 'function'
                ? children({ row, resource: row.resource, cells: row.cells })
                : children}
        </Primitive>
    );
}
