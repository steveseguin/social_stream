(function (board) {
    'use strict';
    var buffer, context, recording, pendingMic = false, version = 0, drag, preview;
    var maxSeconds = 60;
    function $(id) { return document.getElementById(id); }
    function stopPreview() {
        if (preview) board.finish(preview);
    }
    board.editor = { leave: function () {
        if (recording || pendingMic) { board.say('Finish recording before changing tabs.', true); return false; }
        stopPreview();
        version++;
        $('clip').hidden = !buffer;
        return true;
    }};
    function reset() {
        $('start').value = 0;
        $('end').value = Math.ceil(buffer.duration * 100) / 100;
        $('start').max = $('end').max = $('end').value;
        $('fadeIn').value = $('fadeOut').value = 0;
        update();
    }
    async function open(source, title) {
        var current = ++version;
        stopPreview();
        $('clip').hidden = true;
        board.say('Opening audio...');
        try {
            if (!context) context = new AudioContext({ sampleRate: 48000 });
            var file = source;
            if (typeof source === 'string') {
                var response = await fetch(SSNHostedSoundPackURL(source));
                if (!response.ok) throw new Error();
                file = await response.blob();
            }
            if (file.size > 24 * 1024 * 1024) throw new Error();
            var audio = await context.decodeAudioData(await file.arrayBuffer());
            if (version !== current) return;
            if (audio.duration > 300 || audio.duration < 0.01) throw new Error();
            buffer = audio;
            $('clip').hidden = false;
            $('clipName').value = title.slice(0, 60);
            board.say('');
            reset();
        } catch (_) {
            if (version !== current) return;
            $('clip').hidden = !buffer;
            board.say('Cannot open this clip. Choose a supported audio file under 5 minutes and 24 MB.' +
                (buffer ? ' Previous clip kept.' : ''), true);
        }
    }
    function fromButton(pad) {
        if (pad) open(pad.blob || board.catalog.get(pad.id).url, pad.title);
    }
    $('editAudio').onclick = function () {
        var pad = board.editing();
        $('fromPad').selectedIndex = board.pads().indexOf(pad);
        board.tab('editor');
        fromButton(pad);
    };
    $('loadPad').onclick = function () { fromButton(board.pads()[$('fromPad').selectedIndex]); };
    $('importAudio').onclick = function () { board.tab('editor'); $('audioFile').click(); };
    $('browse').onclick = function () { $('audioFile').click(); };
    $('audioFile').onchange = function () {
        var file = this.files[0];
        if (file) open(file, file.name.replace(/\.[^.]+$/, ''));
        this.value = '';
    };
    function busy(value) {
        $('browse').disabled = value;
        $('loadPad').disabled = value || !board.pads().length;
        $('record').textContent = recording ? 'Stop recording' : 'Record microphone';
        $('record').classList.toggle('danger', !!recording);
        $('clip').hidden = value || !buffer;
    }
    function stopMic() {
        if (recording && recording.state !== 'inactive') recording.stop();
    }
    $('record').onclick = async function () {
        if (recording) { stopMic(); return; }
        if (pendingMic) return;
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
            board.say('Use a browser with microphone recording on HTTPS or import a file.', true); return;
        }
        stopPreview();
        pendingMic = true;
        busy(true);
        version++;
        $('record').disabled = true;
        board.say('Waiting for microphone permission...');
        var stream, timer;
        function release() {
            clearInterval(timer);
            if (stream) stream.getTracks().forEach(function (track) { track.stop(); });
            recording = null;
            $('recTime').textContent = '';
            busy(false);
        }
        try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            var recorder = recording = new MediaRecorder(stream), parts = [], bad = false;
            recorder.ondataavailable = function (event) { if (event.data.size) parts.push(event.data); };
            recorder.onerror = function () { bad = true; stopMic(); };
            recorder.onstop = function () {
                release();
                if (bad || !parts.length) board.say('Recording failed. Check the microphone and try again.', true);
                else open(new Blob(parts, { type: recorder.mimeType }), 'Recording');
            };
            recorder.start();
            busy(true);
            board.say('');
            var start = Date.now();
            timer = setInterval(function () {
                var elapsed = Math.floor((Date.now() - start) / 1000);
                $('recTime').textContent = elapsed + ' / ' + maxSeconds + ' s';
                if (elapsed >= maxSeconds) stopMic();
            }, 200);
        } catch (_) {
            release();
            board.say('Cannot record. Check microphone permissions or import audio.', true);
        } finally {
            pendingMic = false;
            $('record').disabled = false;
        }
    };
    window.addEventListener('pagehide', function () {
        stopMic();
        if (recording) recording.stream.getTracks().forEach(function (t) { t.stop(); });
    });

    var canvas = $('wave'), pen = canvas.getContext('2d');
    function range() {
        var a = $('start').valueAsNumber, b = Math.min(buffer.duration, $('end').valueAsNumber);
        return { start: a, end: b, seconds: b - a };
    }
    function update() {
        stopPreview();
        var r = range(), data = buffer.getChannelData(0), w = canvas.width, h = canvas.height;
        var valid = r.start >= 0 && r.seconds >= 0.01 && r.seconds <= maxSeconds &&
            $('fadeIn').valueAsNumber >= 0 && $('fadeOut').valueAsNumber >= 0;
        $('listen').disabled = $('saveClip').disabled = $('wav').disabled = !valid;
        $('length').textContent = valid ? r.seconds.toFixed(2) + ' s' : 'Select 0.01 to 60 seconds and nonnegative fades.';
        pen.fillStyle = '#111e32';
        pen.fillRect(0,0,w,h);
        pen.fillStyle = '#184967';
        pen.fillRect(w * r.start / buffer.duration, 0, w * r.seconds / buffer.duration, h);
        for (var x = 0; x < w; x++) {
            var peak = 0, first = Math.floor(data.length * x / w), last = Math.ceil(data.length * (x + 1) / w);
            for (var i = first; i < last; i += Math.max(1, Math.floor((last - first) / 160))) peak = Math.max(peak, Math.abs(data[i]));
            var time = x * buffer.duration / w;
            pen.fillStyle = time >= r.start && time < r.end ? '#82e6ff' : '#7b91a7';
            pen.fillRect(x, h * (1 - peak) / 2, 1, Math.max(2, peak * h));
        }
    }
    function seconds(e) {
        var box = canvas.getBoundingClientRect();
        return Math.min(buffer.duration, Math.max(0, (e.clientX - box.left) / box.width * buffer.duration));
    }
    canvas.onpointerdown = function (e) {
        drag = seconds(e);
        canvas.setPointerCapture(e.pointerId);
    };
    canvas.onpointermove = function (e) {
        if (drag == null) return;
        var at = seconds(e);
        $('start').value = Math.min(drag, at).toFixed(2);
        $('end').value = Math.max(drag, at).toFixed(2);
        update();
    };
    canvas.onlostpointercapture = function () { drag = null; };
    ['start', 'end', 'fadeIn', 'fadeOut', 'normalize'].forEach(function (id) { $(id).oninput = update; });
    $('reset').onclick = reset;

    // Render the same trimmed PCM for audition, local buttons and downloads.
    function render() {
        var sel = range(), rate = buffer.sampleRate, channels = Math.min(2, buffer.numberOfChannels);
        var first = Math.round(sel.start * rate), count = Math.round(sel.end * rate) - first;
        var fadeIn = Math.min(count, Math.round(Number($('fadeIn').value) * rate));
        var fadeOut = Math.min(count, Math.round(Number($('fadeOut').value) * rate));
        var data = [], size = count * channels * 2;
        var file = new DataView(new ArrayBuffer(44 + size));
        function word(offset, value) {
            for (var j = 0; j < value.length; j++) file.setUint8(offset + j, value.charCodeAt(j));
        }
        word(0, 'RIFF'); file.setUint32(4, size + 36, true); word(8, 'WAVEfmt ');
        file.setUint32(16, 16, true); file.setUint16(20, 1, true);
        file.setUint16(22, channels, true); file.setUint32(24, rate, true);
        file.setUint32(28, rate * channels * 2, true); file.setUint16(32, channels * 2, true);
        file.setUint16(34, 16, true); word(36, 'data'); file.setUint32(40, size, true);
        var i, c, sum = 0, peak = 0, samples = 0;
        for (c = 0; c < channels; c++) {
            var pcm = buffer.getChannelData(c).subarray(first, first + count);
            data.push(pcm);
            for (i = 0; i < count; i++) {
                var amp = Math.abs(pcm[i]);
                peak = Math.max(peak, amp);
                if (amp > 0.003) { sum += amp * amp; samples++; }
            }
        }
        var gain = $('normalize').checked && sum ? Math.min(10, 0.9 / peak, 0.11 / Math.sqrt(sum / samples)) : 1;
        for (i = 0; i < count; i++) {
            var scale = gain * Math.min(1, fadeIn ? i / fadeIn : 1, fadeOut ? (count - 1 - i) / fadeOut : 1);
            for (c = 0; c < channels; c++) {
                var sample = Math.max(-1, Math.min(1, data[c][i] * scale));
                file.setInt16(44 + (i * channels + c) * 2, Math.round(sample * 32767), true);
            }
        }
        return new Blob([file], { type: 'audio/wav' });
    }
    function name() { return $('clipName').value.trim() || 'Audio clip'; }
    $('listen').onclick = function () {
        if (preview) { stopPreview(); return; }
        preview = { blob: render(), title: name(), volume: 100 };
        $('listen').textContent = 'Stop preview';
        board.play(preview, null, function () { preview = null; $('listen').textContent = 'Preview'; });
    };
    $('saveClip').onclick = function () { board.addClip(name(), render()); };
    $('wav').onclick = function () { board.download(render(), name().replace(/[\\/:*?"<>|]/g, '_') + '.wav'); };
})(window.SSNSoundboard);
