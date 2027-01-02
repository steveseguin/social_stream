const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

function exercise(source) {
    const start = source.indexOf("function processMessage(");
    const end = source.indexOf('console.log("social stream injected")', start);
    const beginPoll = source.indexOf("setInterval(function() {", end);
    const endPoll = source.indexOf("// Rest of your existing interval code", beginPoll);
    if (!(start >= 0 && end > start && beginPoll > end && endPoll > beginPoll)) {
        throw new Error("Zoom chat source boundaries changed");
    }
    const createScan = new Function("document", "window", "MutationObserver", "pushMessage",
        `const settings = { textonlymode: true };
        const escapeHtml = text => text;
        const observedChatContainers = new WeakSet();
        const messageHistory = new Set();
        let chatInitialized = false, meetingScope, lastName = "", lastImage = "";
        ${source.slice(start, end)}
        return function () { ${source.slice(beginPoll + "setInterval(function() {".length, endPoll)} };`);
    const row = (id, message) => ({
        nodeType: 1, isConnected: true, closest: () => null,
        getAttribute: name => name === "data-id" ? id : null,
        querySelector: selector => selector === ".chat-item__sender" ? { innerText: "Guest" }
            : selector === ".new-chat-message__text-box"
                ? { childNodes: [{ childNodes: [], nodeType: 3, textContent: message }] } : null,
    });
    function message(id, value) {
        const element = row(id, value);
        element.closest = () => element;
        return element;
    }
    const container = (...rows) => ({
        nodeType: 1, closest: () => null, isConnected: true, rows,
        querySelectorAll(selector) { return selector === "*" ? [] : this.rows; },
    });
    function fixture() {
        const state = {};
        const seen = [];
        const observers = new Map();
        const shadows = () => state.shadow ? [{ shadowRoot: { querySelector: () => state.shadow } }] : [];
        const iframe = { contentWindow: { document: {
            body: { querySelector: selector => selector === "#chat-list-content" ? state.frame : null },
            querySelectorAll: () => [],
        } } };
        const document = {
            getElementById: id => id === "chat-list-content" ? state.main : null,
            querySelector: () => null,
            querySelectorAll: selector => selector === "*" ? shadows() : selector === "iframe" && state.frame ? [iframe] : [],
        };
        const window = { location: { pathname: "/wc/123" } };
        const scan = createScan(document, window, class {
            constructor(callback) { this.callback = callback; }
            observe(target) {
                if (observers.has(target)) throw new Error("Duplicate observer");
                observers.set(target, this.callback);
            }
        }, event => seen.push(event.chatmessage));
        return { state, seen, observers, window, scan };
    }
    const results = [];
    const check = (label, got, expected) => {
        if (JSON.stringify(got) !== JSON.stringify(expected)) results.push(label + ": " + JSON.stringify(got));
    };
    for (const pair of [["main", "frame"], ["main", "shadow"], ["shadow", "frame"]]) {
        const { state, seen, observers, window, scan } = fixture();
        scan();
        pair.forEach((key, i) => { state[key] = container(message("old" + i, "old" + i)); });
        scan();
        check(pair + " first attachment", seen.splice(0), []);
        check(pair + " observer count", observers.size, 2);
        pair.forEach((key, i) => state[key].rows.push(message("fresh" + i, "fresh" + i)));
        scan();
        pair.forEach(key => observers.get(state[key])());
        check(pair + " new rows, no duplicates", seen.splice(0), ["fresh0", "fresh1"]);
        window.location.pathname = "/j/456";
        scan();
        check(pair + " meeting change", seen.splice(0), []);
        pair.forEach((key, i) => state[key].rows.push(message("meeting" + i, "same text")));
        scan();
        check(pair + " distinct IDs, same text", seen.splice(0), ["same text", "same text"]);
    }
    const { state, seen, observers, scan } = fixture();
    state.main = container(message("existing", "initial history"));
    scan();
    state.frame = container(message("existing", "alias"), message("late", "late frame"));
    scan();
    check("later-mounted frame", seen.splice(0), ["late frame"]);
    state.main = container(message("existing", "rebuilt history"), message("partial", ""));
    scan();
    check("rebuilt list with empty row", seen.splice(0), []);
    state.main.rows[1] = message("partial", "hydrated");
    observers.get(state.main)();
    scan();
    check("observer hydration", seen.splice(0), ["hydrated"]);
    return results;
}

test("Zoom seeds all first-poll chat containers without suppressing later messages", () => {
    const source = fs.readFileSync(path.join(__dirname, "../sources/zoom.js"), "utf8");
    assert.deepEqual(exercise(source), []);
});
