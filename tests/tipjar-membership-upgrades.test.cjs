"use strict";

// Exact overlay classification and accounting with synthetic events. No browser, provider or network.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "..", "tipjar.html"), "utf8");

function section(start, end) {
    const from = source.indexOf("        function " + start + "(");
    const to = source.indexOf("        function " + end + "(", from);
    assert(from >= 0 && to > from, start);
    return source.slice(from, to);
}
const code = [
    section("normalizeFilterValue", "normalizeDonationTypeFilter"),
    section("normalizeTipJarSourceValue", "normalizeFilterList"),
    section("getEventName", "shouldCountTipJarDonation"),
    section("isGiftEvent", "isDuplicateContribution"),
    section("processHypeContribution", "processTip")
].join("\n");

function harness({ subs = true, resubs = false, flags = [] } = {}) {
    const hype = [], money = [];
    const scope = vm.createContext({
        countSubs: subs, countResubs: resubs, countGiftRedemptions: false, countGifts: true,
        subPoints: 10, giftPoints: 3, formatGoalValue: String,
        donationTypeFilter: "", supporterGoalPreset: true, urlParams: new URLSearchParams(flags.map(flag => [flag, "1"])),
        memberLevels: new Map([["gold", 7]]),
        getGiftValue: (source, level) => source === "youtube" ? 5 : { tier1: 4, tier2: 8, tier3: 12 }[level],
        readNumberParam: (name, fallback) => fallback,
        getDonationUnitInfo: () => null,
        getDonationValueUSD: data => Number(data.donoValue),
        isDuplicateContribution: () => false,
        recordHypeContribution: row => hype.push({ kind: row.kind, points: row.points, count: row.count }),
        processTip: (label, name, source, data, row) => money.push({ kind: row.kind, amount: row.usd, estimated: row.estimated, count: row.count })
    });
    vm.runInContext(code, scope);
    return {
        hype, money,
        classify: data => scope.buildSubscriptionContribution(data),
        sendHype: data => scope.processHypeContribution(data),
        sendMoney: data => scope.processSubscriptionValue(data, scope.normalizeTipJarSourceValue(data.type), scope.buildSubscriptionContribution(data))
    };
}
const apiUpgrade = { type: "youtube", event: "sponsorship", membership: "new_sponsor", meta: { isUpgrade: true }, chatname: "Viewer", subtitle: "Gold" };
const shortUpgrade = { ...apiUpgrade, type: "youtubeshorts" };
const domUpgrade = { type: "youtube", event: "resub", membership: "MEMBERSHIP", chatmessage: "Upgraded to Gold", chatname: "Viewer", subtitle: "Gold" };
const sponsor = { ...apiUpgrade, meta: { isUpgrade: false } };
const gift = { type: "youtube", event: "giftpurchase", membership: "gift_giver", chatname: "Viewer", giftCount: 3, subtitle: "3 x Gold" };
const recipient = { type: "youtube", event: "giftredemption", membership: "gift_recipient", chatname: "Recipient" };
const twitch = { type: "twitch", event: "subscription", membership: "subscriber", chatname: "Viewer", tier: "2000", meta: { isUpgrade: true } };
const twitchBatch = { type: "twitch", event: "giftpurchase", membership: "subscriber", chatname: "Viewer", chatmessage: "Viewer is gifting 3 Tier 1 Subs", giftCount: 3 };

test("Hype new-members-only: API, Shorts and DOM upgrades are all excluded", () => {
    const h = harness({ subs: true, resubs: false });
    for (const row of [apiUpgrade, shortUpgrade, domUpgrade]) {
        assert.equal(h.classify(row).kind, "resub");
        h.sendHype(row);
    }
    assert.deepEqual(h.hype, []);
    h.sendHype(sponsor);
    assert.deepEqual(h.hype, [{ kind: "sub", points: 10, count: 1 }]);
});

test("Hype renewals-only: API, Shorts and DOM each count once", () => {
    const h = harness({ subs: false, resubs: true });
    for (const row of [apiUpgrade, shortUpgrade, domUpgrade, sponsor]) h.sendHype(row);
    assert.deepEqual(h.hype, Array.from({ length: 3 }, () => ({ kind: "resub", points: 10, count: 1 })));
});

test("Hype ordinary membership, gift and Twitch classifications remain intact", () => {
    const h = harness({ subs: true, resubs: true });
    for (const row of [sponsor, gift, recipient, twitch]) h.sendHype(row);
    assert.deepEqual(h.hype, [
        { kind: "sub", points: 10, count: 1 }, { kind: "gift", points: 9, count: 3 }, { kind: "sub", points: 10, count: 1 }
    ]);
    assert.equal(h.classify(recipient).kind, "gift_recipient");
    assert.equal(h.classify({ ...sponsor, meta: { isUpgrade: "true" } }).kind, "sub");
});

test("money renewals remain opt-in across API, Shorts and DOM", () => {
    const h = harness();
    for (const row of [apiUpgrade, shortUpgrade, domUpgrade, sponsor]) h.sendMoney(row);
    assert.deepEqual(h.money, [{ kind: "sub", amount: 7, estimated: true, count: 1 }]);
    const yes = harness({ flags: ["subrenewals"] });
    for (const row of [apiUpgrade, shortUpgrade, domUpgrade]) yes.sendMoney(row);
    assert.deepEqual(yes.money, Array.from({ length: 3 }, () => ({ kind: "resub", amount: 7, estimated: true, count: 1 })));
});

test("money gift rates, explicit payment and bundle filter stay unchanged", () => {
    const h = harness({ flags: ["subrenewals"] });
    for (const row of [gift, { ...gift, donoValue: 11 }, recipient, twitch, twitchBatch]) h.sendMoney(row);
    assert.deepEqual(h.money, [
        { kind: "gift", amount: 21, estimated: true, count: 3 },
        { kind: "gift", amount: 11, estimated: false, count: 3 },
        { kind: "sub", amount: 8, estimated: true, count: 1 },
        { kind: "gift", amount: 12, estimated: true, count: 3 }
    ]);
    const filtered = harness({ flags: ["skiptwitchgiftbatches", "excludesubgifts"] });
    for (const row of [gift, twitchBatch, sponsor]) filtered.sendMoney(row);
    assert.deepEqual(filtered.money, [{ kind: "sub", amount: 7, estimated: true, count: 1 }]);
    const batchOnly = harness({ flags: ["skiptwitchgiftbatches"] });
    for (const row of [twitchBatch, { ...twitchBatch, donoValue: 12 }, gift]) batchOnly.sendMoney(row);
    assert.deepEqual(batchOnly.money, [
        { kind: "gift", amount: 12, estimated: false, count: 3 }, { kind: "gift", amount: 21, estimated: true, count: 3 }
    ]);
});
