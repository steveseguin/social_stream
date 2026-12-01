function createTimberTower(container, list, motion, reversed) {
    "use strict";
    // Coordinates are relative to the bottom of the tower. A growing OBS window
    // moves the whole stack without imparting velocity to any of its bodies.
    var engine, offcut, layoutFrame, physicsFrame, stopAt, previous, accumulator;
    var blocks = new Map();
    var sizes = window.ResizeObserver && new ResizeObserver(scheduleLayout);
    var observed = new Set();
    var step = 1000 / 60;

    function scheduleLayout() {
        if (!layoutFrame) layoutFrame = requestAnimationFrame(layout);
    }
    function settle() {
        cancelAnimationFrame(physicsFrame);
        physicsFrame = 0;
        blocks.forEach(function (block, row) {
            Matter.Body.setPosition(block.body, { x: block.x, y: block.y });
            Matter.Body.setAngle(block.body, 0);
            Matter.Body.setVelocity(block.body, { x: 0, y: 0 });
            Matter.Body.setAngularVelocity(block.body, 0);
            row.classList.add("at-rest");
            row.style.removeProperty("transform");
        });
    }
    function frame(now) {
        if (motion.matches || now >= stopAt || !blocks.size) { settle(); return; }
        accumulator += Math.min(50, now - previous);
        previous = now;
        while (accumulator >= step) {
            Matter.Engine.update(engine, step);
            accumulator -= step;
        }
        blocks.forEach(function (block, row) {
            var b = block.body;
            row.style.transform = "translate(" + (b.position.x - block.x).toFixed(2) + "px," +
                (b.position.y - block.y).toFixed(2) + "px) rotate(" + b.angle.toFixed(4) + "rad)";
        });
        physicsFrame = requestAnimationFrame(frame);
    }
    function layout() {
        layoutFrame = 0;
        var rows = Array.from(list.querySelectorAll(".message"));
        if (reversed) rows.reverse();
        var newest = rows[rows.length - 1];
        var arriving = newest && !blocks.has(newest);
        var visible = [];
        var remaining = container.clientHeight - 34;
        for (var i = rows.length - 1; i >= 0; i--) {
            var row = rows[i];
            if (sizes && !observed.has(row)) { sizes.observe(row); observed.add(row); }
            var h = row.offsetHeight + 3;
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
        if (offcut && !rows.length) offcut.remove();
        if (!engine) return;
        var changed = false;
        blocks.forEach(function (block, row) {
            if (visible.indexOf(row) === -1) {
                Matter.World.remove(engine.world, block.body);
                blocks.delete(row);
                row.style.removeProperty("transform");
                changed = true;
            }
        });
        if (!visible.length) { settle(); return; }
        var oldest = visible[visible.length - 1];
        var base = oldest.offsetTop + oldest.offsetHeight + 1.5;
        var top = 0;
        for (var j = visible.length - 1; j >= 0; j--) {
            var el = visible[j], width = el.offsetWidth, height = el.offsetHeight + 3;
            var x = el.offsetLeft + width / 2, y = el.offsetTop + (height - 3) / 2 - base;
            var block = blocks.get(el);
            if (block && (block.width !== width || block.height !== height)) {
                Matter.Body.scale(block.body, width / block.width, height / block.height);
                changed = true;
            }
            if (!block) {
                var paid = el.classList.contains("paid");
                var body = Matter.Bodies.rectangle(x, Math.min(top - height / 2 - 18, y - (paid ? 85 : 48)), width, height, {
                    density: paid ? .005 : .0014, friction: .68, frictionAir: .025, restitution: paid ? .08 : .18
                });
                var tilt = parseFloat(el.style.getPropertyValue("--lean")) || 1;
                Matter.Body.setAngle(body, tilt * Math.PI / 180);
                Matter.Body.setVelocity(body, { x: tilt * .12, y: paid ? 5 : 2 });
                Matter.World.add(engine.world, body);
                block = { body: body };
                blocks.set(el, block);
                changed = true;
            }
            if (block.x !== x || block.y !== y) changed = true;
            block.x = x; block.y = y; block.width = width; block.height = height;
            top = Math.min(top, block.body.bounds.min.y);
        }
        if (motion.matches || document.hidden) { settle(); return; }
        if (!changed) return;
        blocks.forEach(function (_, row) { row.classList.remove("at-rest"); });
        stopAt = performance.now() + 1800;
        if (!physicsFrame) {
            previous = performance.now();
            accumulator = step;
            frame(previous);
        }
    }

    function pull(row) {
        if (!row.isConnected || row.classList.contains("buried") || !blocks.has(row) || motion.matches) return;
        var box = row.getBoundingClientRect(), rect = container.getBoundingClientRect();
        if (offcut) offcut.remove();
        var wood = document.createElement("div");
        wood.className = "timber-offcut";
        wood.setAttribute("aria-hidden", "true");
        wood.style.left = box.left - rect.left + "px";
        wood.style.top = box.top - rect.top + "px";
        wood.style.width = box.width + "px";
        wood.style.height = box.height + "px";
        wood.style.setProperty("--grain", row.style.getPropertyValue("--grain"));
        container.appendChild(wood);
        offcut = wood;
        setTimeout(function () { wood.remove(); }, 300);
        blocks.forEach(function (block, other) {
            if (other !== row) Matter.Body.setAngularVelocity(block.body, (block.body.id % 2 ? 1 : -1) * .012);
        });
    }
    new MutationObserver(scheduleLayout).observe(list, { childList: true });
    if (sizes) sizes.observe(container);
    window.addEventListener("resize", scheduleLayout);
    list.addEventListener("load", scheduleLayout, true);
    motion.addListener(scheduleLayout);
    document.addEventListener("visibilitychange", function () { if (engine && document.hidden) settle(); });
    scheduleLayout();
    var library = document.createElement("script");
    library.src = "../thirdparty/matter.min.js";
    library.onload = function () {
        engine = Matter.Engine.create({ positionIterations: 8 });
        engine.gravity.y = 1.45;
        var floor = Matter.Bodies.rectangle(0, 25, 100000, 50, { isStatic: true, friction: .85 });
        Matter.World.add(engine.world, floor);
        scheduleLayout();
    };
    document.head.appendChild(library);
    return { pull: pull };
}
