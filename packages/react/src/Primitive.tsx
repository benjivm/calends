import {
    Children,
    cloneElement,
    isValidElement,
    type CSSProperties,
    type ElementType,
    type HTMLAttributes,
    type ReactElement,
    type ReactNode,
    type Ref,
} from 'react';

// Adapted from Radix UI's Slot (MIT, Copyright (c) 2022 WorkOS), so radix-ui isn't a dependency.

export interface PrimitiveProps {
    /** Renders the single child instead of a wrapper, merging this element's props and handlers into it. */
    asChild?: boolean;
    /**
     * The element or component to render. Ignored with `asChild`.
     * @defaultValue "div"
     */
    as?: ElementType;
}

/** A primitive's own props plus the HTML attributes it passes through, minus the ones it defines. */
export type PrimitiveElementProps<Own = object> = PrimitiveProps &
    Own &
    Omit<HTMLAttributes<HTMLElement>, keyof Own> & { ref?: Ref<HTMLElement> };

type AnyProps = Record<string, unknown>;
type Handler = (event: unknown, ...rest: unknown[]) => unknown;

/** Runs the app's handler, then ours unless the app called `preventDefault()`. */
export function composeHandlers<E extends { defaultPrevented: boolean }>(
    app: ((event: E) => void) | undefined,
    ours: (event: E) => void,
): (event: E) => void {
    return (event) => {
        app?.(event);

        if (!event.defaultPrevented) ours(event);
    };
}

function setRef<T>(ref: Ref<T> | undefined, node: T | null): (() => void) | undefined {
    if (typeof ref === 'function') {
        const cleanup = ref(node);

        return typeof cleanup === 'function' ? cleanup : () => ref(null);
    }

    if (ref) {
        ref.current = node;

        return () => {
            ref.current = null;
        };
    }

    return undefined;
}

export function composeRefs<T>(...refs: (Ref<T> | undefined)[]): (node: T | null) => () => void {
    return (node) => {
        const cleanups = refs.map((ref) => setRef(ref, node));

        return () => {
            cleanups.forEach((cleanup) => cleanup?.());
        };
    };
}

const isHandler = (name: string) => /^on[A-Z]/.test(name);

/** The child's props win, except that handlers both run, classes join, and styles merge. */
function mergeProps(slotProps: AnyProps, childProps: AnyProps): AnyProps {
    const merged: AnyProps = { ...slotProps, ...childProps };

    for (const name of Object.keys(childProps)) {
        const slotValue = slotProps[name];
        const childValue = childProps[name];

        if (
            isHandler(name) &&
            typeof slotValue === 'function' &&
            typeof childValue === 'function'
        ) {
            merged[name] = (event: unknown, ...rest: unknown[]) => {
                (childValue as Handler)(event, ...rest);

                if (!(event as { defaultPrevented?: boolean } | null)?.defaultPrevented) {
                    (slotValue as Handler)(event, ...rest);
                }
            };
        } else if (name === 'style') {
            merged.style = { ...(slotValue as CSSProperties), ...(childValue as CSSProperties) };
        } else if (name === 'className' && slotValue && childValue) {
            merged.className = `${slotValue as string} ${childValue as string}`;
        }
    }

    return merged;
}

function Slot({
    children,
    ref,
    ...slotProps
}: AnyProps & { children?: ReactNode; ref?: Ref<unknown> }) {
    const nodes = Children.toArray(children);
    const index = nodes.findIndex((node) => isValidElement(node));

    if (index === -1) return nodes;

    const child = nodes[index] as ReactElement<AnyProps & { ref?: Ref<unknown> }>;
    const cloned = cloneElement(child, {
        ...mergeProps(slotProps, child.props),
        ref: ref ? composeRefs(ref, child.props.ref) : child.props.ref,
    });

    if (nodes.length === 1) return cloned;

    nodes[index] = cloned;

    return nodes;
}

export function Primitive({
    as: Tag = 'div',
    asChild = false,
    ...props
}: PrimitiveProps & AnyProps & { children?: ReactNode }) {
    return asChild ? <Slot {...props} /> : <Tag {...props} />;
}
