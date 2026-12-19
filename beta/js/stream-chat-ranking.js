// Spotlight's OBS sources on the same origin share one ranking per SSN session.
// A read/write transaction lets concurrent copies credit a tip exactly once.
(function () {
    "use strict";
    window.createSpotlightRanking = function (session, preview, period) {
        period = period === "all" ? "all" : "stream";
        var opened = Date.now(), client = Math.random().toString(36).slice(2);
        var oldKey = "ssn-spotlight:" + session, memory = { donors: [], receipts: [] };
        var lastTouch = 0, streamGap = 6 * 60 * 60 * 1000, restartGrace = 5 * 60 * 1000;
        if (!preview && session) {
            try {
                var old = JSON.parse(sessionStorage.getItem(oldKey));
                if (old && Array.isArray(old.donors)) memory.donors = old.donors;
            } catch (_) {}
        }
        var database;
        function open() {
            if (!database) database = new Promise(function (resolve) {
                try {
                    var request = indexedDB.open("ssn-spotlight-rankings", 1);
                    request.onupgradeneeded = function () { request.result.createObjectStore("sessions"); };
                    request.onsuccess = function () { resolve(request.result); };
                    request.onerror = function () { resolve(null); };
                } catch (_) { resolve(null); }
            });
            return database;
        }
        function change(update, requireSaved) {
            if (preview || !session) return Promise.resolve(update(memory));
            return open().then(function (db) {
                if (!db) {
                    var result = update(memory);
                    return requireSaved ? false : result;
                }
                return new Promise(function (resolve, reject) {
                    var tx = db.transaction("sessions", "readwrite");
                    var store = tx.objectStore("sessions"), read = store.get(session), state, result;
                    read.onsuccess = function () {
                        state = read.result || memory;
                        result = update(state);
                        store.put(state, session);
                    };
                    tx.oncomplete = function () {
                        memory = state;
                        try { sessionStorage.removeItem(oldKey); } catch (_) {}
                        resolve(result);
                    };
                    tx.onabort = function () { reject(tx.error); };
                });
            });
        }
        function top(donors) {
            return Array.from(donors.values()).sort(function (a, b) { return b.total - a.total; }).slice(0, 10);
        }
        function clearPeriod(state, which) {
            state[which === "all" ? "donors" : "streamDonors"] = [];
            state.receipts.forEach(function (r) {
                if (which === "all") r.result = null;
                else r.streamResult = null;
            });
        }
        function touch(state, now) {
            if (state.lastActivity && now - state.lastActivity >= streamGap) clearPeriod(state, "stream");
            state.lastActivity = Math.max(state.lastActivity || 0, now);
        }
        function credit(donors, key, donor, who, increment) {
            var previous = top(donors), before = previous.indexOf(donor);
            donor.name = who;
            donor.total += increment;
            donors.set(key, donor);
            var leaders = top(donors), rank = leaders.indexOf(donor);
            var result = { increment: increment };
            if (previous.length === 10 && rank >= 0 && (before < 0 || rank < before)) {
                result.entered = before < 0;
                result.rank = rank;
                result.leaders = leaders.map(function (d) { return { name: d.name, total: d.total }; });
            }
            return result;
        }
        function record(data, who) {
            var now = Date.now(), meta = data.meta || {};
            if (meta.testMessage === true) return Promise.resolve(null);
            var amount = getDonationValueUSD(data);
            if (!(amount > 0)) return Promise.resolve(null);
            var nativeId = meta.messageId || meta.message_id || data.messageId || data.message_id;
            var id = nativeId || (data.id != null ? data.id : data.mid);
            var receipt = JSON.stringify([data.type, data.videoid || data.sourceName || "", id, who, data.hasDonation || data.donation,
                data.donoValue, meta.tiktokGiftStreakId, meta.tiktokGiftCount, id == null ? data.chatmessage : ""]);
            return change(function (state) {
                touch(state, now);
                state.receipts = state.receipts.filter(function (r) { return r.until > now; });
                // With no ID, pair simultaneous deliveries by occurrence. Two
                // identical tips received by one source are two donations.
                var seen = state.receipts.find(function (r) {
                    return r.key === receipt && (id != null || (r.time >= opened && r.clients.indexOf(client) === -1));
                });
                if (seen) {
                    if (seen.clients.indexOf(client) !== -1 || seen.time < opened || now - seen.time > 5000) return null;
                    seen.clients.push(client);
                    return period === "all" ? seen.result : seen.streamResult;
                }
                var all = new Map(state.donors), stream = new Map(state.streamDonors || []);
                var key = JSON.stringify([data.type, data.userid || data.username || who]);
                var donor = all.get(key) || { total: 0 }, streamDonor = stream.get(key) || { total: 0 };
                // A gift streak can span a reset. Count its increment once using the surviving baseline.
                if (!donor.giftStreaks && streamDonor.giftStreaks) donor.giftStreaks = streamDonor.giftStreaks;
                var increment = getCreditsDonationIncrement(donor, data, amount);
                if (!(increment > 0)) return null;
                if (donor.giftStreaks) streamDonor.giftStreaks = donor.giftStreaks;
                var result = credit(all, key, donor, who, increment);
                var streamResult = credit(stream, key, streamDonor, who, increment);
                state.donors = Array.from(all);
                state.streamDonors = Array.from(stream);
                state.receipts.push({ key: receipt, time: now, until: now + (nativeId ? 86400000 : id != null ? 120000 : 5000),
                    clients: [client], result: result, streamResult: streamResult });
                if (state.receipts.length > 1024) state.receipts.shift();
                return period === "all" ? result : streamResult;
            });
        }
        if (memory.donors.length) {
            // Migrate on open, even if no one tips before this tab closes.
            change(function () {}).catch(function (error) { console.warn("Spotlight ranking migration", error); });
        }
        return {
            record: record,
            activity: function () {
                var now = Date.now();
                if (now - lastTouch < 60000) return Promise.resolve();
                lastTouch = now;
                return change(function (state) { touch(state, now); });
            },
            startStream: function () {
                var now = Date.now();
                return change(function (state) {
                    // Keep the same decision for all copies receiving this OBS start.
                    if (!state.lastStart || now - state.lastStart > 5000) {
                        state.freshStart = !(state.lastStop && now >= state.lastStop && now - state.lastStop <= restartGrace);
                        if (state.freshStart) clearPeriod(state, "stream");
                        state.lastStart = now;
                    }
                    touch(state, now);
                    return state.freshStart;
                });
            },
            stopStream: function () {
                var now = Date.now();
                return change(function (state) {
                    if (state.lastStart || !state.lastStop) state.lastStop = now;
                    state.lastStart = 0;
                    state.lastActivity = Math.max(state.lastActivity || 0, now);
                });
            },
            reset: function (which, at) {
                return change(function (state) {
                    var resets = state.resets || (state.resets = {});
                    if (which && at < (resets[which] || 0)) return false;
                    ["all", "stream"].forEach(function (p) {
                        if (which && p !== which) return;
                        if (at && at <= (resets[p] || 0)) return;
                        clearPeriod(state, p);
                        if (at) resets[p] = at;
                    });
                    return true;
                }, !!which);
            },
            seedPreview: function (donors) {
                if (preview) memory = { donors: donors, streamDonors: JSON.parse(JSON.stringify(donors)), receipts: [] };
            }
        };
    };
})();
