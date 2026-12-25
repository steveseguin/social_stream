"use strict";

// Exact source adapters and overlay accounting, with synthetic notices only.
// No Twitch connection, browser, payment or real user/account is involved.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const read = name => fs.readFileSync(path.join(__dirname, "..", name), "utf8");
const tip = read("tipjar.html");

function section(source, start, end) {
    const from = source.indexOf(start);
    const to = source.indexOf(end, from + start.length);
    assert(from >= 0 && to > from, start);
    return source.slice(from, to);
}
const overlaySection = (start, end) => section(tip, "        function " + start + "(", "        function " + end + "(");
const overlayCode = [
    overlaySection("normalizeFilterValue", "normalizeDonationTypeFilter"),
    overlaySection("normalizeTipJarSourceValue", "normalizeFilterList"),
    overlaySection("parseDonationAmount", "donationMatchesTypeFilter"),
    overlaySection("readNumberParam", "readOptionalNumberParam"),
    overlaySection("getEventName", "shouldCountTipJarDonation"),
    overlaySection("isGiftEvent", "isDuplicateContribution"),
    overlaySection("processHypeContribution", "processTip"),
    section(tip, "function processData(data, side)", "        function setupSocket(")
].join("\n");

function overlay(flags = []) {
    const money = [], hype = [];
    const params = new URLSearchParams([["twitchtier1", "5"], ["twitchtier2", "10"],
        ["twitchtier3", "25"], ["ytmember", "5"], ...flags.map(f => [f, "1"])]);
    const context = vm.createContext({
        countSubs: true, countResubs: false, countGiftRedemptions: false, countGifts: true,
        subPoints: 10, giftPoints: 3, formatGoalValue: String, nativeUnitLabel: "units",
        donationTypeFilter: "", supporterGoalPreset: true, urlParams: params,
        memberLevels: new Map([["gold", 7]]), getGiftValue: () => 5,
        SSNOverlayControl: { accept: () => true }, console: { log() {} },
        versusMode: false, isTipJarResetCommand: () => false, isTipJarSetAmountCommand: () => false,
        passesTipJarSourceFilter: () => true, shouldExcludeYoutubeGiftMembership: () => false,
        passesTipJarEventFilter: () => true, includeSubValues: true,
        getDonationValueUSD: data => Number(data.donoValue),
        isDuplicateContribution: () => false,
        recordHypeContribution: row => hype.push({ count: row.count, points: row.points, kind: row.kind }),
        processTip: (label, name, source, data, row) => money.push({ count: row.count, amount: row.usd, estimated: row.estimated })
    });
    vm.runInContext(overlayCode, context);
    return {
        money, hype, count: row => context.extractContributionCount(row),
        sendMoney(row) { context.hypeMode = false; context.processData(row); },
        sendHype(row) { context.hypeMode = true; context.processData(row); }
    };
}

const provider = read("providers/twitch/chatClient.js");
const lite = read("lite/plugins/twitchPlugin.js");
const basePlugin = read("lite/plugins/basePlugin.js");
const standard = read("sources/twitch.js");
const websocket = read("sources/websocket/twitch.js");
const background = read("background.js");
function clone(row) { return JSON.parse(JSON.stringify(row)); }

const providerScope = vm.createContext({
    normalizeTwitchChannel: value => String(value || "").toLowerCase(),
    resolveMessageId: () => "gift-fixture-id",
    formatters: { now: () => 1, sanitize: value => value, avatarUrl: () => "" }
});
vm.runInContext(section(provider, "  function normalizeGift(", "  function normalizeRaid("), providerScope);
function nativeGift(recipient = "10subs", gifter = "Viewer", anonymous = false) {
    return clone(providerScope.normalizeGift("fixture", recipient, {
        "display-name": gifter, username: gifter.toLowerCase(),
        "msg-id": anonymous ? "anonsubgift" : "subgift", "msg-param-sub-plan": "1000"
    }, anonymous));
}

async function liteGift(row) {
    const relayed = [];
    const scope = vm.createContext({
        storage: { get: () => "" }, CHANNEL_KEY: "channel", htmlToText: value => value,
        getChatPreviewText: payload => payload.chatmessage, safeHtml: value => value
    });
    const methods = [
        section(lite, "  async handleChatMembership(", "  async handleChatRaid("),
        section(lite, "  async publishWithDecorations(", "  buildEmoteContext("),
        section(basePlugin, "  publish(payload, options = {})", "  log(message, detail")
    ];
    // Other branch methods are not invoked; capture the actual BasePlugin messenger invocation.
    vm.runInContext("class Adapter {" + methods.join("\n") + "}\nthis.Adapter = Adapter;", scope);
    const adapter = new scope.Adapter();
    Object.assign(adapter, {
        messenger: { send: row => relayed.push(clone(row)) }, onActivity: () => {},
        debugLog: () => {}, reportError: error => { throw error; },
        buildEmoteContext: () => ({}), formatChatPreview: () => "", id: "twitch"
    });
    await adapter.handleChatMembership(row);
    assert.equal(relayed.length, 1);
    return relayed[0];
}

function standardGift(message, gifter = "Viewer", memberLabel = "SUBSCRIBER") {
    let row;
    const scope = vm.createContext({
        SELECTORS: { displayName: "#name" }, normalizeDisplayName: value => value,
        getAllContentNodes: () => message, settings: { textonlymode: true },
        isWatchStreakNotice: () => false, isSubscriptionNoticeText: () => false,
        getTranslation: (key, fallback) => key === "subscriber" ? memberLabel : fallback, brandedImageURL: "", channelName: "",
        chrome: { runtime: { id: "fixture", sendMessage: (_id, payload) => { row = clone(payload.message); } } }
    });
    vm.runInContext(section(standard, "\tfunction processEvent(", "\tfunction deleteThis("), scope);
    scope.processEvent({ dataset: {}, querySelector: selector => selector === "#name" ? { innerText: gifter } : null });
    assert(row);
    return row;
}

function websocketGift(payload, translated = false, msgId = "subgift") {
    let row;
    const scope = vm.createContext({
        settings: { translation: translated, textonlymode: true },
        formatTranslation: (_key, _fallback, args) => translated ? args.name + " verschenkte ein Abo" : args.name + " gifted a sub",
        getTranslation: (_key, fallback) => translated ? "an" : fallback,
        getSubscriberLabel: () => "SUBSCRIBER", addEvent: () => {}, escapeHtml: value => value,
        document: { createElement: () => ({ style: {} }), querySelector: () => ({ appendChild() {}, childNodes: [] }) },
        pushMessage: value => { row = clone(value); }
    });
    vm.runInContext(section(websocket, "\tfunction processUserNotice(", "\tfunction updateStats("), scope);
    scope.processUserNotice({
        tags: { "msg-id": msgId, "display-name": payload.chatname, "system-msg": payload.chatmessage,
            "msg-param-recipient-display-name": payload.raw?.recipient, "msg-param-sub-plan": "2000" },
        __normalizedPayload: payload
    });
    assert(row);
    return row;
}

function relayDisplay(row) {
    const scope = vm.createContext({
        getUserDisplayAliasEntries: () => [], applyUserDisplayAlias: () => false,
        getSettingFlag: key => key === "showdisplaynameusername"
    });
    vm.runInContext(section(background, "function getOverlayDisplayMessage(", "function getCommandAliases("), scope);
    return clone(scope.getOverlayDisplayPayload({ ...row, username: "fixture-alias" }));
}

function assertOne(row, amount = 5) {
    const h = overlay();
    h.sendMoney(row);
    h.sendHype(row);
    assert.deepEqual(h.money, [{ count: 1, amount, estimated: true }]);
    assert.deepEqual(h.hype, [{ count: 1, points: 3, kind: "gift" }]);
}

test("Lite native single gift retains an explicit count through actual adapter and messenger", async () => {
    const row = await liteGift(nativeGift());
    assert.equal(row.giftCount, 1);
    assertOne(row);
    const translated = await liteGift({ ...nativeGift("5x", "User123"), chatmessage: "Übersetzte Meldung an 5x", hasDonation: "" });
    assert.equal(translated.giftCount, 1);
    assertOne(translated);
    assertOne(await liteGift(nativeGift("30subs", "", true)));
});

test("WebSocket native single-recipient notice counts one even with translated wording", () => {
    for (const [row, translated, msgId] of [[nativeGift(), false, "subgift"],
        [nativeGift("20subs"), true, "subgift"], [nativeGift("30subs", "", true), true, "anonsubgift"]]) {
        const output = relayDisplay(websocketGift(row, translated, msgId));
        assert.equal(output.giftCount, 1);
        assertOne(output, 10);
    }
    // Do not invent a count for older aggregate USERNOTICE.
    const summary = websocketGift({ chatname: "Viewer", chatmessage: "Viewer is gifting 3 Tier 2 Subs" }, false, "submysterygift");
    assert.equal(summary.giftCount, undefined);
    assert.equal(overlay().count(summary), 0);
});

test("Standard single gift is one through capture and the display alias relay path", () => {
    const row = relayDisplay(standardGift("Viewer gifted a Tier 2 Sub to 10subs!"));
    assert.equal(row.giftCount, undefined);
    assertOne(row, 10);
    const ordinary = standardGift("Viewer gifted a Sub to NormalUser!");
    assert.equal(ordinary.giftCount, undefined);
    assertOne(ordinary);
});

test("Legacy individual payloads cannot read recipient digits or lifetime totals as gifts", () => {
    for (const chatmessage of [
        "Viewer gifted a sub to 10subs!",
        "Viewer gifted a Tier 2 Sub to 20subs!",
        "Viewer gifted a Sub to 5x! They’ve gifted 50 Subs in the channel."
    ]) {
        const row = { type: "twitch", event: "subscription_gift", chatname: "Viewer", chatmessage };
        assertOne(row, chatmessage.includes("Tier 2") ? 10 : 5);
    }
});

test("Numeric gifter names, true bundle size and optional summary filter retain existing semantics", () => {
    assertOne(standardGift("123Viewer gifted a Sub to Example!", "123Viewer"));
    const summary = standardGift("Viewer is gifting 3 Tier 1 Subs");
    assert.equal(summary.event, "giftpurchase");
    assert.equal(summary.giftCount, 3);
    const h = overlay(["skiptwitchgiftbatches"]);
    h.sendMoney(summary);
    h.sendMoney(standardGift("Viewer gifted a Sub to 10subs!"));
    assert.deepEqual(h.money, [{ count: 1, amount: 5, estimated: true }]);
    const all = overlay();
    all.sendMoney(summary);
    assert.deepEqual(all.money, [{ count: 3, amount: 15, estimated: true }]);
    const multi = standardGift("Viewer gifted 5 Subs to this channel!");
    assert.equal(multi.giftCount, undefined);
    all.sendMoney(multi);
    assert.deepEqual(all.money[1], { count: 5, amount: 25, estimated: true });
});

test("Explicit EventSub totals, payment amount and YouTube membership counts take priority", () => {
    const eventSub = { type: "twitch", event: "subscription_gift", chatname: "Viewer",
        chatmessage: "Viewer has gifted 4 tier 2000 subs!", total: 4, tier: "2000", meta: { total: 4, tier: "2000" } };
    const h = overlay(["skiptwitchgiftbatches"]);
    h.sendMoney(eventSub);
    h.sendMoney({ ...eventSub, donoValue: 29 });
    h.sendMoney({ type: "youtube", event: "giftpurchase", membership: "gift_giver", chatname: "Viewer",
        giftCount: 3, subtitle: "3 x Gold" });
    assert.deepEqual(h.money, [
        { count: 4, amount: 40, estimated: true },
        { count: 4, amount: 29, estimated: false },
        { count: 3, amount: 21, estimated: true }
    ]);
    assert.equal(h.count({ ...eventSub, chatmessage: "Viewer gifted a sub to 10subs!", total: 4 }), 4);
});

test("Owner lower-case gift classification, explicit bundle count and renewal recognition survive", () => {
    const single = standardGift("Viewer gifted a tier 2 sub to 20subs!", "Viewer", "ABONNIERT");
    assert.equal(single.event, "subscription_gift");
    assert.equal(single.membership, "ABONNIERT");
    assert.equal(single.giftCount, undefined);
    assertOne(single, 10);
    const numeric = standardGift("Viewer gifted 1 Tier 3 subscription to 7subs!");
    assert.equal(numeric.giftCount, undefined);
    assertOne(numeric, 25);
    const multi = standardGift("Viewer gifted 5 tier 2 subs to this channel!");
    assert.equal(multi.event, "subscription_gift");
    assert.equal(multi.giftCount, undefined);
    assert.equal(overlay().count(multi), 5);
    const bundle = standardGift("Viewer is gifting 4 tier 2 subs");
    assert.equal(bundle.event, "giftpurchase");
    assert.equal(bundle.giftCount, 4);
    const renewal = standardGift("Viewer subscribed at tier 1! They’ve subscribed for 12 months");
    assert.equal(renewal.event, "resub");
    assert.equal(renewal.meta.cumulativeMonths, 12);
    assert.equal(renewal.giftCount, undefined);
});

// Owner's new counters must distinguish unstructured Standard recipient notices
// from independent explicit purchases: adding giftCount here bypasses suppression.
test("Owner stats credits a Standard bundle once, not each following recipient", () => {
    const stats = require("../shared/session-stats.js");
    const counter = stats.create({getUSD: () => 0, now: () => 10000});
    const bundle = standardGift("Viewer is gifting 2 Tier 2 Subs");
    const first = standardGift("Viewer gifted a Tier 2 Sub to 10subs!");
    const second = standardGift("Viewer gifted a Tier 2 Sub to 20subs!");
    assert.equal(counter.record(bundle).gifted, 2);
    assert.equal(counter.record(first), null);
    assert.equal(counter.record(second), null);
    assert.equal(counter.read().subs, 2);
    assert.equal(counter.record(standardGift("Viewer gifted a Tier 2 Sub to 30subs!")).gifted, 1);
    assert.equal(counter.read().subs, 3);
    const tip = overlay(["skiptwitchgiftbatches"]);
    tip.sendMoney(bundle); tip.sendMoney(first); tip.sendMoney(second);
    assert.deepEqual(tip.money, [{count: 1, amount: 10, estimated: true}, {count: 1, amount: 10, estimated: true}]);
});
test("Owner stats keeps independent structured native gift counts", async () => {
    const stats = require("../shared/session-stats.js");
    const counter = stats.create({getUSD: () => 0, now: () => 10000});
    counter.record(standardGift("Viewer is gifting 2 Tier 2 Subs"));
    const native = await liteGift({...nativeGift("10subs"), chatmessage: "Viewer gifted a Tier 2 Sub to 10subs!"});
    assert.equal(native.giftCount, 1);
    assert.equal(counter.record(native).gifted, 1);
    assert.equal(counter.read().subs, 3);
});
