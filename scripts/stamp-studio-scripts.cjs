'use strict';

// Run after editing any Overlay Studio script or stylesheet:  node scripts/stamp-studio-scripts.cjs
// Check only, changing nothing:                               node scripts/stamp-studio-scripts.cjs --check
//
// The Studio pages load each script as file.js?v=<tag>. A browser keeps a script for hours, so a file that changes
// while its tag stays the same leaves visitors (and OBS) running the old copy next to new ones. The tag is the first
// ten hex digits of the file's SHA-256, so it changes exactly when the file does. The viewer version in editor.html
// is restamped the same way scripts/build-studio-designs.cjs does it.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PAGES = ['view.html', 'editor.html', 'index.html', 'audio.html'];
const TAGGED = /((?:src|href)=")([^"?:]+\.(?:js|css))\?v=([0-9a-f]+)"( data-download-hash="[^"]*")?/g;

function viewerVersion(studio) {
	const viewer = fs.readFileSync(path.join(studio, 'view.html'), 'utf8').replace(/\r\n/g, '\n');
	const hash = crypto.createHash('sha256').update(viewer);
	for (const script of viewer.matchAll(/<script\b[^>]*\bsrc="([^"?]+)(?:\?[^"]*)?"/g)) {
		hash.update('\0').update(fs.readFileSync(path.resolve(studio, script[1]), 'utf8').replace(/\r\n/g, '\n'));
	}
	return hash.digest('hex');
}

// Returns what is (or was) out of step, one line each. With check, nothing is written.
function stamp(root, check) {
	const studio = path.join(root, 'overlays');
	const tags = {};
	const stale = [];
	function digestOf(script) {
		if (!(script in tags)) {
			const file = path.resolve(studio, script);
			tags[script] = fs.existsSync(file) ? crypto.createHash('sha256').update(fs.readFileSync(file)).digest() : null;
		}
		return tags[script];
	}
	for (const page of PAGES) {
		const file = path.join(studio, page);
		// latin1 keeps every byte, and the file's own line endings, exactly as they are.
		const before = fs.readFileSync(file, 'latin1');
		const after = before.replace(TAGGED, (all, head, script, old, download) => {
			const digest = digestOf(script);
			if (!digest) { return all; }
			const tag = digest.toString('hex').slice(0, 10);
			// Only the editor's download fetches use integrity checks. Hosted scripts keep their normal loading rules.
			const tail = download ? ' data-download-hash="sha256-' + digest.toString('base64') + '"' : '';
			const updated = head + script + '?v=' + tag + '"' + tail;
			if (updated === all) { return all; }
			stale.push(page + ': ' + script + ' ' + old + ' -> ' + tag);
			return updated;
		});
		if (after !== before && !check) { fs.writeFileSync(file, after, 'latin1'); }
	}
	const editorFile = path.join(studio, 'editor.html');
	const editor = fs.readFileSync(editorFile, 'latin1');
	const meta = /<meta name="ssn-studio-viewer" content="([^"]*)">/;
	const found = meta.exec(editor);
	// In a check the pages are untouched, so the viewer version can only be compared once the tags are in step.
	if (found && !(check && stale.length)) {
		const version = viewerVersion(studio);
		if (found[1] !== version) {
			stale.push('editor.html: viewer version ' + found[1].slice(0, 10) + ' -> ' + version.slice(0, 10));
			if (!check) { fs.writeFileSync(editorFile, editor.replace(meta, '<meta name="ssn-studio-viewer" content="' + version + '">'), 'latin1'); }
		}
	}
	return stale;
}

module.exports = { stamp };

if (require.main === module) {
	const check = process.argv.indexOf('--check') !== -1;
	const stale = stamp(path.resolve(__dirname, '..'), check);
	if (!stale.length) {
		console.log('Overlay Studio script tags are in step.');
	} else {
		console.log((check ? 'Out of step:\n' : 'Updated:\n') + stale.join('\n'));
		if (check) { process.exitCode = 1; }
	}
}
