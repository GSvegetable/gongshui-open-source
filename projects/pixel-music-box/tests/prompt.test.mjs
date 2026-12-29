// Zero-dependency checks for the AI prompt of Pixel Music Box.
//
// The prompt is only worth publishing if it still describes the work. These
// checks read index.html and the prompt sources, and fail when the two drift
// apart: every constant the prompt states must exist in the code, and the
// generated prompt.js must match the text files byte for byte.
//
// Run with: node tests/prompt.test.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const html = readFileSync(new URL('index.html', root), 'utf8');
/* The generator strips trailing spaces and blank edges; mirror that here. */
const normalise = text => {
  const lines = text.split('\n').map(line => line.replace(/\s+$/, ''));
  while (lines.length && !lines[0].trim()) lines.shift();
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  return lines.join('\n') + '\n';
};
const zh = normalise(readFileSync(new URL('prompt.zh.txt', root), 'utf8'));
const en = normalise(readFileSync(new URL('prompt.en.txt', root), 'utf8'));
const generated = readFileSync(new URL('prompt.js', root), 'utf8');

/* --- 1. the generated prompt.js must carry the exact same text --- */
const context = { window: {} };
vm.createContext(context);
vm.runInContext(generated, context);
const entry = context.window.gongshuiPrompts['pixel-music-box'];
assert.ok(entry, 'prompt.js must register the prompt for pixel-music-box');
assert.equal(entry.zh, zh, 'prompt.js zh text drifted from prompt.zh.txt');
assert.equal(entry.en, en, 'prompt.js en text drifted from prompt.en.txt');

/* --- 2. every constant the prompt states must exist in the code --- */
const fromCode = pattern => {
  const match = html.match(pattern);
  assert.ok(match, 'source no longer matches ' + pattern);
  return match[1];
};

const constants = [
  ['COLS = 16', fromCode(/const COLS = (\d+);/), '16'],
  ['ROWS = 8', fromCode(/const ROWS = (\d+);/), '8'],
  ['CELL = 6', fromCode(/const CELL = (\d+);/), '6'],
  ['GX = 10', fromCode(/const GX = (\d+);/), '10'],
  ['GY = 5', fromCode(/const GY = (\d+);/), '5'],
  ['VISIBLE = COLS + 1', fromCode(/const VISIBLE = COLS \+ (\d+);/), '1'],
  ['storage key', fromCode(/const STORAGE_KEY = '([^']+)'/), 'pixel-music-box:pattern:v1'],
  ['master gain', fromCode(/master\.gain\.value = ([\d.]+);/), '0.42'],
  ['limiter threshold', fromCode(/limiter\.threshold\.value = (-?\d+);/), '-16'],
  ['limiter knee', fromCode(/limiter\.knee\.value = (\d+);/), '12'],
  ['limiter ratio', fromCode(/limiter\.ratio\.value = (\d+);/), '6'],
  ['limiter attack', fromCode(/limiter\.attack\.value = ([\d.]+);/), '0.003'],
  ['limiter release', fromCode(/limiter\.release\.value = ([\d.]+);/), '0.2'],
  ['tine buffer seconds', fromCode(/const sr = ctx\.sampleRate, dur = ([\d.]+),/), '1.7'],
  ['partial ceiling', fromCode(/f > sr \* ([\d.]+)/), '0.45'],
  ['click amplitude', fromCode(/\* 0\.(\d+) \* \(1 - i \/ clickLen\)/), '22'],
  ['pan start', fromCode(/pan\.pan\.value = (-[\d.]+) \+/), '-0.28'],
  ['pan span', fromCode(/pan\.pan\.value = -[\d.]+ \+ \(row \/ \(ROWS - 1\)\) \* ([\d.]+);/), '0.56'],
  ['velocity base', fromCode(/playNote\(row, delayMs, ([\d.]+)/), '0.8'],
  ['speed bpm', fromCode(/\{ bpm: (\d+), key: 'slow' \}/), '72']
];

for (const [name, actual, stated] of constants) {
  assert.equal(actual, stated, name + ' changed in the code but the prompt still says ' + stated);
}

/* --- 3. the prompt text must mention those values --- */
const notes = fromCode(/const NOTES = \[([^\]]+)\]/);
const partials = fromCode(/const PARTIALS = \[([^\]]+)\]/);
const mustAppear = [
  '16', '8', '6', '115', '58', '1318.51', '523.25', '0.42', '-16', '0.003',
  '1.7', '0.45', '0.22', '-0.28', '0.56', '0.8', '72', '96', '132',
  'pixel-music-box:pattern:v1', '#f5ecd9', '#211d15', '#f4bd3c'
];
for (const value of mustAppear) {
  assert.ok(zh.includes(value), 'the Chinese prompt no longer mentions ' + value);
}
for (const value of ['1318.51', '523.25', 'pixel-music-box:pattern:v1', '#f5ecd9']) {
  assert.ok(en.includes(value), 'the English prompt no longer mentions ' + value);
}

/* --- 4. the prompt states the real note table --- */
for (const note of notes.split(',').map(s => s.trim())) {
  assert.ok(zh.includes(note), 'the Chinese prompt is missing note ' + note);
  assert.ok(en.includes(note), 'the English prompt is missing note ' + note);
}
for (const partial of partials.split('], [').map(s => s.trim().replace(/[\[\]]/g, ''))) {
  const values = partial.split(',').map(s => s.trim());
  assert.ok(zh.includes(values[0]), 'the Chinese prompt is missing partial ' + values[0]);
}

console.log('Pixel Music Box prompt checks passed (constants, note table and generated copy all agree with the source).');
