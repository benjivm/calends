import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

interface RegistryFile {
    path: string;
    type: string;
}

interface RegistryItem {
    name: string;
    dependencies?: string[];
    files: RegistryFile[];
}

interface Registry {
    items: RegistryItem[];
}

const root = new URL('../../', import.meta.url);

async function readJson<T>(path: string): Promise<T> {
    return JSON.parse(await readFile(new URL(path, root), 'utf8')) as T;
}

interface RegistrySource {
    /** The source `registry.json`, from the repo root. */
    registry: string;
    /** The binding whose version `@calends/*` dependencies are pinned to. */
    binding: string;
    schema: string;
    /** Under `<outDir>/r`. */
    dir: string;
}

const sources: RegistrySource[] = [
    {
        registry: 'recipes/registry.json',
        binding: 'packages/vue/package.json',
        schema: 'https://shadcn-vue.com/schema/registry-item.json',
        dir: '',
    },
    // Under `react/`, so the Vue items keep the URLs existing installs use.
    {
        registry: 'recipes-react/registry.json',
        binding: 'packages/react/package.json',
        schema: 'https://ui.shadcn.com/schema/registry-item.json',
        dir: 'react',
    },
];

/**
 * Writes the Vue recipes as a shadcn-vue registry under `<outDir>/r` and the React ones as a
 * shadcn/ui registry under `<outDir>/r/react`, which is what each CLI's `build` would produce,
 * except that `@calends/*` dependencies get a caret range on the workspace version. In 0.x a caret
 * only spans one minor, so a recipe never installs against a release that predates the props and
 * variables it uses.
 */
export async function writeRegistry(outDir: string): Promise<void> {
    for (const source of sources) {
        const registry = await readJson<Registry>(source.registry);
        const { version } = await readJson<{ version: string }>(source.binding);
        const pin = (dependency: string) =>
            dependency.startsWith('@calends/') ? `${dependency}@^${version}` : dependency;

        const dir = join(outDir, 'r', source.dir);
        await mkdir(dir, { recursive: true });
        await writeFile(join(dir, 'registry.json'), JSON.stringify(registry, null, 2));

        for (const item of registry.items) {
            const built = {
                $schema: source.schema,
                ...item,
                dependencies: item.dependencies?.map(pin),
                files: await Promise.all(
                    item.files.map(async (file) => ({
                        ...file,
                        content: await readFile(new URL(file.path, root), 'utf8'),
                    })),
                ),
            };
            await writeFile(join(dir, `${item.name}.json`), JSON.stringify(built, null, 2));
        }
    }
}
