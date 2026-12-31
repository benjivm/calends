import type { FocusEvent, ReactNode } from 'react';
import type { EventSegment, ResourceCell as ResourceCellData, ResourceId } from '@calends/core';
import { useCalendarContext, useCalendarState } from './context.js';
import { composeHandlers, Primitive, type PrimitiveElementProps } from './Primitive.js';
import { dataFlag } from './style.js';

export type ResourceCellProps = PrimitiveElementProps<{
    cell: ResourceCellData;
    /** Index of the row, for keyboard focus. */
    rowIndex: number;
    /** The resource's name, for the cell's accessible label. */
    resourceLabel?: string;
    /** The row's resource, null for the unassigned row, so drops and selections know it. */
    resourceId?: ResourceId | null;
    children?:
        ReactNode | ((props: { cell: ResourceCellData; segments: EventSegment[] }) => ReactNode);
}>;

export function ResourceCell({
    cell,
    rowIndex,
    resourceLabel,
    resourceId,
    children,
    onFocus,
    ...props
}: ResourceCellProps) {
    const calendar = useCalendarContext('ResourceCell');
    const day = calendar.resourceGrid.days.at(cell.column);
    const isFocused = useCalendarState(
        (state) => state.focusedRow === rowIndex && state.focusedDate.equals(cell.date),
    );
    const isSelected = useCalendarState((state) => {
        const range = calendar.selectedRange(state);

        return (
            range?.kind === 'day' &&
            range.resourceId === resourceId &&
            Temporal.PlainDate.compare(cell.date, range.startDate) >= 0 &&
            Temporal.PlainDate.compare(cell.date, range.endDate) <= 0
        );
    });
    const label = [
        resourceLabel,
        cell.date.toLocaleString(calendar.locale, { dateStyle: 'full' }),
        calendar.labels.resourceDay({ eventCount: cell.eventCount }),
    ]
        .filter(Boolean)
        .join(', ');

    return (
        <Primitive
            role="gridcell"
            tabIndex={isFocused ? 0 : -1}
            aria-label={label}
            {...props}
            data-date={cell.date.toString()}
            data-row={rowIndex}
            data-today={dataFlag(day?.isToday)}
            data-weekend={dataFlag(day?.isWeekend)}
            data-busy={dataFlag(cell.eventCount > 0)}
            data-overlap={dataFlag(cell.hasOverlap)}
            data-focused={dataFlag(isFocused)}
            data-selected={dataFlag(isSelected)}
            data-drop="day"
            data-resource-id={resourceId === undefined ? undefined : String(resourceId ?? '')}
            onFocus={composeHandlers(onFocus, (event: FocusEvent<HTMLElement>) => {
                // React's focus events bubble, so ignore focus landing on an event inside the cell.
                if (event.target !== event.currentTarget) return;

                calendar.setFocusedRow(rowIndex);
                calendar.setFocusedDate(cell.date);
            })}
        >
            {typeof children === 'function'
                ? children({ cell, segments: cell.segments })
                : children}
        </Primitive>
    );
}
