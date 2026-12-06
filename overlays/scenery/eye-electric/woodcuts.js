/* The original eye, hawkmoth and eclipse, drawn as moving paths at the current projection scale. */
(function () {
	"use strict";
	var Path2D = SSO.vectorInk ? SSO.vectorInk.Path : self.Path2D;
	var K = SSO.eyeInk,
		ink = K.ink,
		pen = K.pen,
		turn = K.turn,
		repeat = K.repeat,
		oval = K.oval;
	var black = "#211932",
		paper = "#ffdfa1",
		red = "#e95042",
		rose = "#cc60a7",
		teal = "#409c90",
		gold = "#f3a43b",
		mint = "#9ad6ba",
		TAU = 2 * Math.PI;
	var beams = repeat("M.39 -.014 Q.71 -.14 1.58 -.083 L1.58 -.025 Q.80 -.036 .39 .014Z", 40, 0);
	var reds = repeat("M.39 -.014 Q.71 -.14 1.58 -.083 L1.58 -.025 Q.80 -.036 .39 .014Z", 10, 0);
	var iris = repeat("M-.030 -.004 Q0 -.014 .037 -.006 L.044 .003 Q.014 -.001 -.030 .008Z", 54, 0.251);
	var irisGold = repeat("M-.030 -.004 Q0 -.014 .037 -.006 L.044 .003 Q.014 -.001 -.030 .008Z", 18, 0.251);
	var dots = new Path2D(),
		sparks = new Path2D();
	for (var i = 0; i < 90; i++) {
		var x = ((i * 79) % 117) / 48 - 1.2,
			y = ((i * 251) % 139) / 65 - 1.05,
			s = 0.005 + ((i * 7) % 13) / 780;
		if (i % 3) dots.addPath(oval(x, y, s * 0.43, s * 0.43));
		else
			sparks.addPath(K.path("M0 -1 Q.08 -.15 .72 0 Q.08 .10 0 1 Q-.08 .1 -.72 0 Q-.08 -.12 0 -1Z"), {
				a: s,
				d: s,
				e: x,
				f: y
			});
	}
	function ground(g, bg, stripe, t, passage) {
		g.fillStyle = bg;
		g.fillRect(-8, -8, 16, 16);
		turn(g, 0.09 * Math.sin(t * 0.59), function () {
			ink(g, beams, stripe);
			ink(g, reds, bg === black ? red : stripe);
		});
		ink(g, dots, paper);
		g.save();
		g.globalAlpha = 0.7 + 0.25 * Math.sin(t * 1.5);
		ink(g, sparks, paper);
		g.restore();
		if (passage) {
			g.save();
			g.scale(1 / 512, 1 / 512);
			K.drawPassage(g, passage, false, t);
			g.restore();
		}
	}
	var lid = "M-.84 0 Q-.043 -.624 .84 0 Q.04 .630 -.84 0Z",
		white = "M-.776 .002 Q.026 -.557 .776 -.004 Q.004 .555 -.776 .002Z";
	var lashes = [new Path2D(), new Path2D()],
		lash = K.path("M-.021 0 Q-.036 .085 -.02 .160 Q0 .126 .025 .014Z");
	for (var i = -7; i <= 7; i++) {
		var x = i * 0.097,
			y = 0.289 * (1 - (x / 0.77) * (x / 0.77)) + 0.039,
			a = -x * 0.91;
		lashes[i % 3 === 0 ? 1 : 0].addPath(lash, {
			a: Math.cos(a),
			b: Math.sin(a),
			c: -Math.sin(a),
			d: Math.cos(a),
			e: x,
			f: y
		});
	}
	function eye(g, t, inside, passage) {
		ground(g, black, "#573653", t, passage);
		var blink = Math.pow(Math.max(0, Math.sin(t * 0.93 - 0.9)), 9),
			open = 1 - 0.23 * blink;
		g.save();
		g.scale(1, open);
		for (var s = -1; s <= 1; s += 2) {
			g.save();
			g.scale(1, s);
			ink(g, lashes[0], gold, black, 0.006);
			ink(g, lashes[1], paper, black, 0.006);
			ink(g, "M-.84 .006 Q-.05 .77 .84 .006", null, gold, 0.012);
			ink(g, "M-.81 -.007 Q0 .67 .81 -.007", null, red, 0.016);
			g.restore();
		}
		ink(g, lid, red, black, 0.024);
		ink(g, white, paper, black, 0.013);
		g.save();
		g.clip(K.path(white));
		g.scale(1, 1 / open);
		pen(g, 0, 0, 0.3, 0.3, teal, black, 0.012);
		turn(g, 0.15 * Math.sin(t * 1.1), function () {
			ink(g, iris, mint);
			ink(g, irisGold, paper);
		});
		var r = 0.197 + 0.01 * Math.cos(t * 1.57);
		pen(g, 0, 0, r + 0.027, r + 0.027, black, red, 0.006);
		var pupil = oval(0, 0, r, r);
		K.fringe(g, pupil, inside);
		g.save();
		g.clip(pupil);
		inside();
		g.restore();
		pen(g, -0.16 + 0.015 * Math.sin(t), -0.148, 0.025, 0.01, paper);
		g.restore();
		g.restore();
	}
	var fore = "M.095 -.02 Q.28 -.38 .86 -.49 Q1.02 -.47 .859 -.263 Q.71 -.06 .48 .075 Q.31 .144 .095 .056Z";
	var hind =
		"M.092 .024 Q.42 -.02 .69 .119 Q.76 .223 .59 .315 Q.54 .364 .44 .312 Q.39 .48 .26 .55 Q.31 .39 .229 .314 Q.124 .266 .092 .024Z";
	var whorlCuts = repeat("M.24 0 Q.41 -.17 .83 -.05 L.97 .02 Q.57 -.05 .29 .07Z", 13, 0);
	var whorlLine = K.path("M.88 .03 C.92 -.53 .32 -.74 -.14 -.58 C-.74 -.36 -.65 .28 -.23 .4 C.15 .55 .45 .15 .22 -.04 C.08 -.19 -.08 -.1 -.07 .04");
	function spot(g, x, y, r, t, whorl) {
		g.save();
		g.translate(x, y);
		g.rotate(-0.35);
		pen(g, 0, 0, r * 1.38, r, black, gold, 0.007);
		pen(g, 0, 0, r * 0.97, r * 0.72, rose);
		g.scale(r, r * 0.72);
		turn(g, 0.18 * Math.sin(t * 1.2), function () {
			ink(g, whorlCuts, whorl ? gold : mint);
		});
		if (whorl) ink(g, whorlLine, null, paper, 0.076);
		else {
			pen(g, 0, 0, 0.52, 0.68 - 0.13 * Math.sin(t), "#173237");
			pen(g, -0.2, -0.23, 0.19, 0.11, paper);
		}
		g.restore();
	}
	var veins = new Path2D(),
		hindVeins = new Path2D();
	for (var i = 0; i < 10; i++) {
		veins.moveTo(0.085, 0.044);
		veins.quadraticCurveTo(0.28 + i * 0.074, -0.13, 0.323 + i * 0.074, -0.11 - i * 0.05);
		hindVeins.moveTo(0.108, 0.05);
		hindVeins.quadraticCurveTo(0.3, 0.17 + i * 0.019, 0.32 + i * 0.043, 0.57 - i * 0.03);
	}
	function wings(g, t) {
		for (var s = -1; s <= 1; s += 2) {
			g.save();
			g.scale(s, 1);
			g.translate(0.066, 0);
			g.rotate(0.115 * Math.sin(t * 1.82));
			g.scale(0.85 + 0.14 * Math.cos(t * 1.82), 1);
			ink(g, hind, mint, black, 0.021);
			g.save();
			g.clip(K.path(hind));
			ink(g, hindVeins, null, teal, 0.012);
			ink(g, "M.22 .42 Q.43 .19 .69 .17 L.70 .24 Q.50 .23 .24 .49Z", red);
			g.restore();
			spot(g, 0.459, 0.171, 0.074, t, true);
			g.rotate(-0.07 * Math.sin(t * 1.82 + 0.75));
			ink(g, fore, gold, black, 0.022);
			g.save();
			g.clip(K.path(fore));
			ink(g, "M.09 0 Q.41 -.174 .81 -.448 L.95 -.51 L.87 -.13 Q.48 -.19 .14 .08Z", red);
			ink(g, veins, null, black, 0.008);
			ink(g, "M.60 -.14 Q.75 -.19 .91 -.336 L.88 -.192 Q.74 -.093 .63 -.057Z", black);
			for (var j = 0; j < 6; j++) pen(g, 0.64 + 0.038 * j, -0.108 - 0.013 * j - 0.0038 * j * j, 0.008, 0.012, paper);
			g.restore();
			spot(g, 0.49, -0.133, 0.067, t, false);
			g.restore();
		}
	}
	var silk =
		"M0 -.215 C.073 -.144 .145 -.092 .212 -.025 Q.150 .048 .112 .144 Q.057 .190 0 .237 Q-.079 .175 -.129 .11 Q-.143 .050 -.211 -.025 Q-.098 -.123 0 -.215Z";
	function moth(g, t, inside, passage) {
		ground(g, "#163738", "#285352", t, passage);
		wings(g, t);
		var fold = 0.96 + 0.095 * Math.cos(t * 1.82);
		g.save();
		g.scale(fold, 1);
		for (var side = -1; side <= 1; side += 2) {
			g.save();
			g.scale(side, 1);
			ink(g, "M.012 -.224 Q.13 -.237 .375 -.26 Q.255 -.154 .208 -.019 Q.135 -.099 .012 -.203Z", gold, black, .009);
			ink(g, "M.206 -.018 Q.293 .082 .426 .167 Q.261 .161 .176 .128 L.021 .244 Q.096 .111 .206 -.018Z", teal, black, .009);
			ink(g, "M.070 -.190 Q.175 -.184 .293 -.228 M.113 -.148 Q.205 -.149 .246 -.189 M.091 .182 Q.201 .083 .320 .126", null, paper, .005);
			g.restore();
		}
		ink(g, silk, black, gold, 0.010);
		K.fringe(g, K.path(silk), inside);
		g.save();
		g.clip(K.path(silk));
		inside();
		g.restore();
		g.restore();
		for (var s = -1; s <= 1; s += 2) {
			g.save();
			g.scale(s, 1);
			g.rotate(0.047 * Math.sin(t * 1.82 + 0.7));
			ink(
				g,
				"M.032 -.205 Q.102 -.385 .263 -.427 M.124 -.342 l-.008 -.061 M.157 -.369 l.007 -.064 M.191 -.388 l.028 -.057",
				null,
				paper,
				0.008
			);
			g.restore();
		}
		pen(g, 0, -0.239, 0.067, 0.06, black, gold, 0.008);
		pen(g, -0.036, -0.254, 0.012, 0.014, red);
		pen(g, 0.036, -0.254, 0.012, 0.014, red);
		ink(g, "M-.045 .225 Q0 .40 .045 .225 Q0 .262 -.045 .225Z", mint, black, 0.009);
	}
	var curls = repeat(
		"M.339 -.069 C.51 -.087 .48 -.221 .716 -.174 Q.591 -.126 .599 -.059 Q.645 .005 .754 -.015 Q.61 .108 .499 .065 Q.423 .040 .339 .071Z",
		9,
		0
	);
	var tips = repeat("M.335 -.066 Q.49 -.055 .679 0 Q.529 .013 .335 .069Z", 9, 0, Math.PI / 9);
	var curlsInk = repeat("M.393 .010 Q.50 .007 .553 -.066 Q.588 -.120 .627 -.140", 9, 0);
	var corona = repeat("M-.020 -.011 Q.001 -.016 .019 -.007 L.024 .009 Q.006 .003 -.018 .019Z", 30, 0.248);
	function eclipse(g, t, inside, passage) {
		ground(g, "#6d2846", "#913a4d", t, passage);
		turn(g, 0.14 * Math.sin(t * 0.84), function () {
			ink(g, curls, gold, black, 0.015);
			ink(g, curlsInk, null, red, 0.012);
		});
		turn(g, -0.12 * Math.sin(t * 1.03), function () {
			ink(g, tips, red, black, 0.016);
		});
		pen(g, 0, 0, 0.37, 0.37, gold, black, 0.014);
		pen(g, 0, 0, 0.305, 0.305, red, black, 0.011);
		turn(g, t * 0.2, function () {
			ink(g, corona, paper);
		});
		pen(g, 0, 0, 0.221, 0.221, black, paper, 0.006);
		var disc = oval(0, 0, 0.205, 0.205);
		K.fringe(g, disc, inside);
		g.save();
		g.clip(disc);
		inside();
		g.restore();
	}
	var drawings = { eye: eye, moth: moth, eclipse: eclipse };
	SSO.eyeWoodcuts = function (g, name, t, inside, passage) {
		g.save();
		g.scale(512, 512);
		drawings[name](g, t, inside, passage);
		g.restore();
	};
})();
