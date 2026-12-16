// Keep the working URL separate from what is painted, selected or shown on hover.
(function (root) {
	'use strict';

	var SESSION_MASK = '••••••••';
	var KEY_MASK = '********';
	var sessionName = /^(?:session|sessionid|streamid|room|ssn|password|ssnpassword|pass|pwd|pw|s|id)\d*$/;
	var secretName = /(?:key|token|clientid|secret|password|auth|authorization|signature|credential|jwt|bearer|cookie|codeverifier|capability|webhook(?:url)?|obspw)\d*$|^(?:sig|code|hmac|singular|accessid|privateid|cid)$/;

	function decode(value) {
		try { return decodeURIComponent(value); } catch (_) { return value; }
	}

	function privateName(name) {
		var key = decode(name).toLowerCase().replace(/[^a-z0-9]/g, '');
		if (sessionName.test(key)) return 'session';
		if (secretName.test(key) && !/^(?:hotkey|pubkey|publickey)$/.test(key)) return 'secret';
		return '';
	}

	// Preserve the original spelling, order, duplicate parameters, flags and fragments.
	// A nested endpoint can itself contain credentials, even behind URL encoding.
	function maskUrl(url, showSession, nested) {
		return String(url || '')
			.replace(/(\/\/)[^/?#\s@]+@/g, '$1' + KEY_MASK + '@')
			.replace(/(\/api\/(?:v\d+\/)?webhooks\/)[^?#\s]+/gi, '$1' + KEY_MASK)
			.replace(/(\/\/io\.socialstream\.ninja\/)[^/?#\s]+/gi, '$1' + KEY_MASK)
			.replace(/([?&#])([^?&#=]+)=([^&#]*)/g, function (part, separator, name, value) {
				if (!value) return part;
				var kind = privateName(name);
				var prefix = separator + name + '=';
				if (kind === 'secret') return prefix + KEY_MASK;
				if (kind === 'session') return showSession ? part : prefix + SESSION_MASK;
				if (!nested && /[%?/:]/.test(value)) {
					var decoded = decode(value);
					if (maskUrl(decoded, false, true) !== decoded) return prefix + KEY_MASK;
				}
				return part;
			});
	}

	var links = new WeakMap();
	var hideLinks = false, showSession = false;
	var menu, menuTarget, shown, timer;

	function render(el) {
		var link = links.get(el);
		var reveal = shown === el;
		if (link.button) {
			el.type = reveal ? 'text' : 'password';
			link.button.textContent = reveal ? 'Hide' : 'Reveal';
			link.button.setAttribute('aria-pressed', String(reveal));
			return;
		}
		var hidden = hideLinks && !reveal;
		var text = hidden ? link.hiddenLabel : reveal ? link.display : maskUrl(link.display, showSession);
		el.classList.toggle('ssn-link-hidden', hidden);
		if (el.tagName !== 'A') {
			el.value = text;
			return;
		}

		// Browser tabs show the href in a status bubble. Supply the real target only on activation.
		el.href = root.ssapp ? link.url : hidden ? link.url.split(/[?#]/)[0] : maskUrl(link.url, showSession);
		if (el.textContent === text) return;
		el.textContent = '';
		text.split(SESSION_MASK).forEach(function (part, i) {
			if (i) {
				var mask = document.createElement('span');
				mask.className = 'ssn-session-mask';
				mask.textContent = SESSION_MASK;
				el.appendChild(mask);
			}
			if (part) el.appendChild(document.createTextNode(part));
		});
	}

	function closeMenu() {
		if (menu) menu.remove();
		menu = menuTarget = null;
	}

	function hide() {
		closeMenu();
		clearTimeout(timer);
		var previous = shown;
		shown = null;
		if (previous) render(previous);
	}

	function toggle(el) {
		var wasVisible = shown === el;
		hide();
		if (wasVisible) return;
		shown = el;
		render(el);
		timer = setTimeout(hide, 10000);
	}

	function showMenu(event, el) {
		event.preventDefault();
		closeMenu();
		if (el !== shown) hide();
		menuTarget = el;
		menu = document.createElement('div');
		menu.className = 'ssn-link-menu';
		menu.setAttribute('role', 'menu');
		function action(label, run) {
			var button = document.createElement('button');
			button.type = 'button';
			button.setAttribute('role', 'menuitem');
			button.textContent = label;
			button.onclick = function () {
				closeMenu();
				el.focus({ preventScroll: true });
				run();
			};
			menu.appendChild(button);
		}
		action(shown === el ? 'Hide' : 'Reveal (10 seconds)', function () { toggle(el); });
		action('Copy link', function () {
			hide();
			navigator.clipboard.writeText(links.get(el).url).catch(function () {
				if (el.select) el.select();
				else window.getSelection().selectAllChildren(el);
			});
		});
		if (el.tagName === 'A') action('Open link', function () { hide(); el.click(); });
		document.body.appendChild(menu);
		var rect = el.getBoundingClientRect();
		var x = event.clientX || rect.left, y = event.clientY || rect.bottom;
		menu.style.left = Math.max(4, Math.min(x, innerWidth - menu.offsetWidth - 4)) + 'px';
		menu.style.top = Math.max(4, Math.min(y, innerHeight - menu.offsetHeight - 4)) + 'px';
		menu.firstChild.focus({ preventScroll: true });
	}

	function activate(event) {
		var el = event.currentTarget;
		var link = links.get(el);
		if (event.button > 1 || el.href === link.url) return;
		el.href = link.url;
		setTimeout(function () { if (links.get(el) === link) render(el); }, 0);
	}

	function setupRevealButton(input, button) {
		links.set(input, { button: button });
		button.title = 'Reveal for 10 seconds';
		button.onclick = function () { toggle(input); };
		render(input);
	}

	function set(el, url, display, hiddenLabel) {
		var old = links.get(el);
		if (!old) {
			el.setAttribute('data-private-link', '');
			el.addEventListener('contextmenu', function (event) {
				if (links.get(el).url) showMenu(event, el);
			});
			if (el.tagName === 'A') {
				el.addEventListener('click', activate);
				el.addEventListener('auxclick', activate);
				el.addEventListener('dragstart', function (event) {
					var target = links.get(el).url;
					event.dataTransfer.setData('text/uri-list', target);
					event.dataTransfer.setData('text/plain', target);
				});
			}
		} else if (old.url !== url && (el === shown || el === menuTarget)) {
			hide();
		}
		links.set(el, { url: url, display: display || url, hiddenLabel: hiddenLabel || KEY_MASK });
		render(el);
	}

	function configure(hideAll, showDetails) {
		if (hideLinks === hideAll && showSession === showDetails) return;
		hide();
		hideLinks = hideAll;
		showSession = showDetails;
		document.querySelectorAll('[data-private-link]').forEach(render);
	}

	function outside(event) {
		if (menu && menu.contains(event.target)) return;
		if (shown && links.get(shown).button === event.target) return;
		if (menu || (shown && !shown.contains(event.target))) hide();
	}

	// Selecting and copying a whole masked link must still give OBS a working URL.
	function copy(event) {
		var selection = window.getSelection();
		var el = event.target.closest('[data-private-link]');
		if (!el && selection.anchorNode && selection.anchorNode.parentElement) {
			el = selection.anchorNode.parentElement.closest('[data-private-link]');
		}
		if (!el || !links.has(el) || !event.clipboardData) return;
		if (el.tagName === 'A') {
			if (selection.isCollapsed || selection.toString() !== el.textContent) return;
		} else if (el.selectionStart !== 0 || el.selectionEnd !== el.value.length) return;
		event.clipboardData.setData('text/plain', links.get(el).url);
		event.preventDefault();
	}

	function install() {
		window.addEventListener('blur', hide);
		window.addEventListener('pagehide', hide);
		document.addEventListener('visibilitychange', hide);
		document.addEventListener('pointerdown', outside, true);
		document.addEventListener('focusin', outside, true);
		document.addEventListener('copy', copy);
		document.addEventListener('keydown', function (event) {
			if (event.key === 'Escape' && (menu || shown)) {
				var target = menuTarget || shown;
				hide();
				target.focus({ preventScroll: true });
				event.preventDefault();
				event.stopPropagation();
			} else if (menu && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
				event.preventDefault();
				var current = document.activeElement;
				var next = event.key === 'ArrowDown' ? current.nextSibling || menu.firstChild : current.previousSibling || menu.lastChild;
				next.focus();
			}
		}, true);
	}

	root.SSNLinkPrivacy = {
		maskUrl: maskUrl,
		privateName: privateName,
		configure: configure,
		install: install,
		setupRevealButton: setupRevealButton,
		set: set,
		url: function (el) { var data = links.get(el); return data ? data.url : ''; }
	};
}(window));
