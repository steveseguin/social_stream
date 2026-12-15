'use strict';

// Run: node tests/overlay-studio-script-tags.test.cjs
// Every script and stylesheet the Studio pages load carries a ?v= tag taken from the file's contents. A file edited
// without its tag leaves browsers and OBS on the old copy for hours. Fix with: node scripts/stamp-studio-scripts.cjs
const assert = require('assert');
const path = require('path');
const { stamp } = require('../scripts/stamp-studio-scripts.cjs');

const stale = stamp(path.resolve(__dirname, '..'), true);
assert.deepStrictEqual(stale, [], 'run "node scripts/stamp-studio-scripts.cjs" after editing Studio scripts');
console.log('overlay studio script tags are in step');
