'use client';

import { Popover as PopoverPrimitive } from '@base-ui/react/popover';

// A stand-in for the app's `@/components/ui/popover`, which the registry lists as a dependency
// instead of shipping: shadcn/ui's Base UI version, without `cn`. It's here only so the recipes
// typecheck, test, and demo. Radix's version exports the same three parts with the same props the
// recipes use, so they work against either.

function Popover(props: PopoverPrimitive.Root.Props) {
    return (
        <PopoverPrimitive.Root
            data-slot="popover"
            {...props}
        />
    );
}

function PopoverTrigger(props: PopoverPrimitive.Trigger.Props) {
    return (
        <PopoverPrimitive.Trigger
            data-slot="popover-trigger"
            {...props}
        />
    );
}

function PopoverContent({
    className,
    align = 'center',
    alignOffset = 0,
    side = 'bottom',
    sideOffset = 4,
    ...props
}: PopoverPrimitive.Popup.Props &
    Pick<PopoverPrimitive.Positioner.Props, 'align' | 'alignOffset' | 'side' | 'sideOffset'> & {
        className?: string;
    }) {
    return (
        <PopoverPrimitive.Portal>
            <PopoverPrimitive.Positioner
                align={align}
                alignOffset={alignOffset}
                side={side}
                sideOffset={sideOffset}
                className="isolate z-50"
            >
                <PopoverPrimitive.Popup
                    data-slot="popover-content"
                    className={`z-50 flex w-72 flex-col gap-2.5 rounded-lg bg-popover p-2.5 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-hidden ${className ?? ''}`}
                    {...props}
                />
            </PopoverPrimitive.Positioner>
        </PopoverPrimitive.Portal>
    );
}

export { Popover, PopoverContent, PopoverTrigger };
