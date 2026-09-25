import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { gzipSync } from 'node:zlib';

const root = process.cwd();
const buildDirectory = join(root, 'public', 'build');
const manifest = JSON.parse(readFileSync(join(buildDirectory, 'manifest.json'), 'utf8'));
const budgets = JSON.parse(readFileSync(join(root, 'resources', 'data', 'performance-budgets.json'), 'utf8'));
const entry = manifest['resources/js/app.ts'];
const stylesheet = manifest['resources/css/app.css'];
if (!entry?.isEntry || !stylesheet?.isEntry)
    throw new Error('Vite entry points are missing from the production manifest.');
if (!Array.isArray(entry.dynamicImports) || entry.dynamicImports.length < 8) {
    throw new Error('Calculator and Project code splitting is incomplete.');
}

const gzipBytes = (relativePath) => gzipSync(readFileSync(join(buildDirectory, relativePath))).byteLength;
const initialJavascript = gzipBytes(entry.file);
const initialCss = gzipBytes(stylesheet.file);
const lazyEntries = Object.values(manifest).filter((item) => item?.isDynamicEntry);
const lazySizes = lazyEntries.map((item) => ({ file: item.file, gzipBytes: gzipBytes(item.file) }));
const largestLazy = lazySizes.sort((left, right) => right.gzipBytes - left.gzipBytes)[0] ?? {
    file: 'none',
    gzipBytes: 0,
};
const limits = budgets.bundleBudgets;
if (initialJavascript > limits.initialJavascriptGzipBytes)
    throw new Error('Initial JavaScript exceeds its gzip budget.');
if (initialCss > limits.initialCssGzipBytes) throw new Error('Initial CSS exceeds its gzip budget.');
if (largestLazy.gzipBytes > limits.largestLazyChunkGzipBytes) throw new Error('A lazy chunk exceeds its gzip budget.');

const assetDirectory = join(buildDirectory, 'assets');
const assets = readdirSync(assetDirectory).filter((name) => statSync(join(assetDirectory, name)).isFile());
const filesUnder = (directory) =>
    readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
        const path = join(directory, entry.name);
        return entry.isDirectory() ? filesUnder(path) : [path];
    });
const viewFiles = filesUnder(join(root, 'resources', 'views')).filter((path) => path.endsWith('.blade.php'));
const imageTags = viewFiles.flatMap((path) => readFileSync(path, 'utf8').match(/<img\b[^>]*>/gi) ?? []);
const unboundedImages = imageTags.filter((tag) => !/\bwidth\s*=/.test(tag) || !/\bheight\s*=/.test(tag));
if (unboundedImages.length > 0) throw new Error('A Blade image is missing explicit width and height attributes.');
const fontFaces = assets
    .filter((name) => name.endsWith('.css'))
    .reduce(
        (count, name) => count + (readFileSync(join(assetDirectory, name), 'utf8').match(/@font-face/gi)?.length ?? 0),
        0,
    );
const externalReferences = assets.filter((name) => {
    if (!/\.(?:css|js)$/.test(name)) return false;
    const content = readFileSync(join(assetDirectory, name), 'utf8');
    return (
        /url\(\s*["']?https?:\/\//i.test(content) ||
        /(?:src|href)\s*=\s*["']https?:\/\//i.test(content) ||
        /(?:import|from)\s*["']https?:\/\//i.test(content)
    );
});
if (externalReferences.length > 0)
    throw new Error(`Production assets contain external runtime references: ${externalReferences.join(', ')}`);

process.stdout.write(
    `${JSON.stringify(
        {
            status: 'passed',
            schemaVersion: budgets.schemaVersion,
            dynamicEntries: lazyEntries.length,
            initialJavascriptGzipBytes: initialJavascript,
            initialCssGzipBytes: initialCss,
            largestLazyChunk: largestLazy,
            imageElements: imageTags.length,
            fontFaces,
            externalRuntimeReferences: 0,
            labTargets: budgets.labTargets,
        },
        null,
        2,
    )}\n`,
);
