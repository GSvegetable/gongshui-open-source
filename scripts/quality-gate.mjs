#!/usr/bin/env node
/* Works quality gate — one contract for every work in this repository.
 *
 * Run with: node scripts/quality-gate.mjs
 *
 * It fails the build when a work drifts away from the shared contract:
 *   - required files (entry, embed loader, README, changelog, licence)
 *   - no third-party CDN in any HTML (everything is vendored)
 *   - the pause protocol is loaded first in <head>, and nothing else blocks the parser there
 *   - the entry page stays inside its size budget
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PROJECTS = join(ROOT, 'projects');
const ENTRY_BUDGET = 400 * 1024;

/* Works whose entry page is not the one the gallery iframes, or that answer the
 * pause protocol themselves. Each exemption carries the reason. */
const PAUSE_EXEMPT = {
  'pixel-orbit': 'the gallery iframes showcase.html, and the smoke test parses scripts[0] as the renderer',
  'pixel-daylight-switch': 'the gallery iframes preview.html, which loads the shim',
  '3-sy': 'the work answers the pause protocol from its own source',
  red: 'a static page with no animation loop',
};

const CDN = /https?:\/\/(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|unpkg\.com|fonts\.googleapis\.com|ajax\.googleapis\.com|code\.jquery\.com)/i;

const problems = [];
const htmlFiles = dir => {
  const out = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const st = statSync(path);
    if (st.isDirectory()) out.push(...htmlFiles(path));
    else if (name.endsWith('.html')) out.push(path);
  }
  return out;
};

let checked = 0;
for (const slug of readdirSync(PROJECTS).sort()) {
  if (slug === '_embed') continue;
  const dir = join(PROJECTS, slug);
  if (!statSync(dir).isDirectory()) continue;
  checked += 1;
  const rel = p => p.replace(ROOT + '/', '');

  for (const file of ['index.html', 'embed.js', 'README.md', 'LICENSE']) {
    if (!existsSync(join(dir, file))) problems.push(slug + ': missing ' + file);
  }
  if (!existsSync(join(dir, 'CHANGELOG.md')) && !existsSync(join(dir, 'docs/CHANGELOG.md'))) {
    problems.push(slug + ': missing CHANGELOG.md');
  }

  for (const file of htmlFiles(dir)) {
    const html = readFileSync(file, 'utf8');
    if (CDN.test(html)) problems.push(rel(file) + ': pulls a third-party CDN');
  }

  const entryPath = join(dir, 'index.html');
  if (!existsSync(entryPath)) continue;
  const entry = readFileSync(entryPath, 'utf8');
  const head = entry.slice(0, entry.indexOf('</head>') + 7);

  if (!PAUSE_EXEMPT[slug] && !/<script[^>]*src="[^"]*_embed\/pause-shim\.js"/.test(head)) {
    problems.push(slug + ': the pause shim must be loaded in <head>');
  }
  for (const match of head.matchAll(/<script([^>]*)src="([^"]+)"([^>]*)>/g)) {
    const tag = match[0];
    if (/_embed\/(pause-shim|work-commands)\.js/.test(match[2])) continue;
    if (/\bdefer\b|\basync\b|\btype="module\b/.test(tag)) continue;
    problems.push(slug + ': blocking script in <head>: ' + match[2]);
  }

  const bytes = statSync(entryPath).size;
  if (bytes > ENTRY_BUDGET) {
    problems.push(slug + ': entry index.html is ' + Math.round(bytes / 1024) + ' KB, budget is ' + (ENTRY_BUDGET / 1024) + ' KB');
  }
}

if (problems.length) {
  console.error('Works quality gate failed:\n' + problems.map(p => '  - ' + p).join('\n'));
  process.exit(1);
}
console.log('Works quality gate passed for ' + checked + ' works.');
