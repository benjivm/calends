import { useLayoutEffect, useMemo, useState, type ReactNode, type Ref, type SVGProps } from 'react';
import { measureGanttLinks, type MeasuredGanttLink } from '@calends/dom';
import { useCalendarContext, useCalendarState } from './context.js';
import { composeRefs } from './Primitive.js';

export interface GanttLinkRenderItem extends MeasuredGanttLink {
    /** The link touches the highlighted bar. */
    highlighted: boolean;
    /** Another bar is highlighted, and this link doesn't touch it. */
    dimmed: boolean;
}

export type GanttLinksProps = Omit<SVGProps<SVGSVGElement>, 'children' | 'ref'> & {
    /**
     * How far in from a bar's ends a line may leave it, and how far it runs into the next, in pixels.
     * @defaultValue 12
     */
    gap?: number;
    /** @defaultValue 6 */
    radius?: number;
    /** @defaultValue 5 */
    arrowSize?: number;
    ref?: Ref<SVGSVGElement>;
    children?: (props: { links: GanttLinkRenderItem[] }) => ReactNode;
};

/**
 * An SVG overlay of the links between rows. Lay it over the rows (absolute, the same box)
 * inside the scrolled content: it measures the rendered bars, so it follows any zoom, row
 * height, or drag preview. `children` draws each link from its `path` and `arrow`, and can end
 * its `link.label` at `labelPoint`: on the last leg, just before the arrow, in the successor's row.
 */
export function GanttLinks({
    gap = 12,
    radius = 6,
    arrowSize = 5,
    ref,
    children,
    ...props
}: GanttLinksProps) {
    const { gantt } = useCalendarContext('GanttLinks');
    const highlighted = useCalendarState((state) => state.highlightedEventId);
    const [svg, setSvg] = useState<SVGSVGElement | null>(null);
    const [measured, setMeasured] = useState<MeasuredGanttLink[]>([]);
    const composedRef = useMemo(() => composeRefs(setSvg, ref), [ref]);

    // Measures a frame after each layout, once the bars have moved, and whenever the rows resize.
    useLayoutEffect(() => {
        if (!svg) return;

        let frame = 0;
        const schedule = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
                setMeasured(measureGanttLinks(svg, gantt.links, { gap, radius, arrowSize }));
            });
        };
        const observer = new ResizeObserver(schedule);

        if (svg.parentElement) observer.observe(svg.parentElement);

        schedule();

        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
        };
    }, [svg, gantt, gap, radius, arrowSize]);

    // A highlighted bar lights its own links and dims the rest.
    const links = measured.map((item) => {
        const touches =
            highlighted !== null &&
            (item.link.from.event.id === highlighted || item.link.to.event.id === highlighted);

        return { ...item, highlighted: touches, dimmed: highlighted !== null && !touches };
    });

    return (
        <svg
            aria-hidden="true"
            {...props}
            ref={composedRef}
        >
            {children?.({ links })}
        </svg>
    );
}
