import type { CSSProperties } from 'react';

export type CssVariables = Partial<Record<`--${string}`, string | number>>;

/** Layout variables as a `style` value, since React's `CSSProperties` doesn't type custom properties. */
export function cssVars(variables: CssVariables): CSSProperties {
    return variables;
}

/** A boolean data attribute: present and empty when true, absent otherwise, as Vue renders it. */
export const dataFlag = (on: boolean | undefined): '' | undefined => (on ? '' : undefined);

/** Keyboard move announcements; inline so the package needs no stylesheet. */
export const visuallyHidden: CSSProperties = {
    position: 'absolute',
    width: '1px',
    height: '1px',
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
};
