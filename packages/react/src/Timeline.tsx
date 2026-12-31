import type { PointerEvent, ReactNode } from 'react';
import type { Timeline as TimelineData, TimelineDay, TimelineRow } from '@calends/core';
import { useCalendarContext } from './context.js';
import { composeHandlers, Primitive, type PrimitiveElementProps } from './Primitive.js';
import { cssVars } from './style.js';

export interface TimelineRenderProps {
    timeline: TimelineData;
    days: TimelineDay[];
    rows: TimelineRow[];
}

export type TimelineProps = PrimitiveElementProps<{
    children?: ReactNode | ((props: TimelineRenderProps) => ReactNode);
}>;

/**
 * Exposes `--axis-minutes`, `--window-minutes`, `--slot-minutes`, and `--slot-count` so the
 * recipe can size the track and turn an event's axis minutes into `left` and `width`.
 */
export function Timeline({ children, style, onPointerDown, ...props }: TimelineProps) {
    const calendar = useCalendarContext('Timeline');
    const { timeline } = calendar;

    return (
        <Primitive
            role="group"
            aria-label={calendar.title}
            {...props}
            style={{
                ...style,
                ...cssVars({
                    '--axis-minutes': timeline.axisMinutes,
                    '--window-minutes': timeline.windowMinutes,
                    '--slot-minutes': timeline.slotMinutes,
                    '--slot-count': timeline.axisMinutes / timeline.slotMinutes,
                }),
            }}
            onPointerDown={composeHandlers(onPointerDown, (event: PointerEvent<HTMLElement>) => {
                calendar.startSelection(event.nativeEvent);
            })}
        >
            {typeof children === 'function'
                ? children({ timeline, days: timeline.days, rows: timeline.rows })
                : children}
        </Primitive>
    );
}
