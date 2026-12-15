/**
 * Zero-dependency build: copy the site into dist/ and resolve the placeholder tokens.
 *
 *   SITE_URL=https://you.github.io/emi-fragility-audit/ REPO_URL=https://github.com/you/emi-fragility-audit npm run build
 */
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyTokens, resolveTokens } from './tokens.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const tokens = resolveTokens(process.env);

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });

for (const dir of ['src', 'assets']) {
  await cp(path.join(root, dir), path.join(dist, dir), { recursive: true });
}
await cp(path.join(root, 'styles.css'), path.join(dist, 'styles.css'));

for (const file of ['index.html', 'robots.txt', 'sitemap.xml']) {
  const source = await readFile(path.join(root, file), 'utf8');
  await writeFile(path.join(dist, file), applyTokens(source, tokens));
}

console.log(`Built ${path.relative(process.cwd(), dist) || dist}`);
console.log(`  site: ${tokens.__SITE_URL__}`);
console.log(`  repo: ${tokens.__REPO_URL__}`);
