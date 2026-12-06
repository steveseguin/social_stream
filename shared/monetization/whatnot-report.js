(function () {
	'use strict';
	const el = id => document.getElementById(id);
	const fields = {
		buyer: ['Buyer', 'buyer name', 'buyer username', 'buyer', 'purchaser username', 'customer username'],
		order: ['Order number', 'order id', 'order number', 'order no', 'order #'],
		shipment: ['Shipment ID', 'shipment id', 'shipment number'],
		title: ['Item', 'listing title', 'product name', 'product title', 'item title', 'item name', 'item', 'title'],
		sku: ['SKU', 'sku', 'product sku', 'item sku', 'listing sku'],
		qty: ['Quantity', 'quantity sold', 'product quantity', 'quantity', 'qty'],
		show: ['Show title', 'livestream title', 'show title', 'show name', 'livestream name'],
		showId: ['Show ID', 'livestream id', 'show id'],
		type: ['Transaction type', 'transaction type'],
		status: ['Order status', 'order status', 'status'],
		cancelled: ['Cancelled or failed', 'cancelled or failed', 'canceled or failed'],
	};
	const pageSize = 25;
	const buyerNames = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
	let headers = [], rows = [], matches = [], columns = {}, page = 0, revision = 0;
	let sortedRows = null, exactFilter = null;

	function delimiterFor(text) {
		const counts = new Map([[',', 0], [';', 0], ['\t', 0]]);
		let quoted = false;
		// Find the header's delimiter even if a spreadsheet prepends blank lines.
		for (const char of text.replace(/^(?:[ \t]*(?:\r\n?|\n))+/, '')) {
			if (char === '"') quoted = !quoted;
			else if (!quoted && (char === '\r' || char === '\n')) break;
			else if (!quoted && counts.has(char)) counts.set(char, counts.get(char) + 1);
		}
		return Array.from(counts.keys()).sort((a, b) => counts.get(b) - counts.get(a))[0];
	}

	function parseReport(text) {
		text = text.replace(/^\uFEFF/, '');
		const delimiter = delimiterFor(text), records = [];
		let row = [], value = '', quoted = false, closed = false, cells = 0;
		function finishField() {
			if (++cells > 1000000) throw new Error('This report is too large. Export one show at a time.');
			row.push(value.trim());
			value = '';
			closed = false;
		}
		function finishRow() {
			finishField();
			if (row.some(Boolean)) {
				if (!records.length && row.length > 256) throw new Error('This report has too many columns.');
				if (records.length && row.length !== records[0].length) {
					throw new Error('Report row ' + (records.length + 1) + ' has a different number of columns. Check the CSV file.');
				}
				records.push(row);
			}
			row = [];
		}
		for (let i = 0; i < text.length; i++) {
			const char = text[i];
			if (quoted) {
				if (char !== '"') value += char;
				else if (text[i + 1] === '"') { value += '"'; i++; }
				else { quoted = false; closed = true; }
			} else if (char === delimiter) finishField();
			else if (char === '\r' || char === '\n') {
				finishRow();
				if (char === '\r' && text[i + 1] === '\n') i++;
			} else if (char === '"' && !value && !closed) quoted = true;
			else if (closed && char !== ' ' && char !== '\t') throw new Error('Check the quotation marks in the CSV file.');
			else if (!closed) value += char;
		}
		if (quoted) throw new Error('A quoted field is incomplete. Download the CSV again.');
		finishRow();
		if (!records.length || records[0].length < 2) throw new Error('Choose a CSV report with column headings.');
		return records;
	}

	function matchColumns() {
		const normalize = text => text.toLowerCase().replace(/[^a-z0-9]/g, '');
		const names = headers.map(normalize);
		for (const [key, [label, ...aliases]] of Object.entries(fields)) {
			const select = document.createElement('select');
			select.setAttribute('aria-label', label);
			select.add(new Option('Not used', '-1'));
			headers.forEach((header, index) => select.add(new Option(header || 'Column ' + (index + 1), index)));
			const name = aliases.map(normalize).find(alias => names.includes(alias));
			columns[key] = name ? names.indexOf(name) : -1;
			select.value = String(columns[key]);
			select.onchange = () => {
				columns[key] = Number(select.value);
				if (key === 'buyer') sortedRows = null;
				if (exactFilter && exactFilter.key === key) exactFilter = null;
				populateShows();
				filter();
			};
			const wrapper = document.createElement('label');
			wrapper.textContent = label;
			wrapper.appendChild(select);
			el('column-fields').appendChild(wrapper);
		}
	}

	function cell(row, key) { return row[columns[key]] || ''; }
	function showKey(row) { return cell(row, 'showId') || cell(row, 'show'); }
	function buyerKey(row) { return cell(row, 'buyer').replace(/^@/, '').toLowerCase(); }
	function populateShows() {
		const select = el('shows'), previous = select.value, shows = new Map();
		for (const row of rows) {
			const key = showKey(row);
			if (!shows.has(key)) shows.set(key, cell(row, 'show') || key || 'No show listed');
		}
		select.length = 0;
		select.add(new Option('All shows', ''));
		const labels = new Set(), repeated = new Set();
		for (const label of shows.values()) {
			if (labels.has(label)) repeated.add(label);
			labels.add(label);
		}
		for (const [key, label] of shows) {
			select.add(new Option(repeated.has(label) && key ? label + ' (' + key + ')' : label, 'show:' + key));
		}
		if (previous && shows.has(previous.slice(5))) select.value = previous;
		el('show-filter').hidden = shows.size <= 1;
	}

	function filter() {
		const searchable = ['buyer', 'order', 'shipment', 'sku', 'title'].filter(key => columns[key] >= 0);
		const mapped = searchable.length > 0;
		el('message').textContent = mapped ? '' : 'Choose the columns you want to search under Match columns.';
		if (!mapped) el('columns').open = true;
		el('sort-option').hidden = columns.buyer < 0 || !rows.length || (exactFilter && exactFilter.key === 'buyer');
		el('search').placeholder = columns.shipment >= 0 ? 'Buyer, item, order, SKU or shipment' : 'Buyer, item, order or SKU';
		const clear = el('clear-filter');
		clear.hidden = !exactFilter;
		clear.textContent = exactFilter ? exactFilter.label + '  ×' : '';
		clear.setAttribute('aria-label', exactFilter ? 'Clear filter for ' + exactFilter.label : 'Clear filter');
		let source = rows;
		if (columns.buyer >= 0 && el('sort-buyer').checked) {
			if (!sortedRows) sortedRows = rows.slice().sort((first, second) => {
				const a = buyerKey(first), b = buyerKey(second);
				if (a === b) return 0;
				if (!a || !b) return a ? -1 : 1;
				return buyerNames.compare(a, b) || (a < b ? -1 : 1);
			});
			source = sortedRows;
		}
		const term = el('search').value.trim().toLowerCase(), show = el('shows').value;
		matches = mapped ? source.filter(row => {
			if (show && show !== 'show:' + showKey(row)) return false;
			if (exactFilter && (exactFilter.key === 'buyer' ? buyerKey(row) : cell(row, 'shipment')) !== exactFilter.value) return false;
			return !term || searchable.some(key => {
				const value = cell(row, key).toLowerCase();
				if (key === 'buyer' && term[0] === '@') return ('@' + value.replace(/^@/, '')).includes(term) && !!value;
				if (key === 'order' && term[0] === '#') return ('#' + value.replace(/^#/, '')).includes(term) && !!value;
				return value.includes(term);
			});
		}) : [];
		page = 0;
		render();
		el('results').hidden = !matches.length;
		el('range').hidden = !mapped;
	}

	function filterButton(row, key) {
		const label = (key === 'shipment' ? 'Shipment ' : '') + cell(row, key);
		const value = key === 'buyer' ? buyerKey(row) : cell(row, key);
		if (exactFilter && exactFilter.key === key && exactFilter.value === value) return label;
		const button = document.createElement('button');
		button.type = 'button';
		button.className = 'row-filter';
		button.textContent = label;
		button.title = 'Show rows for ' + label;
		button.onclick = () => {
			exactFilter = { key, value, label: key === 'buyer' ? 'Buyer ' + label : label };
			el('search').value = '';
			filter();
			el('clear-filter').focus();
		};
		return button;
	}

	function addCell(tr, primary, details) {
		const td = tr.insertCell();
		td.append(primary || '-');
		for (const text of details) {
			if (!text) continue;
			const line = document.createElement('span');
			line.className = 'sub';
			line.append(text);
			td.appendChild(line);
		}
	}

	function cancellation(row) {
		const value = cell(row, 'cancelled');
		if (!value || /^(false|no|0)$/i.test(value)) return '';
		const flag = document.createElement('strong');
		flag.className = 'cancelled';
		flag.textContent = /^(true|yes|1)$/i.test(value) ? 'Cancelled or failed' : 'Cancelled or failed (' + value + ')';
		return flag;
	}

	function render() {
		const start = page * pageSize, end = Math.min(start + pageSize, matches.length);
		const body = el('results').tBodies[0];
		body.textContent = '';
		for (let i = start; i < end; i++) {
			const row = matches[i], tr = body.insertRow();
			const buyer = cell(row, 'buyer'), id = cell(row, 'order').replace(/^#/, '');
			const title = cell(row, 'title'), sku = cell(row, 'sku'), order = id && '#' + id;
			const shipment = cell(row, 'shipment');
			addCell(tr, buyer ? filterButton(row, 'buyer') : order,
				[buyer && order, cell(row, 'type'), cell(row, 'status'), cancellation(row), shipment && filterButton(row, 'shipment')]);
			addCell(tr, title || sku, [title && sku && 'SKU ' + sku, !el('shows').value && cell(row, 'show')]);
			addCell(tr, cell(row, 'qty'), []);
		}
		el('previous').disabled = page === 0;
		el('next').disabled = end >= matches.length;
		el('pages').hidden = matches.length <= pageSize;
		el('range').textContent = matches.length ? (start + 1) + ' to ' + end + ' of ' + matches.length + (matches.length === 1 ? ' row' : ' rows')
			: rows.length ? 'No matching rows.' : 'This report has headings but no data rows.';
	}

	function closeFile() {
		revision++;
		headers = []; rows = []; matches = []; columns = {}; page = 0;
		exactFilter = sortedRows = null;
		el('sort-buyer').checked = false;
		el('clear-filter').hidden = true;
		el('clear-filter').textContent = '';
		el('clear-filter').removeAttribute('aria-label');
		el('file').value = el('search').value = '';
		el('filename').textContent = el('message').textContent = el('range').textContent = '';
		el('results').tBodies[0].textContent = '';
		el('column-fields').textContent = '';
		el('shows').length = 0;
		el('report').hidden = el('close-file').hidden = true;
		el('columns').open = false;
		el('empty').hidden = false;
	}
	el('open-file').onclick = () => el('file').click();
	el('close-file').onclick = () => { closeFile(); el('open-file').focus(); };
	el('file').onchange = async () => {
		const file = el('file').files[0];
		if (!file) return;
		closeFile();
		const current = revision;
		try {
			if (file.size > 8 * 1024 * 1024) throw new Error('Choose a CSV under 8 MB or export one show at a time.');
			const text = await file.text();
			if (revision !== current) return;
			const records = parseReport(text);
			headers = records.shift();
			rows = records;
			matchColumns();
			populateShows();
			filter();
			el('filename').textContent = file.name;
			el('report').hidden = el('close-file').hidden = false;
			el('empty').hidden = true;
			(el('columns').open ? el('column-fields').querySelector('[aria-label="Item"]') : el('search')).focus();
		} catch (error) {
			if (revision === current) el('message').textContent = error.message;
		}
	};
	el('previous').onclick = () => { page--; render(); };
	el('next').onclick = () => { page++; render(); };
	el('clear-filter').onclick = () => { exactFilter = null; filter(); el('search').focus(); };
	el('search').oninput = el('shows').onchange = el('sort-buyer').onchange = filter;
	window.addEventListener('pagehide', closeFile);
})();
