const FOCUSABLE = 'a[href], button, [tabindex]:not([tabindex="-1"])';

/** The element itself if it takes focus, else the first focusable thing inside it. */
export function focusTarget(element: Element | null | undefined): HTMLElement | null {
    if (!element) return null;

    return element.matches(FOCUSABLE)
        ? (element as HTMLElement)
        : element.querySelector<HTMLElement>(FOCUSABLE);
}

/**
 * Focuses the cell matching `selector` once the binding has rendered, since moving focus can page
 * the view and the cell may not exist yet.
 */
export async function focusCell(
    root: ParentNode,
    selector: string,
    afterRender: () => Promise<void>,
): Promise<void> {
    await afterRender();
    root.querySelector<HTMLElement>(selector)?.focus();
}
