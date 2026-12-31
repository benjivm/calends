import type { ReactNode } from 'react';
import { useCalendarContext } from './context.js';
import { Primitive, type PrimitiveElementProps } from './Primitive.js';

export type CalendarHeadingProps = PrimitiveElementProps<{
    /** Defaults to the period's title. */
    children?: ReactNode | ((props: { title: string }) => ReactNode);
}>;

export function CalendarHeading({ as = 'h2', children, ...props }: CalendarHeadingProps) {
    const { title } = useCalendarContext('CalendarHeading');

    return (
        <Primitive
            aria-live="polite"
            {...props}
            as={as}
        >
            {typeof children === 'function' ? children({ title }) : (children ?? title)}
        </Primitive>
    );
}
