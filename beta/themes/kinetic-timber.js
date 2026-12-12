/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
function createTimberTower(container, list, motion, reversed, ready) {
    "use strict";
    // Coordinates are relative to the bottom of the tower. A growing OBS window
    // moves the whole stack without imparting velocity to any of its bodies.
    var engine, rightWall, layoutFrame, physicsFrame, previous, accumulator = 0;
    var floorOffset = 0, anchorShift = 0, lastShift = 0, restShift = 0, stageWidth = 0, stageHeight = 0;
    // Blocks are designed at 18px type. A wide source scales them up so chat reads at stream size.
    var unit = 1, listLeft = 0;
    // The pile visibly gives under a landing, then springs back. It never feeds the solver.
    var give = 0, giveSpeed = 0, lastGive = 0, puffs = 0, pulls = 0, laneCount = 0;
    var blocks = new Map();
    var offcuts = [];
    // Where a knocked-out bottom plank was: an unseen wedge that lowers the pile instead of dropping it.
    var wedges = [];
    // Physics steps left in which resting boards are eased back toward their own place.
    var tidy = 0;
    var sizes = window.ResizeObserver && new ResizeObserver(scheduleLayout);
    var observed = new Set();
    var step = 1000 / 120;

    function scheduleLayout() {
        if (!layoutFrame) layoutFrame = requestAnimationFrame(layout);
    }
    function finishPulls() {
        offcuts.forEach(function (offcut) { offcut.el.remove(); });
        offcuts = [];
        wedges.forEach(function (wedge) { Matter.World.remove(engine.world, wedge.body); });
        wedges = [];
    }
    function lowerWedges() {
        for (var i = wedges.length - 1; i >= 0; i--) {
            var wedge = wedges[i];
            wedge.elapsed += step;
            var t = Math.min(1, wedge.elapsed / wedge.time);
            // Ease in no faster than the wood above can follow, and ease out so it is set down, not dropped.
            Matter.Body.setPosition(wedge.body, { x: wedge.x, y: wedge.y + (wedge.height + 2) * t * t * (3 - 2 * t) }, true);
            if (t === 1) {
                Matter.World.remove(engine.world, wedge.body);
                wedges.splice(i, 1);
                giveSpeed = Math.min(5 * unit, giveSpeed + .7 * unit);
            }
        }
    }
    function tidyPile() {
        // Landings nudge a pile outward a little each time. Ease resting boards back so it never spreads.
        blocks.forEach(function (block) {
            var body = block.body;
            if (body.isSleeping || body.plugin.timberFalling) return;
            var off = block.home - body.position.x;
            if (Math.abs(off) > 1) Matter.Body.translate(body, { x: Math.max(-.3 * unit, Math.min(.3 * unit, off * .02)), y: 0 });
        });
    }
    function dust(body, heavy) {
        if (motion.matches || puffs > 10) return;
        var size = 18 * unit;
        var y = floorOffset + anchorShift + body.bounds.max.y;
        var ends = [body.bounds.min.x, body.bounds.max.x];
        var bits = heavy ? 8 : 2;
        for (var i = 0; i < bits; i++) {
            var bit = document.createElement("i");
            var side = i % 2 ? 1 : -1;
            bit.setAttribute("aria-hidden", "true");
            bit.style.fontSize = size + "px";
            bit.style.top = y + "px";
            if (i < 2) {
                bit.className = "timber-dust" + (heavy ? " heavy" : "");
                bit.style.left = (listLeft + ends[i]) + "px";
                bit.style.setProperty("--drift", side);
            } else {
                // A tip knocks a few chips loose along the board's lower edge.
                bit.className = "timber-chip";
                var along = (i - 1.5) / (bits - 1);
                bit.style.left = (listLeft + ends[0] + (ends[1] - ends[0]) * along) + "px";
                bit.style.setProperty("--dx", (side * (1.2 + (i * 7 % 5) * .55)).toFixed(2) + "em");
                bit.style.setProperty("--dy", (-1.5 - (i * 5 % 4) * .6).toFixed(2) + "em");
                bit.style.setProperty("--spin", (side * (140 + i * 47)) + "deg");
            }
            container.appendChild(bit);
            puffs++;
            setTimeout(function (el) { el.remove(); puffs--; }, 760, bit);
        }
    }
    function landed(body) {
        var row = body.plugin.timberRow;
        var heavy = !!row && row.classList.contains("paid");
        var hit = Math.max(.45, Math.min(1.5, (body.plugin.timberSpeed || 0) / (17 * unit)));
        giveSpeed = Math.min(5 * unit, giveSpeed + (heavy ? 3.1 : 1.25) * unit * hit);
        dust(body, heavy);
    }
    function dampFaceContacts() {
        // Bleed off spin and sliding on a supported face. The solver handles the normal impulse.
        engine.pairs.list.forEach(function (pair) {
            if (!pair.isActive || Math.abs(pair.collision.normal.y) < .95) return;
            var upper = pair.bodyA.position.y < pair.bodyB.position.y ? pair.bodyA : pair.bodyB;
            var support = upper === pair.bodyA ? pair.bodyB : pair.bodyA;
            upper.plugin.timberLandingTop = null;
            if (!support.plugin.timberFalling) {
                if (upper.plugin.timberFalling) landed(upper);
                upper.plugin.timberFalling = false;
                if (upper.plugin.timberClap > 0) upper.plugin.timberClap--;
            }
            if (upper.isStatic || upper.isSleeping || upper.position.x < support.bounds.min.x ||
                upper.position.x > support.bounds.max.x) return;
            // Let a tilted board clap flat before the damping takes over.
            Matter.Body.setAngularVelocity(upper, upper.angularVelocity * (upper.plugin.timberClap > 0 ? .86 : .62));
            Matter.Body.setVelocity(upper, {
                x: support.velocity.x + (upper.velocity.x - support.velocity.x) * .36,
                y: upper.velocity.y
            });
        });
    }
    function rememberPose(block) {
        block.lastX = block.body.position.x;
        block.lastY = block.body.position.y;
        block.lastAngle = block.body.angle;
    }
    function frame(now) {
        physicsFrame = 0;
        if (motion.matches || document.hidden) return;
        accumulator += Math.max(0, now - previous);
        previous = Math.max(previous, now);
        // Bound catch-up work per paint. Keep any remaining foreground time for the next frame.
        var steps = Math.min(24, Math.floor(accumulator / step));
        for (var i = 0; i < steps; i++) {
            if (i === steps - 1) {
                blocks.forEach(rememberPose);
                lastShift = anchorShift;
                lastGive = give;
            }
            for (var o = offcuts.length - 1; o >= 0; o--) {
                offcuts[o].elapsed += step;
                if (offcuts[o].elapsed >= 300) offcuts.splice(o, 1)[0].el.remove();
            }
            blocks.forEach(function (block) {
                if (block.body.plugin.timberFalling) block.body.plugin.timberSpeed = block.body.velocity.y;
            });
            lowerWedges();
            Matter.Engine.update(engine, step);
            dampFaceContacts();
            if (tidy > 0) { tidy--; tidyPile(); }
            // A top-anchored stack changes its floor height with its contents.
            // Carry the on-screen pose across that reflow while the new plank drops.
            if (reversed && list.classList.contains("timber-pile")) {
                var roof = 0;
                blocks.forEach(function (block) {
                    var body = block.body, top = body.bounds.min.y;
                    if (body.plugin.timberLandingTop != null && !body.isSleeping)
                        top = Math.max(top, body.plugin.timberLandingTop);
                    roof = Math.min(roof, top);
                });
                restShift = Math.min(stageHeight, 14 - roof) - floorOffset;
            }
            anchorShift += (restShift - anchorShift) * .13;
            if (Math.abs(restShift - anchorShift) < .04) anchorShift = restShift;
            giveSpeed = giveSpeed * .7 - give * .11;
            give += giveSpeed;
            if (Math.abs(give) < .03 && Math.abs(giveSpeed) < .03) give = giveSpeed = 0;
            accumulator -= step;
        }
        if (paint()) physicsFrame = requestAnimationFrame(frame);
    }
    function paint() {
        var moving = offcuts.length > 0 || wedges.length > 0 || anchorShift !== restShift || give !== 0;
        // Show the position between the last two physics ticks at the display's own cadence.
        var mix = Math.max(0, Math.min(1, accumulator / step));
        var shift = anchorShift ? lastShift + (anchorShift - lastShift) * mix : 0;
        var sink = lastGive + (give - lastGive) * mix;
        offcuts.forEach(function (offcut) {
            // Knocked out sideways, the way a block leaves the bottom of a tower.
            var t = offcut.elapsed / 300, out = t * t;
            offcut.el.style.opacity = 1 - out;
            offcut.el.style.transform = "translate(" + (listLeft + offcut.left + offcut.side * offcut.reach * out).toFixed(2) + "px," +
                (floorOffset + shift + offcut.top + 9 * unit * out).toFixed(2) + "px) rotate(" +
                (offcut.angle + offcut.side * .07 * out).toFixed(5) + "rad)";
        });
        blocks.forEach(function (block, row) {
            var b = block.body;
            if (!b.isSleeping) moving = true;
            var fraction = b.isSleeping ? 1 : mix;
            var x = block.lastX + (b.position.x - block.lastX) * fraction;
            var y = block.lastY + (b.position.y - block.lastY) * fraction;
            var angle = block.lastAngle + (b.angle - block.lastAngle) * fraction;
            row.style.transform = "translate(" + (x - block.x).toFixed(2) + "px," +
                (y - block.y + shift + (b.plugin.timberFalling ? 0 : sink)).toFixed(2) + "px) rotate(" + angle.toFixed(5) + "rad)";
        });
        // The last painted pose is the actual contact pose. Resume here on the next arrival.
        return moving;
    }
    function pileDepth(placed, plank) {
        var depth = 0;
        placed.forEach(function (other) {
            if (plank.left < other.right && plank.right > other.left) depth = Math.max(depth, other.depth + other.height);
        });
        plank.depth = depth;
        placed.push(plank);
        return depth;
    }
    // Where a new board lands: the lowest footing, or the lowest level pair for a bridge.
    function lowestSpot(tops, span, order) {
        var spots = tops.length - span + 1, best = null;
        for (var i = 0; i < spots; i++) {
            var lane = (i + order) % spots, top = 0, low = -1e9;
            for (var q = lane; q < lane + span; q++) { top = Math.min(top, tops[q]); low = Math.max(low, tops[q]); }
            // A bridge laid across uneven footings would rest at a slant and tip what lands on it.
            if (low - top > 20 * unit) continue;
            if (!best || top > best.top + 6) best = { lane: lane, top: top };
        }
        return best;
    }
    // Repeatable per message, so a relayout never moves a board that has already landed.
    function scatter(order) { return ((order * 37) % 11 - 5) / 5; }
    function layout() {
        layoutFrame = 0;
        if (!container.clientWidth || !container.clientHeight) return;
        var rows = Array.from(list.querySelectorAll(".message"));
        if (reversed) rows.reverse();
        var newest = rows[rows.length - 1];
        var arriving = newest && !blocks.has(newest);
        var visible = [];
        if (!document.body.style.fontSize) {
            // A wide source is usually the whole canvas, so the default size grows with it. &font=PX still wins.
            var base = parseFloat(getComputedStyle(document.body).fontSize) || 18;
            list.style.fontSize = (base * Math.max(1, Math.min(2.2, container.clientWidth / 1477))).toFixed(2) + "px";
        }
        var listStyle = getComputedStyle(list);
        unit = (parseFloat(listStyle.fontSize) || 18) / 18;
        listLeft = list.getBoundingClientRect().left - container.getBoundingClientRect().left;
        var inset = parseFloat(listStyle.paddingLeft);
        var innerWidth = list.clientWidth - inset - parseFloat(listStyle.paddingRight);
        var wide = innerWidth >= 640 * unit;
        // A single tall stack needs lighter gravity to settle without creeping under its own weight.
        if (engine) engine.gravity.y = (wide ? 3.3 : 2) * unit;
        // A wider source gets more footings, so a full-width pile stays low instead of walling off the picture.
        var lanes = wide ? Math.max(2, Math.floor(innerWidth / (460 * unit))) : 1;
        var pitch = Math.min(460 * unit, innerWidth / lanes);
        // Keep the footings and their bridges in one place as older chat cycles out.
        var pileLeft = (list.clientWidth - lanes * pitch) / 2;
        var placed = [], pile = new Map(), pileHeight = 0;
        list.style.setProperty("--timber-space", (wide ? Math.min(innerWidth, pitch * 1.96) : innerWidth) + "px");
        list.classList.toggle("timber-pile", wide);
        if (wide) list.style.setProperty("--plank-pitch", pitch + "px");
        else list.style.removeProperty("height");
        // How high each footing stands now, from the wood itself.
        var tops = [];
        for (var lane = 0; lane < lanes; lane++) tops.push(0);
        if (laneCount !== lanes) {
            // A resize that changes the footings re-plans every board.
            rows.forEach(function (row) { delete row.dataset.timberSpan; row.classList.remove("timber-folded"); });
            laneCount = lanes;
        } else if (wide) blocks.forEach(function (block) {
            var bounds = block.body.bounds;
            for (var s = 0; s < lanes; s++) {
                var middle = pileLeft + (s + .5) * pitch;
                if (bounds.min.x < middle + pitch * .2 && bounds.max.x > middle - pitch * .2) tops[s] = Math.min(tops[s], bounds.min.y);
            }
        });
        var remaining = container.clientHeight - 34;
        for (var i = rows.length - 1; i >= 0; i--) {
            var row = rows[i];
            if (sizes && !observed.has(row)) { sizes.observe(row); observed.add(row); }
            var h = row.offsetHeight;
            // Keep older rows available for resize and moderation without simulating offscreen bodies.
            if (wide && remaining >= 0) {
                var order = Number(row.dataset.timberOrder) || 0;
                var plankWidth = parseFloat(getComputedStyle(row).width);
                // A board longer than one footing bridges two. Its place is decided once, when it arrives.
                var span = Number(row.dataset.timberSpan);
                if (!span) {
                    // A bridge has to cover most of both footings, or the next board lands half on a ledge.
                    span = plankWidth > pitch * 1.55 ? 2 : 1;
                    var spot = lowestSpot(tops, span, order);
                    if (!spot || (span === 1 && plankWidth > pitch * .96)) {
                        // Too short to bridge, or no level pair to rest on: fold the message into a thicker block on one footing.
                        row.classList.add("timber-folded");
                        plankWidth = parseFloat(getComputedStyle(row).width);
                        h = row.offsetHeight;
                        span = 1;
                        spot = lowestSpot(tops, 1, order);
                    }
                    row.dataset.timberLane = spot.lane;
                    row.dataset.timberSpan = span;
                    for (var q = spot.lane; q < spot.lane + span; q++) tops[q] = spot.top - h;
                }
                // Boards sit a little off square, like a pile stacked by hand.
                var center = pileLeft + (Number(row.dataset.timberLane) + span / 2) * pitch + scatter(order) *
                    (span > 1 ? pitch * .03 : Math.max(0, Math.min(pitch * .07, (pitch * .98 - plankWidth) / 2)));
                center = Math.max(inset + plankWidth / 2, Math.min(inset + innerWidth - plankWidth / 2, center));
                var place = { x: center, left: center - plankWidth / 2, right: center + plankWidth / 2, height: h };
                // Boards rest a little off level, so keep some headroom: the newest must never be cut off at the top.
                if (pileDepth(placed, place) + h > container.clientHeight - 34 - 28 * unit) remaining = -1;
                pile.set(row, place);
            } else remaining -= h;
            var fits = i === rows.length - 1 || remaining >= 0;
            if (!fits && arriving && blocks.has(row)) pull(row);
            row.classList.toggle("buried", !fits);
            if (fits) visible.push(row);
        }
        observed.forEach(function (row) {
            if (!list.contains(row)) { sizes.unobserve(row); observed.delete(row); }
        });
        if (wide) {
            placed = [];
            for (var k = visible.length - 1; k >= 0; k--) {
                var plank = visible[k];
                place = pile.get(plank);
                pileDepth(placed, place);
                plank.style.setProperty("--plank-left", place.left + "px");
                plank.style.setProperty("--plank-bottom", (parseFloat(listStyle.paddingBottom) + place.depth) + "px");
                pileHeight = Math.max(pileHeight, place.depth + place.height);
            }
            list.style.height = (pileHeight + parseFloat(listStyle.paddingTop) + parseFloat(listStyle.paddingBottom)) + "px";
        }
        if (!rows.length || motion.matches) finishPulls();
        if (!engine) return;
        var changed = false;
        var supportChanged = offcuts.length > 0 || wedges.length > 0;
        blocks.forEach(function (block, row) {
            if (visible.indexOf(row) === -1) {
                Matter.World.remove(engine.world, block.body);
                blocks.delete(row);
                row.style.removeProperty("transform");
                changed = true;
                supportChanged = true;
            }
        });
        if (!visible.length) { floorOffset = 0; anchorShift = lastShift = restShift = 0; return; }
        var oldFloor = floorOffset;
        floorOffset = list.getBoundingClientRect().bottom - container.getBoundingClientRect().top - parseFloat(listStyle.paddingBottom);
        var resized = stageWidth && (stageWidth !== list.clientWidth || stageHeight !== container.clientHeight);
        if (reversed && oldFloor && blocks.size && !resized) {
            anchorShift += oldFloor - floorOffset;
            lastShift += oldFloor - floorOffset;
        }
        stageWidth = list.clientWidth;
        stageHeight = container.clientHeight;
        Matter.Body.setPosition(rightWall, { x: stageWidth + 24, y: 0 });
        var depth = 0;
        for (var j = visible.length - 1; j >= 0; j--) {
            var el = visible[j], style = getComputedStyle(el);
            var width = parseFloat(style.width), height = parseFloat(style.height);
            var x = wide ? pile.get(el).x : inset + innerWidth / 2;
            var y = -(wide ? pile.get(el).depth : depth) - height / 2;
            depth += height;
            var block = blocks.get(el);
            if (block && (block.width !== width || block.height !== height)) {
                var angle = block.body.angle;
                Matter.Body.setAngle(block.body, 0);
                Matter.Body.scale(block.body, width / block.width, height / block.height);
                Matter.Body.setInertia(block.body, block.body.inertia * 2);
                Matter.Body.setAngle(block.body, angle);
                changed = true;
                supportChanged = true;
            }
            var seed = Number(el.dataset.timberOrder) || 0;
            // In a single tower the row stays centred in the page and only the wood sits off square.
            var dropX = wide ? x : x + scatter(seed) * Math.max(0, Math.min(innerWidth * .035, (innerWidth - width) / 2));
            if (!block) {
                var paid = el.classList.contains("paid");
                var solidTop = 0, clearTop = 0;
                blocks.forEach(function (other) {
                    var bounds = other.body.bounds;
                    if (bounds.min.x >= dropX + width / 2 || bounds.max.x <= dropX - width / 2) return;
                    clearTop = Math.min(clearTop, bounds.min.y);
                    if (!other.body.plugin.timberFalling) solidTop = Math.min(solidTop, bounds.min.y);
                });
                var landingY = Math.min(solidTop - height / 2, y);
                var headroom = stageHeight + landingY - height / 2 - 14;
                var drop = Math.max(54 * unit, Math.min((paid ? 320 : 250) * unit, stageHeight * .42, headroom));
                // In a burst, leave clearance above the falling wood without adding a full drop for every message.
                var spawnY = Math.min(landingY - drop, clearTop - height / 2 - 6);
                var body = Matter.Bodies.rectangle(dropX, spawnY, width, height, {
                    density: paid ? .0052 : .0032, friction: .85, frictionStatic: 1.5,
                    frictionAir: .006, restitution: 0, sleepThreshold: 24
                });
                Matter.Body.setInertia(body, body.inertia * 2);
                body.plugin.timberFalling = true;
                body.plugin.timberRow = el;
                // Physics steps during which the board may rock flat after first touching down.
                body.plugin.timberClap = 30;
                if (wide && reversed) body.plugin.timberLandingTop = landingY - height / 2;
                // Dropped a little askew: one end touches down first and the board claps flat.
                // The tilt is set by how far one end hangs low, so a long beam does not swing wildly.
                var lean = (seed * 7 + 2) % 9 - 4;
                if (!lean) lean = seed % 2 ? 2 : -2;
                var hang = (7 + Math.abs(lean) * 3.5) * unit;
                Matter.Body.setAngle(body, Math.min(.1, hang / width) * (lean < 0 ? -1 : 1));
                Matter.Body.setVelocity(body, { x: 0, y: 4 * unit });
                Matter.World.add(engine.world, body);
                block = { body: body };
                rememberPose(block);
                blocks.set(el, block);
                changed = true;
            }
            if (block.x !== x || block.y !== y) changed = true;
            block.x = x; block.y = y; block.width = width; block.height = height; block.home = dropX;
        }
        if (motion.matches || resized || adoptingRows) {
            anchorShift = lastShift = restShift = 0;
            give = giveSpeed = lastGive = 0;
            finishPulls();
            blocks.forEach(function (block, row) {
                Matter.Body.setPosition(block.body, { x: block.home, y: block.y });
                Matter.Body.setAngle(block.body, 0);
                Matter.Sleeping.set(block.body, true);
                block.body.plugin.timberFalling = false;
                rememberPose(block);
                row.style.removeProperty("transform");
            });
            return;
        }
        if (!changed) return;
        tidy = 300;
        if (supportChanged) blocks.forEach(function (block) { Matter.Sleeping.set(block.body, false); });
        if (!physicsFrame) {
            previous = performance.now();
            accumulator = 0;
            frame(previous);
        } else paint();
    }

    function pull(row) {
        if (!row.isConnected || row.classList.contains("buried") || !blocks.has(row) || motion.matches) return;
        if (offcuts.length > 2) offcuts.shift().el.remove();
        var block = blocks.get(row), body = block.body;
        blocks.delete(row);
        Matter.World.remove(engine.world, body);
        if (body.bounds.max.y > -3 * unit && Math.abs(body.angle) < .05) {
            // The bottom plank: let the pile down over the time a fall would take.
            var wedge = Matter.Bodies.rectangle(body.position.x, body.position.y, block.width, block.height,
                { isStatic: true, friction: .85, angle: body.angle });
            Matter.World.add(engine.world, wedge);
            wedges.push({ body: wedge, x: body.position.x, y: body.position.y, height: block.height, elapsed: 0,
                time: Math.max(200, Math.sqrt(5.5 * block.height / (engine.gravity.y * .001))) });
        }
        // The plank leaves with its writing on it.
        var wood = row.cloneNode(true);
        wood.removeAttribute("id");
        wood.removeAttribute("data-mid");
        wood.className = row.className + " timber-offcut";
        wood.setAttribute("aria-hidden", "true");
        wood.style.fontSize = getComputedStyle(row).fontSize;
        wood.style.minWidth = "0";
        wood.style.width = block.width + "px";
        wood.style.height = block.height + "px";
        container.appendChild(wood);
        // Out toward the nearer edge of the pile. A single tower sheds boards to alternate sides.
        var side = list.classList.contains("timber-pile") ? (body.position.x < stageWidth / 2 ? -1 : 1) : (pulls++ % 2 ? 1 : -1);
        offcuts.push({ el: wood, left: body.position.x - block.width / 2, top: body.position.y - block.height / 2,
            angle: body.angle, elapsed: 0, side: side, reach: Math.min(block.width * .45, 200 * unit) });
        paint();
    }
    new MutationObserver(scheduleLayout).observe(list, { childList: true });
    if (sizes) sizes.observe(container);
    window.addEventListener("resize", scheduleLayout);
    list.addEventListener("load", scheduleLayout, true);
    motion.addListener(scheduleLayout);
    document.addEventListener("visibilitychange", function () {
        if (document.hidden) {
            cancelAnimationFrame(physicsFrame);
            physicsFrame = 0;
        } else if (engine && !motion.matches && !physicsFrame) {
            previous = performance.now();
            frame(previous);
        }
    });
    scheduleLayout();
    var library = document.createElement("script");
    var adoptingRows = false;
    library.src = "../thirdparty/matter.min.js";
    library.onerror = ready;
    library.onload = function () {
        engine = Matter.Engine.create({ enableSleeping: true, positionIterations: 10, velocityIterations: 8 });
        engine.gravity.y = 3.3 * unit;
        var floor = Matter.Bodies.rectangle(0, 25, 100000, 50, { isStatic: true, friction: .85 });
        Matter.World.add(engine.world, floor);
        var wall = { isStatic: true, collisionFilter: { category: 2 } };
        rightWall = Matter.Bodies.rectangle(container.clientWidth + 24, 0, 48, 20000, wall);
        Matter.World.add(engine.world, [Matter.Bodies.rectangle(-24, 0, 48, 20000, wall), rightWall]);
        // If loading timed out, keep any planks the viewer has already seen in place.
        adoptingRows = !document.body.classList.contains("timber-loading");
        layout();
        adoptingRows = false;
        if (ready) ready();
    };
    document.head.appendChild(library);
    return { pull: pull };
}
