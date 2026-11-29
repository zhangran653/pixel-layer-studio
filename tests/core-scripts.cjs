// Load the browser's registration order through the character SDK, before any studio UI.
const { readFileSync } = require('node:fs');
const { join, resolve } = require('node:path');

const root = resolve(__dirname, '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');
const scripts = Array.from(html.matchAll(/<script defer src="([^"]+\.js)"/g), match => match[1]);
const last = scripts.indexOf('src/characters/appearance.js');
if (last === -1) throw Error('Character SDK entry point missing from index.html');

module.exports = { root, coreScripts: scripts.slice(0, last + 1) };
