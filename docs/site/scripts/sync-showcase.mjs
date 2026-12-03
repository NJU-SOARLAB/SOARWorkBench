// Copy what the documentation needs from the rest of the repository into
// docs/site/public/ before a build: the showcase viewer, its vendored three.js,
// the entry models and images, and the project icons. Prompt files stay where they
// are (pages import them as snippets), because VitePress would build any Markdown
// under public/ as a page.
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const site = join(dirname(fileURLToPath(import.meta.url)), '..');
const repo = join(site, '..', '..');
const target = join(site, 'public', 'showcase-assets');

rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
cpSync(join(repo, 'web', 'viewer'), join(target, 'viewer'), { recursive: true });
cpSync(join(repo, 'web', 'vendor'), join(target, 'vendor'), { recursive: true, filter: source => extname(source) !== '.md' });
cpSync(join(repo, 'showcase', 'entries'), join(target, 'entries'), {
  recursive: true,
  filter: source => !['.md', '.json'].includes(extname(source)),
});
for (const icon of ['logo.svg', 'favicon.png']) {
  const source = join(repo, 'web', 'assets', icon);
  if (existsSync(source)) cpSync(source, join(site, 'public', icon));
}
console.log('showcase assets synced to docs/site/public/showcase-assets');
