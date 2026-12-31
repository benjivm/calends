import { inBrowser, onContentUpdated, type Theme } from 'vitepress';
import DefaultTheme from 'vitepress/theme';
import './style.css';

const storageKey = 'calends:framework';
const frameworks = new Set(['Vue', 'React']);

const tabTitle = (input: HTMLInputElement) =>
    document.querySelector<HTMLLabelElement>(`label[for="${input.id}"]`)?.dataset.title;

/**
 * Shows `framework`'s tab in every code group that has one. It sets the inputs and blocks itself
 * rather than clicking them, since VitePress scrolls each clicked tab into view.
 */
function showFramework(framework: string, except?: Element) {
    for (const group of document.querySelectorAll('.vp-code-group')) {
        if (group === except) continue;

        const inputs = Array.from(
            group.querySelectorAll<HTMLInputElement>(':scope > .tabs > input'),
        );
        const blocks = group.querySelector(':scope > .blocks')?.children;
        const index = inputs.findIndex((input) => tabTitle(input) === framework);

        if (index < 0 || !blocks) continue;

        inputs[index].checked = true;
        Array.from(blocks).forEach((block, i) => block.classList.toggle('active', i === index));
    }
}

/** Vue and React tabs stay in step across the page and between visits. */
function syncFrameworkTabs() {
    if (!inBrowser) return;

    onContentUpdated(() => {
        const stored = localStorage.getItem(storageKey);

        if (stored) showFramework(stored);
    });

    window.addEventListener('click', (event) => {
        const input = event.target;

        if (!(input instanceof HTMLInputElement) || !input.matches('.vp-code-group input')) return;

        const framework = tabTitle(input);

        if (!framework || !frameworks.has(framework)) return;

        localStorage.setItem(storageKey, framework);

        // Groups above the clicked one change height, so hold the clicked tab where it was. The
        // input itself is fixed in place, so measure its label.
        const label = document.querySelector(`label[for="${input.id}"]`);
        const top = label?.getBoundingClientRect().top ?? 0;
        showFramework(framework, input.closest('.vp-code-group') ?? undefined);
        window.scrollBy(0, (label?.getBoundingClientRect().top ?? 0) - top);
    });
}

export default {
    extends: DefaultTheme,
    setup: syncFrameworkTabs,
} satisfies Theme;
