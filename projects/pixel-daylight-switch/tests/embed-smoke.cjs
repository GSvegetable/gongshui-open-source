'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const embed = fs.readFileSync(path.join(root, 'embed.js'), 'utf8');
const preview = fs.readFileSync(path.join(root, 'preview.html'), 'utf8');
const runtime = fs.readFileSync(path.resolve(root, '../_embed/runtime.js'), 'utf8');
const playground = fs.readFileSync(path.join(root, 'demos', 'playground.html'), 'utf8');
const integrations = fs.readFileSync(path.join(root, 'docs', 'INTEGRATIONS.md'), 'utf8');

// The public CDN loader must mount an isolated iframe, not inject the renderer into the host.
assert.match(embed, /GongshuiEmbedRuntime\.mount/);
assert.match(embed, /preview\.html/);
assert.match(embed, /data-scene/);
assert.match(embed, /data-weather/);
assert.match(embed, /data-start-night/);
assert.match(embed, /setScene/);
assert.doesNotMatch(embed, /pixel-daylight-switch\/app\.js/);
assert.match(runtime, /referrerPolicy = 'strict-origin-when-cross-origin'/);
assert.match(runtime, /event\.source !== frame\.contentWindow/);
assert.match(runtime, /event\.origin !== origin/);
assert.match(runtime, /destroy\(\)/);
assert.match(preview, /data-ld-part="toggle-daylight"/);
assert.match(preview, /scene-plugin\.js/);
assert.match(preview, /app\.js/);

// npm and framework integrations remain available independently of the iframe CDN loader.
assert.match(playground, /width:min\(100%, 800px\)/);
assert.match(playground, /data-ld-part="toggle-daylight"/);
assert.match(integrations, /## React/);
assert.match(integrations, /## Vue 3/);
assert.match(integrations, /onBeforeUnmount/);

console.log('Isolated iframe loader, secure message boundary, and framework integration checks passed.');
