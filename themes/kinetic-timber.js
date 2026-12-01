function createTimberTower(container, list, motion, reversed) {
    "use strict";
    // Coordinates are relative to the bottom of the tower. A growing OBS window
    // moves the whole stack without imparting velocity to any of its bodies.
    var engine, rightWall, offcut, layoutFrame, physicsFrame, previous, accumulator = 0;
    var floorOffset = 0, anchorShift = 0, lastShift = 0, restShift = 0, stageWidth = 0, stageHeight = 0;
    var blocks = new Map();
    var sizes = window.ResizeObserver && new ResizeObserver(scheduleLayout);
    var observed = new Set();
    var step = 1000 / 120;

    function scheduleLayout() {
        if (!layoutFrame) layoutFrame = requestAnimationFrame(layout);
    }
    function finishPull() {
        if (!offcut) return;
        Matter.World.remove(engine.world, offcut.body);
        offcut.el.remove();
        offcut = null;
    }
    function dampFaceContacts() {
        // A broad wood-on-wood impact loses energy. Leave a plank balanced on an
        // edge free to tip, but don't let alternating corner contacts act like springs.
        engine.pairs.list.forEach(function (pair) {
            if (!pair.isActive || Math.abs(pair.collision.normal.y) < .95) return;
            var upper = pair.bodyA.position.y < pair.bodyB.position.y ? pair.bodyA : pair.bodyB;
            var support = upper === pair.bodyA ? pair.bodyB : pair.bodyA;
            upper.plugin.timberLandingTop = null;
            if (upper.isStatic || upper.isSleeping || upper.position.x < support.bounds.min.x ||
                upper.position.x > support.bounds.max.x) return;
            var spin = support.angularVelocity + (upper.angularVelocity - support.angularVelocity) * .48;
            Matter.Body.setAngularVelocity(upper, spin);
            if (upper.velocity.y < support.velocity.y) {
                Matter.Body.setVelocity(upper, { x: upper.velocity.x, y: support.velocity.y });
            }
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
                if (offcut) offcut.lastX = offcut.body.position.x;
            }
            // A top-anchored stack changes its floor height with its contents.
            // Carry the on-screen pose across that reflow while the new plank drops.
            if (offcut) {
                offcut.elapsed += step;
                var t = Math.min(1, offcut.elapsed / 195);
                Matter.Body.setPosition(offcut.body, { x: offcut.x - offcut.travel * t * t, y: offcut.y });
                if (t === 1) finishPull();
            }
            Matter.Engine.update(engine, step);
            dampFaceContacts();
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
            accumulator -= step;
        }
        if (paint()) physicsFrame = requestAnimationFrame(frame);
    }
    function paint() {
        var moving = !!offcut || anchorShift !== restShift;
        // Show the position between the last two physics ticks at the display's own cadence.
        var mix = Math.max(0, Math.min(1, accumulator / step));
        var shift = anchorShift ? lastShift + (anchorShift - lastShift) * mix : 0;
        if (offcut) {
            var cutX = offcut.lastX + (offcut.body.position.x - offcut.lastX) * mix;
            if (offcut.foreground) offcut.el.style.opacity = Math.min(1, 2 * (1 - offcut.elapsed / 195));
            offcut.el.style.transform = "translate(" + (cutX - offcut.width / 2) + "px," +
                (floorOffset + shift + offcut.y - offcut.height / 2) + "px) rotate(" + offcut.body.angle + "rad)";
        }
        blocks.forEach(function (block, row) {
            var b = block.body;
            if (!b.isSleeping) moving = true;
            var fraction = b.isSleeping ? 1 : mix;
            var x = block.lastX + (b.position.x - block.lastX) * fraction;
            var y = block.lastY + (b.position.y - block.lastY) * fraction;
            var angle = block.lastAngle + (b.angle - block.lastAngle) * fraction;
            row.style.transform = "translate(" + (x - block.x).toFixed(2) + "px," +
                (y - block.y + shift).toFixed(2) + "px) rotate(" + angle.toFixed(5) + "rad)";
        });
        // The last painted pose is the actual contact pose. Resume here on the next arrival.
        return moving;
    }
    // Two adjacent half-plank spans form a footing. The next course can bridge the seam.
    function pileDepth(spans, slot, height) {
        var depth = Math.max(spans[slot] || 0, spans[slot + 1] || 0);
        spans[slot] = spans[slot + 1] = depth + height;
        return depth;
    }
    function layout() {
        layoutFrame = 0;
        if (!container.clientWidth || !container.clientHeight) return;
        var rows = Array.from(list.querySelectorAll(".message"));
        if (reversed) rows.reverse();
        var newest = rows[rows.length - 1];
        var arriving = newest && !blocks.has(newest);
        var visible = [];
        var listStyle = getComputedStyle(list);
        var inset = parseFloat(listStyle.paddingLeft);
        var innerWidth = list.clientWidth - inset - parseFloat(listStyle.paddingRight);
        var lanes = Math.max(1, Math.floor(innerWidth / 186));
        var wide = lanes > 1;
        var pitch = innerWidth / lanes;
        var spans = [], pile = new Map(), pileHeight = 0;
        list.classList.toggle("timber-pile", wide);
        if (wide) list.style.setProperty("--plank-pitch", pitch + "px");
        else list.style.removeProperty("height");
        var remaining = container.clientHeight - 34;
        for (var i = rows.length - 1; i >= 0; i--) {
            var row = rows[i];
            if (sizes && !observed.has(row)) { sizes.observe(row); observed.add(row); }
            var h = row.offsetHeight;
            // Keep older rows available for resize and moderation without simulating offscreen bodies.
            if (wide) {
                var order = Number(row.dataset.timberOrder) || 0;
                var pair = (Math.floor((lanes - 2) / 2) + Math.floor(order / 3)) % (lanes - 1);
                var slot = pair * 2 + [0, 2, 1][order % 3];
                var depth = pileDepth(spans, slot, h);
                if (depth + h > container.clientHeight - 34) remaining = -1;
                pile.set(row, { slot: slot, height: h });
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
            spans = [];
            for (var k = visible.length - 1; k >= 0; k--) {
                var plank = visible[k], place = pile.get(plank);
                place.depth = pileDepth(spans, place.slot, place.height);
                place.x = inset + (place.slot + 1) * pitch / 2;
                plank.style.setProperty("--plank-left", (place.x - parseFloat(getComputedStyle(plank).width) / 2) + "px");
                plank.style.setProperty("--plank-bottom", (parseFloat(listStyle.paddingBottom) + place.depth) + "px");
                pileHeight = Math.max(pileHeight, place.depth + place.height);
            }
            list.style.height = (pileHeight + parseFloat(listStyle.paddingTop) + parseFloat(listStyle.paddingBottom)) + "px";
        }
        if (!rows.length || motion.matches) finishPull();
        if (!engine) return;
        var changed = false;
        var supportChanged = !!offcut;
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
        var top = offcut ? offcut.body.bounds.min.y : 0;
        var depth = 0;
        for (var j = visible.length - 1; j >= 0; j--) {
            var el = visible[j], style = getComputedStyle(el);
            var width = parseFloat(style.width), height = parseFloat(style.height);
            var x = wide ? pile.get(el).x : inset + parseFloat(style.marginLeft) + width / 2;
            var y = -(wide ? pile.get(el).depth : depth) - height / 2;
            depth += height;
            var block = blocks.get(el);
            if (block && (block.width !== width || block.height !== height)) {
                Matter.Body.scale(block.body, width / block.width, height / block.height);
                changed = true;
                supportChanged = true;
            }
            if (!block) {
                var paid = el.classList.contains("paid");
                if (wide) {
                    top = 0;
                    blocks.forEach(function (other) {
                        var bounds = other.body.bounds;
                        if (bounds.min.x < x + width / 2 && bounds.max.x > x - width / 2)
                            top = Math.min(top, bounds.min.y);
                    });
                }
                var body = Matter.Bodies.rectangle(x, Math.min(top - height / 2, y) - (paid ? 76 : 54), width, height, {
                    density: paid ? .0024 : .0016, friction: .72, frictionStatic: 1.2,
                    frictionAir: .012, restitution: 0, sleepThreshold: 20
                });
                if (wide && reversed) body.plugin.timberLandingTop = Math.min(top - height, y - height / 2);
                var tilt = parseFloat(el.style.getPropertyValue("--lean")) || 0;
                Matter.Body.setAngle(body, tilt * .003);
                Matter.World.add(engine.world, body);
                block = { body: body };
                rememberPose(block);
                blocks.set(el, block);
                changed = true;
            }
            if (block.x !== x || block.y !== y) changed = true;
            block.x = x; block.y = y; block.width = width; block.height = height;
            top = Math.min(top, block.body.bounds.min.y);
        }
        if (motion.matches || resized || adoptingRows) {
            anchorShift = lastShift = restShift = 0;
            finishPull();
            blocks.forEach(function (block, row) {
                Matter.Body.setPosition(block.body, { x: block.x, y: block.y });
                Matter.Body.setAngle(block.body, 0);
                Matter.Sleeping.set(block.body, true);
                rememberPose(block);
                row.style.removeProperty("transform");
            });
            return;
        }
        if (!changed) return;
        if (supportChanged) blocks.forEach(function (block) { Matter.Sleeping.set(block.body, false); });
        if (!physicsFrame) {
            previous = performance.now();
            accumulator = 0;
            frame(previous);
        } else paint();
    }

    function pull(row) {
        if (!row.isConnected || row.classList.contains("buried") || !blocks.has(row) || motion.matches) return;
        finishPull();
        var block = blocks.get(row), body = block.body;
        blocks.delete(row);
        Matter.Body.setStatic(body, true);
        // In a pile, draw the wood out in front of its neighbors so it can't sweep them across the floor.
        var foreground = list.classList.contains("timber-pile");
        body.collisionFilter.mask = foreground ? 0 : 1;
        var wood = document.createElement("div");
        wood.className = "timber-offcut";
        wood.setAttribute("aria-hidden", "true");
        wood.style.width = block.width + "px";
        wood.style.height = block.height + "px";
        var surface = getComputedStyle(row);
        wood.style.background = surface.background;
        wood.style.borderColor = surface.borderColor;
        wood.style.fontSize = surface.fontSize;
        wood.style.setProperty("--grain", row.style.getPropertyValue("--grain"));
        container.appendChild(wood);
        offcut = { el: wood, body: body, x: body.position.x, lastX: body.position.x, y: body.position.y, elapsed: 0,
            width: block.width, height: block.height, foreground: foreground,
            travel: foreground ? block.width * .32 : body.position.x + block.width / 2 + 10 };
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
    library.onload = function () {
        engine = Matter.Engine.create({ enableSleeping: true, positionIterations: 10, velocityIterations: 8 });
        engine.gravity.y = 1.45;
        var floor = Matter.Bodies.rectangle(0, 25, 100000, 50, { isStatic: true, friction: .85 });
        Matter.World.add(engine.world, floor);
        var wall = { isStatic: true, collisionFilter: { category: 2 } };
        rightWall = Matter.Bodies.rectangle(container.clientWidth + 24, 0, 48, 20000, wall);
        Matter.World.add(engine.world, [Matter.Bodies.rectangle(-24, 0, 48, 20000, wall), rightWall]);
        // Chat can already be painted when the packaged library finishes loading.
        // Adopt those planks where they are instead of lifting and dropping them again.
        adoptingRows = true;
        layout();
        adoptingRows = false;
    };
    document.head.appendChild(library);
    return { pull: pull };
}
