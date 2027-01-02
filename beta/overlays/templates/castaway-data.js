/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Read only the island data and named WAVE resources from Sierra's downloadable edition. */
(function () {
	"use strict";
	var packageURL = "https://archive.org/cors/johncast/johncast.exe";
	var integrity = "sha256-qLsMFeN7Y72zD9ZugLHtAfc7rMXpEz2Ux+pZuzGycdo=";
	var cacheName = "ssn-johnny-castaway-v1";
	var packageSize = 1369131;
	var pending;

	// Canonical PKWARE DCL codes, in symbol order. The high nibble repeats a length.
	function codeTable(runs) {
		var lengths = [], counts = [], next = [], table = [];
		runs.forEach(function (run) {
			var length = run & 15;
			for (var i = 0; i <= (run >> 4); i++) {
				lengths.push(length);
				counts[length] = (counts[length] || 0) + 1;
			}
		});
		var code = 0;
		for (var n = 1; n < counts.length; n++) {
			code = (code + (counts[n - 1] || 0)) * 2;
			next[n] = code;
		}
		lengths.forEach(function (length, symbol) { table[(1 << length) + next[length]++] = symbol; });
		return table;
	}
	var lengths = codeTable([2, 35, 36, 53, 38, 23]);
	var distances = codeTable([2, 20, 53, 230, 247, 151, 248]);
	var baseLength = [3, 2, 4, 5, 6, 7, 8, 9, 10, 12, 16, 24, 40, 72, 136, 264];

	function expand(bytes, capacity) {
		var start = 30 + bytes[28]; // TSComp member header and its filename
		if (bytes[start] !== 0 || bytes[start + 1] !== 6) throw Error("Unknown archive format");
		var offset = start + 2, buffer = 0, available = 0, written = 0;
		var output = new Uint8Array(capacity);
		function bits(n) {
			while (available < n) {
				if (offset >= bytes.length) throw Error("Truncated archive");
				buffer |= bytes[offset++] << available;
				available += 8;
			}
			var value = buffer & ((1 << n) - 1);
			buffer >>>= n;
			available -= n;
			return value;
		}
		function symbol(table) {
			var node = 1;
			while (node < table.length) {
				node = node * 2 + (bits(1) ^ 1);
				if (table[node] !== undefined) return table[node];
			}
			throw Error("Invalid archive code");
		}
		while (true) {
			if (bits(1)) {
				var index = symbol(lengths);
				var length = baseLength[index] + bits(Math.max(0, index - 7));
				if (length === 519) break;
				var width = length === 2 ? 2 : 6;
				var distance = (symbol(distances) << width) + bits(width) + 1;
				if (distance > written || length > capacity - written) throw Error("Invalid archive distance or length");
				for (var i = 0; i < length; i++, written++) output[written] = output[written - distance];
			} else {
				if (written >= capacity) throw Error("Invalid archive length");
				output[written++] = bits(8);
			}
		}
		return output.subarray(0, written);
	}

	// The pinned edition's NE name table maps its WAVE ordinals to WAVESFX numbers.
	var waveNumbers = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25];
	function waveResources(bytes) {
		var view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
		function word(offset) { return view.getUint16(offset, true); }
		var header = view.getUint32(60, true);
		var table = header + word(header + 0x24);
		var unit = 1 << word(table), cursor = table + 2, sounds = {};
		while (word(cursor)) {
			var wave = word(cursor) === 0xf005, count = word(cursor + 2);
			cursor += 8;
			for (var i = 0; i < count; i++, cursor += 12) {
				if (!wave) continue;
				var sample = waveNumbers[word(cursor + 6) & 0x7fff];
				if (!sample) continue;
				var start = word(cursor) * unit;
				var size = view.getUint32(start + 4, true) + 8;
				if (size > word(cursor + 2) * unit || start + size > bytes.length) throw Error("Invalid sound resource");
				sounds[sample] = bytes.slice(start, start + size).buffer;
			}
		}
		return sounds;
	}

	async function unpack(buffer) {
		if (buffer.byteLength !== packageSize) throw Error("Unexpected Johnny Castaway edition");
		// The editor's file picker can supply an ArrayBuffer from the parent window.
		var zip = await JSZip.loadAsync(new Uint8Array(buffer));
		var files = await Promise.all(["RESOURCE.MAP", "RESOURCE.00$", "SCRANTIC.SC$"].map(function (name) {
			return zip.file(name).async("uint8array");
		}));
		var data = expand(files[1], 1175645);
		if (data.length !== 1175645 || files[0].length !== 1461) throw Error("Incomplete scene data");
		return { map: files[0].buffer, archive: data.buffer, sounds: waveResources(expand(files[2], 512 * 1024)) };
	}

	async function load(file) {
		var cache;
		try {
			cache = await caches.open(cacheName);
			var cached = !file && await cache.match(packageURL);
			if (cached) return await unpack(await cached.arrayBuffer());
		} catch (e) { /* Private browsers can disable storage. A bad entry can be replaced. */ }
		var bytes;
		if (file) {
			if (file.size !== packageSize) throw Error("Unexpected Johnny Castaway edition");
			bytes = await file.arrayBuffer();
			var hash = await crypto.subtle.digest("SHA-256", bytes);
			if ("sha256-" + btoa(String.fromCharCode.apply(null, new Uint8Array(hash))) !== integrity) throw Error("Unexpected Johnny Castaway edition");
		} else {
			var controller = new AbortController();
			var timeout = setTimeout(function () { controller.abort(); }, 30000);
			try {
				var download = await fetch(packageURL, { integrity: integrity, signal: controller.signal, credentials: "omit", referrerPolicy: "no-referrer" });
				if (!download.ok) throw Error("Download failed");
				bytes = await download.arrayBuffer();
			} finally { clearTimeout(timeout); }
		}
		var data = await unpack(bytes);
		if (cache) {
			try { await cache.put(packageURL, new Response(bytes)); } catch (e) { /* Playback works without a cache. */ }
		}
		return data;
	}
	window.CastawayData = {
		load: function (file) {
			if (!pending) pending = load(file).catch(function (err) { pending = null; throw err; });
			return pending;
		}
	};
})();
