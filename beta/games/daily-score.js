// One atomic record per SSN session in this browser. Only completed ballots go on the scorecard.
window.SSNDailyScore = function (session, demo) {
	'use strict';
	var memory, database;
	function dates() {
		var now = new Date(),
			prior = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
		function key(d) {
			return (
				d.getFullYear() +
				'-' +
				String(d.getMonth() + 1).padStart(2, '0') +
				'-' +
				String(d.getDate()).padStart(2, '0')
			);
		}
		return { today: key(now), yesterday: key(prior) };
	}
	function align(saved, calendar) {
		if (saved && saved.date === calendar.today) return saved;
		var prior = saved && saved.date === calendar.yesterday && saved.marks.length === 5 ? saved.marks : null;
		return {
			date: calendar.today,
			marks: [],
			yesterday: prior ? prior.filter(Boolean).length : demo ? 3 : null
		};
	}
	function connect() {
		if (!database)
			database = new Promise(function (resolve, reject) {
				var request = indexedDB.open('SSNChatDailyScores', 1);
				request.onupgradeneeded = function () {
					request.result.createObjectStore('sessions');
				};
				request.onerror = function () {
					reject(request.error);
				};
				request.onsuccess = function () {
					resolve(request.result);
				};
			});
		return database;
	}
	function update(date, index, right) {
		function apply(saved) {
			var state = align(saved, dates());
			if (state.date === date && state.marks.length === index && index < 5) state.marks.push(right);
			return state;
		}
		if (demo) {
			memory = apply(memory);
			return Promise.resolve(memory);
		}
		return connect().then(function (db) {
			return new Promise(function (resolve, reject) {
				var writing = date !== undefined,
					tx = db.transaction('sessions', writing ? 'readwrite' : 'readonly');
				var store = tx.objectStore('sessions'),
					request = store.get(session),
					state;
				request.onsuccess = function () {
					state = apply(request.result);
					if (writing && state.date === date) store.put(state, session);
				};
				tx.oncomplete = function () {
					resolve(state);
				};
				tx.onabort = function () {
					reject(tx.error);
				};
			});
		});
	}
	return { dates: dates, update: update };
};
