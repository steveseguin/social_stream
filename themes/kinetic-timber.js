function createTimberTower(container, list, motion, reversed, ready) {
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
        offcut.el.remove();
        offcut = null;
    }
    function dampFaceContacts() {
        // Bleed off spin and sliding on a supported face. The solver handles the normal impulse.
        engine.pairs.list.forEach(function (pair) {
            if (!pair.isActive || Math.abs(pair.collision.normal.y) < .95) return;
            var upper = pair.bodyA.position.y < pair.bodyB.position.y ? pair.bodyA : pair.bodyB;
            var support = upper === pair.bodyA ? pair.bodyB : pair.bodyA;
            upper.plugin.timberLandingTop = null;
            if (!support.plugin.timberFalling) upper.plugin.timberFalling = false;
            if (upper.isStatic || upper.isSleeping || upper.position.x < support.bounds.min.x ||
                upper.position.x > support.bounds.max.x) return;
            Matter.Body.setAngularVelocity(upper, upper.angularVelocity * .62);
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
            }
            // A top-anchored stack changes its floor height with its contents.
            // Carry the on-screen pose across that reflow while the new plank drops.
            if (offcut) {
                offcut.elapsed += step;
                if (offcut.elapsed >= 160) finishPull();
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
            var t = offcut.elapsed / 160;
            offcut.el.style.opacity = 1 - t;
            offcut.el.style.transform = "translate(" + offcut.left + "px," +
                (floorOffset + shift + offcut.top + 8 * t * t) + "px) rotate(" + offcut.angle + "rad)";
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
    function pileDepth(placed, plank) {
        var depth = 0;
        placed.forEach(function (other) {
            if (plank.left < other.right && plank.right > other.left) depth = Math.max(depth, other.depth + other.height);
        });
        plank.depth = depth;
        placed.push(plank);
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
        var wide = innerWidth >= 640;
        var pitch = Math.min(520, innerWidth / 2);
        // Keep the two footings and their bridge in one place as older chat cycles out.
        var pileLeft = (list.clientWidth - 2 * pitch) / 2;
        var placed = [], pile = new Map(), pileHeight = 0;
        list.style.setProperty("--timber-space", innerWidth + "px");
        list.classList.toggle("timber-pile", wide);
        if (wide) list.style.setProperty("--plank-pitch", pitch + "px");
        else list.style.removeProperty("height");
        var remaining = container.clientHeight - 34;
        for (var i = rows.length - 1; i >= 0; i--) {
            var row = rows[i];
            if (sizes && !observed.has(row)) { sizes.observe(row); observed.add(row); }
            var h = row.offsetHeight;
            // Keep older rows available for resize and moderation without simulating offscreen bodies.
            if (wide && remaining >= 0) {
                var order = Number(row.dataset.timberOrder) || 0;
                // Alternate short boards over the two footings. A long board bridges both.
                var plankWidth = parseFloat(getComputedStyle(row).width);
                var center = plankWidth > pitch * 1.4 ? list.clientWidth / 2 : pileLeft + (order % 2 + .5) * pitch;
                center = Math.max(inset + plankWidth / 2, Math.min(inset + innerWidth - plankWidth / 2, center));
                var place = { x: center, left: center - plankWidth / 2, right: center + plankWidth / 2, height: h };
                if (pileDepth(placed, place) + h > container.clientHeight - 34) remaining = -1;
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
            if (!block) {
                var paid = el.classList.contains("paid");
                var solidTop = 0, clearTop = 0;
                blocks.forEach(function (other) {
                    var bounds = other.body.bounds;
                    if (bounds.min.x >= x + width / 2 || bounds.max.x <= x - width / 2) return;
                    clearTop = Math.min(clearTop, bounds.min.y);
                    if (!other.body.plugin.timberFalling) solidTop = Math.min(solidTop, bounds.min.y);
                });
                var landingY = Math.min(solidTop - height / 2, y);
                var headroom = stageHeight + landingY - height / 2 - 14;
                var drop = Math.max(54, Math.min(paid ? 285 : 235, stageHeight * .4, headroom));
                // In a burst, leave clearance above the falling wood without adding a full drop for every message.
                var spawnY = Math.min(landingY - drop, clearTop - height / 2 - 6);
                var body = Matter.Bodies.rectangle(x, spawnY, width, height, {
                    density: paid ? .0048 : .0032, friction: .85, frictionStatic: 1.5,
                    frictionAir: .008, restitution: 0, sleepThreshold: 24
                });
                Matter.Body.setInertia(body, body.inertia * 2);
                body.plugin.timberFalling = true;
                if (wide && reversed) body.plugin.timberLandingTop = landingY - height / 2;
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
        }
        if (motion.matches || resized || adoptingRows) {
            anchorShift = lastShift = restShift = 0;
            finishPull();
            blocks.forEach(function (block, row) {
                Matter.Body.setPosition(block.body, { x: block.x, y: block.y });
                Matter.Body.setAngle(block.body, 0);
                Matter.Sleeping.set(block.body, true);
                block.body.plugin.timberFalling = false;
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
        Matter.World.remove(engine.world, body);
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
        offcut = { el: wood, left: body.position.x - block.width / 2,
            top: body.position.y - block.height / 2, angle: body.angle, elapsed: 0 };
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
        engine.gravity.y = 2;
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
