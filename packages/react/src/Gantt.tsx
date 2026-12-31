import type { PointerEvent, ReactNode } from 'react';
import type { GanttColumn, Gantt as GanttData, GanttRow } from '@calends/core';
import { useCalendarContext } from './context.js';
import { composeHandlers, Primitive, type PrimitiveElementProps } from './Primitive.js';
import { cssVars } from './style.js';

export interface GanttRenderProps {
    gantt: GanttData;
    rows: GanttRow[];
    columns: GanttColumn[];
    groups: GanttColumn[];
}

export type GanttProps = PrimitiveElementProps<{
    children?: ReactNode | ((props: GanttRenderProps) => ReactNode);
}>;

/** Exposes `--axis-days` so the recipe can size the track and place bars, columns, and today. */
export function Gantt({ children, style, onPointerDown, ...props }: GanttProps) {
    const calendar = useCalendarContext('Gantt');
    const { gantt } = calendar;

    return (
        <Primitive
            role="group"
            {...props}
            style={{ ...style, ...cssVars({ '--axis-days': gantt.axisDays }) }}
            data-scale={gantt.scale}
            onPointerDown={composeHandlers(onPointerDown, (event: PointerEvent<HTMLElement>) => {
                calendar.startSelection(event.nativeEvent);
            })}
        >
            {typeof children === 'function'
                ? children({
                      gantt,
                      rows: gantt.rows,
                      columns: gantt.columns,
                      groups: gantt.groups,
                  })
                : children}
        </Primitive>
    );
}
