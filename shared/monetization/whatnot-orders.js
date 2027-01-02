(function () {
	'use strict';
	var panel = document.getElementById('money-whatnot-orders');
	if (!panel || (!window.ssapp && !/^(chrome|moz)-extension:$/.test(location.protocol))) return;
	document.getElementById('whatnot-orders-section').hidden = false;
	var form = panel.querySelector('#whatnot-order-form');
	var token = panel.querySelector('#whatnot-token');
	var query = panel.querySelector('#whatnot-query');
	var older = panel.querySelector('#whatnot-older');
	var orders = panel.querySelector('#whatnot-order');
	var items = panel.querySelector('#whatnot-items');
	var moreItems = panel.querySelector('#whatnot-more-items');
	var sellerOrder = panel.querySelector('#whatnot-open-order');
	var status = panel.querySelector('#whatnot-order-status');
	var activeRequest, showId, orderLinkId, orderPages, itemPages;

	function pages() {
		return { next: null, cursors: new Set(), ids: new Set() };
	}

	function resetItems() {
		itemPages = pages();
		items.textContent = '';
		items.hidden = moreItems.hidden = true;
	}

	function reset() {
		if (activeRequest) activeRequest.abort();
		activeRequest = null;
		setBusy(false);
		orderPages = pages();
		showId = '';
		orderLinkId = '';
		sellerOrder.hidden = true;
		sellerOrder.removeAttribute('href');
		orders.length = 0;
		orders.add(new Option('Choose an order', ''));
		orders.parentElement.hidden = older.hidden = true;
		resetItems();
		status.textContent = '';
	}

	function clearPrivateData() {
		token.value = query.value = '';
		reset();
	}

	var uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
	function whatnotPath(input) {
		try {
			var url = new URL(/^https?:\/\//i.test(input) ? input : 'https://' + input);
			if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.port ||
				!/^(www\.)?whatnot\.com$/i.test(url.hostname)) return '';
			return url.pathname.replace(/^\/[a-z]{2}(?:-[a-z]{2})?\//i, '/').replace(/\/$/, '');
		} catch (_) { return ''; }
	}
	function dashboardOrderId(path) {
		var match = path.match(/^\/dashboard\/orders\/([^/]+)$/i);
		return match && uuid.test(match[1]) ? match[1].toLowerCase() : '';
	}
	function showFromInput(input) {
		var show = whatnotPath(input).match(/^\/(?:(?:dashboard\/)?live|dashboard\/lives\/edit)\/([^/]+)$/i);
		var id = show ? show[1] : input;
		return uuid.test(id) ? id.toLowerCase() : '';
	}

	function setBusy(busy) {
		form.querySelector('button').disabled = older.disabled = orders.disabled = moreItems.disabled = busy;
	}

	async function run(operation) {
		if (activeRequest) return;
		var request = new AbortController();
		activeRequest = request;
		setBusy(true);
		status.textContent = 'Checking Whatnot...';
		var timer = setTimeout(function () { request.abort(); }, 20000);
		try {
			await operation(request);
		} catch (error) {
			if (activeRequest === request) {
				if (request.signal.aborted) status.textContent = 'Whatnot timed out. Try again.';
				else if (error instanceof TypeError || error instanceof SyntaxError) status.textContent = 'Could not read the response from Whatnot. Try again.';
				else status.textContent = error.message;
			}
		} finally {
			clearTimeout(timer);
			if (activeRequest === request) {
				activeRequest = null;
				setBusy(false);
			}
		}
	}

	async function get(path, request) {
		var response = await fetch('https://api.whatnot.com/seller-api/rest/v2/orders' + path, {
			headers: { Authorization: 'Bearer ' + token.value.trim() },
			credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer', signal: request.signal
		});
		if (response.status === 401) throw new Error('The seller token is invalid or expired.');
		if (response.status === 403) throw new Error('Use a seller token with read:orders permission.');
		if (response.status === 404) throw new Error('Order not found for this seller.');
		if (response.status === 429) throw new Error('Whatnot is busy. Wait a moment and try again.');
		if (!response.ok) throw new Error('Could not load orders from Whatnot. Try again.');
		var result = await response.json();
		if (request !== activeRequest || request.signal.aborted) throw new Error('Lookup cancelled.');
		return result;
	}

	async function page(path, state, request) {
		var params = new URLSearchParams({ limit: '50' });
		if (state.next) params.set('cursor', state.next);
		var result = await get(path + '?' + params.toString(), request);
		if (!result || !Array.isArray(result.data) || !result.data.every(function (row) {
			return row && typeof row.id === 'string' && row.id.length > 0;
		}) || (result.next_cursor !== null && (typeof result.next_cursor !== 'string' ||
			!result.next_cursor || state.cursors.has(result.next_cursor)))) {
			throw new Error('Whatnot returned an incomplete page. Try the lookup again.');
		}
		return result;
	}

	function advance(state, result) {
		state.next = result.next_cursor;
		if (state.next) state.cursors.add(state.next);
	}

	function addOrder(order) {
		var parts = ['#' + order.id];
		if (order.buyer && order.buyer.username) parts.push('@' + order.buyer.username);
		if (typeof order.status === 'string' && order.status) parts.push(order.status.replace(/_/g, ' '));
		var option = new Option(parts.join(' · '), order.id);
		var id = order.url && dashboardOrderId(whatnotPath(order.url));
		if (id) option.dataset.sellerUrl = 'https://www.whatnot.com/dashboard/orders/' + id;
		orders.add(option);
		orders.parentElement.hidden = false;
	}

	async function listOrders(request) {
		var result = await page('', orderPages, request);
		result.data.forEach(function (order) {
			if (orderPages.ids.has(order.id)) return;
			orderPages.ids.add(order.id);
			if (orderLinkId) {
				if (order.url && dashboardOrderId(whatnotPath(order.url)) === orderLinkId) addOrder(order);
			} else if (typeof order.show_id === 'string' && order.show_id.toLowerCase() === showId) addOrder(order);
		});
		advance(orderPages, result);
		older.hidden = !orderPages.next;
		if (orderLinkId && orders.length > 1) {
			older.hidden = true;
			orders.selectedIndex = 1;
			return listItems(request);
		}
		var count = orders.length - 1;
		status.textContent = 'Found ' + count + ' matching ' + (count === 1 ? 'order' : 'orders') +
			' in ' + orderPages.ids.size + ' seller ' + (orderPages.ids.size === 1 ? 'order.' : 'orders.');
	}

	async function listItems(request) {
		var orderId = orders.value;
		var url = orders.selectedOptions[0].dataset.sellerUrl;
		sellerOrder.hidden = !url;
		if (url) sellerOrder.href = url;
		else sellerOrder.removeAttribute('href');
		moreItems.hidden = false;
		var result = await page('/' + encodeURIComponent(orderId) + '/items', itemPages, request);
		if (!result.data.every(function (item) { return item.order_id === orderId && Number.isInteger(item.quantity); })) {
			throw new Error('Whatnot returned incomplete order items. Try the lookup again.');
		}
		result.data.forEach(function (item) {
			if (itemPages.ids.has(item.id)) return;
			itemPages.ids.add(item.id);
			var product = item.purchased_item || {};
			var entry = document.createElement('li');
			entry.textContent = item.quantity + ' × ' + (product.title || 'Item #' + item.id) +
				(product.sku ? ' · SKU ' + product.sku : '');
			items.appendChild(entry);
		});
		advance(itemPages, result);
		items.hidden = !items.children.length;
		moreItems.hidden = !itemPages.next;
		status.textContent = items.hidden ? 'No items returned for this order.' : '';
	}

	form.addEventListener('submit', function (event) {
		event.preventDefault();
		reset();
		var input = query.value.trim();
		if (!token.value.trim()) {
			status.textContent = 'Enter a Whatnot seller token with read:orders permission.';
			token.focus();
			return;
		}
		var path = whatnotPath(input);
		showId = showFromInput(input);
		orderLinkId = dashboardOrderId(path);
		if (showId || orderLinkId) return run(listOrders);
		input = input.replace(/^#/, '');
		if (!/^[1-9][0-9]{0,18}$/.test(input)) {
			status.textContent = 'Enter a Whatnot show link, show ID, Seller Hub order link, or order number.';
			query.focus();
			return;
		}
		run(async function (request) {
			var order = await get('/' + input, request);
			if (!order || order.id !== input) throw new Error('Whatnot did not return the requested order.');
			addOrder(order);
			orders.value = input;
			await listItems(request);
		});
	});
	orders.addEventListener('change', function () {
		resetItems();
		sellerOrder.hidden = true;
		sellerOrder.removeAttribute('href');
		status.textContent = '';
		if (orders.value) run(listItems);
	});
	older.onclick = function () { run(listOrders); };
	moreItems.onclick = function () { run(listItems); };
	form.addEventListener('input', reset);
	form.addEventListener('change', reset);
	panel.addEventListener('toggle', function () { if (!panel.open) clearPrivateData(); });
	window.addEventListener('pagehide', clearPrivateData);
	reset();

	var bins = panel.querySelector('#whatnot-bins');
	if (!bins) return;
	var binState = null, timer = 0, version = 0, visible = false, listRevision = -1;
	function binEl(id) { return document.getElementById('whatnot-bin-' + id); }
	if (!window.ssapp) {
		if (location.hash === '#whatnot-bins') {
			window.addEventListener('load', function () {
				revealPopupFeature(bins);
				document.getElementById('money-connections').open = panel.open = bins.open = true;
				bins.scrollIntoView({ block: 'center' });
			});
		} else binEl('tab').hidden = false;
	}
	function binText(id, text) {
		var element = binEl(id);
		if (element.textContent !== text) element.textContent = text;
	}
	function binRequest(operation, extra) {
		return new Promise(function (resolve, reject) {
			chrome.runtime.sendMessage(Object.assign({ cmd: 'monetization', action: 'whatnotBuyerBins', operation: operation,
				show: binState && binState.show }, extra), function (reply) {
				if (chrome.runtime.lastError || !reply || reply.error) reject(new Error(reply && reply.error || 'Could not reach Social Stream Ninja.'));
				else if (reply.state === false && typeof reply.active !== 'boolean') reject(new Error('Switch on Social Stream Ninja to open buyer bins.'));
				else resolve(reply);
			});
		});
	}
	async function updateBins(operation, extra) {
		var current = ++version;
		clearTimeout(timer);
		try {
			var state = await binRequest(operation, extra);
			if (current !== version) return;
			if (binState && binState.show !== state.show) {
				listRevision = -1;
				binEl('list').open = false;
				binEl('names').textContent = binEl('buyer').value = binEl('show').value = '';
			}
			binState = state;
			binEl('start').hidden = !!state.show;
			binEl('session').hidden = !state.show;
			if (state.show) binEl('link').href = 'https://www.whatnot.com/live/' + state.show;
			else binEl('link').removeAttribute('href');
			binText('state', state.active ? 'Tracking enabled' : 'Paused');
			binText('count', '(' + state.count + ')');
			binText('when', state.last ? (state.last.fromSale ? 'Sale received' : 'Buyer lookup') + ' · ' + new Date(state.last.at).toLocaleTimeString() : '');
			binText('current', state.last ? 'Bin ' + state.last.number + ' · ' + state.last.name : '');
			binText('item', state.last && state.last.item || '');
			binText('pause', state.active ? 'Pause tracking' : 'Resume tracking');
			binEl('clear').hidden = state.active;
			binText('status', state.warning || (state.active && !state.on ? 'Switch on Social Stream Ninja to track sales.' :
				state.active && !state.last ? 'Waiting for a captured sale. You can also enter a buyer username.' : ''));
			if (operation === 'assign') binEl('buyer').value = '';
			if (binEl('list').open && (state.revision !== listRevision || operation !== 'get')) {
				var list = await binRequest('list');
				if (current !== version) return;
				var fragment = document.createDocumentFragment();
				list.names.forEach(function (name) { var li = document.createElement('li'); li.textContent = name; fragment.appendChild(li); });
				binEl('names').textContent = '';
				binEl('names').appendChild(fragment);
				listRevision = state.revision;
			}
		} catch (error) {
			if (current === version) binEl('status').textContent = error.message;
		}
		// The background can still be loading on the first read.
		if (current === version && bins.open && visible && !document.hidden) {
			timer = setTimeout(function () { updateBins('get'); }, 1500);
		}
	}
	function showBins() {
		clearTimeout(timer);
		if (bins.open && visible && !document.hidden) updateBins('get');
	}
	new IntersectionObserver(function (entries) { visible = entries[0].isIntersecting; showBins(); }).observe(bins);
	bins.addEventListener('toggle', showBins);
	document.addEventListener('visibilitychange', showBins);
	binEl('list').addEventListener('toggle', function () {
		listRevision = -1;
		if (this.open && binState) updateBins('get');
	});
	binEl('start').onsubmit = function (e) {
		e.preventDefault();
		var show = showFromInput(binEl('show').value.trim());
		if (show) updateBins('start', { show: show });
		else binEl('status').textContent = 'Enter a Whatnot show link or its full show ID.';
	};
	binEl('manual').onsubmit = function (e) { e.preventDefault(); updateBins('assign', { buyer: binEl('buyer').value }); };
	binEl('pause').onclick = function () { if (binState) updateBins(binState.active ? 'pause' : 'start'); };
	binEl('clear').onclick = function () {
		if (binState && !binState.active && window.confirm('Clear every buyer and bin number for this show?')) updateBins('clear');
	};
})();
