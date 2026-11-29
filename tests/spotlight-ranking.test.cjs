"use strict";

// Run with node tests/spotlight-ranking.test.cjs
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { chromium } = require("playwright");
const { startServer, makeContext } = require("./tipjar-count-goals.test.cjs");
const background = fs.readFileSync(path.resolve(__dirname, "../background.js"), "utf8");

function hostFunction(name) {
    const match = background.match(new RegExp("^(?:async )?function " + name + "\\([^\\n]*\\) \\{[\\s\\S]*?^\\}", "m"));
    assert.ok(match, name);
    return match[0];
}

async function openSource(context, baseUrl, options = "") {
    const page = await context.newPage();
    await page.goto(baseUrl + "/stream-chat.html?session=spotlight-test" + options);
    await page.frameLocator("iframe").locator("body").waitFor({ state: "attached" });
    return page;
}

function deliver(page, payload) {
    const bridge = page.frames().find(frame => frame !== page.mainFrame());
    return bridge.evaluate(data => parent.postMessage({ dataReceived: { overlayNinja: data } }, "*"), payload);
}

function tip(id, amount, extra = {}) {
    return { type: "youtube", chatname: "Bob", chatmessage: "Thanks!", hasDonation: "$" + amount,
        donoValue: amount, meta: { messageId: id }, ...extra };
}

async function popupTestTip() {
    let sent;
    const host = {
        Math: Object.assign(Object.create(Math), { random: () => 0.95 }),
        lastRandomTestMessageData: null, isEqualMessage: () => false,
        applyBotActions: data => data, window: { eventFlowSystem: { processMessage: data => data } },
        sendToDestinations: data => { sent = data; }
    };
    await vm.runInNewContext(hostFunction("triggerFakeRandomMessage") + "\ntriggerFakeRandomMessage()", host);
    assert.equal(sent.chatname, "Bob");
    assert.equal(sent.hasDonation, "2500 gold");
    assert.equal(sent.meta.testMessage, true);
    return JSON.parse(JSON.stringify(sent));
}

async function currencyThresholds(browser, baseUrl) {
    const context = await makeContext(browser);
    try {
        for (const currency of ["RUB", "JPY", "KRW"]) {
            const page = await openSource(context, baseUrl, "&currency=" + currency);
            await deliver(page, tip("small-" + currency, 9.99));
            await page.locator(".row").first().waitFor();
            await deliver(page, tip("qualifies-" + currency, 10));
            await page.waitForSelector("#card:not([hidden])");
            assert.equal(await page.locator("#card p").textContent(), "$10", currency + " default");
            await page.close();
        }
        const yen = await openSource(context, baseUrl, "&currency=JPY&bigtip=100");
        await deliver(yen, { type: "youtube", chatname: "Sam", hasDonation: "99 JPY" });
        await deliver(yen, { type: "youtube", chatname: "Sam", hasDonation: "100 JPY" });
        await yen.waitForSelector("#card:not([hidden])");
        assert.equal(await yen.locator("#card p").textContent(), "100 JPY");
    } finally { await context.close(); }
}

async function resetReceipts(page) {
    let command, expire;
    const host = vm.createContext({
        crypto: require("node:crypto").webcrypto, console, streamID: "spotlight-test", isExtensionOn: true,
        settings: { server2: true }, socketserverDock: {}, pendingSpotlightResets: new Map(),
        setTimeout(callback) { expire = callback; }, clearTimeout() {},
        async broadcastLeaderboardReset(packet) { command = packet; return true; }
    });
    vm.runInContext(["resetSpotlightRanking", "confirmSpotlightReset", "handleOverlayControlRequest"].map(hostFunction).join("\n"), host);
    const reply = (ack, channel = 3) => host.handleOverlayControlRequest({ ssnControlAck: ack }, host.socketserverDock, channel, true);
    const absent = host.resetSpotlightRanking("stream");
    const stale = { id: command.resetId, target: "spotlight", period: "stream", rankingReset: true };
    reply({ ...stale, period: "all" });
    reply({ ...stale, rankingReset: false });
    reply({ ...stale, id: "unrelated" });
    reply(stale, 1);
    expire();
    assert.equal(await absent, false, "successful delivery without a matching Spotlight receipt");

    const present = host.resetSpotlightRanking("stream");
    reply(stale);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(await Promise.race([present, Promise.resolve("pending")]), "pending");
    const frame = page.frames().find(f => f !== page.mainFrame());
    await frame.evaluate(() => {
        window.resetReceipts = [];
        addEventListener("message", event => {
            const ack = event.data.sendData?.overlayNinja?.ssnControlAck;
            if (ack && event.data.UUID === "fixture-host") window.resetReceipts.push(ack);
        });
    });
    const deliverReset = () => frame.evaluate(packet => {
        parent.postMessage({ UUID: "fixture-host", dataReceived: { overlayNinja: packet } }, "*");
    }, command);
    await deliverReset();
    await frame.waitForFunction(() => window.resetReceipts.length === 1, null, { timeout: 4000 });
    const ack = await frame.evaluate(() => window.resetReceipts[0]);
    assert.deepEqual(ack, { id: command.resetId, target: "spotlight", period: "stream", rankingReset: true });
    reply(ack);
    assert.equal(await present, true);

    const failed = host.resetSpotlightRanking("all");
    await page.evaluate(() => {
        const put = IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put = function () {
            IDBObjectStore.prototype.put = put;
            this.transaction.abort();
        };
    });
    const aborted = page.waitForEvent("console", { predicate: msg => msg.text().includes("Spotlight ranking reset"), timeout: 4000 });
    await deliverReset();
    await aborted;
    assert.deepEqual(await frame.evaluate(() => window.resetReceipts), [ack], "aborted reset produced a receipt");
    expire();
    assert.equal(await failed, false);
}

async function balances(page, stream, all) {
    await page.waitForFunction(async expected => {
        const db = await new Promise((resolve, reject) => {
            const req = indexedDB.open("ssn-spotlight-rankings");
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => reject(req.error);
        });
        try {
            const state = await new Promise((resolve, reject) => {
                const req = db.transaction("sessions").objectStore("sessions").get("spotlight-test");
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => reject(req.error);
            });
            if (!state) return false;
            const total = entries => (entries || []).reduce((sum, entry) => sum + entry[1].total, 0);
            return total(state.streamDonors) === expected.stream && total(state.donors) === expected.all;
        } finally { db.close(); }
    }, { stream, all }, { timeout: 5000 });
}

async function main() {
    const { server, baseUrl } = await startServer();
    let browser;
    try {
        browser = await chromium.launch({ headless: true, args: ["--renderer-process-limit=2", "--num-raster-threads=2"] });
        const context = await makeContext(browser);
        await context.clock.install();
        let stream = await openSource(context, baseUrl);
        const lifetime = await openSource(context, baseUrl, "&rankperiod=all&bigtip=0");
        async function both(data) {
            await Promise.all([deliver(stream, data), deliver(lifetime, data)]);
        }

        await both(await popupTestTip());
        await both(tip("real-one", 10));
        await both(tip("real-one", 10));
        await both(tip("real-two", 10));
        await balances(stream, 20, 20);
        await stream.waitForSelector("#card:not([hidden])");
        assert.equal(await stream.locator("#card small").textContent(), "Big tip");
        assert.equal(await stream.locator("#card p").textContent(), "$10");
        assert.equal(await lifetime.locator("#card").isVisible(), false);
        assert.deepEqual(await stream.locator(".row .tag").allTextContents(), ["2500 gold", "$10", "$10"]);

        // Two identical tips without message IDs are two tips, even when both sources receive both.
        const noId = tip(undefined, 3, { meta: {} });
        await both(noId);
        await both(noId);
        await balances(stream, 26, 26);
        await stream.close();
        stream = await openSource(context, baseUrl);
        await deliver(stream, tip("real-one", 10));
        await both(tip("after-reopen", 1));
        await balances(stream, 27, 27);

        await stream.evaluate(() => window.dispatchEvent(new Event("obsStreamingStarted")));
        await balances(stream, 0, 27);
        await both(tip("new-stream", 2));
        await lifetime.evaluate(() => window.dispatchEvent(new Event("obsStreamingStarted")));
        await both(tip("another", 1));
        await balances(stream, 3, 30);

        const reset = { action: "resetSpotlightRanking", period: "all", resetAt: 1234 };
        await deliver(stream, reset);
        await balances(stream, 3, 0);
        await both(tip("after-reset", 1));
        await deliver(lifetime, reset);
        await both(tip("after-reset-again", 1));
        await balances(stream, 5, 2);

        // Regular chat keeps the stream alive even when nobody tips for six hours.
        const start = await stream.evaluate(() => Date.now());
        const hour = 3600000;
        await context.clock.setSystemTime(start + 5 * hour);
        await both({ type: "youtube", chatname: "Sam", chatmessage: "Still live" });
        await stream.getByText("Still live", { exact: true }).waitFor();
        await context.clock.setSystemTime(start + 8 * hour);
        await both(tip("quiet-stream", 2));
        await balances(stream, 7, 4);
        await context.clock.setSystemTime(start + 15 * hour);
        await both(tip("after-gap", 3));
        await balances(stream, 3, 7);

        const gift = (id, count) => tip(id, count, { type: "tiktok",
            meta: { messageId: id, tiktokGiftStreakId: "streak", tiktokGiftCount: count } });
        await both(gift("gift3", 3));
        await balances(stream, 6, 10);
        await both({ action: "resetSpotlightRanking", period: "stream", resetAt: 2345 });
        await both(gift("gift5", 5));
        await balances(stream, 2, 12);

        await stream.evaluate(() => window.dispatchEvent(new Event("obsStreamingStarted")));
        await balances(stream, 0, 12);
        await both(tip("short-stream", 1));
        await balances(stream, 1, 13);
        await stream.evaluate(() => {
            window.dispatchEvent(new Event("obsStreamingStopped"));
        });
        await context.clock.setSystemTime(start + 15 * hour + 4 * 60000);
        await stream.close();
        stream = await openSource(context, baseUrl);
        await stream.evaluate(() => window.dispatchEvent(new Event("obsStreamingStarted")));
        await both(tip("reconnected", 2));
        await balances(stream, 3, 15);
        await stream.evaluate(() => window.dispatchEvent(new Event("obsStreamingStopped")));
        await context.clock.setSystemTime(start + 15 * hour + 10 * 60000);
        await stream.evaluate(() => window.dispatchEvent(new Event("obsStreamingStarted")));
        await balances(stream, 0, 15);
        await both(tip("before-receipt", 1));
        await balances(stream, 1, 16);
        await resetReceipts(stream);
        await balances(stream, 0, 16);

        await context.close();
        await currencyThresholds(browser, baseUrl);
        console.log("PASS Spotlight rankings, concurrent sources, reconnect grace, currency thresholds, reset receipts and replay");
    } finally {
        if (browser) await browser.close();
        await new Promise(resolve => server.close(resolve));
    }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
