import {
    ganttLinkArrow,
    roundedPath,
    routeGanttLink,
    type GanttLink,
    type GanttPoint,
} from '@calends/core';

export interface MeasuredGanttLink {
    link: GanttLink;
    path: string;
    arrow: string;
    /** Where a right-aligned label ends. The last leg runs through open track, unlike legs that cross rows. */
    labelPoint: GanttPoint;
}

export interface GanttLinkGeometry {
    /** How far in from a bar's ends a line may leave it, and how far it runs into the next, in pixels. */
    gap: number;
    radius: number;
    arrowSize: number;
}

const find = (container: Element, attribute: string, id: string | number) =>
    container.querySelector(`[${attribute}="${CSS.escape(String(id))}"]`);

/**
 * Routes each link between the rendered bars, in the coordinates of `overlay`, an SVG laid over
 * the rows. Bars are found by `data-event-id` and rows by `data-row-event-id` inside the overlay's
 * parent; a link whose bars aren't rendered is left out.
 */
export function measureGanttLinks(
    overlay: SVGSVGElement,
    links: readonly GanttLink[],
    { gap, radius, arrowSize }: GanttLinkGeometry,
): MeasuredGanttLink[] {
    const container = overlay.parentElement;

    if (!container) return [];

    const origin = overlay.getBoundingClientRect();
    const box = (element: Element) => {
        const rect = element.getBoundingClientRect();

        return {
            left: rect.left - origin.left,
            right: rect.right - origin.left,
            top: rect.top - origin.top,
            bottom: rect.bottom - origin.top,
        };
    };

    return links.flatMap((link) => {
        const fromBar = find(container, 'data-event-id', link.from.event.id);
        const toBar = find(container, 'data-event-id', link.to.event.id);
        const fromRow = find(container, 'data-row-event-id', link.from.event.id);

        if (!fromBar || !toBar || !fromRow) return [];

        const from = box(fromBar);
        const to = box(toBar);
        const row = box(fromRow);
        const gutterY = to.top > from.top ? row.bottom : row.top;
        const points = routeGanttLink(from, to, { gap, gutterY });
        const end = points[points.length - 1];

        return [
            {
                link,
                path: roundedPath(points, radius),
                arrow: ganttLinkArrow(end, arrowSize),
                labelPoint: { x: end.x - arrowSize - 3, y: end.y },
            },
        ];
    });
}
