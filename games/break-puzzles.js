/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
    'use strict';
    var K = window.SSNArcade, D = window.SSNArcadeDisplay, game = document.body.dataset.game;
    var theme = {
        vowelvault: ['Vowel Vault', '#241443', '#ffd86a', 'Type the complete answer'],
        linkword: ['Link Word', '#102b3b', '#67efd1', 'Type the word that fits both sides'],
        mirrorflip: ['Mirror Flip', '#291743', '#ffb2df', 'Which numbered tile breaks the mirror?'],
        wiretrail: ['Wire Trail', '#112844', '#ffcf50', 'Which socket does the wire reach?'],
        gemmath: ['Gem Math', '#102f35', '#76f4ce', 'Type the value of the last row']
    }[game];
    var gold = '#ffdc73', ink = '#10162a', white = '#f9f9ff', accent = theme[2];
    var board = D.board(theme[0], 466, [theme[1], accent, white, accent]);
    var turn = K.num('turn', 25, 5, 180) * 1000;
    var round = 0, puzzle, previous, deck = [], winners, started, deadline, reveal;
    var colors = ['#ff637f', '#55d4ff', '#ffd961', '#65ebbc', '#b89aff'];
    var links = [
        'rain bow tie', 'snow ball park', 'basket ball room', 'book shelf life', 'light house boat',
        'sand castle wall', 'hot dog house', 'moon light bulb', 'tree house plant', 'tooth brush stroke',
        'pop corn field', 'air port hole', 'star fish tank', 'foot ball game', 'life guard dog',
        'butter fly trap', 'shoe lace curtain', 'camp fire truck', 'sun flower pot', 'door bell tower',
        'tea cup cake', 'coffee table tennis', 'jelly fish bowl', 'fire place mat', 'paper clip board',
        'back pack animal', 'black board game', 'play ground floor', 'space ship yard', 'lunch box office',
        'key board walk', 'hand bag pipe', 'head light switch', 'water fall guy', 'rock star dust',
        'sea horse shoe', 'ice cream cheese', 'blue bird cage', 'class room service', 'neck tie dye',
        'bed time zone', 'rain coat hanger', 'news paper plane', 'bee hive mind', 'wind mill stone',
        'side walk way', 'street light house', 'green house work', 'cheese cake stand', 'hair pin cushion',
        'speed boat race', 'post card trick', 'skate board meeting', 'grape fruit salad', 'teddy bear cub',
        'rail road trip', 'break fast food', 'jail bird bath', 'wood work shop', 'honey moon walk'
    ];
    function drawFrom(items) {
        if (!deck.length) {
            deck = items.slice();
            for (var i = deck.length - 1; i > 0; i--) {
                var k = Math.floor(Math.random() * (i + 1)), temp = deck[i];
                deck[i] = deck[k]; deck[k] = temp;
            }
            if (deck[deck.length - 1] === previous) deck.unshift(deck.pop());
        }
        previous = deck.pop();
        return previous;
    }
    function normalize(s) {
        var answer = String(s).toLowerCase().trim().replace(/^!/, '');
        return game === 'vowelvault' || game === 'linkword' ? answer.replace(/[ -]/g, '') : answer;
    }
    function wordRound() {
        var item, vowels = game === 'vowelvault';
        if (vowels) {
            if (!deck.length) {
                item = drawFrom(window.SSNQuizClues.filter(function (entry) {
                    return /^[a-z ]{4,14}$/i.test(entry[2]) && /[aeiou]/i.test(entry[2]);
                }));
            } else item = drawFrom();
        } else item = drawFrom(links).split(' ');
        var answer = item[vowels ? 2 : 1].toUpperCase();
        var letters = answer.split(''), hidden = [];
        letters.forEach(function (ch, i) { if (!vowels || /[AEIOU]/.test(ch)) hidden.push(i); });
        return {
            answer: answer,
            paint: function (g, elapsed, done) {
                var clue = vowels ? item[4][Math.min(item[4].length - 1, Math.floor(elapsed * 4))] : 'One word. Two phrases.';
                D.label(g, vowels ? item[0].toUpperCase() : clue, 360, 120, 23, accent, 'center');
                var w = Math.min(66, (vowels ? 610 : 315) / answer.length);
                var left = 360 - letters.length * w / 2;
                if (!vowels) {
                    D.label(g, item[0].toUpperCase(), left - 12, 204, 31, white, 'right', 144);
                    D.label(g, item[2].toUpperCase(), 732 - left, 204, 31, white, 'left', 144);
                }
                letters.forEach(function (ch, i) {
                    if (ch === ' ') return;
                    var x = left + i * w, missing = hidden.indexOf(i);
                    var show = done || missing < 0 || missing < Math.floor(elapsed * (hidden.length - 1));
                    D.panel(g, x + 2, 170, w - 5, 74, 10, show ? (missing < 0 ? white : accent) : '#FFFFFF16', show ? null : accent);
                    D.label(g, show ? ch : '_', x + w / 2, 206, Math.min(42, w * .72), show ? ink : accent, 'center');
                });
                D.label(g, vowels ? clue : item[0] + ' + ' + (done ? item[1] : '?') + '     /     ' + (done ? item[1] : '?') + ' + ' + item[2], 360, 295, 29, white, 'center', 616);
            }
        };
    }
    function gem(g, x, y, shape, radius) {
        g.save();
        g.translate(x, y);
        g.scale(radius, radius);
        var sides = [5, 4, 6, 3, 8][shape];
        g.beginPath();
        for (var i = 0; i < sides; i++) {
            var a = i * Math.PI * 2 / sides - Math.PI / 2;
            g.lineTo(Math.cos(a), Math.sin(a));
        }
        g.closePath();
        g.fillStyle = colors[shape]; g.fill();
        g.clip();
        g.fillStyle = '#0003';
        g.beginPath(); g.moveTo(-1, .2); g.lineTo(.2, .4); g.lineTo(.7, -.55); g.lineTo(1, 1); g.lineTo(-1, 1); g.fill();
        g.fillStyle = '#fff7';
        g.beginPath(); g.moveTo(-1, .2); g.lineTo(-.1, -.1); g.lineTo(.5, -.75); g.lineTo(-1, -.7); g.fill();
        g.restore();
    }
    function mathRound() {
        var shapes = K.pick([[0,1,2], [1,3,0], [4,2,3], [3,1,4], [2,0,1]]);
        var a = 1 + Math.floor(Math.random() * 9), b = 1 + Math.floor(Math.random() * 9), c = 1 + Math.floor(Math.random() * 9);
        var rows = [[0,0,0,3*a], [0,1,1,a+2*b], [2,2,1,2*c+b], [0,2,1,a+c+b]];
        return { answer: String(a+b+c), paint: function (g, elapsed, done) {
            rows.forEach(function (row, i) {
                var y = 119 + i * 64;
                D.panel(g, 116, y - 28, 488, 56, 12, i === 3 ? '#54f8b31f' : '#ffffff0c', i === 3 ? accent : null);
                for (var j = 0; j < 3; j++) {
                    gem(g, 176 + j * 110, y, shapes[row[j]], 25);
                    D.label(g, j < 2 ? '+' : '=', 233 + j * 110, y, 29, '#9bc4c6', 'center');
                }
                D.label(g, i < 3 || done ? row[3] : '?', 534, y, 35, i === 3 ? accent : white, 'center');
            });
        }};
    }
    function mirrorRound() {
        var tiles = Array.from({ length: 12 }, function () { return Math.floor(Math.random() * 5); });
        var odd = Math.floor(Math.random() * 12);
        return { answer: String(odd + 1), paint: function (g, elapsed, done) {
            D.panel(g, 358, 101, 4, 225, 2, accent);
            tiles.forEach(function (shape, i) {
                var x = 411 + (i % 4) * 70, y = 137 + Math.floor(i / 4) * 77, highlight = done && i === odd;
                D.panel(g, 720-x-32, y-34, 64, 68, 10, '#ffffff14');
                D.panel(g, x-32, y-34, 64, 68, 10, highlight ? '#ffdb62' : '#ffffff14');
                gem(g, 720-x, y, shape, 23);
                gem(g, x, y-9, i === odd ? (shape+1)%5 : shape, 20);
                D.label(g, i+1, x, y+20, 20, highlight ? ink : white, 'center');
            });
        }};
    }
    function wireRound() {
        var start = Math.floor(Math.random() * 5), paths = [[0], [1], [2], [3], [4]];
        for (var step = 0; step < 8; step++) {
            var first = step === 0 ? start : Math.floor(Math.random() * 5);
            var pair = Math.min(3, Math.max(0, paths[first][step] - Math.floor(Math.random() * 2)));
            paths.forEach(function (path) {
                var from = path[step];
                path.push(from === pair ? from + 1 : from === pair + 1 ? from - 1 : from);
            });
        }
        var answer = paths[start][8] + 1, wires, scale;
        function drawWires(g) {
            paths.forEach(function (path, i) {
                var y = 108 + i * 52;
                D.oval(g, 75, y, 17, 17, i === start ? accent : '#4f6a83');
                if (i === start) D.label(g, '▶', 74, y-1, 17, ink, 'center');
                D.panel(g, 612, y - 21, 49, 42, 11, white);
                D.label(g, i+1, 636, y, 28, ink, 'center');
                g.beginPath();
                g.moveTo(96, y);
                for (var col = 1; col < path.length; col++) {
                    var x = 96 + (col-1) * 64;
                    var next = 108 + path[col] * 52;
                    g.bezierCurveTo(x+26, y, x+38, next, x+64, next);
                    y = next;
                }
                g.lineCap = 'round';
                g.lineWidth = 20; g.strokeStyle = ink; g.stroke();
                g.lineWidth = 10; g.strokeStyle = '#7acfff'; g.stroke();
                g.lineWidth = 2; g.strokeStyle = '#ffffff90'; g.stroke();
            });
        }
        return { answer: String(answer), paint: function (g, elapsed, done) {
            // The crossing paths stay fixed until the next board or resize.
            var resolution = g.getTransform().a;
            if (!wires || resolution !== scale) {
                scale = resolution;
                wires = K.layer(640 * scale, 260 * scale, function (c) {
                    c.setTransform(scale, 0, 0, scale, -40 * scale, -82 * scale);
                    drawWires(c);
                });
            }
            g.drawImage(wires, 40, 82, wires.width / scale, wires.height / scale);
            if (!done) return;
            var y = 108 + (answer-1)*52;
            D.panel(g, 612, y - 21, 49, 42, 11, accent);
            D.label(g, answer, 636, y, 28, ink, 'center');
            // Trace the winning cable over the crossings so viewers can follow the answer.
            var path = paths[start];
            g.save();
            g.beginPath();
            g.moveTo(96, 108 + 52 * start);
            for (var col = 1; col < path.length; col++) {
                var x = 96 + (col-1) * 64;
                g.bezierCurveTo(x+26, 108+52*path[col-1], x+38, 108+52*path[col], x+64, 108+52*path[col]);
            }
            g.lineCap = 'round';
            g.lineWidth = 12; g.strokeStyle = accent; g.stroke();
            if (!K.calm) {
                g.setLineDash([10, 34]); g.lineDashOffset = -performance.now() * .08;
                g.lineWidth = 4; g.strokeStyle = white; g.stroke();
            }
            g.restore();
        }};
    }
    function begin(now) {
        round++;
        puzzle = game === 'mirrorflip' ? mirrorRound() : game === 'gemmath' ? mathRound() : game === 'wiretrail' ? wireRound() : wordRound();
        winners = [];
        started = now;
        deadline = now + turn;
        reveal = 0;
    }
    K.useVoterFaces = true;
    K.onChat(function (m) {
        if (reveal || m.private || m.event || m.receivedAt < started || m.receivedAt >= deadline || winners.length >= 3) return;
        if (normalize(m.text) !== normalize(puzzle.answer) || winners.indexOf(m.player) >= 0) return;
        winners.push(m.player);
        if (!K.calm) K.fx.burst(119 + (winners.length-1)*230, 420, accent, 26, 275);
    });
    begin(performance.now());
    K.loop(function (dt) {
        var now = performance.now();
        if (reveal) {
            if (now >= reveal) begin(now);
        } else if (winners.length === 3 || (now >= deadline && !K.hasQueuedChatBefore(deadline))) {
            reveal = now + 5300;
            if (window.SSNSound) SSNSound.cue(winners.length ? "answer" : "reveal");
            K.awardRound(winners);
        }
        K.fx.update(dt);
    }, function () {
        var left = Math.max(0, deadline - performance.now());
        var g = board.start('Round ' + round + '    ' + (reveal ? 'Result' : Math.ceil(left/1000) + 's'));
        K.bar(g, 28, 71, 664, 8, reveal ? 1 : left/turn, left < 5000 && !reveal ? '#ff637f' : accent);
        puzzle.paint(g, 1-left/turn, reveal);
        var prompt = reveal ? 'Answer: ' + puzzle.answer : theme[3];
        if (!winners.length) board.prompt(g, prompt, reveal ? 'Next puzzle coming up' : 'First three correct answers score');
        else {
            board.prompt(g, prompt, winners.map(function (p) { return K.short(p.name, 12); }).join('   /   '));
            D.panel(g, 15, 417, 690, 43, 12, theme[1]);
            winners.forEach(function (p, i) {
                var x = 45 + i * 226;
                K.face(g, p, x, 438, 18);
                D.label(g, K.short(p.name, 13), x + 26, 438, 21, i === 0 ? gold : white, 'left', 168);
            });
        }
        K.fx.draw(g);
    });
    if (K.demo) {
        K.every(function () {
            if (!reveal && performance.now() - started > turn * (.34 + .17 * winners.length)) {
                K.say(K.names[(round + winners.length) % K.names.length], puzzle.answer);
            }
        }, 800, 1600);
    }
    K.start();
})();
