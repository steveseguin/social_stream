/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
function createKineticChat(style, container, list, motion, reversed) {
    "use strict";
    var sequence = 0;
    var tower;
    var colors = ["#94ffcc", "#a5cbff", "#ffb298", "#f3b4ed", "#e4f38b"];
    var activeScans = [];
    var segmenter = window.Intl && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;

    if (style === "kinetic-timber") {
        // Lay out early messages offscreen until their first falling pose is ready.
        if (!motion.matches) document.body.classList.add("timber-loading");
        function showTimber() { document.body.classList.remove("timber-loading"); }
        var loadingTimeout = setTimeout(showTimber, 2500);
        var script = document.createElement("script");
        script.src = "kinetic-timber.js?v=2";
        script.onerror = showTimber;
        script.onload = function () {
            tower = createTimberTower(container, list, motion, reversed, function () {
                clearTimeout(loadingTimeout);
                showTimber();
            });
        };
        document.head.appendChild(script);
    }

    function printName(name) {
        var text = name.textContent;
        // Joined scripts need their shaping context. Print those names on one piece of paper.
        if (text.length > 48 || /[\u0590-\u109f\u1780-\u17ff\ua840-\ua8ff]/.test(text)) return;
        if (!segmenter && /[^\x20-\x7e]/.test(text)) return;
        var letters = segmenter ? Array.from(segmenter.segment(text), function (part) { return part.segment; }) : Array.from(text);
        name.textContent = "";
        name.setAttribute("aria-label", text);
        letters.forEach(function (letter, i) {
            var piece = document.createElement("span");
            piece.className = "scrap scrap-" + ((sequence + i * 3 + Math.floor(i / 3)) % 5);
            piece.textContent = letter;
            piece.setAttribute("aria-hidden", "true");
            name.appendChild(piece);
        });
    }

    function castName(name) {
        var text = name.textContent;
        var rotor = document.createElement("span");
        rotor.className = "alloy-rotor";
        name.textContent = "";
        name.appendChild(rotor);
        // The two readable faces share a rounded rim. Only the front contributes accessible text.
        for (var i = 0; i < 7; i++) {
            var face = document.createElement("span");
            face.className = i === 6 ? "alloy-front" : i === 0 ? "alloy-back" : "alloy-rim";
            face.style.setProperty("--depth", (i - 3) * .75 + "px");
            if (i === 6) face.textContent = text;
            else {
                face.setAttribute("aria-hidden", "true");
                face.dataset.name = text;
            }
            rotor.appendChild(face);
        }
    }

    function pixelMark(row, name) {
        var mark = document.createElement("canvas");
        mark.className = "phase-mark";
        mark.width = mark.height = 9;
        mark.setAttribute("aria-hidden", "true");
        var key = row.dataset.sourceType + "/" + name;
        var bits = 5381;
        for (var i = 0; i < key.length; i++) bits = (bits * 33) ^ key.charCodeAt(i);
        var g = mark.getContext("2d");
        if (!g) return;
        g.fillStyle = "#fff";
        for (var y = 1; y <= 7; y++) {
            for (var x = 1; x <= 4; x++) {
                if ((bits >>> ((y - 1) * 4 + x - 1)) & 1) {
                    g.fillRect(x, y, 1, 1);
                    g.fillRect(8 - x, y, 1, 1);
                }
            }
        }
        row.appendChild(mark);
    }
    function scan(row, color, mode) {
        if (motion.matches) return;
        if (activeScans.length >= 4) activeScans.shift().remove();
        var canvas = document.createElement("canvas");
        canvas.className = "phase-scan";
        canvas.setAttribute("aria-hidden", "true");
        canvas.width = Math.min(480, Math.max(1, Math.ceil(row.clientWidth / 2)));
        canvas.height = Math.min(180, Math.max(1, Math.ceil(row.clientHeight / 2)));
        var ctx = canvas.getContext("2d");
        if (!ctx) return;
        activeScans.push(canvas);
        row.appendChild(canvas);
        var grains = [];
        for (var i = 0; i < 90; i++) grains.push([Math.random(), Math.random(), Math.random()]);
        var start = performance.now();
        function draw(now) {
            var t = Math.min(1, (now - start) / 480);
            if (t >= 1 || !canvas.isConnected || motion.matches) {
                canvas.remove();
                var index = activeScans.indexOf(canvas);
                if (index >= 0) activeScans.splice(index, 1);
                return;
            }
            var progress = 1 - Math.pow(1 - t, 1.7);
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            grains.forEach(function (g) {
                var noise = (g[1] - .65) * (1 - t) * 62 + Math.sin(g[0] * 30 + t * 13) * 3;
                var x = progress * canvas.width + noise;
                var y = g[0] * canvas.height;
                if (mode === 1) x = canvas.width - x;
                if (mode === 2) { x = g[0] * canvas.width; y = (1 - progress) * canvas.height + noise * .4; }
                ctx.fillStyle = g[2] < .3 ? "#efffff" : color;
                ctx.globalAlpha = (1 - t) * (.45 + g[2] * .55);
                ctx.fillRect(Math.round(x), y, 1 + Math.floor(g[2] * 5), 1 + Math.floor(g[1] * 2));
            });
            requestAnimationFrame(draw);
        }
        requestAnimationFrame(draw);
    }

    function decorate(row, donation) {
        var index = sequence++;
        var color = colors[index % colors.length];
        row.style.setProperty("--foil", color);
        row.style.setProperty("--lean", ((index * 7 + 2) % 9 - 4) + "deg");
        row.style.setProperty("--grain", (index * 47 % 101) + "%");
        if (style === "kinetic-timber") {
            row.dataset.timberOrder = index;
            // The same chatter always gets the same timber.
            var who = (row.dataset.sourceType || "") + "/" + (row.dataset.chatname || ""), wood = 7;
            for (var c = 0; c < who.length; c++) wood = (wood * 31 + who.charCodeAt(c)) >>> 0;
            if (!donation) row.dataset.wood = wood % 4;
            var amount = row.querySelector(".donation"), text = row.querySelector(".text");
            if (amount && text) row.insertBefore(amount, text);
        } else {
            row.style.setProperty("--cut", (14 + index * 11 % 32) + "px");
            row.style.setProperty("--stagger", (2 + index * 5 % 12) + "px");
        }
        row.style.setProperty("--turn-time", (11 + index % 5) + "s");
        row.classList.toggle("paid", !!donation);
        var name = row.querySelector(".name");
        if (style === "kinetic-paste" && name) printName(name);
        if (style === "kinetic-alloy" && name) castName(name);
        if (style === "kinetic-phase") {
            var mode = index % 3;
            row.dataset.scan = mode;
            pixelMark(row, row.dataset.chatname || "");
            scan(row, donation ? "#ffdb7d" : color, mode);
        }
    }
    return {
        decorate: decorate,
        evict: function (row) { if (tower) tower.pull(row); },
        preview: function (render) {
            var samples = [
                ["Nova", "twitch", "Did you see that landing?"],
                ["Mika", "youtube", "Replay that last jump!"],
                ["Sol", "kick", "That's a new record."],
                ["Orbit", "youtube", "For the victory lap!", "$25"],
                ["Juniper", "twitch", "One more round?"],
                ["Mika", "youtube", "Count me in!"]
            ];
            var index = 0;
            function next() {
                var item = samples[index % samples.length];
                render({ id: "preview-" + index++, chatname: item[0], type: item[1], chatmessage: item[2],
                    hasDonation: item[3] || "", textonly: true }, "preview");
            }
            next();
            setInterval(next, 2000);
        }
    };
}
