/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* The chat page owns message validation and the list. Only the newest arrival wakes the scenery. */
(function () {
    'use strict';
    function start() {
        var name = sceneStyle.slice(6);
        var titles = {
            platform: 'Last Train Home', reef: 'Reef School', bakery: 'First Batch',
            observatory: 'Perseid Watch', canal: 'Canal Ferry', forge: 'Copper Forge',
            aurora: 'Aurora Sound', solar: 'Solar Limb', abyss: 'Midnight Drifters',
            basalt: 'Basalt Flow', horizon: 'Photon Ring', crystal: 'Polar Facets'
        };
        document.title = titles[name] + ' | Social Stream Ninja';
        var pixel = /^(platform|reef|bakery|observatory|canal|forge)$/.test(name);
        var settings = new URLSearchParams(location.search);
        var container = document.getElementById('chat-container');
        var list = document.getElementById('message-list-wrapper');
        var frame = document.createElement('div');
        frame.className = 'scene-window' + (pixel ? ' pixel' : '');
        frame.setAttribute('aria-hidden', 'true');
        frame.style.backgroundImage = 'url("scenes/' + name + '.webp")';
        container.appendChild(frame);
        var requestedHeight = parseInt(settings.get('artheight'), 10);
        if (isFinite(requestedHeight)) document.body.style.setProperty('--scene-height','min(' + Math.max(36,Math.min(180,requestedHeight)) + 'px, 32vh)');
        var fadeHeight = parseInt(settings.get('fadezone'), 10);
        if (fadeHeight > 0) {
            var direction = container.classList.contains('reverse-mode') ? 'to top' : 'to bottom';
            var edgeMask = 'linear-gradient(' + direction + ', transparent, black ' + fadeHeight + 'px)';
            container.style.webkitMaskImage = edgeMask;
            container.style.maskImage = edgeMask;
        }
        var canvas = document.createElement('canvas');
        frame.appendChild(canvas);
        var motion = settings.get('chatart') === 'still' ? 'off' : settings.get('motion');
        var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
        var low = settings.get('quality') === 'low' || settings.get('chatart') === 'low';
        var painter, loading = false, hasRows = false, stopped = false;
        var request = 0, timer = 0, previous = 0, elapsed = 0, lastArrival = 0;
        var interval = low ? 1000 / 12 : 1000 / 24;
        function still() { return reduced.matches || motion === 'off' || settings.has('staticart'); }
        function cancel() {
            cancelAnimationFrame(request);
            clearTimeout(timer);
            request = timer = previous = 0;
        }
        function sizeCanvas() {
            if (pixel) { canvas.width = 320; canvas.height = 90; }
            else {
                var w = Math.min(600, Math.max(160, Math.round(frame.clientWidth * (window.devicePixelRatio || 1))));
                canvas.width = w;
                canvas.height = Math.max(40, Math.round(w * frame.clientHeight / Math.max(1,frame.clientWidth)));
            }
        }
        function draw(now) {
            request = 0;
            if (!hasRows || !painter || stopped || document.hidden) { cancel(); return; }
            var animate = !still();
            var age = (now-lastArrival) / 1000;
            if (previous && animate) elapsed += Math.min(.15, (now-previous)/1000);
            previous = now;
            painter(elapsed, animate ? Math.max(window.ssnMicInput ? window.ssnMicInput.level : 0,Math.exp(-Math.max(0,age)*.85)) : 0);
            canvas.style.visibility = 'visible';
            if (animate && (age < 5.5 || motion === 'ambient' || window.ssnMicInput && window.ssnMicInput.level > 0)) {
                timer = setTimeout(function () { timer = 0; request = requestAnimationFrame(draw); }, interval);
            } else { previous = 0; }
        }
        function wake() {
            if (!painter || !hasRows || stopped || document.hidden || request || timer) return;
            request = requestAnimationFrame(draw);
        }
        function prepare() {
            if (painter || loading || stopped || (!pixel && (low || still()))) return;
            loading = true;
            var script = document.createElement('script');
            script.src = pixel ? 'scene-sprites.js' : 'scene-shaders.js';
            script.onload = function () {
                sizeCanvas();
                painter = pixel ? window.createSceneSprites(canvas, name) : window.createSceneShader(canvas, name);
                if (!painter) { canvas.style.visibility = 'hidden'; stopped = true; }
                wake();
            };
            script.onerror = function () { stopped = true; canvas.style.visibility = 'hidden'; };
            document.head.appendChild(script);
        }
        function sync(arrival) {
            hasRows = !!list.querySelector('.message');
            container.classList.toggle('has-scene', hasRows);
            document.body.classList.toggle('scene-still', still());
            if (!hasRows) { cancel(); return; }
            if (arrival) lastArrival = performance.now();
            prepare();
            wake();
        }
        new MutationObserver(function (changes) {
            var added = changes.some(function (change) { return change.addedNodes.length > 0; });
            sync(added);
        }).observe(list, {childList:true});
        function resize() {
            if (painter && hasRows && !stopped) { sizeCanvas(); wake(); }
        }
        window.addEventListener('resize', resize);
        function connectMic() { if (window.ssnMicInput) window.ssnMicInput.wake = wake; }
        if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", connectMic);
        else connectMic();
        function preferenceChanged() { cancel(); sync(false); }
        if (reduced.addEventListener) reduced.addEventListener('change',preferenceChanged);
        else if (reduced.addListener) reduced.addListener(preferenceChanged);
        document.addEventListener('visibilitychange',function () { if (document.hidden) cancel(); else sync(false); });
        canvas.addEventListener('webglcontextlost',function (event) {
            event.preventDefault(); cancel(); canvas.style.visibility = 'hidden'; stopped = true;
        });
        canvas.addEventListener('webglcontextrestored',function () {
            painter = window.createSceneShader(canvas,name); stopped = !painter; wake();
        });
        sync(true);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
}());
