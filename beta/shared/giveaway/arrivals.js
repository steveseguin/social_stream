/* Host-only. A short-lived record of which chat messages have arrived and which giveaway rounds were open when each did.
 *
 * The host notes this for every message the moment it arrives, so that whatever the message later does to a giveaway is
 * done to the round its sender was looking at. This file is where that note is kept across a reload of the host page.
 * It is a small database of its own, not part of the wallet: a write here never waits behind a wallet transaction, and
 * nothing here is in a backup. Records are dropped when they are older than the host asks (see prune).
 *
 * arrivals: { id, at, set }      id is the message's identity (source type and message ID), set names a record below
 * sets:     { id, at, rounds }   the rounds that were open, shared by every message that arrived while they did not change
 */
(function (root) {
    'use strict';
    var NAME = 'ssnGiveawayArrivals', opening = null;
    function open() {
        if (!opening) opening = new Promise(function (resolve, reject) {
            var request = root.indexedDB.open(NAME, 1);
            request.onupgradeneeded = function () {
                var db = request.result;
                db.createObjectStore('arrivals', { keyPath: 'id' }).createIndex('at', 'at');
                db.createObjectStore('sets', { keyPath: 'id' }).createIndex('at', 'at');
            };
            request.onsuccess = function () { resolve(request.result); };
            request.onerror = function () { opening = null; reject(request.error || new Error('Arrival record unavailable.')); };
        });
        return opening;
    }
    function finished(tx, value) {
        return new Promise(function (resolve, reject) {
            tx.oncomplete = function () { resolve(typeof value === 'function' ? value() : value); };
            tx.onabort = function () { reject(tx.error || new Error('Arrival record not written.')); };
        });
    }
    var A = {
        // Writes a batch. The first record of a message is the one kept: writing it again changes nothing. A set that is
        // still in use is given the time of its latest use, so it is not dropped before the arrivals that name it.
        write: async function (arrivals, sets) {
            var db = await open(), tx = db.transaction(['arrivals', 'sets'], 'readwrite'), store = tx.objectStore('arrivals');
            sets.forEach(function (set) { tx.objectStore('sets').put(set); });
            arrivals.forEach(function (arrival) {
                var request = store.add(arrival);
                request.onerror = function (event) {
                    if (request.error.name === 'ConstraintError') {
                        event.preventDefault();
                        event.stopPropagation();
                    }
                };
            });
            return finished(tx, true);
        },
        // What was noted for one message, or null.
        read: async function (id) {
            var db = await open(), tx = db.transaction(['arrivals', 'sets'], 'readonly'), found = null;
            var get = tx.objectStore('arrivals').get(id);
            get.onsuccess = function () {
                var arrival = get.result, set;
                if (!arrival) return;
                set = tx.objectStore('sets').get(arrival.set);
                set.onsuccess = function () { found = { at: arrival.at, rounds: set.result && Array.isArray(set.result.rounds) ? set.result.rounds : [] }; };
            };
            return finished(tx, function () { return found; });
        },
        // Everything noted since a moment, oldest first: [[id, { at, rounds }], ...].
        recent: async function (since) {
            var db = await open(), tx = db.transaction(['arrivals', 'sets'], 'readonly'), arrivals, sets;
            var a = tx.objectStore('arrivals').index('at').getAll(IDBKeyRange.lowerBound(since)), s = tx.objectStore('sets').getAll();
            a.onsuccess = function () { arrivals = a.result; };
            s.onsuccess = function () { sets = s.result; };
            return finished(tx, function () {
                var rounds = {};
                sets.forEach(function (set) { rounds[set.id] = Array.isArray(set.rounds) ? set.rounds : []; });
                return arrivals.map(function (arrival) { return [arrival.id, { at: arrival.at, rounds: rounds[arrival.set] || [] }]; });
            });
        },
        // Drops everything older than a moment. Resolves with how many records went.
        prune: async function (before) {
            var db = await open(), tx = db.transaction(['arrivals', 'sets'], 'readwrite'), removed = 0;
            ['arrivals', 'sets'].forEach(function (name) {
                var store = tx.objectStore(name), walk = store.index('at').openKeyCursor(IDBKeyRange.upperBound(before, true));
                walk.onsuccess = function () { var cursor = walk.result; if (!cursor) return; store.delete(cursor.primaryKey); removed++; cursor.continue(); };
            });
            return finished(tx, function () { return removed; });
        }
    };
    root.SSNGiveawayArrivals = A;
})(typeof window !== 'undefined' ? window : globalThis);
