/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Pixel scenes and the optional read-only audience feed used by the arcade overlays. */
(function () {
	"use strict";
	var K = SSO.kit,
		glyphs = {},
		A = (SSO.arcade = {});
	A.ink = "#101320";
	A.rect = function (g, c, x, y, w, h) {
		g.fillStyle = c;
		g.fillRect(Math.round(x), Math.round(y), Math.ceil(w), Math.ceil(h));
	};
	A.line = function (g, c, x, y, xx, yy, width) {
		var dx = xx - x,
			dy = yy - y,
			n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
		g.fillStyle = c;
		width = width || 1;
		var horizontal = Math.abs(dx) >= Math.abs(dy),
			start = Math.round(horizontal ? x : y);
		var row = Math.round(horizontal ? y : x),
			last = start;
		// A run of adjacent art pixels takes one canvas call.
		for (var i = 1; i <= n + 1; i++) {
			var px = Math.round(x + (dx * i) / n),
				py = Math.round(y + (dy * i) / n);
			var next = horizontal ? px : py,
				nextRow = horizontal ? py : px;
			if (nextRow !== row || i > n) {
				var low = Math.min(start, last),
					length = Math.abs(last - start) + width;
				g.fillRect(horizontal ? low : row, horizontal ? row : low, horizontal ? length : width, horizontal ? width : length);
				row = nextRow;
				start = next;
			}
			last = next;
		}
	};
	A.poly = function (g, color, points) {
		g.fillStyle = color;
		g.beginPath();
		g.moveTo(points[0], points[1]);
		for (var i = 2; i < points.length; i += 2) {
			g.lineTo(points[i], points[i + 1]);
		}
		g.closePath();
		g.fill();
	};
	A.stamp = function (rows, palette) {
		var cv = document.createElement("canvas");
		cv.width = Math.max.apply(
			null,
			rows.map(function (r) {
				return r.length;
			})
		);
		cv.height = rows.length;
		var g = cv.getContext("2d");
		rows.forEach(function (r, y) {
			for (var x = 0; x < r.length; x++) {
				if (palette[r[x]]) {
					A.rect(g, palette[r[x]], x, y, 1, 1);
				}
			}
		});
		return cv;
	};
	A.label = function (g, value, x, y, color, scale, align, max) {
		var str = String(value),
			chars = Array.from(str.toUpperCase()),
			font = SSO.rpArt.FONT;
		scale = scale || 1;
		var width = (chars.length * 6 - 1) * scale;
		if (!chars.length) {
			return;
		}
		if (
			chars.some(function (c) {
				return c !== " " && !font[c];
			}) ||
			(max && width > max)
		) {
			g.save();
			g.font = "bold " + 9 * scale + "px monospace";
			g.textAlign = align || "left";
			g.textBaseline = "top";
			g.fillStyle = color;
			g.fillText(str, Math.round(x), Math.round(y - scale), max || 1000);
			g.restore();
			return;
		}
		x = Math.round(x - (align === "center" ? width / 2 : align === "right" ? width : 0));
		y = Math.round(y);
		var set = glyphs[color] || (glyphs[color] = {});
		chars.forEach(function (c) {
			if (c !== " ") {
				if (!set[c]) {
					set[c] = A.stamp(font[c].split("/"), { 1: color });
				}
				g.drawImage(set[c], x, y, 5 * scale, 7 * scale);
			}
			x += 6 * scale;
		});
	};
	A.screen = { key: "tv", label: "Screen", type: "select", group: "Look", default: "", options: K.CRT_OPTIONS };
	A.pace = { key: "speed", label: "Pace", type: "range", group: "Game", min: 0.5, max: 1.5, step: 0.1, default: 1 };
	A.roomFields = [
		{
			key: "session",
			label: "Chat session (optional)",
			type: "text",
			group: "Chat",
			help: "Use your Social Stream Ninja session ID to connect this overlay to chat."
		},
		{ key: "password", label: "Session password", type: "password", group: "Chat", show: { session: "!" }, keep: true }
	];
	A.preset = function (name, values, tags) {
		return { name: name, values: values || {}, tags: ["retro", "gaming", "arcade"].concat(tags || []) };
	};
	A.scene = function (host, c, draw, fps) {
		var sc = K.scene(host, { artPixel: 5, pixelated: true, fps: fps || 30, paced: true, fixedGrid: true, maxDelta: 0.16 }),
			elapsed = 0,
			resized = true;
		sc.onresize = function () {
			var zoom = Math.max(sc.hostW / 480, Math.min(sc.hostW / 224, sc.hostH / 180));
			if (!(zoom > 0)) {
				return;
			}
			resized = true;
			sc.cv.width = Math.max(1, Math.round(sc.hostW / zoom));
			sc.cv.height = Math.max(1, Math.round(sc.hostH / zoom));
			sc.cv.style.width = "100%";
			sc.cv.style.height = "100%";
		};
		sc.onresize();
		var tube = c.tv && K.crt(host, sc.cv, c.tv);
		if (tube) {
			SSO.onCleanup(host, tube.stop);
		} else if (c.tv) {
			var scan = document.createElement("div");
			scan.style.cssText =
				"position:absolute;inset:0;top:0;right:0;bottom:0;left:0;pointer-events:none;background:repeating-linear-gradient(transparent 0 3px,rgba(0,0,0,.17) 3px 4px)";
			host.appendChild(scan);
		}
		sc.frame = function (g, dt) {
			dt *= c.speed || 1;
			elapsed += dt;
			g.setTransform(1, 0, 0, 1, 0, 0);
			g.imageSmoothingEnabled = false;
			var painted = draw(g, sc.cv.width, sc.cv.height, dt, elapsed, resized);
			resized = false;
			if (tube && painted !== false) {
				tube.draw();
			}
		};
	};
	A.register = function (def, init) {
		def.size = [1920, 1080];
		def.sizeFor = K.stageSize;
		def.render = function (root, c, ctx) {
			var host = document.createElement("div");
			host.style.cssText = "position:absolute;left:0;right:0;top:0;bottom:0;overflow:hidden;background:#101320";
			root.appendChild(host);
			init(host, c, ctx);
		};
		SSO.register(def);
	};
	// Rank actual messages in a sliding window, preserving separate occurrences of identical text.
	A.audience = function (host, cfg, onEvent, onChat) {
		var recent = [],
			counts = new Map(),
			seen = new Set(),
			names = [],
			cursor = 0;
		var api = {
			top: function () {
				return names;
			},
			next: function (except) {
				for (var i = 0; i < names.length; i++) {
					var n = names[cursor++ % names.length][0];
					if (n !== except) {
						return n;
					}
				}
				return "";
			}
		};
		if (!cfg.session || !String(cfg.session).trim()) {
			return api;
		}
		function receive(data) {
			if (Array.isArray(data)) {
				data.forEach(receive);
				return;
			}
			if (!data || typeof data !== "object") {
				return;
			}
			if (onChat && (data.filtered || (data.target && data.target !== "null" && data.target !== "dock"))) {
				return;
			}
			if (data.private || data.type === "captions" || data.action || data.delete) {
				return;
			}
			if (onChat && (data.overlayNinja || Array.isArray(data.messages))) {
				receive(data.overlayNinja || data.messages);
				return;
			}
			if (data.content && typeof data.content === "object") {
				receive(data.content);
				return;
			}
			var ev = typeof data.event === "string" ? data.event.toLowerCase() : "";
			var name = typeof data.chatname === "string" ? Array.from(data.chatname.trim()).slice(0, 32).join("") : "";
			var kind = "";
			var hasChat = name && typeof data.chatmessage === "string" && data.chatmessage.trim();
			var paidChat = (ev === "superchat" && /^youtube(shorts)?$/.test(data.type)) ||
				(data.type === "twitch" && (!data.event || ev === "cheer"));
			if (onChat && hasChat && paidChat) {
				kind = "chat";
			} else if (ev === "new_follower" || ev === "follow" || ev === "followed") {
				kind = "follow";
			} else if (ev === "raid" || ev === "incoming_raid") {
				kind = "raid";
			} else if (
				/^(new_subscriber|subscription|subscribe|resub|sponsorship|subscription_gift|giftpurchase|jeweldonation|superchat|supersticker|cheer)$/.test(
					ev
				) ||
				data.hasDonation ||
				Number(data.donoValue) > 0
			) {
				kind = "support";
			} else if (!data.event && hasChat) {
				kind = "chat";
			}
			if (!kind) {
				return;
			}
			var id = data.id != null ? data.id : data.mid;
			if (id != null && id !== "") {
				var key = JSON.stringify([data.type || "", id]);
				if (seen.has(key)) {
					return;
				}
				seen.add(key);
				if (seen.size > 4096) {
					seen.delete(seen.values().next().value);
				}
			}
			if (kind === "chat") {
				if (onChat) {
					onChat(name, data);
					return;
				}
				recent.push(name);
				counts.set(name, (counts.get(name) || 0) + 1);
				if (recent.length > 200) {
					var old = recent.shift(),
						left = counts.get(old) - 1;
					if (left) {
						counts.set(old, left);
					} else {
						counts.delete(old);
					}
				}
				names = Array.from(counts.entries()).sort(function (a, b) {
					return b[1] - a[1];
				});
			} else if (onEvent) {
				onEvent(kind, name || "CHAT");
			}
		}
		A.connectFeed(host, cfg, receive, !!onChat);
		return api;
	};

	// Read-only session transport. Consumers that inspect batch/filter metadata need the whole relay envelope.
	A.connectFeed = function (host, cfg, receive, keepEnvelope, label) {
		if (!cfg.session || !String(cfg.session).trim()) return;
		var params = new URLSearchParams(location.search),
			room = String(cfg.session).trim(),
			frame,
			socket,
			retry,
			stopped = false;
		var relay = SocialStreamLocalServer.getChatRelayConfig(params);
		function connect() {
			if (stopped) {
				return;
			}
			try {
				socket = new WebSocket(relay.url);
			} catch (_) {
				return;
			}
			socket.onopen = function () {
				socket.send(JSON.stringify({ join: room.split(",")[0], in: relay.in, out: relay.out }));
			};
			socket.onmessage = function (event) {
				if (typeof event.data !== "string") {
					return;
				}
				var data;
				try {
					data = JSON.parse(event.data);
				} catch (_) {
					return;
				}
				if (data && (!data.target || data.target === "null" || data.target === "dock")) {
					receive(keepEnvelope ? data : data.overlayNinja || data);
				}
			};
			socket.onerror = function () {
				socket.close();
			};
			socket.onclose = function () {
				if (!stopped) {
					retry = setTimeout(connect, 3000);
				}
			};
		}
		var url = new URL("https://vdo.socialstream.ninja/?ln&salt=vdo.ninja&notmobile&solo&novideo&noaudio&label=dock&cleanoutput");
		function message(e) {
			if (frame && e.source === frame.contentWindow && e.origin === url.origin && e.data && e.data.dataReceived) {
				receive(e.data.dataReceived.overlayNinja);
			}
		}
		if (relay.enabled) {
			connect();
		} else {
			url.searchParams.set("room", room);
			if (label) url.searchParams.set("label", label);
			url.searchParams.set("view", room);
			url.searchParams.set("password", cfg.password || "false");
			if (params.has("lanonly")) {
				url.searchParams.set("lanonly", params.get("lanonly"));
			}
			frame = document.createElement("iframe");
			frame.hidden = true;
			frame.title = "Chat connection";
			frame.src = url.href;
			window.addEventListener("message", message);
			host.appendChild(frame);
		}
		SSO.onCleanup(host, function () {
			stopped = true;
			clearTimeout(retry);
			if (socket) {
				socket.onclose = null;
				socket.close();
			}
			window.removeEventListener("message", message);
			if (frame && frame.parentNode) {
				frame.parentNode.removeChild(frame);
			}
		});
	};
})();
