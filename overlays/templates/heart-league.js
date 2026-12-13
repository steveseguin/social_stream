/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	// A small mascot is drawn from the viewer identity. No profile requests during tap storms.
	function mascot(key) {
		var seed = 0;
		for (var i = 0; i < key.length; i++) seed = (Math.imul(seed, 31) + key.charCodeAt(i)) >>> 0;
		var ink = "#19182f", palette = ["#ff838e", "#78dfef", "#c4a3ff", "#ffba75", "#86ecc4", "#ff96ce", "#a5c4ff"];
		var c = palette[seed % palette.length];
		var ears = [
			"M7 19L5 5Q6 1 17 12H27Q39 1 39 6L37 19",
			"M10 21Q0 6 8 2Q15 -1 19 14H25Q31 -2 37 3Q43 8 34 21",
			"M8 22C-6 8 13 1 17 13H27C32 1 50 9 36 21",
			"M7 22L4 12L14 15Q15 7 10 5Q22 4 23 12Q28 6 33 7L30 15L40 12L37 24"
		];
		return '<svg aria-hidden="true" viewBox="0 0 44 44" width="43" height="43">' +
			'<g fill="' + c + '"><path d="' + ears[(seed >>> 4) % 4] + 'Z"/><rect x="4" y="10" width="36" height="31" rx="15"/></g>' +
			'<path fill="white" opacity=".35" d="M9 18Q14 8 28 13Q19 12 9 18"/>' +
			'<path fill="#fff" opacity=".66" d="M8 29C8 21 15 19 22 22C30 19 36 21 36 29C36 42 8 42 8 29"/>' +
			'<g stroke="' + ink + '" stroke-width="3.6" stroke-linecap="round" fill="none">' +
			'<path d="M15 24v3M29 24v3"/><path stroke-width="1.8" d="' +
			(seed % 2 ? 'M19 30Q22 34 25 30' : 'M17 31Q20 33 22 30Q24 33 27 31') + '"/></g>' +
			'<path stroke="#ff6382" stroke-width="2.6" stroke-linecap="round" d="M10 30h2M32 30h2"/></svg>';
	}
	var crest = '<svg width="100" height="84" viewBox="0 0 100 84" aria-hidden="true">' +
		'<defs><linearGradient id="hl-gold" x2="0.3" y2="1"><stop stop-color="#fff8ae"/><stop offset=".51" stop-color="#ffc34c"/><stop offset="1" stop-color="#dd6817"/></linearGradient>' +
		'<linearGradient id="hl-pink" x2=".24" y2="1"><stop stop-color="#ffbbda"/><stop offset=".3" stop-color="#ff5688"/><stop offset="1" stop-color="#f41559"/></linearGradient></defs>' +
		'<g stroke="#311939" stroke-width="4" stroke-linejoin="round"><path fill="url(#hl-gold)" d="M24 32L16 10L35 16L46 2L57 17L78 10L69 35Z"/>' +
		'<path fill="#a81750" d="M47 32C18 2 -8 42 23 64L46 81L76 58C100 31 67 11 47 32Z"/></g>' +
		'<path fill="url(#hl-pink)" d="M45 36C19 5 -4 42 24 59L46 74L72 55C97 33 65 11 45 36Z"/>' +
		'<path fill="#fff3ff" d="M17 42C15 34 24 27 32 31Q23 32 20 42Z"/>' +
		'<path fill="#fffabe" d="M82 7L85 17L95 20L85 23L82 33L79 23L69 20L79 17ZM10 48L12 55L19 57L12 59L10 66L8 59L1 57L8 55Z"/>' +
		'<path fill="#fff" d="M39 42L54 38L49 47L58 45L39 65L43 53L35 55Z"/></svg>';
	SSO.heartScenes.heartleague = function (host, c) {
		var size = SSO.get("heartleague").sizeFor(c), limit = Math.round(c.rows);
		var palette = { berry: ["#ff4875", "#be144e"], blue: ["#489bff", "#3447cf"], mint: ["#23d5b5", "#007967"] }[c.team];
		SSO.addStyle(`
			.hl {position:absolute; top:0; left:0; width:420px; transform-origin:0 0; color:white; font:700 22px "Segoe UI",Arial,sans-serif; font-variant-numeric:tabular-nums}
			.hl * {box-sizing:border-box}
			.hl b {font-family:"Arial Black","Segoe UI",sans-serif; font-weight:900}
			.hl-header {position:absolute; left:12px; top:9px; width:397px; height:65px; border-radius:17px 19px 14px 13px; box-shadow:0 5px 0 #15152a, inset 0 2px 0 #ffffff4a;
				background:repeating-linear-gradient(118deg,transparent 0 11px,#fff1 11px 16px),linear-gradient(110deg,var(--a),var(--b)); transform:skew(-7deg)}
			.hl-header svg {position:absolute; top:-9px; left:3px; transform:skew(7deg) rotate(-8deg)}
			.hl-header b {display:block; margin:11px 13px 0 100px; font-size:30px; text-shadow:0 3px 0 #230c3a66; line-height:42px; text-transform:uppercase; white-space:nowrap; overflow:hidden; text-overflow:ellipsis}
			.hl-list {position:absolute; top:86px; left:12px; width:396px}
			.hl-row {position:absolute; width:100%; height:59px; display:flex; align-items:center; border-radius:11px; padding:0 16px 3px 6px; background:linear-gradient(110deg,#262840,#151627 80%); border:1px solid #ffffff30; box-shadow:0 2px 3px #0006; transition:transform .38s cubic-bezier(.2,.76,.32,1)}
			.hl-row::before {content:""; position:absolute; bottom:0; left:103px; right:15px; height:4px; background:#ffffff17}
			.hl-bar {position:absolute; bottom:0; left:103px; width:276px; height:4px; background:var(--a); transform-origin:left; transition:transform .33s}
			.hl-rank {width:44px; text-align:center; color:#bec2df; font-size:23px; font-style:italic}
			.hl-name {flex:1; min-width:0; padding:0 10px; overflow:hidden; white-space:nowrap; text-overflow:ellipsis}
			.hl-score {font-size:23px; letter-spacing:-.5px}
			.hl-heart {font:27px Arial; color:var(--a); margin-left:8px}
			.hl-site {position:absolute; left:82px; top:32px; width:17px; height:17px; padding:2px; border-radius:50%; background:#101222}
			.hl-row[data-rank="1"] {background:linear-gradient(109deg,#6b421d,#35263a 34%,#211c2d); border-color:#ffc558}
			.hl-row[data-rank="1"] .hl-score,.hl-row[data-rank="1"] .hl-rank {color:#ffdb77}
			.hl-row[data-rank="1"] .hl-bar {background:linear-gradient(90deg,#ff9845,#ffe885)}
			.hl-row[data-rank="2"] .hl-rank {color:#e7f1ff}
			.hl-row[data-rank="3"] .hl-rank {color:#ffa472}
			.hl-latest {position:absolute; left:21px; width:378px; height:45px; display:flex; align-items:center; padding:0 14px; font-size:19px; background:#151627f5; border-radius:12px; border-left:6px solid var(--a)}
			.hl-latest small {color:#d9dbf2; font-size:13px; font-weight:800; letter-spacing:1px}
			.hl-latest strong {color:white; font-size:19px}
			.hl-empty {padding:18px; text-align:center; background:#141527ee; border-radius:12px; color:#fff}
			@media (prefers-reduced-motion:reduce){.hl-row,.hl-bar{transition:none}}
		`, "hl-style");
		var el = document.createElement("div");
		el.className = "hl";
		el.style.setProperty("--a", palette[0]);
		el.style.setProperty("--b", palette[1]);
		el.innerHTML = '<div class="hl-header">' + crest + '<b></b></div><div class="hl-list"><div class="hl-empty">Tap like to take first place!</div></div>' +
			'<div class="hl-latest"><small>LATEST</small><span class="hl-name" dir="auto"></span><strong></strong></div>';
		host.appendChild(el);
		var list = el.querySelector(".hl-list"), empty = list.firstChild, latest = el.lastChild;
		var words = SSO.heartWords(c);
		if (c.wording !== "auto") empty.textContent = words.verb + " to take first place!";
		var heading = el.querySelector(".hl-header b");
		heading.textContent = c.title || "Top tappers";
		while (heading.scrollWidth > heading.clientWidth && parseInt(getComputedStyle(heading).fontSize) > 18) {
			heading.style.fontSize = (parseInt(getComputedStyle(heading).fontSize) - 1) + "px";
		}
		var reduce = window.matchMedia("(prefers-reduced-motion:reduce)").matches;
		function fit() {
			var scale = Math.min(host.clientWidth / size[0], host.clientHeight / size[1]);
			el.style.transform = "translateX(" + Math.max(0, (host.clientWidth - size[0] * scale) / 2) + "px) scale(" + scale + ")";
		}
		fit();
		window.addEventListener("resize", fit);
		SSO.onCleanup(host, function () { window.removeEventListener("resize", fit); });
		var rows = new Map(), leader, lastFlash = 0;
		function create(item) {
			var row = document.createElement("div");
			row.className = "hl-row";
			row.innerHTML = '<b class="hl-rank"></b>' + mascot(item.key) + '<span class="hl-name" dir="auto"></span>' +
				'<b class="hl-score"></b><span class="hl-heart">♥</span><i class="hl-bar"></i>';
			if (item.type === "tiktok" || item.type === "meetme") {
				var site = new Image();
				site.className = "hl-site";
				site.alt = item.type === "tiktok" ? "TikTok" : "MeetMe";
				site.src = "../sources/images/" + item.type + ".png";
				row.appendChild(site);
			}
			row.querySelector(".hl-heart").textContent = Array.from(words.icon).slice(0, 2).join("");
			list.appendChild(row);
			rows.set(item.key, row);
			return row;
		}
		// Scores only rise. A tap can displace at most one of the visible players.
		var top = [], players;
		function rank(row) {
			var old = top.indexOf(row);
			if (old >= 0) top.splice(old, 1);
			var at = 0;
			while (at < top.length && (top[at].score > row.score || top[at].score === row.score && top[at].order < row.order)) at++;
			if (at < limit) top.splice(at, 0, row);
			if (top.length > limit) top.pop();
		}
		function standings(state) {
			if (players === state.players) return;
			players = state.players;
			top = [];
			players.forEach(rank);
		}
		function tap(state, player, amount) {
			standings(state);
			var row = players.get(player.key);
			if (!row) {
				row = { key: player.key, order: players.size, type: player.type, score: 0 };
				players.set(player.key, row);
			}
			row.name = player.name;
			row.score += amount;
			rank(row);
			state.last = { key: row.key, amount: amount };
		}
		function update(state, delta) {
			standings(state);
			var last = state.last && players.get(state.last.key);
			empty.hidden = !!top.length;
			rows.forEach(function (row, key) {
				if (!top.some(function (p) { return p.key === key; })) { row.remove(); rows.delete(key); }
			});
			top.forEach(function (item, i) {
				var row = rows.get(item.key) || create(item);
				row.dataset.rank = i + 1;
				row.style.transform = "translateY(" + 64 * i + "px)";
				row.style.zIndex = limit - i;
				row.children[0].textContent = i + 1;
				row.children[2].textContent = item.name;
				row.children[3].textContent = item.score.toLocaleString("en-US");
				row.children[3].style.fontSize = item.score >= 1000000 ? "18px" : "";
				row.children[5].style.transform = "scaleX(" + item.score / top[0].score + ")";
				if (delta && last === item && !reduce && row.animate && Date.now() - lastFlash > 280) {
					lastFlash = Date.now();
					row.animate([{ filter: "brightness(1.85)" }, { filter: "brightness(1)" }], 425);
				}
			});
			if (delta && top.length && top[0].key !== leader) {
				if (window.SSNSound) SSNSound.cue(null, 3000);
				if (!reduce && el.animate) el.querySelector(".hl-header svg").animate([
					{ transform: "skew(7deg) rotate(-8deg)" },
					{ transform: "skew(7deg) rotate(6deg) scale(.86)" },
					{ transform: "skew(7deg) rotate(-8deg)" }
				], 430);
			}
			leader = top.length && top[0].key;
			latest.style.display = last && c.latest ? "flex" : "none";
			if (last && c.latest) {
				latest.style.top = (89 + top.length * 64) + "px";
				latest.children[1].textContent = last.name;
				latest.children[2].textContent = "+" + state.last.amount.toLocaleString("en-US");
			}
		}
		return { update: update, tap: tap };
	};
})();
