(function () {
    "use strict";
    var params = new URLSearchParams(location.search);
    var session = params.get("session");
    var preview = params.has("preview");
    var language = spotlightLanguage(params.get("spotlightlang") || params.get("ln") || navigator.language);
    var t = language.text;
    var numbers = new Intl.NumberFormat(language.locale);
    var currency = (params.get("currency") || "USD").toUpperCase();
    var displayRate = convertCurrency("1 USD", currency);
    if (!(displayRate > 0)) { currency = "USD"; displayRate = 1; }
    var money = new Intl.NumberFormat(language.locale, { style: "currency", currency: currency });
    document.documentElement.lang = language.locale;
    var chat = document.getElementById("chat");
    var card = document.getElementById("card");
    var stats = document.getElementById("stats");
    var stage = document.getElementById("stage");
    var preset = params.get("style");
    var compact = ["outline-chat", "broadcast-strip", "pixel-impact", "moon-dial", "soda-pop", "mecha-relay"].indexOf(preset) !== -1;
    var broadcast = preset === "broadcast-strip";
    var look = compact ? preset : params.get("spotlightlook") || preset;
    if (compact) document.body.classList.add("compact-chat", "look-" + look);
    else if (look === "paper" || look === "glass") document.body.classList.add("look-" + look);

    var limit = numberOption("limit", broadcast ? 2 : compact ? 5 : 35, 1, 1000);
    var showtime = numberOption("showtime", 0, 0, 999999);
    var duration = numberOption("cardseconds", 4, 1, 30) * 1000;
    var tipThreshold = numberOption("bigtip", 10 * displayRate, 0, 1000000);
    var giftThreshold = numberOption("giftburst", 5, 0, 1000);
    var milestone = numberOption("viewermilestone", 0, 0, 1000000);
    var jumboSize = numberOption("jumbo", compact ? 1.45 : 2.25, 1, 4);
    var speech = params.get("spotlightspeech");
    if (!speech) {
        if (params.has("ttsdonos")) speech = "tips";
        else if (params.has("speech") || params.has("speak") || params.has("tts")) speech = "chat";
        else speech = "off";
    }
    var statMode = params.get("spotlightstats") || "both";
    var wantsViewers = statMode === "both" || statMode === "viewers";
    var viewers = new Map(), likes = new Map();
    var viewerOrder = SSNViewerCountOrder.create(params);
    var allowed = typeList(params.get("onlytype") ? "onlytype" : "onlyfrom");
    var hidden = typeList(params.get("hidetype") ? "hidetype" : "hidefrom");
    var cards = [], active = null, cardTimer, nextCardTime = 0;
    var blocked = new Map(), recent = new Map();
    if (session && !preview) {
        var recentKey = "ssn-spotlight-recent:" + session;
        try {
            var savedRecent = JSON.parse(sessionStorage.getItem(recentKey));
            var oldRanking = JSON.parse(sessionStorage.getItem("ssn-spotlight:" + session));
            recent = new Map((savedRecent || (oldRanking && oldRanking.recent) || []).filter(function (pair) { return pair[1] > Date.now(); }));
        } catch (_) {}
        window.addEventListener("pagehide", function () {
            try { sessionStorage.setItem(recentKey, JSON.stringify(Array.from(recent))); } catch (_) {}
        });
    }
    var rankPeriod = params.get("rankperiod") === "all" ? "all" : "stream";
    var ranking = createSpotlightRanking(session, preview, rankPeriod);
    function streamActivity() {
        ranking.activity().catch(function (error) { console.warn("Spotlight stream activity", error); });
    }
    var pendingTips = new Set();
    var giftBursts = new Map(), trains = new Map();

    // Use untransformed row sizes so donation animations cannot change how many rows fit.
    if (compact) {
        var overlay = stage.parentElement;
        var fitFrame = 0;
        function fitCompactChat() {
            fitFrame = 0;
            var last = chat.lastElementChild;
            if (!last || stage.classList.contains("show-card") || !stage.offsetWidth) return;
            var overlayStyle = getComputedStyle(overlay), stageStyle = getComputedStyle(stage);
            var padding = parseFloat(stageStyle.paddingTop) + parseFloat(stageStyle.paddingBottom);
            var room = overlay.clientHeight - parseFloat(overlayStyle.paddingTop) - parseFloat(overlayStyle.paddingBottom);
            if (stats.offsetHeight) room -= stats.offsetHeight + parseFloat(getComputedStyle(stats).marginTop);
            var margin = parseFloat(getComputedStyle(last).marginTop);
            var rowRoom = Math.max(0, Math.floor(room - padding - margin));
            last.classList.remove("compact-overflow");
            if (last.offsetHeight > rowRoom) {
                var style = getComputedStyle(last);
                var lines = Math.floor((rowRoom - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)) / parseFloat(style.lineHeight));
                last.style.setProperty("--chat-lines", Math.max(1, lines));
                last.style.setProperty("--chat-row-height", rowRoom + "px");
                last.classList.add("compact-overflow");
            }
            var bottom = last.offsetTop + last.offsetHeight;
            var first = last;
            while (first.previousElementSibling && bottom - first.previousElementSibling.offsetTop + margin + padding <= room) {
                first = first.previousElementSibling;
            }
            // Leave the older rows in the DOM so resizing, expiration and moderation can reveal them again.
            var height = first === chat.firstElementChild ? "" : Math.ceil(bottom - first.offsetTop + parseFloat(stageStyle.paddingBottom)) + "px";
            stage.style.setProperty("--chat-stack-height", height);
        }
        function scheduleFit() {
            if (!fitFrame) fitFrame = requestAnimationFrame(fitCompactChat);
        }
        new MutationObserver(scheduleFit).observe(chat, { childList: true });
        if (window.ResizeObserver) {
            var sizes = new ResizeObserver(scheduleFit);
            [overlay, stage, chat, stats].forEach(function (element) { sizes.observe(element); });
        } else {
            window.addEventListener("resize", scheduleFit);
            chat.addEventListener("load", scheduleFit, true);
        }
    }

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
    function creditTip(data, who) {
        var item = { data: data, title: who, detail: String(data.hasDonation || data.donation || data.donationAmount) };
        pendingTips.add(item);
        ranking.record(data, data.chatname || "").then(function (result) {
            if (!pendingTips.delete(item) || !result) return;
            if (result.leaders && !params.has("notopdonors")) {
                item.label = t("rankTitle");
                item.rank = result.rank;
                item.leaders = result.leaders;
                item.detail = t(result.entered ? "entered" : "climbed", { rank: numbers.format(result.rank + 1) }) + " · " + item.detail;
            } else if (tipThreshold && result.increment * displayRate >= tipThreshold * (1 - Number.EPSILON)) item.label = t("tip");
            else return;
            queueCard(item);
        }).catch(function (error) { pendingTips.delete(item); console.warn("Spotlight ranking", error); });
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
        if (broadcast) scheduleStatsBreak();
        advanceCards();
    }
    // Fit the ranking independently of chat and counts. Measure the actual currency
    // strings and leave enough space to identify the donors in both columns.
    function fitRanking() {
        var list = card.querySelector("ol");
        if (!list || !card.offsetWidth) return;
        card.classList.remove("rank-tight", "rank-single");
        function fitFactor() {
            var factor = Math.min(1, card.clientHeight / card.scrollHeight, card.clientWidth / card.scrollWidth);
            if (!list.offsetWidth) return factor;
            var reserve = Math.ceil(parseFloat(getComputedStyle(list).fontSize) * 2.5);
            for (var i = 0; i < list.children.length; i++) {
                var row = list.children[i], name = row.querySelector("span");
                if (!row.clientWidth) continue;
                var missing = Math.max(0, Math.min(reserve, name.scrollWidth) - name.clientWidth);
                factor = Math.min(factor, row.clientWidth / (row.scrollWidth + missing));
            }
            return factor;
        }
        if (fitFactor() >= 1) return;
        var size = parseFloat(getComputedStyle(card).fontSize);
        card.style.setProperty("--rank-width", card.offsetWidth + "px");
        card.style.setProperty("--rank-size", size + "px");
        card.classList.add("rank-tight");
        // Prefer a single column only when it leaves more room for the text.
        var factor = fitFactor();
        if (factor < 1 && list.offsetWidth) {
            card.classList.add("rank-single");
            var single = fitFactor();
            if (single > factor) factor = single;
            else card.classList.remove("rank-single");
        }
        // Heading wraps can change after scaling. Limit retries and stop shrinking at 9px list text.
        for (var pass = 0; pass < 4 && factor < 1 && size > 12; pass++) {
            size = Math.max(12, Math.floor(size * factor * 2) / 2);
            card.style.setProperty("--rank-size", size + "px");
            factor = fitFactor();
        }
    }
    window.addEventListener("resize", fitRanking);
    if (window.ResizeObserver) new ResizeObserver(fitRanking).observe(stats);
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", fitRanking);
    function advanceCards() {
        clearTimeout(cardTimer);
        while (cards.length && Date.now() - cards[0].added > 20000) cards.shift();
        if (!cards.length || active) return;
        var wait = nextCardTime - Date.now();
        if (wait > 0) { cardTimer = setTimeout(advanceCards, wait); return; }
        active = cards.shift();
        if (broadcast) scheduleStatsBreak();
        card.className = active.raid ? "raid" : "";
        card.append(node("small", "", active.label), node("h2", "", active.title), node("p", "", active.detail));
        if (active.leaders && active.leaders.length > 1) {
            if (compact) card.classList.add("with-leaders");
            var list = node("ol");
            active.leaders.forEach(function (donor, i) {
                var li = node("li", active.rank === i ? "current" : "");
                var amount = money.format(donor.total * displayRate);
                li.append(node("strong", "", "#" + numbers.format(i + 1)), node("span", "", donor.name || t("anonymous")), node("b", "amount", amount));
                list.appendChild(li);
            });
            card.appendChild(list);
        }
        stage.classList.add("show-card");
        card.hidden = false;
        if (active.leaders) fitRanking();
        cardTimer = setTimeout(endCard, duration);
    }
    function removeCards(match) {
        pendingTips.forEach(function (item) { if (match(item)) pendingTips.delete(item); });
        cards = cards.filter(function (item) { return !match(item); });
        if (active && match(active)) endCard();
    }

    var statsBreakTimer;
    function scheduleStatsBreak() {
        clearTimeout(statsBreakTimer);
        document.body.classList.remove("show-counts");
        if (active || stats.hidden) return;
        statsBreakTimer = setTimeout(function () {
            document.body.classList.add("show-counts");
            statsBreakTimer = setTimeout(scheduleStatsBreak, 3500);
        }, preview ? 6500 : 24000);
    }

    var statsTimer, viewerSources = "", highestViewerStep = 0;
    function drawStats() {
        clearTimeout(statsTimer);
        var next = Infinity, now = Date.now();
        var previous = new Map(Array.from(stats.children, function (el) { return [el.dataset.key, el]; }));
        var position = 0;
        function metric(count, unit, type, sources) {
            var key = unit + ":" + (type || ""), label = t(unit);
            var el = previous.get(key);
            if (!el) {
                el = node("span", "metric");
                el.dataset.key = key;
                var icon = type && platformIcon(type);
                if (icon) el.appendChild(icon);
                if (!type) el.appendChild(node("small", "unit", label));
                el.appendChild(node("b"));
                if (type && unit === "likes") el.appendChild(node("small", "", "♥"));
            }
            previous.delete(key);
            if (stats.children[position] !== el) stats.insertBefore(el, stats.children[position] || null);
            position++;
            if (el.count !== count) {
                el.querySelector("b").textContent = numbers.format(count);
                if (el.sources === sources && el.count !== undefined && !params.has("nodeltas")) {
                    var old = el.querySelector(".delta");
                    if (old) old.remove();
                    var diff = count - el.count;
                    var delta = node("span", "delta", (diff > 0 ? "+" : "") + numbers.format(diff));
                    el.appendChild(delta);
                    setTimeout(function () { delta.remove(); }, 1800);
                }
                el.count = count;
            }
            el.sources = sources;
            if (type) el.setAttribute("aria-label", el.title = type + " · " + label + " · " + numbers.format(count));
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
        var sources = Array.from(viewers.keys()).sort().join(",");
        if (milestone) {
            var step = Math.floor(viewerTotal / milestone);
            if (viewerSources !== sources) highestViewerStep = step;
            else if (step > highestViewerStep) {
                highestViewerStep = step;
                queueCard({ data: {}, label: t("milestone"), title: numbers.format(step * milestone), detail: t("viewers") });
            }
            viewerSources = sources;
        }
        if (wantsViewers && viewers.size) metric(viewerTotal, "viewers", "", sources);
        var wantsLikes = statMode === "both" || statMode === "likes";
        if (wantsLikes && likes.size) metric(likeTotal, "likes", "", Array.from(likes.keys()).sort().join(","));
        if (wantsViewers && params.has("platformcounts")) {
            viewerOrder.sort(Array.from(viewers.keys())).forEach(function (type) { metric(viewers.get(type).count, "viewers", type, type); });
        }
        if (wantsLikes && params.has("platformlikes")) {
            viewerOrder.sort(Array.from(likes.keys())).forEach(function (type) { metric(likes.get(type).count, "likes", type, type); });
        }
        previous.forEach(function (el) { el.remove(); });
        var wasHidden = stats.hidden;
        stats.hidden = !stats.childElementCount;
        if (broadcast && wasHidden !== stats.hidden) scheduleStatsBreak();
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
        var targetName = target.sourceDisplayName || target.twitchDisplayName || rule.chatname;
        if (!targetName) return !!rule.type;
        var sourceName = source.sourceDisplayName || (data.type === "twitch" && source.twitchDisplayName);
        return (!!rule.chatname && data.chatname === rule.chatname) || data.chatname === targetName || sourceName === targetName;
    }
    function moderate(data, reply) {
        var command = data.action || data.cmd;
        if (command === "resetleaderboard" || command === "resetSpotlightRanking") {
            var which = command === "resetSpotlightRanking" ? data.period : null;
            if (command === "resetSpotlightRanking" && which !== "stream" && which !== "all") return true;
            ranking.reset(which, data.resetAt).then(function (saved) {
                if (saved && which && reply && typeof data.resetId === "string" && data.resetId.length <= 128 && Number.isFinite(data.resetAt)) {
                    reply({ ssnControlAck: { target: "spotlight", id: data.resetId, period: which, rankingReset: true } });
                }
            }).catch(function (error) { console.warn("Spotlight ranking reset", error); });
            if (!which || which === rankPeriod) {
                pendingTips.clear();
                removeCards(function (item) { return !!item.leaders; });
            }
            return true;
        }
        if ("clearAll" in data || data.action === "clear" || data.action === "clearAll") {
            chat.textContent = ""; removeCards(function () { return true; }); return true;
        }
        var user = data.blockUser || data.timeoutUser;
        var rule = data.delete;
        if (user) {
            var name = user.chatname || user.username;
            if (!name) return true;
            rule = { chatname: name, type: user.type === "*" ? "" : user.type || "" };
            var key = JSON.stringify([name, rule.type]);
            blocked.set(key, Date.now() + (Number(user.duration) || 10) * 1000);
        } else if (data.deleteMessage !== undefined) rule = { id: data.deleteMessage, type: data.type };
        if (!rule || typeof rule !== "object") return false;
        var rows = Array.from(chat.children).filter(function (row) { return matches(row.chatData, rule); });
        var onlyLast = !user && (rule.onlyLast || params.has("deleteonlylast"));
        if (onlyLast) rows = rows.slice(-1);
        rows.forEach(function (row) {
            if (!user && params.has("showdeleted")) { row.textContent = t("deleted"); row.className = "row deleted"; }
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
    function enlargeInlineEmoji(body, pattern) {
        var walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
        var next = walker.nextNode();
        while (next) {
            var textNode = next;
            next = walker.nextNode();
            if (textNode.parentNode.namespaceURI !== "http://www.w3.org/1999/xhtml") continue;
            var value = textNode.nodeValue, end = 0, part = null, match;
            pattern.lastIndex = 0;
            while ((match = pattern.exec(value))) {
                if (!part) part = document.createDocumentFragment();
                part.append(value.slice(end, match.index), node("span", "inline-emoji", match[0]));
                end = pattern.lastIndex;
            }
            if (part) {
                part.append(value.slice(end));
                textNode.parentNode.replaceChild(part, textNode);
            }
        }
    }
    function sizeEmotes(body) {
        if (jumboSize <= 1) return;
        var text = body.textContent.trim();
        var images = Array.from(body.querySelectorAll("img"));
        // Keep flags, keycaps, skin tones and joined emoji together.
        var emojiPattern = /\p{Regional_Indicator}{2}|[0-9#*]\ufe0f?\u20e3|\p{Extended_Pictographic}\ufe0f?\p{Emoji_Modifier}?(?:\u200d\p{Extended_Pictographic}\ufe0f?\p{Emoji_Modifier}?)*/gu;
        var emoji = text.match(emojiPattern) || [];
        if (emoji.join("") !== text.replace(/\s+/g, "")) {
            if (compact && emoji.length) enlargeInlineEmoji(body, emojiPattern);
            return;
        }
        if (!text && !images.length) return;
        body.classList.add("jumbo");
        if (!text && images.length > 2 && images.every(function (img) { return img.src === images[0].src; })) {
            body.textContent = "";
            body.append(images[0], node("span", "combo", "×" + images.length));
        } else if (!images.length && emoji.length > 2 && emoji.every(function (item) { return item === emoji[0]; })) {
            body.textContent = emoji[0];
            body.appendChild(node("span", "combo", "×" + emoji.length));
        }
    }
    var expiryTimer;
    function expireRows() {
        clearTimeout(expiryTimer);
        while (chat.firstElementChild && chat.firstElementChild.expires <= Date.now()) chat.firstElementChild.remove();
        if (chat.firstElementChild) expiryTimer = setTimeout(expireRows, Math.max(1, chat.firstElementChild.expires - Date.now()));
        else expiryTimer = null;
    }
    var stackSlide, slidePending = false;
    var motion = params.get("spotlightmotion");
    var systemMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    var reducedMotion;
    function syncMotion() {
        reducedMotion = motion === "reduced" || (motion !== "animated" && systemMotion.matches);
        document.documentElement.classList.toggle("spotlight-reduced-motion", reducedMotion);
        if (reducedMotion && stackSlide) stackSlide.cancel();
    }
    syncMotion();
    systemMotion.addListener(syncMotion);
    function prepareStackSlide() {
        var anchor = chat.lastElementChild;
        if (!anchor || slidePending || active || reducedMotion || !chat.animate || !stage.offsetWidth) return;
        var before = anchor.getBoundingClientRect().top;
        slidePending = true;
        // Measure one surviving row per frame, even if a burst adds many messages.
        requestAnimationFrame(function () {
            slidePending = false;
            if (stackSlide) stackSlide.cancel();
            if (anchor.parentNode !== chat || active || reducedMotion || !stage.offsetWidth) return;
            if (getComputedStyle(chat).transform !== "none" || getComputedStyle(chat.lastElementChild).animationName === "none") return;
            var shift = before - anchor.getBoundingClientRect().top;
            if (Math.abs(shift) < 1) return;
            shift = Math.max(-stage.clientHeight, Math.min(stage.clientHeight, shift));
            stackSlide = chat.animate([{ transform: "translateY(" + shift + "px)" }, { transform: "none" }],
                { duration: 280, easing: "cubic-bezier(.22,.7,.25,1)" });
        });
    }
    function addRow(data, worth, reward) {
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
        if (params.has("avatar") && !params.has("noavatar") && data.chatimg) {
            var avatar = sanitizeRelayUrl(data.chatimg, true);
            if (avatar) row.appendChild(image("avatar", avatar));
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
            if (color && ((!compact && look !== "paper") || params.has("namecolor"))) sender.style.color = color;
            row.appendChild(sender);
        }
        var member = params.has("stripmemberships") ? "" : data.membership;
        var tag = worth.label || (worth.raid ? t("raid") : worth.follow ? t("follow") : worth.gifted ? t("gifts") : member);
        if (tag) {
            row.classList.add(worth.label ? "tip" : "event");
            row.appendChild(node("span", "tag", tag));
        // With the label hidden, a notice keeps its styling and a member's ordinary chat is a normal row.
        } else if (data.event && data.membership) row.classList.add("event");
        if (reward) {
            row.classList.add("reward");
            if (!message && data.meta) message = data.meta.rewardTitle;
        }
        if (broadcast && (reward || worth.label) && document.body.classList.contains("show-counts")) scheduleStatsBreak();
        bodyText(body, message, data.textonly || (reward && !data.chatmessage));
        sizeEmotes(body);
        row.appendChild(body);
        var media = data.contentimg && sanitizeRelayUrl(data.contentimg, true);
        if (media) row.appendChild(image("media", media));
        row.expires = Date.now() + showtime;
        prepareStackSlide();
        chat.appendChild(row);
        while (chat.children.length > limit) chat.firstElementChild.remove();
        if (showtime && !expiryTimer) expireRows();
    }
    function giftBurst(data, count, who) {
        if (!giftThreshold) return;
        var now = Date.now(), key = JSON.stringify([data.type, data.sourceName, data.userid || who]);
        giftBursts.forEach(function (burst, id) { if (now - burst.last > 10000) giftBursts.delete(id); });
        var burst = giftBursts.get(key) || { gifts: [] };
        burst.gifts = burst.gifts.filter(function (gift) { return now - gift.time <= 10000; });
        var total = burst.gifts.reduce(function (sum, gift) { return sum + gift.count; }, 0);
        if (total < giftThreshold) burst.card = null;
        burst.gifts.push({ time: now, count: count });
        burst.last = now;
        giftBursts.set(key, burst);
        total += count;
        if (total < giftThreshold) return;
        var detail = t("giftCount", { count: numbers.format(total) });
        if (!burst.card) {
            burst.card = { data: data, title: who, label: t("gifts"), detail: detail };
            queueCard(burst.card);
        } else {
            burst.card.detail = detail;
            if (active === burst.card) card.querySelector("p").textContent = detail;
        }
    }
    function hypeTrain(data) {
        if (!params.has("hypehighlights")) return;
        var meta = data.meta || {}, now = Date.now();
        trains.forEach(function (train, id) { if (train.expires <= now) trains.delete(id); });
        var key = meta.id || meta.broadcasterUserLogin || data.type;
        var level = Math.max(1, Math.floor(Number(meta.level) || 1));
        if (meta.phase === "end") { trains.set(key, { ended: true, expires: now + 15 * 60000 }); return; }
        if (meta.phase !== "begin" && meta.phase !== "progress") return;
        var old = trains.get(key);
        if (old && old.ended) {
            if (meta.phase !== "begin") return;
            old = null;
        }
        trains.set(key, { level: Math.max(level, old ? old.level : 0), expires: now + 15 * 60000 });
        if (!old || level > old.level) queueCard({ data: data, label: t("hype"), title: t("level", { count: numbers.format(level) }),
            detail: meta.broadcasterUserName || meta.broadcasterUserLogin || "" });
    }
    function receive(data, reply) {
        if (!data || typeof data !== "object" || moderate(data, reply) || data.history || data.replay || updateStats(data)) return;
        if (data.action || data.cmd || data.private) return;
        if (!preview && data.type && data.chatmessage && !(data.meta && data.meta.testMessage === true)) {
            streamActivity();
        }
        if (!visibleType(data.type) || isBlocked(data)) return;
        if (window.SSNChatFilters && SSNChatFilters.hidesEvent(data)) return;
        if (params.has("hidebots") && data.bot) return;
        if (params.has("hidecommands") && (data.command || String(data.reply || data.chatmessage || "").trim().indexOf("!") === 0)) return;
        var worth = SSNSessionStats.classify(data);
        if (params.has("showonlydonos") && !worth.label) return;
        if (data.event === "hype_train") { hypeTrain(data); return; }
        var reward = compact && ["reward", "channel_points", "redeem"].indexOf(worth.event) !== -1;
        if (!data.chatmessage && !data.contentimg && !worth.label && !data.membership && !worth.raid && !worth.follow && !worth.gifted &&
            !(reward && data.meta && data.meta.rewardTitle)) return;
        if (isDuplicate(data, messageIds(data))) return;
        if (!(params.has("hidefollows") && worth.follow) && !(params.has("hideraids") && worth.raid)) addRow(data, worth, reward);
        if (!SSNSessionStats.isCountable(data)) return;
        var who = data.chatname || t("anonymous");
        if (worth.gifted) giftBurst(data, worth.gifted, who);
        else if (worth.label) creditTip(data, who);
        else if (worth.raid && !params.has("noraidcards")) {
            queueCard({ data: data, title: who, raid: true, label: t("raidTitle"),
                detail: worth.raiders ? t("raiders", { count: numbers.format(worth.raiders) }) : t("joined") });
        }
        if (speech === "chat" || (speech === "tips" && worth.label)) {
            TTS.speechMeta(data.reply ? Object.assign({}, data, { chatmessage: data.reply }) : data);
        }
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
                    if ((wantsViewers || milestone) && relay.in === 4) {
                        function ask() { if (socket.readyState === 1) socket.send(JSON.stringify(request)); }
                        ask(); refresh = setInterval(ask, 60 * 60 * 1000);
                    }
                };
                socket.onmessage = function (event) {
                    var packet;
                    try { packet = JSON.parse(event.data); } catch (_) { return; }
                    if (!packet || (packet.target && packet.target !== "null" && packet.target !== "dock")) return;
                    var sender = event.currentTarget;
                    receive(packet.overlayNinja || packet, function (ack) {
                        if (relay.in === 4 && sender.readyState === WebSocket.OPEN) sender.send(JSON.stringify(ack));
                    });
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
            if ((wantsViewers || milestone) && packet.UUID && packet.value && packet.value.label === "SocialStream" &&
                (packet.action === "view-connection-info" || packet.action === "push-connection-info")) {
                host = packet.UUID; askHost(); clearInterval(refresh); refresh = setInterval(askHost, 60 * 60 * 1000);
            }
            if (packet.dataReceived) receive(packet.dataReceived.overlayNinja, function (ack) {
                if (packet.UUID) frame.contentWindow.postMessage({ sendData: { overlayNinja: ack }, type: "rpcs", UUID: packet.UUID }, bridge.origin);
            });
        });
        frame.src = bridge.href;
        document.body.appendChild(frame);
    }

    var demoTimers = [];
    function demo() {
        demoTimers.forEach(clearTimeout); demoTimers = [];
        receive({ clearAll: true });
        recent.clear(); giftBursts.clear(); trains.clear(); viewers.clear(); likes.clear();
        drawStats(); nextCardTime = 0;
        ranking.seedPreview(["Rowan", "Sol", "Ari", "Liv", "Kai", "Ren", "Ash", "Lou", "Finn", "Jo"].map(function (name, i) {
            return [name, { name: name, total: i === 0 ? 25 : 11 - i }];
        }));
        receive({ event: "viewer_updates", meta: { twitch: 184, youtube: 96 } });
        receive({ type: "youtube", event: "likes_update", meta: 67 });
        var examples = [
            [0, { type: "twitch", chatname: "Rowan", chatimg: "./media/user1.jpg", nameColor: "#bba9ff", chatmessage: t("run") }],
            [200, { type: "youtube", chatname: "Maya", chatimg: "./media/user3.jpg", nameColor: "#ffb995", chatmessage: t("yes"), reply: t("yes"), meta: { reply: { author: "Rowan", text: t("run") } } }],
            [400, { type: "kick", chatname: "Sol", nameColor: "#b5e49c", chatmessage: "🔥🔥🔥" }],
            [1300, { type: "twitch", chatname: "Clover", event: "new_follower" }],
            [3000, { type: "youtube", chatname: "Maya", chatmessage: t("next"), hasDonation: money.format(15 * displayRate), donoValue: 15 }],
            [3800, { type: "twitch", chatname: "Rowan", chatmessage: t("cheer") }],
            [5200, { type: "youtube", event: "likes_update", meta: 79 }],
            [7000, { event: "viewer_updates", meta: { twitch: 212, youtube: 96 } }],
            [11000, { type: "twitch", chatname: "NightShift", event: "raid", meta: { viewers: 32 } }],
            [21000, { type: "youtube", chatname: "Clover", event: "giftpurchase", meta: { count: 5 } }],
            [31000, { type: "twitch", event: "hype_train", meta: { id: "demo", phase: "begin", level: 2 } }]
        ];
        if (compact) examples.push([1600, { type: "twitch", chatname: "Sol", event: "reward", chatmessage: "Palette swap \u{1f3a8}" }]);
        if (params.get("preview") === "gallery" && !session) {
            examples[1][1].chatbadges = ["./icons/bot.png"];
            examples.push([1900, { type: "twitch", chatname: "Ari", command: true, chatmessage: "!score" }]);
            examples.push([2400, { type: "twitch", chatname: "ScoreBot", bot: true, chatmessage: "3 - 1" }]);
        }
        examples.forEach(function (entry) {
            demoTimers.push(setTimeout(function () { receive(Object.assign({ textonly: true }, entry[1])); }, entry[0]));
        });
    }
    document.documentElement.style.setProperty("--jumbo", jumboSize + "em");
    document.documentElement.style.setProperty("--duration", duration + "ms");
    document.body.style.fontSize = numberOption("font", compact ? 17 : 20, 8, 100) * numberOption("scale", 1, 0.1, 5) + "px";
    if (window.applyChatOverlayFont) applyChatOverlayFont(params.get("fontfamily"));
    else if (params.get("fontfamily")) document.body.style.fontFamily = params.get("fontfamily") + ", sans-serif";
    var anchor = params.get("anchor") || "";
    if (params.get("align") === "right" || params.has("alignright") || anchor.indexOf("right") !== -1) document.body.classList.add("anchor-right");
    if (params.get("valign") === "top" || params.has("aligntop") || anchor.indexOf("top") !== -1) document.body.classList.add("anchor-top");
    if (params.has("chroma")) {
        var color = (params.get("chroma") || "00ff00").replace(/^#/, "");
        if (/^(?:[a-f\d]{3}|[a-f\d]{6})$/i.test(color)) document.body.style.background = "#" + color;
    }
    function addCSS(text) {
        var style = node("style", "", text);
        document.head.appendChild(style);
    }
    var css = params.get("css");
    if (css && /^https?:\/\//i.test(css)) {
        var sheet = node("link");
        sheet.rel = "stylesheet"; sheet.href = css;
        document.head.appendChild(sheet);
    } else if (css) addCSS(css);
    var encoded = params.get("cssb64") || params.get("b64css") || params.get("base64css") || params.get("cssbase64");
    if (encoded) {
        try {
            var bytes = atob(encoded.replace(/ /g, "+"));
            var decoded = new TextDecoder().decode(Uint8Array.from(bytes, function (c) { return c.charCodeAt(0); }));
            if (decoded.indexOf("{") === -1 && /%7b/i.test(decoded)) decoded = decodeURIComponent(decoded);
            addCSS(decoded);
        } catch (_) {}
    }
    document.addEventListener("DOMContentLoaded", function () {
        // TTS has already loaded its normal voice/provider settings from this URL.
        TTS.speech = speech === "chat" || speech === "tips";
        if (params.get("preview") === "gallery" && !session) {
            demo();
        } else if (preview) {
            var page = params.get("chatpagebg");
            if (page === "transparent" || /^[0-9a-f]{8}$/i.test(page)) {
                document.body.style.background = page === "transparent" ? page : "#" + page;
            }
            document.body.classList.add("preview");
            document.getElementById("preview-tools").hidden = false;
            document.getElementById("backdrop").textContent = t("backdrop");
            document.getElementById("backdrop").hidden = !!document.body.style.background;
            document.getElementById("replay").textContent = t("replay");
            document.getElementById("backdrop").onclick = function () {
                this.setAttribute("aria-pressed", String(document.body.classList.toggle("light")));
            };
            document.getElementById("replay").onclick = demo;
            demo();
        } else if (session) {
            // A live OBS marathon can have long gaps between chat messages.
            if (window.obsstudio && typeof window.obsstudio.getStatus === "function") {
                var checkLive = function () {
                    try {
                        window.obsstudio.getStatus(function (status) { if (status && status.streaming) streamActivity(); });
                    } catch (_) {}
                };
                checkLive();
                var liveTimer = setInterval(checkLive, 30 * 60 * 1000);
                window.addEventListener("pagehide", function () { clearInterval(liveTimer); });
            }
            window.addEventListener("obsStreamingStarted", function () {
                var beforeStart = Array.from(pendingTips);
                ranking.startStream().then(function (fresh) {
                    if (fresh && rankPeriod === "stream") {
                        beforeStart.forEach(function (item) { pendingTips.delete(item); });
                        removeCards(function (item) { return !!item.leaders; });
                    }
                }).catch(function (error) { console.warn("Spotlight stream start", error); });
            });
            window.addEventListener("obsStreamingStopped", function () {
                ranking.stopStream().catch(function (error) { console.warn("Spotlight stream stop", error); });
            });
            connect();
        }
    });
})();
