import type { ReactNode } from 'react';
import { wallMinutes } from '@calends/core';
import { percent } from '@calends/dom';
import { useCalendarContext } from './context.js';
import { Primitive, type PrimitiveElementProps } from './Primitive.js';
import { cssVars } from './style.js';

export type TimelineNowProps = PrimitiveElementProps<{ children?: ReactNode }>;

/**
 * Renders only while now falls inside a visible day's window; exposes `--now-offset` as a
 * percentage of the axis, and `--now` in axis minutes.
 */
export function TimelineNow({ style, ...props }: TimelineNowProps) {
    const { now, timeZone, timeline } = useCalendarContext('TimelineNow');
    const local = now.withTimeZone(timeZone);
    const day = timeline.days.find((candidate) => candidate.date.equals(local.toPlainDate()));
    const minutes = wallMinutes(local) - timeline.slotMinMinutes;

    if (!day || minutes < 0 || minutes > timeline.windowMinutes) return null;

    const offset = day.offset + minutes;

    return (
        <Primitive
            aria-hidden="true"
            {...props}
            style={{
                ...style,
                ...cssVars({
                    '--now': offset,
                    '--now-offset': percent(offset, timeline.axisMinutes),
                }),
            }}
        />
    );
}
