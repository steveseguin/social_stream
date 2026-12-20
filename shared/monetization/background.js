(function () {
	'use strict';
	var M = SSNMonetization,
		privateState = { token: '', list: { url: '', items: [] }, seen: [] },
		ready = false,
		source = null,
		sourceKey = '',
		status = 'Disabled',
		lastBroadcast = 0,
		next = { wishlist: 0, ninja: 0, throne: 0, ebay: 0 },
		previousConfig = '',
		wasOn = false,
		queue = Promise.resolve(),
		lastPurchase = null,
		throneSource = null,
		throneSourceKey = '',
		throneStatus = 'Disabled';
    var auctionDraft = null;
    var whatnotBins = null, lastBin = null, binWarning = '', binRevision = 0, seenBinSales = new Set();
    var showUuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

    function saveBins(next) {
        return new Promise(function (resolve, reject) {
            chrome.storage.local.set({ whatnotBuyerBins: next }, function () {
                if (chrome.runtime.lastError) return reject(new Error('Could not save the bin list. Check local storage and try again.'));
                whatnotBins = next;
                window.recordWhatnotBinSale = next && next.active ? recordBinSale : null;
                resolve();
            });
        });
    }

    async function assignBin(name, id, item, fromSale) {
        name = typeof name === 'string' ? name.trim().replace(/^@/, '') : '';
        if (!name || name.length > 100 || /[\x00-\x1f\x7f]/.test(name)) throw new Error('Enter a Whatnot buyer username.');
        var buyers = whatnotBins.buyers, key = name.toLowerCase();
        var index = id ? buyers.findIndex(function (buyer) { return buyer.id === id; }) : -1;
        var byName = buyers.findIndex(function (buyer) { return buyer.name.toLowerCase() === key; });
        if (index >= 0 && byName >= 0 && byName !== index) throw new Error('Two bins match this buyer. Check the username in Seller Hub.');
        if (index < 0) index = byName;
        var old = buyers[index];
        if (old && id && old.id && old.id !== id) throw new Error('Two accounts used this username. Check the buyer in Seller Hub.');
        if (!old || (id && (old.id !== id || old.name !== name))) {
            if (!old && buyers.length >= 10000) throw new Error('This show has reached 10,000 bins.');
            buyers = buyers.slice();
            if (!old) index = buyers.length;
            buyers[index] = { name: name, id: id || '' };
            await saveBins(Object.assign({}, whatnotBins, { buyers: buyers }));
            binRevision++;
        }
        lastBin = { number: index + 1, name: whatnotBins.buyers[index].name, item: item, fromSale: fromSale, at: Date.now() };
        binWarning = '';
    }

    function recordBinSale(event) {
        var m = event.meta, watching = whatnotBins;
        if (!watching || !watching.active || !isExtensionOn || event.type !== 'whatnot' || event.event !== 'product_sold' ||
            event.private || event.history || event.replay || event.testMode || event.isTest ||
            !m || m.transport !== 'websocket') return;
        var topic = String(m.topic || '').match(/^(?:public_auction|public_livestream|auction|livestream):(.+)$/);
        var show = String(m.livestreamId || (topic && topic[1]) || '').toLowerCase();
        if (show !== watching.show || (topic && topic[1].toLowerCase() !== show)) return;
        var name = event.chatname, item = typeof event.subtitle === 'string' ? event.subtitle.slice(0, 180) : '';
        var id = typeof event.userid === 'string' || Number.isSafeInteger(event.userid) ? String(event.userid) : '';
        var saleKey = '';
        if (m.messageId) saleKey = 'event:' + m.messageId;
        else if (m.orderId || m.transactionId || (m.productId && m.timestamp)) {
            saleKey = JSON.stringify([m.orderId, m.transactionId, m.productId, m.auctionId, m.timestamp, item]);
        }
        var job = queue.then(async function () {
            if (!whatnotBins || !whatnotBins.active || whatnotBins.show !== show) return;
            if (saleKey && seenBinSales.has(saleKey)) return;
            if (!name) { lastBin = null; binWarning = 'A sale had no buyer username. Check Seller Hub.'; return; }
            await assignBin(name, id, item, true);
            if (saleKey) seenBinSales.add(saleKey);
        });
        queue = job.catch(function (error) { lastBin = null; binWarning = error.message; });
    }

    async function controlBins(request) {
        var op = request.operation, show = String(request.show || '').toLowerCase();
        if (op === 'start') {
            if (!showUuid.test(show)) throw new Error('Enter a Whatnot show link or its full show ID.');
            if (whatnotBins && whatnotBins.show !== show) throw new Error('Finish the current bin list before starting another show.');
            await saveBins({ show: show, active: true, buyers: whatnotBins ? whatnotBins.buyers : [] });
        } else if (op !== 'get') {
            if (!whatnotBins || show !== whatnotBins.show) throw new Error('The selected show changed. Reopen buyer bins.');
            if (op === 'assign') await assignBin(request.buyer, '', '', false);
            else if (op === 'pause') await saveBins(Object.assign({}, whatnotBins, { active: false }));
            else if (op === 'clear' && !whatnotBins.active) {
                await saveBins(null);
                lastBin = null;
                binWarning = '';
                seenBinSales.clear();
            } else if (op === 'list') return { names: whatnotBins.buyers.map(function (buyer) { return buyer.name; }) };
            else throw new Error('Pause tracking before clearing the list.');
        }
        return { show: whatnotBins && whatnotBins.show, active: !!(whatnotBins && whatnotBins.active),
            count: whatnotBins ? whatnotBins.buyers.length : 0, revision: binRevision, last: lastBin, on: !!isExtensionOn, warning: binWarning };
    }
    var breakAuctionTracker = Object.create(null);
    function isBreakCommand(command) { return typeof SSNBreaks !== 'undefined' && SSNBreaks.commands.indexOf(command) !== -1; }
    async function runBreakCommand(command, data) {
        var sellerResult;
        if (command === 'breakShowGet' && (data.export || data.csv || data.packing)) {
            var saved = SSNBreaks.normalize(privateState.breaks);
            if (data.revision !== saved.revision) throw new Error('Show changed during export. Try again.');
            var show = saved.shows.filter(function (v) {
                return v.id === data.showId;
            })[0];
            if (!show) throw new Error('Choose a show first.');
            var boards = (saved.active ? [saved.active] : []).concat(saved.history).filter(function (b) {
                return b.showId === show.id;
            });
            var content;
            if (data.packing) content = JSON.stringify(SSNBreaks.packing(saved, data));
            else if (data.csv) {
                function cell(v) {
                    v = String(v == null ? '' : v);
                    if (/^[=+@\-\t\r]/.test(v)) v = "'" + v;
                    return '"' + v.replace(/"/g, '""') + '"';
                }
                var rows = [
                    [
                        'Show',
                        'Platform',
                        'Buyer',
                        'Break / prize',
                        'Spot',
                        'Order reference',
                        'Payment',
                        'Fulfillment',
                        'Recorded pulls'
                    ]
                ];
                boards.forEach(function (b) {
                    b.spots.forEach(function (p) {
                        if (p.buyer)
                            rows.push([
                                show.title,
                                p.platform || b.platform,
                                p.buyer,
                                b.title,
                                p.label,
                                p.orderRef,
                                p.payment,
                                p.fulfillment,
                                p.hits.join('; ') || p.result
                            ]);
                    });
                });
                show.prizes.forEach(function (p) {
                    rows.push([show.title, p.platform, p.buyer, p.name, '', p.orderRef, 'Giveaway', p.fulfillment, '']);
                });
                content = rows
                    .map(function (row) {
                        return row.map(cell).join(',');
                    })
                    .join('\r\n');
            } else content = JSON.stringify({ version: 1, show: show, breaks: boards }, null, 2);
            var offset = Number(data.offset) || 0;
            if (!Number.isSafeInteger(offset) || offset < 0 || offset > content.length)
                throw new Error('Invalid export position.');
            return {
                commerceState: {
                    exportChunk: content.slice(offset, offset + 40000),
                    total: content.length,
                    revision: saved.revision
                }
            };
        }
        if (command === 'breakShowGet')
            return {
                commerceState: {
                    breaks: SSNBreaks.controlState(privateState.breaks),
                    showResult: SSNBreaks.packing(privateState.breaks, data),
                    nativePrinter: !!(window.ninjafy && window.ninjafy.printThermal)
                }
            };
        if (command === 'breakGiveawayResults') {
            var rounds = await (await getGiveawayHost()).history(),
                winners = [];
            rounds
                .sort(function (a, b) {
                    return b.updatedAt - a.updatedAt;
                })
                .forEach(function (r) {
                    (r.winners || []).forEach(function (w, i) {
                        winners.push({ receipt: r.roundId + ':' + i, name: w.name, platform: w.platform, round: r.giveawayId });
                    });
                });
            return {
                commerceState: { breaks: SSNBreaks.controlState(privateState.breaks), giveawayResults: winners.slice(0, 100) }
            };
        }
        if (command === 'breakPrint') {
            if (!window.ninjafy || !window.ninjafy.printThermal)
                throw new Error('Use the workspace Print button to open your browser print dialog.');
            if (!data || !/^[a-f0-9]{32}$/.test(data.jobId || ''))
                throw new Error('Open a fresh packing slip before printing.');
            var printState = SSNBreaks.normalize(privateState.breaks);
            if (data.revision !== printState.revision) throw new Error('Packing changed. Refresh the slip before printing.');
            if (printState.printJobs.indexOf(data.jobId) !== -1)
                throw new Error('This job was already submitted. Check the printer before printing another copy.');
            var html = SSNBreaks.slip(printState, data),
                previousPrintState = privateState.breaks;
            printState.printJobs.push(data.jobId);
            printState.printJobs = printState.printJobs.slice(-50);
            printState.revision++;
            privateState.breaks = printState;
            try {
                await store();
            } catch (error) {
                privateState.breaks = previousPrintState;
                throw error;
            }
            var printed = await printThermal(html);
            if (!printed || !printed.success)
                throw new Error((printed && printed.error) || 'Print result unknown. Check the printer before trying again.');
            return {
                commerceState: {
                    breaks: SSNBreaks.controlState(privateState.breaks),
                    printResult: 'Sent to printer. Check the printed slip.'
                }
            };
        }
        if (command === 'breakEbay') {
            sellerResult = await ebay.seller(data || {});
            data = {};
        } else if (command !== 'breakGet') {
            var previousBreaks = privateState.breaks;
            if (command === 'breakStock' && data && data.ebayId) {
                var oldStock = (previousBreaks && previousBreaks.stock || []).filter(function (item) { return item.id === data.id; })[0];
                if (!oldStock || oldStock.ebayId !== data.ebayId || oldStock.ebayEnvironment !== data.ebayEnvironment || (oldStock.ebayVariant || '') !== (data.ebayVariant || '')) {
                    var savedListings = ebay.stockSnapshot();
                    if (savedListings.environment !== data.ebayEnvironment || !savedListings.items.some(function (item) { return item.id === data.ebayId && (item.variant || '') === (data.ebayVariant || ''); }))
                        throw new Error('This listing is no longer in the saved eBay list. Refresh and choose a listing again.');
                }
            }
            privateState.breaks = SSNBreaks.apply(previousBreaks, command, data);
            try { await store(); } catch (error) { privateState.breaks = previousBreaks; throw error; }
            if (command === 'breakCreate' || command === 'breakQueueStart' || command === 'breakArchive' || command === 'breakAuctionSettings') breakAuctionTracker = Object.create(null);
            broadcast();
            // Optional local flow signals contain only the already-public break title.
            // Run after committing, outside the commerce queue, so flow actions cannot deadlock it.
            var current=privateState.breaks.active, previous=previousBreaks && previousBreaks.active;
            var event=current && command==='breakStage' && (!previous || previous.stage!==current.stage) ?
                current.stage==='breaking'?'break_started':current.stage==='finished'?'break_finished':'' : '';
            if(event && window.eventFlowSystem) {
                var flowEvent={type:'socialstream',platform:'socialstream',event:event,chatname:'Breaks',chatmessage:current.title,textonly:true};
                setTimeout(function(){Promise.resolve(window.eventFlowSystem.processMessage(flowEvent)).catch(function(error){console.warn('Break saved; flow failed',error);});},0);
            }
        }
        var archiveOnly = command === 'breakGet' && data && data.archiveOnly === true;
        var breakState = SSNBreaks.controlState(privateState.breaks, Object.assign({}, data, {archiveOnly:!!archiveOnly}));
        if (breakState.unchanged) return {commerceState:{unchanged:true, hostOn:!!isExtensionOn}};
        if (archiveOnly) return {commerceState:{breaks:breakState, hostOn:!!isExtensionOn}};
        var listings = ebay.stockSnapshot();
        // The workspace only needs stock draft fields, not product artwork or listing URLs.
        var ebayStock = {status:listings.status, enabled:cfg().ebay.enabled, environment:listings.environment, sellerSupported:listings.sellerSupported, sellerScopes:listings.sellerScopes, notifications:listings.notifications, items:listings.items.map(function (item) {
            return {id:item.id, name:item.name, amount:item.amount, currency:item.currency, available:item.available, quantity:item.quantity, variant:item.variant || '', sku:item.sku || ''};
        })};
        return {commerceState:{breaks:breakState, ebayStock:ebayStock, ebayResult:sellerResult, hostOn:!!isExtensionOn}};
    }
    // Only the private link's key opens a request, and app errors stay inside the sealed reply because they can name buyers or spots.
    async function runSecureBreakCommand(sealed) {
        var key = privateState.breaksKey, message = await SSNBreaksAccess.open(key, 'request', sealed), reply;
        try {
            if (!message || !isBreakCommand(message.command)) throw new Error('Unknown break command.');
            reply = await runBreakCommand(message.command, message.data);
        } catch (error) { reply = {error:error.message || 'Breaks command failed.'}; }
        var sealedReply = await SSNBreaksAccess.seal(key, 'reply', {id:message && message.id, reply:reply});
        // Above the relay's frame limit this would close the host's connection, so send what fits.
        if (sealedReply.box.length > SSNBreaksAccess.maxSealed && reply.commerceState && reply.commerceState.showResult) {
            // A whole buyer's packing list can span several archived breaks. Fetch it in bounded parts.
            delete reply.commerceState.showResult;
            reply.commerceState.packingDeferred = true;
            sealedReply = await SSNBreaksAccess.seal(key, 'reply', {id:message.id, reply:reply});
        }
        if (sealedReply.box.length > SSNBreaksAccess.maxSealed && reply.commerceState && reply.commerceState.breaks && reply.commerceState.breaks.opened) {
            if (reply.commerceState.breaks.opened && !(message.data && message.data.archiveOnly)) reply.commerceState.breaks.archiveDeferred = true;
            reply.commerceState.breaks.opened = null;
            reply.commerceState.breaks.openedTooLarge = true;
            sealedReply = await SSNBreaksAccess.seal(key, 'reply', {id:message.id, reply:reply});
        }
        if (sealedReply.box.length > SSNBreaksAccess.maxSealed && reply.commerceState && reply.commerceState.ebayStock) {
            reply.commerceState.ebayStock = {items:[], status:'Listing details are too large. Manage listings in Monetization.'};
            sealedReply = await SSNBreaksAccess.seal(key, 'reply', {id:message.id, reply:reply});
        }
        if (sealedReply.box.length > SSNBreaksAccess.maxSealed) sealedReply = await SSNBreaksAccess.seal(key, 'reply', {id:message && message.id, reply:{error:'Breaks is holding too much to send to this workspace.'}});
        return {commerceState:{sealed:sealedReply}};
    }
    async function breaksKey(reset) {
        if (reset || !SSNBreaksAccess.validKey(privateState.breaksKey)) {
            var previousKey = privateState.breaksKey;
            privateState.breaksKey = SSNBreaksAccess.newKey();
            try { await store(); } catch (error) { privateState.breaksKey = previousKey; throw error; }
        }
        return {key:privateState.breaksKey};
    }
	var ebay = SSNEbayService({
		privateState: function () {
			return privateState;
		},
		store: store,
        stockEnabled: function () { return !!(privateState.breaks && privateState.breaks.sales && privateState.breaks.sales.enabled); },
        stockLinks: function () { return privateState.breaks && privateState.breaks.stock || []; },
        storeOrders: async function (changes, environment) {
            var previous = privateState.breaks, next = SSNBreaks.ingestOrders(previous, changes, environment);
            if (!next) return;
            privateState.breaks = next;
            try { await store(); } catch (error) { privateState.breaks = previous; throw error; }
        },
		storeSales: async function (sales, environment, listings) {
            var previous = privateState.breaks;
            var next = typeof SSNBreaks !== 'undefined' ? SSNBreaks.ingestSales(previous, sales, environment, listings, Date.now()) : null;
            if (next) privateState.breaks = next;
            try { await store(); } catch (error) { if (next) privateState.breaks = previous; throw error; }
        },
		config: function () {
			return cfg().ebay;
		},
		enabled: function () {
			return ready && isExtensionOn;
		},
		broadcast: broadcast,
		serialize: function (job) {
			var result = queue.then(job);
			queue = result.catch(function () {});
			return result;
		},
		deliver: function (data) {
			return processIncomingMessage(data);
		},
		chat: function (text) {
			if (isExtensionOn) sendMessageToTabs({ response: text, outgoingOrigin: 'chatbot' }, false, null, false, true, false);
		}
	});
	var ninjaReceiver = SSNNinjaReceiver({ privateState: privateState, store: store, config: cfg, isOn: function () { return ready && isExtensionOn; }, deliver: async function (data) {
		if (data.isTest === true) { sendDataP2P({ event: 'monetization_test', type: 'socialstream', platform: 'socialstream', meta: { ninjabackerTest: { id: data.id, at: Date.now() } } }); return; }
		var tip = M.tip(data);
		if (!tip) throw new Error('Invalid receiver tip.');
		await processIncomingMessage(tip);
	} });
    var patreonReceiver = SSNPatreonReceiver({ privateState: privateState, store: store, config: cfg, isOn: function () { return ready && isExtensionOn; }, deliver: function (data) { return processIncomingMessage(data); } });
    var shopifyReceiver = SSNShopifyReceiver({ privateState: privateState, store: store, config: cfg, isOn: function () { return ready && isExtensionOn; }, deliver: function (data) { return processIncomingMessage(data); } });
	function store() {
		return new Promise(function (resolve, reject) {
			chrome.storage.local.set({ monetizationPrivate: privateState, settings: settings }, function () {
				var error = chrome.runtime.lastError;
				error ? reject(new Error('Could not save monetization settings.')) : resolve();
			});
		});
	}
	function cfg() {
		return M.config(settings.monetization);
	}
	function list() {
		return M.ladder(privateState.list, cfg().wishlist.url);
	}
	function publicState() {
		var c = cfg(),
			l = list();
		var result = { boards: SSNCommerceBoards.publicState(privateState.boards), commerce: commerceState(), ebay: ebay.publicState(), throne: { enabled: c.throne.enabled, username: c.throne.username, qr: c.throne.qr, position: c.throne.position, url: c.throne.username ? 'https://throne.com/' + encodeURIComponent(c.throne.username) : '', rank: thronePrivate().gifts + 1, gifts: thronePrivate().gifts }, wishlist: { enabled: c.wishlist.enabled, qr: c.wishlist.qr, position: c.wishlist.position, rank: l.rank, total: l.total, item: l.current ? { name: l.current.name, amount: l.current.amount, currency: l.current.currency, image: l.current.image, url: M.purchaseURL(l.current, l.url) } : null, url: l.url }, ninja: { enabled: c.ninja.enabled, qr: c.ninja.qr, position: c.ninja.position, username: c.ninja.username, url: c.ninja.username ? 'https://ninjabacker.com/' + encodeURIComponent(c.ninja.username) : '' } };
        if (privateState.breaks && typeof SSNBreaks !== 'undefined') result.breaks = SSNBreaks.publicState(privateState.breaks);
        return result;
	}
	function broadcast(purchase) {
		if (!ready || !isExtensionOn) return;
		var data = { event: 'monetization_update', type: 'socialstream', platform: 'socialstream', meta: { monetization: publicState() } };
		if (purchase) data.meta.wishlistPurchase = purchase;
		sendDataP2P(data);
		lastBroadcast = Date.now();
	}
	function announce(mode) {
		var c = cfg(),
			l = list(),
			text = '';
		if (!isExtensionOn || !c[mode].enabled) return false;
		if (mode === 'wishlist' && l.current) text = 'Help the stream reach rank ' + (l.rank + 1) + ': ' + l.current.name + ' (' + M.money(l.current.amount, l.current.currency) + '). Buy through the wishlist: ' + M.purchaseURL(l.current, l.url);
		if (mode === 'ninja' && c.ninja.username) text = 'Support the stream on NinjaBacker: https://ninjabacker.com/' + c.ninja.username + ' — optional tips, always appreciated!';
		if (mode === 'throne' && c.throne.username) text = 'Send a gift and help the stream rank up: https://throne.com/' + c.throne.username;
		if (mode === 'ebay') {
			var item = M.ebayCurrent(ebay.publicState().items, c.ebay, Date.now());
			if (item) text = 'On eBay: ' + item.name + ' ' + item.url;
		}
		if (!text) return false;
		sendMessageToTabs({ response: text, outgoingOrigin: 'chatbot' }, false, null, false, true, false);
		return true;
	}
	function idleStatus(c) {
		return !c.ninja.enabled ? 'Disabled' : !isExtensionOn ? 'Turn SSN on to listen' : 'Add your username and private Tip ID';
	}
	async function verifyNinja(username, token) {
		var controller = new AbortController(),
			timer = setTimeout(function () {
				controller.abort();
			}, 10000);
		try {
			var options = { credentials: 'omit', redirect: 'error', signal: controller.signal };
			var results = await Promise.all([fetch('https://ninjabacker.com/v1/tips/' + encodeURIComponent(token), options), fetch('https://ninjabacker.com/v1/public/performer/' + encodeURIComponent(token), options)]);
			if (!results[0].ok || !results[1].ok) throw new Error('Check the private Tip ID in your NinjaBacker dashboard.');
			var owner = await results[1].json();
			if (String(owner.username || '').toLowerCase() !== username.toLowerCase()) throw new Error('This Tip ID belongs to a different NinjaBacker username.');
		} catch (e) {
			if (e.name === 'AbortError' || e instanceof TypeError) throw new Error('Could not verify NinjaBacker. Check your connection and retry.');
			throw e;
		} finally {
			clearTimeout(timer);
		}
	}
	function connect() {
		var c = cfg(),
			key = isExtensionOn && c.ninja.enabled && !c.ninja.reliable && c.ninja.username && privateState.token ? c.ninja.username + '|' + privateState.token : '';
		if (key === sourceKey) {
			if (!key) status = idleStatus(c);
			return;
		}
		if (source) {
			source.close();
			source = null;
		}
		sourceKey = key;
		status = key ? 'Connecting to NinjaBacker' : idleStatus(c);
		if (!key) return;
		var activeKey = key;
		source = new EventSource('https://ninjabacker.com/v1/subscribe/' + encodeURIComponent(privateState.token));
		source.onopen = function () {
			if (sourceKey === activeKey) status = 'Listening for tips';
		};
		source.onerror = function () {
			if (sourceKey === activeKey) status = 'Reconnecting to NinjaBacker';
		};
		source.onmessage = function (event) {
			if (sourceKey !== activeKey || !isExtensionOn || event.data.length > 16000) return;
			try {
				var incoming = JSON.parse(event.data);
				if (incoming.type === 'tip' && incoming.isTest === true) {
					sendDataP2P({ event: 'monetization_test', type: 'socialstream', platform: 'socialstream', meta: { ninjabackerTest: { id: 'ninja-test-' + String(incoming.timestamp || Date.now()), at: Date.now() } } });
					return;
				}
				var tip = M.tip(incoming);
				if (!tip || privateState.seen.indexOf(tip.id) !== -1) return;
				privateState.seen.push(tip.id);
				privateState.seen = privateState.seen.slice(-100);
				chrome.storage.local.set({ monetizationPrivate: privateState });
				Promise.resolve(processIncomingMessage(tip)).catch(function () {
					status = 'Could not deliver the tip to SSN';
				});
			} catch (_) {}
		};
	}
	async function importList() {
		var url = cfg().wishlist.url;
		if (!url) throw new Error('Enter a public Amazon wishlist URL first.');
		var controller = new AbortController(),
			timer = setTimeout(function () {
				controller.abort();
			}, 15000);
		try {
			var response = await fetch(url, { credentials: 'omit', redirect: 'error', signal: controller.signal });
			if (!response.ok) throw new Error('Amazon did not allow this list to be read. Add items manually below.');
			var html = await response.text();
			var imported = M.parseList(html, url, document),
				previous = M.ladder(privateState.list, url);
			imported.items.forEach(function (i) {
				var old = previous.items.find(function (o) {
					return o.id === i.id;
				});
				if (old) {
					i.bought = old.bought;
					i.supporter = old.supporter;
				}
			});
			previous.items.forEach(function (i) {
				if (
					!imported.items.some(function (n) {
						return n.id === i.id;
					})
				)
					imported.items.push(i);
			});
			if (
				imported.items.some(function (i) {
					return i.currency !== imported.items[0].currency;
				})
			)
				throw new Error('Use the same currency for every item.');
			var oldId = previous.current && previous.current.id;
			privateState.list = { url: url, items: imported.items.slice(0, 100) };
			await store();
			broadcast();
			if (cfg().wishlist.announce && list().current && list().current.id !== oldId) announce('wishlist');
			return 'Loaded ' + imported.items.length + ' items. Review prices; missing items are never treated as purchases.';
		} catch (e) {
			if (e.name === 'AbortError') throw new Error('Amazon took too long. Add items manually or retry later.');
			throw e;
		} finally {
			clearTimeout(timer);
		}
	}
	function thronePrivate() {
		if (!privateState.throne) privateState.throne = { key: '', hook: '', username: '', gifts: 0, seen: [] };
		return privateState.throne;
	}
	async function prepareThrone(updated, old) {
		if (!updated.enabled) return;
		if (!updated.username) throw new Error('Enter your Throne username.');
		var p = thronePrivate();
		if (old.enabled && old.username === updated.username && p.key) return;
		var controller = new AbortController(),
			timer = setTimeout(function () {
				controller.abort();
			}, 10000);
		try {
			var r = await fetch('https://api.socialstream.ninja/v1/throne/status', { credentials: 'omit', redirect: 'error', signal: controller.signal });
			if (!r.ok || (await r.json()).protocol !== 'ssn-throne-1') throw new Error();
		} catch (_) {
			throw new Error('The Throne connection service is not available yet. Your setup has not changed.');
		} finally {
			clearTimeout(timer);
		}
		if (!p.key || p.username !== updated.username) {
			var bytes = new Uint8Array(32);
			crypto.getRandomValues(bytes);
			var key = Array.from(bytes)
				.map(function (n) {
					return n.toString(16).padStart(2, '0');
				})
				.join('');
			var digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('ssn-throne:' + key));
			var hook = Array.from(new Uint8Array(digest))
				.map(function (n) {
					return n.toString(16).padStart(2, '0');
				})
				.join('');
			privateState.throne = { key: key, hook: hook, username: updated.username, gifts: 0, seen: [] };
		}
	}
	function connectThrone() {
		var c = cfg().throne,
			p = thronePrivate(),
			key = isExtensionOn && c.enabled && c.username === p.username && p.key ? p.key : '';
		if (!key) {
			throneStatus = !c.enabled ? 'Disabled' : !isExtensionOn ? 'Turn SSN on to listen' : 'Save setup to connect';
		}
		if (key === throneSourceKey) return;
		if (throneSource) {
			throneSource.close();
			throneSource = null;
		}
		throneSourceKey = key;
		if (!key) return;
		throneStatus = 'Connecting to Throne';
		throneSource = new EventSource('https://api.socialstream.ninja/v1/throne/events?key=' + key + '&creator=' + encodeURIComponent(c.username));
		throneSource.onopen = function () {
			if (key === throneSourceKey) throneStatus = 'Connected; waiting for a verified gift';
		};
		throneSource.onerror = function () {
			if (key === throneSourceKey) throneStatus = 'Reconnecting to the gift service';
		};
		throneSource.onmessage = function (event) {
			if (key !== throneSourceKey || !isExtensionOn || event.data.length > 16384) return;
			var data;
			try {
				data = JSON.parse(event.data);
			} catch (_) {
				return;
			}
			var gift = M.throne(data);
			if (!gift) return;
			var job = queue.then(async function () {
				var current = cfg().throne,
					p = thronePrivate();
				if (key !== throneSourceKey || !current.enabled || !isExtensionOn || gift.meta.throne.creator !== current.username || p.seen.indexOf(gift.id) !== -1) return;
				var oldGifts = p.gifts;
				p.seen.push(gift.id);
				if (gift.meta.throne.completed) p.gifts++;
				try {
					await store();
				} catch (e) {
					p.seen.pop();
					p.gifts = oldGifts;
					throneStatus = 'Could not save gift; reconnect to retry';
					throw e;
				}
				p.seen = p.seen.slice(-1000);
				throneStatus = 'Gift received';
				broadcast();
				await processIncomingMessage(gift);
				if (current.announce) sendMessageToTabs({ response: (gift.event === 'giftfunded' ? 'Community funded ' : gift.chatname + (gift.event === 'giftcontribution' ? ' contributed to ' : ' gifted ')) + gift.subtitle + '!' + (gift.meta.throne.completed ? ' Rank ' + (p.gifts + 1) + ' unlocked.' : '') + ' https://throne.com/' + current.username, outgoingOrigin: 'chatbot' }, false, null, false, true, false);
			});
			queue = job.catch(function () {});
		};
	}

    var providerActivity = {};
    window.noteMonetizationProvider = function (provider, accepted) {
        if (['fourthwall', 'kofi', 'bmac'].indexOf(provider) === -1) return;
        providerActivity[provider] = { at: Date.now(), accepted: !!accepted };
    };
    async function importShopify(request) {
        var shop = M.shopifyDomain(request.shop), token = typeof request.token === 'string' ? request.token.trim() : '', url;
        try { url = new URL(request.url); } catch (_) { throw new Error('Enter a public Shopify product URL.'); }
        var match = url.pathname.match(/\/products\/([a-zA-Z0-9_-]+)\/?$/);
        if (!shop || token.length > 512 || /\s/.test(token) || !match || !M.imageURL(url.href)) throw new Error('Enter your myshopify.com domain and public product URL.');
        var controller = new AbortController(), timer = setTimeout(function () { controller.abort(); }, 12000);
        try {
            var response = await fetch('https://' + shop + '/api/2026-07/graphql.json', { method: 'POST', credentials: 'omit', redirect: 'error', signal: controller.signal, headers: Object.assign({ 'Content-Type': 'application/json' }, token ? { 'X-Shopify-Storefront-Access-Token': token } : {}), body: JSON.stringify({ query: 'query Product($handle: String!) { product(handle: $handle) { title availableForSale onlineStoreUrl featuredImage { url } priceRange { minVariantPrice { amount currencyCode } maxVariantPrice { amount currencyCode } } } }', variables: { handle: match[1] } }) });
            if (!response.ok) throw new Error('Could not load the Shopify product. Check the store and public Storefront token.');
            var body = await response.text();
            if (body.length > 1000000) throw new Error('Product response is too large. Add it manually.');
            var data = JSON.parse(body), item = !data.errors && data.data && M.shopifyProduct(data.data.product);
            if (!item) throw new Error('No available product published to this Storefront token and Online Store.');
            return { item: item };
        } catch (e) {
            if (e.name === 'SyntaxError' || e.name === 'AbortError' || e instanceof TypeError) throw new Error('Could not read Shopify product data. Retry or add it manually.');
            throw e;
        } finally { clearTimeout(timer); }
    }
    async function importFourthwall(request) {
        var url;
        try { url = new URL(request.url); } catch (_) { throw new Error('Enter a public Fourthwall product URL.'); }
        var match = url.pathname.match(/^\/products\/([a-zA-Z0-9_-]+)\/?$/);
        var token = typeof request.token === 'string' ? request.token.trim() : '';
        if (url.protocol !== 'https:' || url.username || url.password || url.port || !match || !token || token.length > 512) throw new Error('Enter a product URL and Storefront token from Fourthwall.');
        var controller = new AbortController(), timer = setTimeout(function () { controller.abort(); }, 12000);
        try {
            var response = await fetch('https://storefront-api.fourthwall.com/v1/products/' + encodeURIComponent(match[1]) + '?storefront_token=' + encodeURIComponent(token), { credentials: 'omit', redirect: 'error', signal: controller.signal });
            if (!response.ok) throw new Error('Could not load the product. Check the link and Storefront token.');
            var body = await response.text();
            if (body.length > 1000000) throw new Error('Product response is too large. Add it manually.');
            var item = M.fourthwallProduct(JSON.parse(body), url.href);
            if (!item) throw new Error('No available public product found. Check the link and shop token.');
            return { item: item };
        } catch (e) {
            if (e.name === 'SyntaxError') throw new Error('Fourthwall returned an invalid product response. Retry or add it manually.');
            if (e.name === 'AbortError' || e instanceof TypeError) throw new Error('Could not reach Fourthwall. Retry or add the product manually.');
            throw e;
        } finally { clearTimeout(timer); }
    }
    var liveCommerce = null, shopStatus = '', lastShopPayload = '', nextShopSync = 0, shopQueue = Promise.resolve(), shopPending = false;
    function shopState() {
        var p = privateState.publicShop || {};
        return { url: p.published && /^[a-f0-9]{64}$/.test(p.id || '') ? 'https://socialstream.ninja/shop.html?id=' + p.id : '', published: !!p.published, status: shopStatus };
    }
    function commerceState() {
        var c = cfg().commerce;
        c.live = liveCommerce;
        c.viewerURL = shopState().url;
        return c;
    }
    function controlState() {
        var auctionSource = privateState.boards && privateState.boards.auctionSource;
        var auction = isExtensionOn && auctionDraft && auctionDraft.source === auctionSource && Date.now() - auctionDraft.at < 300000 ? auctionDraft : null;
        var c = commerceState(), now = Date.now(), live = liveCommerce && (!liveCommerce.until || liveCommerce.until > now) ? liveCommerce : null;
        var selected = M.commerceCurrent(c, now);
        return { boards: SSNCommerceBoards.controlState(privateState.boards), auction: auction, enabled: c.enabled, hostOn: !!isExtensionOn, mode: !isExtensionOn ? 'offline' : !c.enabled ? 'disabled' : live ? live.mode === 'hide' ? 'hidden' : 'pinned' : 'scheduled', selected: selected ? { name: selected.name, url: selected.url } : null, expiresAt: live && live.until || 0, remainingSeconds: live && live.until ? Math.max(0, Math.ceil((live.until - now) / 1000)) : null, items: c.items.map(function (item) { return { name: item.name, url: item.url }; }), publicPage: { published: shopState().published, syncing: shopPending, status: shopStatus } };
    }
    function enqueueShop(remove) {
        var job = shopQueue.then(function () { return syncShop(remove); });
        shopQueue = job.catch(function () {});
        return job;
    }
    function scheduleShop() {
        if (shopPending || !privateState.publicShop || !privateState.publicShop.published) return;
        shopPending = true; nextShopSync = Date.now() + 60000;
        var job = shopQueue.then(async function () {
            if (!privateState.publicShop.published) return false;
            try { await syncShop(!!privateState.publicShop.removePending); return true; } catch (_) { return false; }
        });
        shopQueue = job.catch(function () {});
        job.then(function (success) {
            shopPending = false;
            if (success) {
                broadcast();
                if (privateState.publicShop.published && JSON.stringify(commerceState()) !== lastShopPayload) scheduleShop();
            }
        });
    }
    async function syncShop(remove) {
        var p = privateState.publicShop;
        if (!p) {
            var bytes = new Uint8Array(32); crypto.getRandomValues(bytes);
            p = privateState.publicShop = { key: Array.prototype.map.call(bytes, function (n) { return n.toString(16).padStart(2, '0'); }).join(''), published: false };
            await store(); // Save the write capability before the first request.
        }
        p.removePending = !!remove; await store();
        var controller = new AbortController(), timer = setTimeout(function () { controller.abort(); }, 12000);
        try {
            var payload = JSON.stringify(commerceState());
            var headers = { Authorization: 'Bearer ' + p.key };
            if (!remove) headers['Content-Type'] = 'application/json';
            var response = await fetch('https://api.socialstream.ninja/v1/shop', { method: remove ? 'DELETE' : 'POST', credentials: 'omit', redirect: 'error', signal: controller.signal, headers: headers, body: remove ? undefined : payload });
            var result; try { result = await response.json(); } catch (_) { throw new Error('Public pages are unavailable. Try again later.'); }
            if (!response.ok) throw new Error(result.error || 'Could not update the public page.');
            if (!remove && !/^[a-f0-9]{64}$/.test(result.id || '')) throw new Error('Invalid public page response.');
            p.published = !remove; p.removePending = false; if (!remove) p.id = result.id;
            await store(); lastShopPayload = remove ? '' : payload; shopStatus = remove ? 'Public page removed.' : 'Public page updated.';
        } catch (error) { shopStatus = 'Public page update failed. The last published version may still be visible.'; throw error; }
        finally { clearTimeout(timer); }
    }
    async function importPublicProduct(request) {
        var url; try { url = new URL(request.url); } catch (_) { throw new Error('Enter a public product URL.'); }
        var host = url.hostname.toLowerCase();
        if (url.protocol !== 'https:' || url.username || url.password || url.port || !/(^|\.)(gumroad\.com|itch\.io|ko-fi\.com|buymeacoffee\.com|fourthwall\.com)$/.test(host)) throw new Error('Quick import supports Gumroad, itch.io, Ko-fi, Buy Me a Coffee and Fourthwall links. Other links can be entered manually.');
        var controller = new AbortController(), timer = setTimeout(function () { controller.abort(); }, 12000);
        try {
            var response = await fetch(url.href, { credentials: 'omit', redirect: 'error', signal: controller.signal });
            if (!response.ok || !/text\/html/i.test(response.headers.get('content-type') || '')) throw new Error('This page could not be imported. Enter its details manually.');
            var reader = response.body.getReader(), chunks = [], size = 0;
            while (true) {
                var part = await reader.read(); if (part.done) break;
                size += part.value.length; if (size > 1048576) { await reader.cancel(); throw new Error('This page is too large to import. Enter its details manually.'); }
                chunks.push(part.value);
            }
            var bytes = new Uint8Array(size), offset = 0;
            chunks.forEach(function (chunk) { bytes.set(chunk, offset); offset += chunk.length; });
            var html = new TextDecoder().decode(bytes);
            // Parse only inert metadata tags, never page scripts, images, embeds or styles.
            var tags = html.match(/<meta\s+[^>]*>|<title[^>]*>[^<]*<\/title>/gi) || [];
            var doc = new DOMParser().parseFromString(tags.join(''), 'text/html');
            function meta(name) { var node = doc.querySelector('meta[property="' + name + '"],meta[name="' + name + '"]'); return node ? node.getAttribute('content') || '' : ''; }
            var name = meta('og:title') || meta('twitter:title') || (doc.querySelector('title') || {}).textContent || '';
            var image = meta('og:image') || meta('twitter:image'), imageURL = '';
            try { imageURL = image ? M.imageURL(new URL(image, url.href).href) : ''; } catch (_) {}
            var item = M.commerce({ items: [{ name: name, url: url.href, image: imageURL, amount: null, currency: 'USD', purpose: 'shop' }] }).items[0];
            if (!item) throw new Error('No public product details found. Enter them manually.');
            return { item: item };
        } finally { clearTimeout(timer); }
    }
	async function action(request) {
		if (!ready) throw new Error('Settings are still loading.');
        if (request.action === 'whatnotBuyerBins') return controlBins(request);
		var c = cfg();
        if (request.action === 'productImport') return importPublicProduct(request);
        if (request.action === 'publishShop' || request.action === 'unpublishShop') {
            await enqueueShop(request.action === 'unpublishShop'); broadcast(); return snapshot();
        }
        if (request.action === 'breaksAccess') return breaksKey(false);
        if (request.action === 'breaksAccessReset') return breaksKey(true);
        if (request.action === 'commerceControl') {
            var command = request.command, items = c.commerce.items;
            if (command === 'breakSecure') return runSecureBreakCommand(request.data);
            if (isBreakCommand(command)) throw new Error('Open Breaks from its private link.');
            if (SSNCommerceBoards.commands.indexOf(command) !== -1) {
                var previous = privateState.boards;
                privateState.boards = SSNCommerceBoards.apply(previous, command, request.data);
                try { await store(); } catch (error) { privateState.boards = previous; throw error; }
                if (!previous || previous.auctionSource !== privateState.boards.auctionSource) auctionDraft = null;
                broadcast(); return snapshot();
            }
            if (['show', 'next', 'hide', 'resume'].indexOf(command) === -1) throw new Error('Unknown product control.');
            var duration = Number(request.seconds || 0);
            if (!Number.isFinite(duration) || duration < 0 || duration > 3600) throw new Error('Use 0 to 3600 seconds.');
            if (command === 'resume') liveCommerce = null;
            else if (command === 'hide') liveCommerce = { mode: 'hide', until: duration ? Date.now() + duration * 1000 : 0 };
            else {
                if (!c.commerce.enabled || !items.length) throw new Error('Enable products and save at least one link first.');
                var product = M.commerceCurrent(commerceState(), Date.now()), index = items.indexOf(product);
                // Config normalization creates fresh objects; match the public URL instead.
                index = product ? items.findIndex(function (item) { return item.url === product.url; }) : -1;
                product = command === 'next' ? items[(index + 1) % items.length] : request.url ? items.filter(function (item) { return item.url === request.url; })[0] : product || items[0];
                if (!product) throw new Error('Save this product before showing it.');
                liveCommerce = { mode: 'show', url: product.url, until: duration ? Date.now() + duration * 1000 : 0 };
            }
            broadcast(); scheduleShop(); return snapshot();
        }
        if (request.action === 'patreonReserve') { await patreonReceiver.reserve(); return snapshot(); }
        if (request.action === 'patreonDisconnect') {
            await patreonReceiver.disconnect(); c.patreon.enabled = false;
            settings.monetization = { json: JSON.stringify(c) }; await store(); return snapshot();
        }
        if (request.action === 'shopifyImport') return importShopify(request);
        if (request.action === 'shopifyDisconnect') {
            await shopifyReceiver.disconnect(); c.shopify = { enabled: false, shop: '' };
            settings.monetization = { json: JSON.stringify(c) }; await store(); return snapshot();
        }
        if (request.action === 'fourthwallImport') return importFourthwall(request);
		if (request.action.indexOf('ebay') === 0) {
			var result = await ebay.action(request);
			if (request.action === 'ebayDisconnect' || request.action === 'ebayEnvironment') {
				c.ebay.enabled = false;
				settings.monetization = { json: JSON.stringify(c) };
				await store();
				broadcast();
			}
			return Object.assign(snapshot(), result);
		}
		if (request.action === 'save') {
			var updated = M.config(request.config);
            if (request.config && request.config.commerce) {
                var rawItems = request.config.commerce.items || [];
                if (!Array.isArray(rawItems) || rawItems.length > 20 || updated.commerce.items.length !== rawItems.length) throw new Error('Each product needs a name and public HTTPS link (up to 20 products).');
                if (rawItems.some(function (item) { return item.amount !== '' && item.amount != null && (!Number.isFinite(Number(item.amount)) || Number(item.amount) < 0 || Number(item.amount) >= 10000000); })) throw new Error('Enter a valid price or leave it blank.');
            }

			if (request.config && request.config.wishlist && request.config.wishlist.url && !updated.wishlist.url) throw new Error('Use the full public Amazon wishlist URL.');
			if (request.config && request.config.ninja && request.config.ninja.username && !updated.ninja.username) throw new Error('Use your NinjaBacker username, without a URL.');
			var token = request.clearToken ? '' : request.token || privateState.token;
			if (token && !/^[a-zA-Z0-9_-]{8,128}$/.test(token)) throw new Error('Paste the private Tip ID from your NinjaBacker dashboard.');
			if (updated.ninja.enabled && updated.ninja.username && token && (!c.ninja.enabled || token !== privateState.token || updated.ninja.username !== c.ninja.username)) await verifyNinja(updated.ninja.username, token);
			if (updated.ebay.enabled && !c.ebay.enabled && !(await ebay.verify())) throw new Error('Finish connecting eBay before enabling the showcase.');
			await prepareThrone(updated.throne, c.throne);
			await ninjaReceiver.prepare(updated.ninja, c.ninja, token, request.ninjaSecret);
            if (request.config && request.config.shopify && request.config.shopify.shop && !updated.shopify.shop) throw new Error('Enter your store.myshopify.com domain.');
            await shopifyReceiver.prepare(updated.shopify, request.shopifySecret);
            await patreonReceiver.prepare(updated.patreon, c.patreon, request.patreonSecret);
			privateState.token = token;
			settings.monetization = { json: JSON.stringify(updated) };
			await store();
			connect();
            if (liveCommerce && liveCommerce.mode === 'show' && !updated.commerce.items.some(function (item) { return item.url === liveCommerce.url; })) liveCommerce = null;
            scheduleShop();
			connectThrone();
			broadcast();
			if (updated.wishlist.enabled && updated.wishlist.announce && !c.wishlist.enabled) announce('wishlist');
			if (updated.ninja.enabled && updated.ninja.announce && (!c.ninja.enabled || c.ninja.username !== updated.ninja.username)) announce('ninja');
			next.wishlist = Date.now() + updated.wishlist.minutes * 60000;
			next.ninja = Date.now() + updated.ninja.minutes * 60000;
			next.throne = Date.now() + updated.throne.minutes * 60000;
			next.ebay = Date.now() + updated.ebay.minutes * 60000;
		} else if (request.action === 'throneReset') {
			thronePrivate().gifts = 0;
			await store();
			broadcast();
		} else if (request.action === 'import') return { message: await importList() };
		else if (request.action === 'add') {
			if (!c.wishlist.url) throw new Error('Save a wishlist URL first.');
			var l = list(),
				entry = M.item(request.item);
			if (!entry) throw new Error('Enter an item name and a positive price.');
			if (l.items.length >= 100) throw new Error('The ladder supports up to 100 items.');
			if (l.items.length && entry.currency !== l.items[0].currency) throw new Error('Use the same currency for every item.');
			entry.id = 'manual-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
			var oldId = l.current && l.current.id;
			l.items.push(entry);
			privateState.list = { url: l.url, items: l.items };
			await store();
			broadcast();
			if (c.wishlist.announce && list().current && list().current.id !== oldId) announce('wishlist');
		} else if (request.action === 'complete') {
			var l = list();
			if (!l.current || l.current.id !== request.id) throw new Error('The current item changed. Refresh and check it first.');
			l.current.bought = true;
			l.current.supporter = String(request.supporter || '')
				.trim()
				.slice(0, 60);
			lastPurchase = l.current.id;
			privateState.list = { url: l.url, items: l.items };
			await store();
			var purchase = { id: 'wishlist-' + Date.now(), name: l.current.name, supporter: l.current.supporter, at: Date.now() };
			broadcast(purchase);
			if (c.wishlist.enabled && c.wishlist.announce) {
				if (isExtensionOn) sendMessageToTabs({ response: (l.current.supporter ? l.current.supporter + ' bought ' : 'Purchased: ') + l.current.name + '! Rank ' + (l.rank + 1) + ' unlocked.', outgoingOrigin: 'chatbot' }, false, null, false, true, false);
				announce('wishlist');
			}
		} else if (request.action === 'undo') {
			var l = list(),
				entry = l.items.find(function (i) {
					return i.id === lastPurchase;
				});
			if (!entry) throw new Error('No purchase from this session to undo.');
			entry.bought = false;
			entry.supporter = '';
			lastPurchase = null;
			privateState.list = { url: l.url, items: l.items };
			await store();
			broadcast();
		} else if (request.action === 'remove') {
			var l = list();
			privateState.list = {
				url: l.url,
				items: l.items.filter(function (i) {
					return i.id !== request.id;
				})
			};
			await store();
			broadcast();
		}
		return snapshot();
	}
	function snapshot() {
		return { commerceState: controlState(), publicShop: shopState(), commerceLive: liveCommerce, patreon: patreonReceiver.snapshot(), shopify: shopifyReceiver.snapshot(), receiver: { enabled: !!settings.socketserver, on: !!isExtensionOn, connected: !!(typeof socketserver !== 'undefined' && socketserver && socketserver.readyState === 1), providers: providerActivity }, ninjaReceiver: ninjaReceiver.snapshot(), ebay: ebay.snapshot(), throne: { status: throneStatus, gifts: thronePrivate().gifts, webhook: thronePrivate().hook ? 'https://api.socialstream.ninja/v1/throne/webhook/' + thronePrivate().hook : '' }, config: cfg(), list: list(), tokenSaved: !!privateState.token, status: cfg().ninja.reliable ? ninjaReceiver.snapshot().status : status, canUndo: !!lastPurchase };
	}
	window.handleMonetizationRequest = function (request, sender) {
		if (request.action === 'commerceControl' && request.command === 'breakSecure' && request.data?.streamInfo === true) {
			return window.SSNStreamInfo.remote(request.data).catch(function () { return {}; });
		}
		var localBreaks = request.action === 'commerceControl' && request.command === 'breakSecure' && typeof request.session === 'string';
		if (localBreaks && (request.session !== streamID || !isExtensionOn)) return Promise.resolve({ error: 'Open Breaks from the active Social Stream Ninja session.' });
		if (sender && sender.tab && sender.tab.id !== null && sender.tab.id !== undefined) {
			var workspace = false;
			try {
				var page = new URL(sender.url), expected = new URL(chrome.runtime.getURL('obs-control-dock.html'));
				workspace = localBreaks && sender.id === chrome.runtime.id && page.origin === expected.origin && page.pathname === expected.pathname && page.searchParams.has('breaks');
                if (request.action === 'whatnotBuyerBins' && sender.id === chrome.runtime.id &&
                    page.href.split(/[?#]/)[0] === chrome.runtime.getURL('popup.html')) workspace = true;
			} catch (_) {}
			if (!workspace) return Promise.resolve({ error: 'Use the SSN popup to configure monetization.' });
		}
        if (request.action === 'getCommerceState') return Promise.resolve({ commerce: controlState() });
        if (request.action === 'commerceControl' && SSNCommerceBoards.commands.indexOf(request.command) === -1 && !isBreakCommand(request.command) && request.command !== 'breakSecure') return action(request).catch(function (e) { return { error: e.message }; });
		var job = queue.then(function () {
			return request.action === 'get' ? snapshot() : action(request);
		});
		queue = job.catch(function () {});
		return job.catch(function (e) {
			return { error: e.message || 'Monetization action failed.' };
		});
	};
    // Reuse the configured host relay. Channel 15 carries only sealed Breaks replies.
    // This narrow authenticated route does not grant channel-3 clients general API access.
    window.handleBreaksRelayRequest = function (packet, socket) {
        if (!packet || packet.breaksRelay !== true) return false;
        if (!isExtensionOn || settings.disablehost || !(settings.server2 || settings.server3) || packet.action !== 'commerceControl' ||
            !packet.value || packet.value.command !== 'breakSecure' || typeof packet.get !== 'string' || packet.get.length > 200) return true;
        var session = streamID;
        window.handleMonetizationRequest({ action: 'commerceControl', command: 'breakSecure', data: packet.value.data }).then(function (reply) {
            if (session !== streamID || !isExtensionOn || settings.disablehost || !(settings.server2 || settings.server3) || socket.readyState !== 1 || !reply.commerceState || !reply.commerceState.sealed) return;
            socket.send(JSON.stringify({ out: 15, type: 'commandResult', get: packet.get, result: reply }));
        }).catch(function () {});
        return true;
    };
    window.getBreaksDisplayStatus = function () {
        var board = privateState.breaks && privateState.breaks.active;
        return board ? { visible: !!board.visible, highlighted: !!board.highlight, spots: board.spots.length } : null;
    };
    // Public remote keys use the existing display-only whitelist. Never accept a private patch here.
    window.handleBreaksDisplayRequest = function (action) {
        var job = queue.then(async function () {
            var b = privateState.breaks && privateState.breaks.active;
            if (!b) throw new Error('Create a break in the Breaks workspace first.');
            var data = {revision:privateState.breaks.revision, boardId:b.id}, command;
            if (action === 'breaksShow' || action === 'breaksHide') {
                command = 'breakSettings'; data.visible = action === 'breaksShow';
            } else if (action === 'breaksClearHighlight') {
                command = 'breakHighlight'; data.id = '';
            } else if (action === 'breaksNextSpot' || action === 'breaksPreviousSpot') {
                var spots = b.spots.filter(function (spot) { return !b.availableOnly || spot.status === 'available'; });
                if (!spots.length) throw new Error('No spots match the overlay display filter.');
                var index = spots.findIndex(function (spot) { return spot.id === b.highlight; });
                var step = action === 'breaksNextSpot' ? 1 : -1;
                index = index < 0 ? (step > 0 ? 0 : spots.length - 1) : (index + step + spots.length) % spots.length;
                command = 'breakHighlight'; data.id = spots[index].id;
            } else throw new Error('Unknown Breaks display command.');
            await runBreakCommand(command, SSNBreaks.flowRequest(command, data));
            b = privateState.breaks.active;
            return {breaksDisplay:{visible:b.visible, highlight:b.highlight, stage:b.stage}};
        });
        queue = job.catch(function () {});
        return job.catch(function (e) { return {error:e.message || 'Breaks display command failed.'}; });
    };
    // In-process only, for Event Flow on the host. No message or relay route calls this directly.
    window.handleBreaksLocalRequest = function (command, data) {
        var job = queue.then(async function () {
            var request = SSNBreaks.flowRequest(command, data);
            if (command !== 'breakGet') await runBreakCommand(command, request);
            return {commerceState:{breaks:SSNBreaks.flowState(privateState.breaks)}};
        });
        queue = job.catch(function () {});
        return job.catch(function (e) { return { error: e.message || 'Breaks command failed.' }; });
    };
    window.recordCommerceAuction = function (event) {
        if (!ready || !isExtensionOn || !privateState.boards || !privateState.boards.auctionSource || event.type !== privateState.boards.auctionSource) return;
        var draft = SSNCommerceBoards.auction(event, Date.now());
        if (draft) auctionDraft = draft.title && draft.status !== 'idle' ? draft : null;
    };
    window.recordBreaksAuction = function (event) {
        if (!ready || !isExtensionOn || !privateState.breaks || !privateState.breaks.auctions || !privateState.breaks.auctions.enabled) return;
        if (!SSNBreaks.auctionEvent(event)) return;
        var job = queue.then(async function () {
            var previous = privateState.breaks;
            var next = SSNBreaks.ingestAuction(previous, event, breakAuctionTracker, Date.now());
            if (!next) return;
            privateState.breaks = next;
            try { await store(); } catch (error) { privateState.breaks = previous; throw error; }
            // Suggestions are private. Workspaces read them through sealed breakGet replies.
        });
        queue = job.catch(async function (error) {
            var state = privateState.breaks;
            if (state && state.auctions && state.auctions.enabled) {
                // Preserve the last usable record and make an intake failure visible
                // through the private poll, even when no new suggestion could fit.
                state.auctions.warning = 'Could not save a suggestion. Check the platform for missed assignments.';
                state.revision++;
                try { await store(); } catch (_) {}
            }
            console.warn('[Breaks] Could not save auction suggestion:', error.message);
        });
        return queue;
    };
    window.recordCommercePurchase = function (event) {
        if (!ready || !isExtensionOn || !privateState.boards || !privateState.boards.automatic) return;
        event = Object.assign({}, event); // Retain the provider ID before normal chat routing can replace it.
        var job = queue.then(async function () {
            var updated = SSNCommerceBoards.purchase(privateState.boards, event);
            if (!updated) return;
            var previous = privateState.boards; privateState.boards = updated;
            try { await store(); } catch (error) { privateState.boards = previous; throw error; }
            broadcast();
        });
        queue = job.catch(function () {});
        return queue;
    };
	chrome.storage.local.get(['monetizationPrivate', 'whatnotBuyerBins'], function (saved) {
        var bins = saved.whatnotBuyerBins;
        if (bins && typeof bins.active === 'boolean' && showUuid.test(bins.show) && Array.isArray(bins.buyers) && bins.buyers.every(function (b) {
            return b && typeof b.name === 'string' && typeof b.id === 'string';
        })) {
            whatnotBins = bins;
            if (bins.active) window.recordWhatnotBinSale = recordBinSale;
        }
		var p = saved.monetizationPrivate;
		if (p && typeof p === 'object') {
            if (p.publicShop && /^[a-f0-9]{64}$/.test(p.publicShop.key || '')) privateState.publicShop = { key: p.publicShop.key, id: /^[a-f0-9]{64}$/.test(p.publicShop.id || '') ? p.publicShop.id : '', published: p.publicShop.published === true, removePending: p.publicShop.removePending === true };
			function ebayProfile(value) {
				if (!value || !(value.key === '' || /^[a-f0-9]{64}$/.test(value.key || '')) || !Array.isArray(value.items) || !Array.isArray(value.seen)) return null;
				return { key: value.key, environment: value.environment === 'sandbox' ? 'sandbox' : 'production', items: value.items.slice(0, 20), seen: value.seen.slice(-10000), cursor: Number(value.cursor) || 0,
                    sellerListings:Array.isArray(value.sellerListings) ? value.sellerListings.slice(0,200) : [], notifications:value.notifications === true,
                    orderCursor:Number(value.orderCursor) || 0, orderPage:0 };
			}
			privateState.boards = SSNCommerceBoards.normalize(p.boards);
            if (p.breaks) privateState.breaks = typeof SSNBreaks !== 'undefined' ? SSNBreaks.normalize(p.breaks) : p.breaks;
            if (privateState.breaks && privateState.breaks.auctions && privateState.breaks.auctions.enabled) {
                privateState.breaks.auctions.warning = 'Host restarted. Check the platform for missed assignments.';
                privateState.breaks.revision++;
            }
            if (/^[a-f0-9]{64}$/.test(p.breaksKey || '')) privateState.breaksKey = p.breaksKey;
			var savedEbay = ebayProfile(p.ebay);
			if (savedEbay) privateState.ebay = savedEbay;
			privateState.ebayProfiles = {};
			['production', 'sandbox'].forEach(function (environment) {
				var profile = ebayProfile(p.ebayProfiles && p.ebayProfiles[environment]);
				if (profile && profile.environment === environment) privateState.ebayProfiles[environment] = profile;
			});
			if (p.throne && /^[a-f0-9]{64}$/.test(p.throne.key || '') && /^[a-f0-9]{64}$/.test(p.throne.hook || ''))
				privateState.throne = {
					key: p.throne.key,
					hook: p.throne.hook,
					username: String(p.throne.username || ''),
					gifts: Math.max(0, Math.min(1000000, Number(p.throne.gifts) || 0)),
					seen: Array.isArray(p.throne.seen)
						? p.throne.seen
								.filter(function (id) {
									return typeof id === 'string';
								})
								.slice(-1000)
						: []
				};
			if (p.receiver && /^[a-f0-9]{64}$/.test(p.receiver.key || '')) privateState.receiver = { key: p.receiver.key, webhook: /^https:\/\/api\.socialstream\.ninja\/v1\/ninjabacker\/webhook\/[a-f0-9]{64}$/.test(p.receiver.webhook || '') ? p.receiver.webhook : '', username: String(p.receiver.username || ''), seen: Array.isArray(p.receiver.seen) ? p.receiver.seen.filter(function (id) { return typeof id === 'string'; }).slice(-2000) : [] };
            if (p.shopifyReceiver && /^[a-f0-9]{64}$/.test(p.shopifyReceiver.key || '')) privateState.shopifyReceiver = { key: p.shopifyReceiver.key, webhook: /^https:\/\/api\.socialstream\.ninja\/v1\/shopify\/webhook\/[a-f0-9]{64}$/.test(p.shopifyReceiver.webhook || '') ? p.shopifyReceiver.webhook : '', shop: M.shopifyDomain(p.shopifyReceiver.shop), seen: Array.isArray(p.shopifyReceiver.seen) ? p.shopifyReceiver.seen.filter(function (id) { return /^[a-f0-9]{64}$/.test(id); }).slice(-2000) : [] };
            if (p.patreonReceiver && /^[a-f0-9]{64}$/.test(p.patreonReceiver.key || '')) privateState.patreonReceiver = { key: p.patreonReceiver.key, webhook: /^https:\/\/api\.socialstream\.ninja\/v1\/patreon\/webhook\/[a-f0-9]{64}$/.test(p.patreonReceiver.webhook || '') ? p.patreonReceiver.webhook : '', secretSaved: p.patreonReceiver.secretSaved === true, seen: Array.isArray(p.patreonReceiver.seen) ? p.patreonReceiver.seen.filter(function (id) { return /^[a-f0-9]{64}$/.test(id); }).slice(-2000) : [] };
			privateState.token = typeof p.token === 'string' ? p.token : '';
			privateState.list = p.list && typeof p.list === 'object' ? p.list : { url: '', items: [] };
			privateState.seen = Array.isArray(p.seen)
				? p.seen
						.filter(function (s) {
							return typeof s === 'string';
						})
						.slice(-100)
				: [];
		}
		ready = true;
	});
	setInterval(function () {
		if (!ready || !loadedFirst) return;
		ebay.poll();
		ninjaReceiver.poll();
        shopifyReceiver.poll();
        patreonReceiver.poll();
        if (privateState.publicShop && privateState.publicShop.published && Date.now() >= nextShopSync && (privateState.publicShop.removePending || JSON.stringify(commerceState()) !== lastShopPayload)) {
            nextShopSync = Date.now() + 60000;
            scheduleShop();
        }
		connect();
		connectThrone();
		var c = cfg(),
			now = Date.now(),
			key = JSON.stringify(c);
		if (key !== previousConfig) {
			previousConfig = key;
			next.wishlist = now + c.wishlist.minutes * 60000;
			next.ninja = now + c.ninja.minutes * 60000;
			next.throne = now + c.throne.minutes * 60000;
			next.ebay = now + c.ebay.minutes * 60000;
			broadcast();
		}
		if (!isExtensionOn) {
			wasOn = false;
			return;
		}
		if (!wasOn) {
			wasOn = true;
			next.wishlist = now + c.wishlist.minutes * 60000;
			next.ninja = now + c.ninja.minutes * 60000;
			next.throne = now + c.throne.minutes * 60000;
			next.ebay = now + c.ebay.minutes * 60000;
		}
		var boards = privateState.boards;
		var boardVisible = boards && ((boards.board && boards.board.visible && boards.board.spots.length) || (boards.salesVisible && boards.sales.length));
        var breakVisible = privateState.breaks && privateState.breaks.active && privateState.breaks.active.visible;
		if ((c.commerce.enabled || c.wishlist.enabled || c.ninja.enabled || c.throne.enabled || c.ebay.enabled || c.patreon.enabled || boardVisible || breakVisible) && now - lastBroadcast > 10000) broadcast();
		['wishlist', 'ninja', 'throne', 'ebay'].forEach(function (mode) {
			if (c[mode].enabled && c[mode].interval && now >= next[mode]) {
				next[mode] = now + c[mode].minutes * 60000;
				announce(mode);
			}
		});
	}, 1000);
})();
