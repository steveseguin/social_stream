// Keep the working URL separate from what is painted, selected or shown on hover.
(function (root) {
	'use strict';

	var SESSION_MASK = '••••••••';
	var KEY_MASK = '********';
	var sessionName = /^(?:session|sessionid|streamid|room|roomid|ssn|password|ssnpassword|pass|pwd|pw|s|id)\d*$/;
	var secretName = /(?:key|token|clientid|secret|password|auth|authresult|authorization|signature|credential|jwt|bearer|cookie|codeverifier|capability|webhook(?:relay)?(?:url)?|obspw)(?:value)?\d*$|^(?:sig|code|authcode|hmac|singular|accessid|accesskeyid|privateid|cid|state)$/;

	function decode(value) {
		try { return decodeURIComponent(value); } catch (_) { return value; }
	}

	function privateName(name) {
		var key = decode(name).toLowerCase().replace(/[^a-z0-9]/g, '');
		if (sessionName.test(key)) return 'session';
		if (secretName.test(key) && !/^(?:hotkey|pubkey|publickey|autoauth|autostartauth|twitchhostedoauth)$/.test(key)) return 'secret';
		return '';
	}

	// Preserve the original spelling, order, duplicate parameters, flags and fragments.
	// A nested endpoint can itself contain credentials, even behind URL encoding.
	function maskUrl(url, showSession, nested) {
		return String(url || '')
			.replace(/(\/\/)[^/?#\s@]+@/g, '$1' + KEY_MASK + '@')
			.replace(/(\/webhooks?\/)[^?#&\s]+/gi, '$1' + KEY_MASK)
			.replace(/(\/\/io\.socialstream\.ninja\/)[^/?#&\s]+/gi, '$1' + KEY_MASK)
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

	function privateLogName(name) {
		return !/^(?:id|s|state|code)$/i.test(name) && privateName(name);
	}

	function maskLog(value) {
		var text = String(value)
			.replace(/(?:https?|wss?|file):\/\/[^\s"'<>]+/gi, function (url) { return maskUrl(url); })
			.replace(/\bBearer\s+[^\s,"']+/gi, 'Bearer ' + KEY_MASK);
		// Inspect labels first so a prefix such as "Error: " cannot swallow "token=...".
		var labels = /\b([\w-]+(?:\s+(?:id|key|token|secret))?)["']?\s*[:=]\s*/gi;
		var result = '', start = 0, label;
		while ((label = labels.exec(text))) {
			if (!privateLogName(label[1])) continue;
			var field = /^(?:"(?:\\.|[^"\\])*"?|'[^']*'?|[^\s,;&}]+)/.exec(text.slice(labels.lastIndex));
			if (!field) continue;
			result += text.slice(start, labels.lastIndex) + KEY_MASK;
			labels.lastIndex += field[0].length;
			start = labels.lastIndex;
		}
		return result + text.slice(start);
	}

	var links = new WeakMap();
	var hideLinks = false, showSession = false;
	var menu, menuTarget, shown, timer, installed;

	function render(el) {
		var link = links.get(el);
		if (!link) return;
		var reveal = shown === el;
		if (link.receiver || link.button) {
			// The editor can still have focus when Reveal expires. Keep its selection usable.
			if (window.CSS && CSS.supports('-webkit-text-security', 'disc')) {
				el.style.webkitTextSecurity = reveal ? 'none' : 'disc';
				el.type = 'text';
			} else {
				el.type = reveal ? 'text' : 'password';
			}
			if (link.button) {
				link.button.textContent = reveal ? 'Hide' : 'Reveal';
				link.button.setAttribute('aria-pressed', String(reveal));
			}
			return;
		}
		var hidden = hideLinks && !reveal;
		var text = !link.url ? '' : hidden ? link.hiddenLabel : reveal ? link.display : maskUrl(link.display, showSession);
		el.classList.toggle('ssn-link-hidden', hidden && !link.launch);
		if (el.tagName !== 'A') {
			el.value = text;
			return;
		}

		// Browser tabs show the href in a status bubble. Supply the real target only on activation.
		el.href = root.ssapp ? link.url : hidden ? 'about:blank' : maskUrl(link.url, showSession);
		if (link.launch) {
			// Keep the existing button label, icon and translations intact.
			el.classList.toggle('ssn-launch-revealed', reveal);
			if (link.address) link.address.remove();
			if (reveal) {
				link.address = document.createElement('span');
				link.address.className = 'ssn-launch-address';
				link.address.textContent = link.url;
				el.appendChild(link.address);
			}
			return;
		}
		if (el.textContent === text) return;
		el.textContent = '';
		text.split(SESSION_MASK).forEach(function (part, i) {
			if (i) {
				var mask = document.createElement('span');
				mask.className = 'ssn-session-mask';
				mask.textContent = SESSION_MASK;
				el.appendChild(mask);
			}
			// Prefer wrapping between parameters without adding characters to the URL.
			part.split(/(?=[?&#])/).forEach(function (param) {
				if (/^[?&#]/.test(param)) el.appendChild(document.createElement('wbr'));
				if (param) el.appendChild(document.createTextNode(param));
			});
		});
	}

	function closeMenu() {
		if (!menu) return;
		document.removeEventListener('scroll', closeMenu, true);
		window.removeEventListener('resize', closeMenu);
		menu.remove();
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
		action('Copy link', function () {
			hide();
			var url = links.get(el).url;
			function fallback() {
				function write(event) {
					event.clipboardData.setData('text/plain', url);
					event.preventDefault();
				}
				document.addEventListener('copy', write);
				try { document.execCommand('copy'); }
				finally { document.removeEventListener('copy', write); }
			}
			if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).catch(fallback);
			else fallback();
		});
		if (el.tagName === 'A') action('Open link', function () { hide(); el.click(); });
		action(shown === el ? 'Hide' : 'Reveal (10 seconds)', function () { toggle(el); });
		(el.closest('dialog[open]') || document.body).appendChild(menu);
		var rect = el.getBoundingClientRect();
		var x = event.clientX || rect.left, y = event.clientY || rect.bottom;
		menu.style.left = Math.max(4, Math.min(x, document.documentElement.clientWidth - menu.offsetWidth - 4)) + 'px';
		menu.style.top = Math.max(4, Math.min(y, document.documentElement.clientHeight - menu.offsetHeight - 4)) + 'px';
		menu.firstChild.focus({ preventScroll: true });
		document.addEventListener('scroll', closeMenu, true);
		window.addEventListener('resize', closeMenu);
	}

	function activate(event) {
		var el = event.currentTarget;
		var link = links.get(el);
		if (event.button > 1 || el.href === link.url) return;
		el.href = link.url;
		setTimeout(function () { if (links.get(el) === link) render(el); }, 0);
	}

	function setupRevealButton(input, button) {
		install();
		input.setAttribute('data-private-copy', '');
		input.spellcheck = false;
		links.set(input, { button: button });
		button.title = 'Reveal for 10 seconds';
		button.onclick = function () { toggle(input); };
		render(input);
	}

	function protectReceiver(input) {
		install();
		links.set(input, { receiver: true, get url() { return input.value; } });
		input.addEventListener('contextmenu', function (event) {
			if (input.value) showMenu(event, input);
		});
		render(input);
	}

	// Custom endpoints can carry credentials. Preserve the value, URL validation and paste behavior.
	function protectUrlInput(el) {
		if (el.tagName !== 'INPUT' || el.readOnly || (el.type !== 'text' && el.type !== 'url')) return;
		if (el.type === 'text' && !el.classList.contains('textInput')) return;
		var isUrl = /^\s*(?:(?:https?|wss?):\/\/|[\w.-]+\.[\w-]+(?::\d+)?\/)/i.test(el.value);
		if (isUrl || el.classList.contains('ssn-private-url')) {
			el.classList.toggle('ssn-private-url', maskUrl(el.value) !== el.value);
		}
	}

	function set(el, url, display, hiddenLabel) {
		install();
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
		if (old && old.address) old.address.remove();
		links.set(el, { url: url, display: display || url, hiddenLabel: hiddenLabel || KEY_MASK, launch: display === null });
		render(el);
	}

	// A native copy prompt would show the full URL even when clipboard access is denied.
	function selectForCopy(after, url) {
		var input = after.nextElementSibling;
		if (!input || !input.classList.contains('ssn-copy-url')) {
			input = document.createElement('input');
			input.className = 'ssn-copy-url';
			input.readOnly = true;
			input.setAttribute('aria-label', 'Link to copy');
			after.insertAdjacentElement('afterend', input);
		}
		set(input, url);
		input.focus();
		input.select();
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

	// A native password field blocks copy and cut completely. Only opt in fields that
	// previously allowed these actions. Keep the native mask if CSS masking is unavailable.
	function enableMaskedSelection(event) {
		var input = event.target;
		if (input.type !== 'password' || !input.hasAttribute('data-private-copy')) return;
		if (!window.CSS || !CSS.supports('-webkit-text-security', 'disc')) return;
		input.style.webkitTextSecurity = 'disc';
		input.spellcheck = false;
		input.type = 'text';
		input.addEventListener('blur', function () {
			input.type = 'password';
			input.style.webkitTextSecurity = '';
		}, { once: true });
	}

	// Selecting and copying a whole masked link must still give OBS a working URL.
	function copy(event) {
		if (event.defaultPrevented || !event.clipboardData) return;
		var input = event.target;
		// Chromium copies the painted dots from -webkit-text-security fields by default.
		if (input.matches && input.matches('[data-private-copy], .ssn-private-url, .private-receiver-url')) {
			if (input.selectionEnd <= input.selectionStart || (event.type === 'cut' && input.readOnly)) return;
			if (getComputedStyle(input).webkitTextSecurity !== 'disc') return;
			event.clipboardData.setData('text/plain', input.value.slice(input.selectionStart, input.selectionEnd));
			event.preventDefault();
			// Use the browser's edit operation so Ctrl+Z can undo a cut.
			if (event.type === 'cut') document.execCommand('delete');
			return;
		}
		if (event.type === 'cut') return;
		var selection = window.getSelection();
		var el = event.target.closest && event.target.closest('[data-private-link]');
		if (!el && selection.anchorNode && selection.anchorNode.parentElement) {
			el = selection.anchorNode.parentElement.closest('[data-private-link]');
		}
		if (!el || !links.has(el) || links.get(el).launch) return;
		if (el.tagName === 'A') {
			if (selection.isCollapsed || selection.toString() !== el.textContent) return;
		} else if (el.selectionStart !== 0 || el.selectionEnd !== el.value.length) return;
		event.clipboardData.setData('text/plain', links.get(el).url);
		event.preventDefault();
	}

	if (root.document) {
		document.addEventListener('focusin', enableMaskedSelection, true);
		document.addEventListener('copy', copy);
		document.addEventListener('cut', copy);
	}

	function install() {
		if (installed) return;
		installed = true;
		window.addEventListener('blur', hide);
		window.addEventListener('pagehide', hide);
		document.addEventListener('visibilitychange', hide);
		document.addEventListener('pointerdown', outside, true);
		document.addEventListener('focusin', outside, true);
		document.addEventListener('input', function (event) { protectUrlInput(event.target); });
		document.addEventListener('keydown', function (event) {
			if (event.key === 'Escape' && (menu || shown)) {
				var target = menuTarget || shown;
				hide();
				target.focus({ preventScroll: true });
				event.preventDefault();
				event.stopPropagation();
			} else if (menu && /^(ArrowDown|ArrowUp|Home|End)$/.test(event.key)) {
				event.preventDefault();
				var current = document.activeElement;
				if (event.key === 'Home') menu.firstChild.focus();
				else if (event.key === 'End') menu.lastChild.focus();
				else if (event.key === 'ArrowDown') (current.nextSibling || menu.firstChild).focus();
				else (current.previousSibling || menu.lastChild).focus();
			}
		}, true);
	}

	root.SSNLinkPrivacy = {
		maskUrl: maskUrl,
		maskLog: maskLog,
		privateName: privateName,
		privateLogName: privateLogName,
		configure: configure,
		install: install,
		setupRevealButton: setupRevealButton,
		protectReceiver: protectReceiver,
		protectUrlInput: protectUrlInput,
		selectForCopy: selectForCopy,
		set: set,
		launch: function (el, url) { set(el, url, null); },
		url: function (el) { var data = links.get(el); return data ? data.url : ''; }
	};
}(window));
