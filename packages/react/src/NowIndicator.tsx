import type { ReactNode } from 'react';
import { wallMinutes, type TimeGridDay } from '@calends/core';
import { percent } from '@calends/dom';
import { useCalendarContext } from './context.js';
import { Primitive, type PrimitiveElementProps } from './Primitive.js';
import { cssVars } from './style.js';

export type NowIndicatorProps = PrimitiveElementProps<{
    day: TimeGridDay;
    children?: ReactNode;
}>;

/**
 * Renders only in now's column, which can differ from `data-today` when `today` is set, and inside
 * the visible window; exposes `--now-offset` as a percentage of the window, and `--now` in minutes.
 */
export function NowIndicator({ day, style, ...props }: NowIndicatorProps) {
    const { now, timeZone, timeGrid } = useCalendarContext('NowIndicator');
    const local = now.withTimeZone(timeZone);
    const minutes = wallMinutes(local) - timeGrid.slotMinMinutes;

    if (!day.date.equals(local.toPlainDate()) || minutes < 0 || minutes > timeGrid.windowMinutes) {
        return null;
    }

    return (
        <Primitive
            aria-hidden="true"
            {...props}
            style={{
                ...style,
                ...cssVars({
                    '--now': minutes,
                    '--now-offset': percent(minutes, timeGrid.windowMinutes),
                }),
            }}
        />
    );
}
