import { createRef } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Primitive } from './Primitive.js';

describe('Primitive', () => {
    it('renders a div by default, with its attributes', () => {
        const { container } = render(<Primitive data-today="">Day</Primitive>);
        const element = container.firstElementChild!;

        expect(element.tagName).toBe('DIV');
        expect(element.getAttribute('data-today')).toBe('');
        expect(element.textContent).toBe('Day');
    });

    it('renders the element or component given to as, and follows changes to it', () => {
        const { container, rerender } = render(<Primitive as="button" />);

        expect(container.firstElementChild!.tagName).toBe('BUTTON');

        rerender(<Primitive as="span" />);

        expect(container.firstElementChild!.tagName).toBe('SPAN');
    });

    it('merges into its child with asChild, keeping both classes, styles, and handlers', () => {
        const outer = vi.fn();
        const inner = vi.fn();

        render(
            <Primitive
                asChild
                className="outer"
                style={{ color: 'red' }}
                data-selected=""
                onClick={outer}
            >
                <a
                    href="#"
                    className="inner"
                    style={{ margin: 0 }}
                    onClick={inner}
                >
                    Link
                </a>
            </Primitive>,
        );
        const link = screen.getByText('Link');

        expect(link.tagName).toBe('A');
        expect(link.className).toBe('outer inner');
        expect(link.getAttribute('style')).toContain('color: red');
        expect(link.getAttribute('style')).toContain('margin: 0');
        expect(link.getAttribute('data-selected')).toBe('');

        fireEvent.click(link);

        expect(inner).toHaveBeenCalledOnce();
        expect(outer).toHaveBeenCalledOnce();
    });

    it("skips the primitive's handler when the child's calls preventDefault", () => {
        const outer = vi.fn();

        render(
            <Primitive
                asChild
                onClick={outer}
            >
                <button onClick={(event) => event.preventDefault()}>Press</button>
            </Primitive>,
        );
        fireEvent.click(screen.getByText('Press'));

        expect(outer).not.toHaveBeenCalled();
    });

    it('gives the element to both refs with asChild', () => {
        const outer = createRef<HTMLElement>();
        const inner = createRef<HTMLButtonElement>();

        render(
            <Primitive
                asChild
                ref={outer}
            >
                <button ref={inner}>Press</button>
            </Primitive>,
        );

        expect(outer.current).toBe(screen.getByText('Press'));
        expect(inner.current).toBe(outer.current);
    });

    it('skips empty children to find the one for asChild', () => {
        render(
            <Primitive
                asChild
                id="merged"
            >
                {false}
                {null}
                <span>Inner</span>
            </Primitive>,
        );

        expect(screen.getByText('Inner').id).toBe('merged');
    });
});
