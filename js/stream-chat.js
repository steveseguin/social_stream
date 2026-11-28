(function () {
    "use strict";
    var params = new URLSearchParams(location.search);
    var session = params.get("session");
    var preview = params.has("preview");
    var chat = document.getElementById("chat");
    var card = document.getElementById("card");
    var stats = document.getElementById("stats");
    var stage = document.getElementById("stage");
    var limit = numberOption("limit", 35, 1, 1000);
    var showtime = numberOption("showtime", 0, 0, 999999);
    var duration = numberOption("cardseconds", 4, 1, 30) * 1000;
    var tipThreshold = numberOption("bigtip", 0, 0, 1000000);
    var jumboSize = numberOption("jumbo", 2.25, 1, 4);
    var speech = params.get("spotlightspeech") || "off";
    var statMode = params.get("spotlightstats") || "both";
    var wantsViewers = statMode === "both" || statMode === "viewers";
    var viewers = new Map(), likes = new Map();
    var viewerOrder = SSNViewerCountOrder.create(params);
    var allowed = typeList("onlytype"), hidden = typeList("hidetype");
    var cards = [], active = null, cardTimer, nextCardTime = 0;
    var blocked = new Map(), recent = new Map();
    var donors = new Map();
    // Each OBS source keeps its own observations through a refresh. Two open
    // copies must never add the same tip to a shared total.
    var storageKey = "ssn-spotlight:" + session;
    var look = params.get("spotlightlook") || params.get("style");
    if (look === "paper" || look === "glass") document.body.classList.add("look-" + look);

    function numberOption(key, fallback, min, max) {
        var value = params.get(key);
        if (value === null || !value.trim() || !Number.isFinite(Number(value))) return fallback;
        return Math.min(max, Math.max(min, Number(value)));
    }
    function typeList(key) {
        return (params.get(key) || "").toLowerCase().split(",").map(function (s) { return s.trim(); }).filter(Boolean);
    }
    function visibleType(type) {
        return (!allowed.length || allowed.indexOf(type) >= 0) && hidden.indexOf(type) < 0;
    }
    function node(tag, className, text) {
        var el = document.createElement(tag);
        if (className) el.className = className;
        if (text !== undefined) el.textContent = text;
        return el;
    }
    function image(className, src, alt) {
        var el = node("img", className);
        el.alt = alt || "";
        el.onerror = function () { el.remove(); };
        el.src = src;
        return el;
    }
    function platformIcon(type) {
        if (!/^[a-z0-9_-]+$/i.test(type)) return null;
        return image("source", "sources/images/" + type + ".png", type);
    }
    function bodyText(el, value, literal) {
        if (literal) el.textContent = value || "";
        else el.innerHTML = SocialStreamChatHTML.sanitize(value || "");
    }
    function saveRanking() {
        if (preview || !session) return;
        try { sessionStorage.setItem(storageKey, JSON.stringify({ donors: Array.from(donors), recent: Array.from(recent) })); } catch (_) {}
    }
    if (!preview && session) {
        try {
            var saved = JSON.parse(sessionStorage.getItem(storageKey));
            if (saved) {
                donors = new Map(saved.donors);
                recent = new Map(saved.recent.filter(function (pair) { return pair[1] > Date.now(); }));
            }
        } catch (_) {}
    }
    function messageIds(data) {
        var meta = data.meta || {};
        return [data.id, data.mid, data.messageId, data.message_id, meta.messageId, meta.message_id]
            .filter(function (id) { return typeof id === "number" || (typeof id === "string" && id !== ""); }).map(String);
    }
    function isDuplicate(data, ids) {
        var meta = data.meta || {};
        var id = meta.messageId || meta.message_id || ids[0];
        if (id === undefined) return false;
        var key = JSON.stringify([data.type, data.videoid || data.sourceName || "", id, data.chatname,
            meta.tiktokGiftCount, meta.repeatEnd]);
        var now = Date.now();
        if (recent.get(key) > now) return true;
        recent.delete(key);
        recent.set(key, now + 120000);
        while (recent.size > 1024 || recent.values().next().value <= now) recent.delete(recent.keys().next().value);
        return false;
    }
    function topDonors() {
        return Array.from(donors.values()).sort(function (a, b) { return b.total - a.total; }).slice(0, 10);
    }
    function creditTip(data, who) {
        var key = JSON.stringify([data.type, data.userid || data.username || who]);
        var donor = donors.get(key) || { name: who, total: 0 };
        var increment = getCreditsDonationIncrement(donor, data, getDonationValueUSD(data));
        if (!(increment > 0)) return;
        var before = topDonors().indexOf(donor);
        donor.name = who;
        donor.total += increment;
        donors.set(key, donor);
        saveRanking();
        var leaders = topDonors(), after = leaders.indexOf(donor);
        if (after >= 0 && (before < 0 || after < before) && !params.has("notopdonors")) {
            queueCard({ data: data, title: who, label: "Top 10 donors", detail: (before < 0 ? "Entered at #" : "Moved up to #") +
                (after + 1) + " · " + (data.hasDonation || data.donation || data.donationAmount),
                leaders: leaders.map(function (d) { return { name: d.name, total: d.total }; }), rank: after });
        } else if (tipThreshold && increment >= tipThreshold) {
            queueCard({ data: data, title: who, label: "Big tip", detail: String(data.hasDonation || data.donation || data.donationAmount) });
        }
    }
    function queueCard(item) {
        item.added = Date.now();
        if (cards.length >= 3) cards.shift();
        cards.push(item);
        if (!active) advanceCards();
    }
    function endCard() {
        clearTimeout(cardTimer);
        active = null;
        card.hidden = true;
        card.textContent = "";
        stage.classList.remove("show-card");
        nextCardTime = Date.now() + 6000;
        advanceCards();
    }
    function advanceCards() {
        clearTimeout(cardTimer);
        while (cards.length && Date.now() - cards[0].added > 20000) cards.shift();
        if (!cards.length || active) return;
        var wait = nextCardTime - Date.now();
        if (wait > 0) { cardTimer = setTimeout(advanceCards, wait); return; }
        active = cards.shift();
        card.className = active.raid ? "raid" : "";
        card.append(node("small", "", active.label), node("h2", "", active.title), node("p", "", active.detail));
        if (active.leaders && active.leaders.length > 1) {
            var list = node("ol");
            active.leaders.forEach(function (donor, i) {
                var li = node("li", active.rank === i ? "current" : "");
                var amount = donor.total.toLocaleString("en-US", { style: "currency", currency: "USD" });
                li.append(node("strong", "", "#" + (i + 1)), node("span", "", donor.name), node("b", "amount", amount));
                list.appendChild(li);
            });
            card.appendChild(list);
        }
        stage.classList.add("show-card");
        card.hidden = false;
        cardTimer = setTimeout(endCard, duration);
    }
    function removeCards(match) {
        cards = cards.filter(function (item) { return !match(item); });
        if (active && match(active)) endCard();
    }

    var statsTimer;
    function drawStats() {
        clearTimeout(statsTimer);
        var next = Infinity, now = Date.now();
        stats.textContent = "";
        function metric(count, label, type) {
            var el = node("span", "metric");
            var icon = type && platformIcon(type);
            if (icon) el.appendChild(icon);
            el.appendChild(node("b", "", count.toLocaleString()));
            if (label) el.appendChild(node("small", "", label));
            if (type) el.title = type + " viewers";
            stats.appendChild(el);
        }
        function total(map) {
            var sum = 0;
            map.forEach(function (value, key) {
                if (value.expires <= now) map.delete(key);
                else { sum += value.count; next = Math.min(next, value.expires); }
            });
            return sum;
        }
        var viewerTotal = total(viewers), likeTotal = total(likes);
        if (wantsViewers && viewers.size) metric(viewerTotal, "viewers");
        if ((statMode === "both" || statMode === "likes") && likes.size) metric(likeTotal, "likes");
        if (wantsViewers && params.has("platformcounts")) {
            viewerOrder.sort(Array.from(viewers.keys())).forEach(function (type) { metric(viewers.get(type).count, "", type); });
        }
        stats.hidden = !stats.childElementCount;
        if (next !== Infinity) statsTimer = setTimeout(drawStats, next - now + 1);
    }
    function updateStats(data) {
        var event = data.event;
        function put(map, key, value, sourceType) {
            if (!key || !visibleType(sourceType || key) || (typeof value !== "number" && !(typeof value === "string" && value.trim()))) return;
            var count = Number(value);
            if (Number.isInteger(count) && count >= 0) map.set(key, { count: count, expires: Date.now() + 130000 });
        }
        if (event === "viewer_updates" && data.meta && typeof data.meta === "object") {
            viewers.clear();
            viewerOrder.setAppOrder(data.order);
            Object.keys(data.meta).forEach(function (type) { put(viewers, type, data.meta[type]); });
        } else if (event === "viewer_update") put(viewers, data.type, data.meta);
        else if (event === "likes_update") {
            put(likes, data.type === "youtubeshorts" ? "youtube" : data.type, data.meta, data.type);
        }
        else return false;
        drawStats();
        return true;
    }

    function matches(data, rule) {
        var typeMatch = !rule.type || data.type === rule.type || (rule.type === "youtube" && data.type === "youtubeshorts");
        if (!typeMatch) return false;
        var source = data.meta || {}, target = rule.meta || {};
        if (target.streamUsername && String(source.streamUsername || "").toLowerCase() !== String(target.streamUsername).toLowerCase()) return false;
        if (target.chatroomId && String(source.chatroomId) !== String(target.chatroomId)) return false;
        if (target.messageId != null) return String(source.messageId || source.message_id) === String(target.messageId);
        if (rule.id != null) return String(data.id) === String(rule.id) || String(data.mid) === String(rule.id);
        if (rule.userid != null) return String(data.userid) === String(rule.userid);
        if (rule.username) return data.username === rule.username;
        if (target.sourceDisplayName || target.twitchDisplayName) {
            return data.chatname === rule.chatname || data.chatname === (target.sourceDisplayName || target.twitchDisplayName);
        }
        return rule.chatname ? data.chatname === rule.chatname : !!rule.type;
    }
    function moderate(data) {
        if (data.action === "resetleaderboard" || data.cmd === "resetleaderboard") {
            donors.clear(); saveRanking(); removeCards(function (item) { return !!item.leaders; }); return true;
        }
        if ("clearAll" in data || data.action === "clear" || data.action === "clearAll") {
            chat.textContent = ""; removeCards(function () { return true; }); return true;
        }
        var user = data.blockUser || data.timeoutUser;
        var rule = data.delete;
        if (user) {
            var name = user.chatname || user.username;
            if (!name) return true;
            rule = { chatname: name, type: user.type };
            var key = JSON.stringify([name, user.type || ""]);
            blocked.set(key, Date.now() + (Number(user.duration) || 10) * 1000);
        } else if (data.deleteMessage !== undefined) rule = { id: data.deleteMessage, type: data.type };
        if (!rule || typeof rule !== "object") return false;
        var rows = Array.from(chat.children).filter(function (row) { return matches(row.chatData, rule); });
        var onlyLast = !user && (rule.onlyLast || params.has("deleteonlylast"));
        if (onlyLast) rows = rows.slice(-1);
        rows.forEach(function (row) {
            if (!user && params.has("showdeleted")) { row.textContent = "Message deleted"; row.className = "row deleted"; }
            else row.remove();
        });
        removeCards(function (item) {
            return onlyLast && rule.id == null && !(rule.meta && rule.meta.messageId) ? rows.some(function (row) { return row.chatData === item.data; }) : matches(item.data, rule);
        });
        var parentId = rule.meta && rule.meta.messageId != null ? rule.meta.messageId : rule.id;
        if (parentId != null) Array.from(chat.children).forEach(function (row) {
            var reply = row.chatData.meta && row.chatData.meta.reply;
            var quote = row.querySelector(".quote");
            if (quote && reply && (!rule.type || row.chatData.type === rule.type) && String(reply.messageId) === String(parentId)) quote.remove();
        });
        return true;
    }
    function isBlocked(data) {
        if (!blocked.size) return false;
        var now = Date.now();
        blocked.forEach(function (expires, key) { if (expires <= now) blocked.delete(key); });
        var types = [data.type, ""];
        if (data.type === "youtubeshorts") types.push("youtube");
        return types.some(function (type) { return blocked.has(JSON.stringify([data.chatname, type])); });
    }
    function sizeEmotes(body) {
        if (jumboSize <= 1) return;
        var text = body.textContent.trim();
        var images = Array.from(body.querySelectorAll("img"));
        // Digits and punctuation alone are ordinary chat. Require an actual emoji or image.
        if (text && (!/[\p{Extended_Pictographic}\p{Regional_Indicator}\u20e3]/u.test(text) ||
            /[^\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u200d\ufe0f\u20e3\s]/u.test(text.replace(/[0-9#*]\ufe0f?\u20e3/g, "")))) return;
        if (!text && !images.length) return;
        body.classList.add("jumbo");
        if (!text && images.length > 2 && images.every(function (img) { return img.src === images[0].src; })) {
            body.textContent = "";
            body.append(images[0], node("span", "combo", "×" + images.length));
        }
    }
    var expiryTimer;
    function expireRows() {
        clearTimeout(expiryTimer);
        while (chat.firstElementChild && chat.firstElementChild.expires <= Date.now()) chat.firstElementChild.remove();
        if (chat.firstElementChild) expiryTimer = setTimeout(expireRows, Math.max(1, chat.firstElementChild.expires - Date.now()));
        else expiryTimer = null;
    }
    function addRow(data, worth) {
        var row = node("div", "row"), body = node("span", "body");
        row.chatData = data;
        var reply = data.meta && data.meta.reply;
        var hasReply = typeof data.reply === "string" && (data.initial || reply);
        var message = hasReply ? data.reply : data.chatmessage;
        if (!params.has("stripreplyto") && (data.initial || reply)) {
            var quote = node("span", "quote");
            if (reply && (reply.author || reply.text)) quote.textContent = [reply.author, reply.text].filter(Boolean).join(": ");
            else bodyText(quote, data.initial, data.textonly);
            if (quote.textContent || quote.childElementCount) row.appendChild(quote);
        }
        if (!params.has("hidesource") && !params.has("noicon")) {
            var icon = platformIcon(data.type);
            if (icon) row.appendChild(icon);
        }
        if (!params.has("nobadges") && !params.has("hidebadges") && data.chatbadges) {
            var badges = node("span", "badges");
            badges.innerHTML = SocialStreamBadges.render(data.chatbadges);
            row.appendChild(badges);
        }
        if (data.chatname) {
            var sender = node("span", "sender", data.chatname);
            var color = sanitizeRelayCssColor(params.get("namecolor") || data.nameColor || "");
            if (color && (look !== "paper" || params.has("namecolor"))) sender.style.color = color;
            row.appendChild(sender);
        }
        var tag = worth.label || (worth.raid ? "Raid" : worth.follow ? "Follow" : data.membership);
        if (tag) {
            row.classList.add(worth.label ? "tip" : "event");
            row.appendChild(node("span", "tag", tag));
        }
        bodyText(body, message, data.textonly);
        sizeEmotes(body);
        row.appendChild(body);
        var media = data.contentimg && sanitizeRelayUrl(data.contentimg, true);
        if (media) row.appendChild(image("media", media));
        row.expires = Date.now() + showtime;
        chat.appendChild(row);
        while (chat.children.length > limit) chat.firstElementChild.remove();
        if (showtime && !expiryTimer) expireRows();
    }
    function receive(data) {
        if (!data || typeof data !== "object" || moderate(data) || updateStats(data)) return;
        if (data.action || data.cmd || data.private || !visibleType(data.type) || isBlocked(data)) return;
        if (params.has("hidebots") && data.bot) return;
        if (params.has("hidecommands") && (data.command || String(data.reply || data.chatmessage || "").trim().indexOf("!") === 0)) return;
        var worth = SSNSessionStats.classify(data);
        if (params.has("showonlydonos") && !worth.label) return;
        if (!data.chatmessage && !data.contentimg && !worth.label && !data.membership && !worth.raid && !worth.follow) return;
        if (data.history || data.replay || isDuplicate(data, messageIds(data))) return;
        if (!(params.has("hidefollows") && worth.follow) && !(params.has("hideraids") && worth.raid)) addRow(data, worth);
        if (!SSNSessionStats.isCountable(data)) return;
        var who = data.chatname || "Anonymous";
        if (worth.label) creditTip(data, who);
        else if (worth.raid && !params.has("noraidcards")) {
            queueCard({ data: data, title: who, raid: true, label: "Incoming raid",
                detail: worth.raiders ? worth.raiders.toLocaleString() + " raiders" : "Joined the stream" });
        }
        if (speech === "chat" || (speech === "tips" && worth.label)) TTS.speechMeta(data);
    }

    function connect() {
        if (!session) return;
        var request = { action: "requestViewerCount", value: { ttl: 70 * 60 * 1000 } };
        var relay = SocialStreamLocalServer.getChatRelayConfig(params);
        var refresh, retry, stopped = false;
        if (relay.enabled) {
            var socket;
            function openRelay() {
                if (stopped) return;
                try { socket = new WebSocket(relay.url); } catch (_) { return; }
                socket.onopen = function () {
                    socket.send(JSON.stringify({ join: session.split(",")[0], in: relay.in, out: relay.out }));
                    // Only the captured-chat route accepts the host viewer request.
                    if (wantsViewers && relay.in === 4) {
                        function ask() { if (socket.readyState === 1) socket.send(JSON.stringify(request)); }
                        ask(); refresh = setInterval(ask, 60 * 60 * 1000);
                    }
                };
                socket.onmessage = function (event) {
                    var packet;
                    try { packet = JSON.parse(event.data); } catch (_) { return; }
                    if (!packet || (packet.target && packet.target !== "null" && packet.target !== "dock")) return;
                    receive(packet.overlayNinja || packet);
                };
                socket.onerror = function () { socket.close(); };
                socket.onclose = function () { clearInterval(refresh); if (!stopped) retry = setTimeout(openRelay, 2500); };
            }
            openRelay();
            window.addEventListener("pagehide", function () {
                stopped = true; clearTimeout(retry); clearInterval(refresh); if (socket) socket.close();
            });
            return;
        }
        var frame = node("iframe");
        frame.hidden = true;
        frame.title = "SSN chat connection";
        var bridge = new URL("https://vdo.socialstream.ninja/?ln&salt=vdo.ninja&notmobile&solo&novideo&noaudio&label=dock&cleanoutput");
        bridge.searchParams.set("room", session);
        bridge.searchParams.set("view", session);
        bridge.searchParams.set("password", params.get("password") || "false");
        if (params.has("lanonly")) bridge.searchParams.set("lanonly", params.get("lanonly"));
        var host;
        function askHost() {
            if (host) frame.contentWindow.postMessage({ sendData: { overlayNinja: request }, type: "rpcs", UUID: host }, bridge.origin);
        }
        window.addEventListener("message", function (event) {
            var packet = event.data;
            if (event.source !== frame.contentWindow || event.origin !== bridge.origin || !packet) return;
            if (wantsViewers && packet.UUID && packet.value && packet.value.label === "SocialStream" &&
                (packet.action === "view-connection-info" || packet.action === "push-connection-info")) {
                host = packet.UUID; askHost(); clearInterval(refresh); refresh = setInterval(askHost, 60 * 60 * 1000);
            }
            if (packet.dataReceived) receive(packet.dataReceived.overlayNinja);
        });
        frame.src = bridge.href;
        document.body.appendChild(frame);
    }

    var demoTimers = [];
    function demo() {
        demoTimers.forEach(clearTimeout); demoTimers = [];
        receive({ clearAll: true }); donors.clear(); recent.clear(); nextCardTime = 0;
        donors.set("demo-rowan", { name: "Rowan", total: 25 });
        donors.set("demo-sol", { name: "Sol", total: 8 });
        receive({ event: "viewer_updates", meta: { twitch: 184, youtube: 96 } });
        receive({ type: "youtube", event: "likes_update", meta: 67 });
        var examples = [
            [0, { type: "twitch", chatname: "Rowan", nameColor: "#bba9ff", chatmessage: "One more run?" }],
            [200, { type: "youtube", chatname: "Maya", nameColor: "#ffb995", chatmessage: "Absolutely.", reply: "Absolutely.", meta: { reply: { author: "Rowan", text: "One more run?" } } }],
            [400, { type: "kick", chatname: "Sol", nameColor: "#b5e49c", chatmessage: "🔥🔥🔥" }],
            [1300, { type: "twitch", chatname: "Clover", event: "new_follower" }],
            [3000, { type: "youtube", chatname: "Maya", chatmessage: "For the next run!", hasDonation: "$15.00", donoValue: 15 }],
            [3800, { type: "twitch", chatname: "Rowan", chatmessage: "Let's go, Maya!" }],
            [11000, { type: "twitch", chatname: "NightShift", event: "raid", meta: { viewers: 32 } }]
        ];
        examples.forEach(function (entry) {
            demoTimers.push(setTimeout(function () { receive(Object.assign({ textonly: true }, entry[1])); }, entry[0]));
        });
    }
    document.documentElement.style.setProperty("--jumbo", jumboSize + "em");
    document.documentElement.style.setProperty("--duration", duration + "ms");
    document.body.style.fontSize = numberOption("font", 20, 8, 100) + "px";
    document.addEventListener("DOMContentLoaded", function () {
        // TTS has already loaded its normal voice/provider settings from this URL.
        TTS.speech = speech === "chat" || speech === "tips";
        if (preview) {
            document.body.classList.add("preview");
            document.getElementById("preview-tools").hidden = false;
            document.getElementById("backdrop").onclick = function () {
                this.setAttribute("aria-pressed", String(document.body.classList.toggle("light")));
            };
            document.getElementById("replay").onclick = demo;
            demo();
        } else connect();
    });
})();
