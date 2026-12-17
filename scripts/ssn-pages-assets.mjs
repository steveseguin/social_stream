// Serve the original asset URLs from the file list shipped with each Pages release.
const PAGES = "https://socialstream.ninja/";
const CDN = "https://largefiles.socialstream.ninja/";
const LIST_SECONDS = 30;
const REQUEST_HEADERS = ["Range", "If-Range", "If-None-Match", "If-Modified-Since", "If-Match", "If-Unmodified-Since"];
const lists = new Map();

async function filesFor(edition, refresh = false) {
	const now = Date.now();
	const previous = lists.get(edition);
	if (refresh) {
		// A new page may request a file added after this isolate cached its list.
		// Bound repeat misses without keeping visitor-supplied names in memory.
		if (!previous || now - previous.checked < 5000) return previous && previous.files;
	} else if (previous && now - previous.time < LIST_SECONDS * 1000) {
		return previous.files;
	}

	// Keep only parsed data between requests. Both beta URLs use the same list.
	try {
		const options = { redirect: "manual" };
		if (refresh) {
			options.cache = "no-cache";
			if (previous.etag) options.headers = { "If-None-Match": previous.etag };
		} else {
			options.cf = { cacheTtlByStatus: { "200": LIST_SECONDS, "400-599": -1 } };
		}
		const response = await fetch(PAGES + edition + "pages-assets.json", options);
		if (response.status === 404) {
			// Full Pages build. Avoid a new list request for every asset.
			lists.set(edition, { time: now, files: null });
			return null;
		}
		if (response.status === 200) {
			const list = await response.json();
			if (list.version === 1 && list.files && typeof list.files === "object" && !Array.isArray(list.files)) {
				lists.set(edition, {
					time: now, checked: refresh ? Date.now() : 0,
					etag: response.headers.get("ETag"), files: list.files
				});
				return list.files;
			}
		}
	} catch {
		// A brief Pages outage need not interrupt an active overlay.
	}
	// Parallel requests for new files must be able to refresh until a check completes.
	if (refresh) previous.checked = Date.now();
	return previous && now - previous.time < 300000 ? previous.files : null;
}

function assetHeaders(request) {
	const headers = new Headers();
	for (const name of REQUEST_HEADERS) {
		if (request.headers.has(name)) headers.set(name, request.headers.get(name));
	}
	if (headers.has("Range")) headers.set("Accept-Encoding", "identity");
	return headers;
}

async function serveAsset(request, key, digest) {
	// Send only cache and range headers, without viewer credentials or query parameters.
	const file = await fetch(CDN + key, {
		method: request.method, headers: assetHeaders(request), redirect: "manual",
		cf: { cacheEverything: true, cacheTtlByStatus: { "400-599": -1 } }
	});
	if (![200, 206, 304, 412, 416].includes(file.status) || /^text\/html/i.test(file.headers.get("Content-Type"))) {
		return null;
	}

	// Only the content-addressed URL is immutable. Stream the body, including partial video.
	const outgoing = new Headers({
		"Access-Control-Allow-Origin": "*",
		"Access-Control-Expose-Headers": "ETag, Content-Length, Accept-Ranges, Content-Range",
		"Cache-Control": file.status >= 400 ? "no-store" : "public, max-age=60, must-revalidate",
		"X-SSN-Asset-SHA256": digest
	});
	for (const name of ["Content-Type", "Content-Encoding", "Content-Length", "Content-Range", "Accept-Ranges", "ETag", "Last-Modified", "Vary"]) {
		if (file.headers.has(name)) outgoing.set(name, file.headers.get(name));
	}
	return new Response(file.body, { status: file.status, headers: outgoing });
}

export default {
	async fetch(request) {
		const url = new URL(request.url);
		const betaHost = url.hostname === "beta.socialstream.ninja";
		if ((!betaHost && url.hostname !== "socialstream.ninja") || !["GET", "HEAD", "OPTIONS"].includes(request.method)) {
			return fetch(request);
		}
		const betaPath = !betaHost && url.pathname.startsWith("/beta/");
		let name = url.pathname.slice(betaPath ? 6 : 1);
		if (!/^(thirdparty|audio|overlays\/scenery)\//.test(name)) return fetch(request);
		try {
			name = decodeURIComponent(name);
		} catch {
			return fetch(request);
		}

		const edition = betaHost || betaPath ? "beta/" : "";
		let files = await filesFor(edition);
		if (files && !files[name]) files = await filesFor(edition, true);
		const key = files && files[name];
		const match = typeof key === "string" && /^pages-assets\/v1\/([a-f0-9]{64})\.[a-z0-9]+$/.exec(key);
		if (!match) return fetch(request);
		if (request.method === "OPTIONS") {
			return new Response(null, { status: 204, headers: {
				"Access-Control-Allow-Origin": "*",
				"Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
				"Access-Control-Allow-Headers": REQUEST_HEADERS.join(", ")
			} });
		}

		try {
			const asset = await serveAsset(request, key, match[1]);
			if (asset) return asset;
		} catch {
			// The full Pages copy remains available during staged rollout.
		}
		try {
			// The beta hostname normally redirects audio and drops Range. Use its Pages copy directly.
			const original = betaHost ? await fetch(PAGES + "beta" + url.pathname, {
				method: request.method, headers: assetHeaders(request), redirect: "manual"
			}) : await fetch(request);
			if (original.status !== 404) return original;
		} catch {
			// Both copies are unavailable. Keep the error out of the browser cache.
		}
		return new Response(null, { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "30" } });
	}
};
