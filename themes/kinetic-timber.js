function createTimberTower(container, list, motion, reversed) {
    "use strict";
    // Coordinates are relative to the bottom of the tower. A growing OBS window
    // moves the whole stack without imparting velocity to any of its bodies.
    var engine, rightWall, offcut, layoutFrame, physicsFrame, previous, accumulator = 0;
    var floorOffset = 0, anchorShift = 0, lastShift = 0, stageWidth = 0, stageHeight = 0;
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
            anchorShift *= .87;
            if (Math.abs(anchorShift) < .04) anchorShift = 0;
            if (offcut) {
                offcut.elapsed += step;
                var t = Math.min(1, offcut.elapsed / 195);
                Matter.Body.setPosition(offcut.body, { x: offcut.x - offcut.travel * t * t, y: offcut.y });
                if (t === 1) finishPull();
            }
            Matter.Engine.update(engine, step);
            dampFaceContacts();
            accumulator -= step;
        }
        if (paint()) physicsFrame = requestAnimationFrame(frame);
    }
    function paint() {
        var moving = !!offcut || !!anchorShift;
        // Show the position between the last two physics ticks at the display's own cadence.
        var mix = Math.max(0, Math.min(1, accumulator / step));
        var shift = anchorShift ? lastShift + (anchorShift - lastShift) * mix : 0;
        if (offcut) {
            var cutX = offcut.lastX + (offcut.body.position.x - offcut.lastX) * mix;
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
    function layout() {
        layoutFrame = 0;
        if (!container.clientWidth || !container.clientHeight) return;
        var rows = Array.from(list.querySelectorAll(".message"));
        if (reversed) rows.reverse();
        var newest = rows[rows.length - 1];
        var arriving = newest && !blocks.has(newest);
        var visible = [];
        var remaining = container.clientHeight - 34;
        for (var i = rows.length - 1; i >= 0; i--) {
            var row = rows[i];
            if (sizes && !observed.has(row)) { sizes.observe(row); observed.add(row); }
            var h = row.offsetHeight;
            // Keep older rows available for resize and moderation without simulating offscreen bodies.
            var fits = i === rows.length - 1 || h <= remaining;
            remaining -= h;
            if (!fits && arriving && blocks.has(row)) pull(row);
            row.classList.toggle("buried", !fits);
            if (fits) visible.push(row);
        }
        observed.forEach(function (row) {
            if (!list.contains(row)) { sizes.unobserve(row); observed.delete(row); }
        });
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
        if (!visible.length) { floorOffset = 0; anchorShift = lastShift = 0; return; }
        var listStyle = getComputedStyle(list);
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
            var x = parseFloat(listStyle.paddingLeft) + parseFloat(style.marginLeft) + width / 2;
            var y = -depth - height / 2;
            depth += height;
            var block = blocks.get(el);
            if (block && (block.width !== width || block.height !== height)) {
                Matter.Body.scale(block.body, width / block.width, height / block.height);
                changed = true;
                supportChanged = true;
            }
            if (!block) {
                var paid = el.classList.contains("paid");
                var body = Matter.Bodies.rectangle(x, Math.min(top - height / 2, y) - (paid ? 76 : 54), width, height, {
                    density: paid ? .0024 : .0016, friction: .72, frictionStatic: 1.2,
                    frictionAir: .012, restitution: 0, sleepThreshold: 20
                });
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
            anchorShift = lastShift = 0;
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
        body.collisionFilter.mask = 1; // Slide through the side stop while still supporting the pile.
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
            width: block.width, height: block.height, travel: body.position.x + block.width / 2 + 10 };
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
