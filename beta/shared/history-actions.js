// Viewer actions shared by the extension, desktop history and Settings snapshot.
window.HistoryActions = (function () {
    'use strict';

    const style = document.createElement('link');
    style.rel = 'stylesheet';
    style.href = new URL('history-actions.css', document.currentScript.src).href;
    document.head.append(style);

    const english = {
        "actions": "Viewer actions",
        "viewer": "Filter by viewer",
        "handle": "Filter by handle",
        "name": "Filter by name",
        "copy": "Copy message",
        "login": "Copy handle",
        "display": "Copy name",
        "copied": "Copied",
        "failed": "Could not copy",
        "note": "Private note",
        "notes": "Private notes",
        "keep": "Private notes will stay on this device.",
        "empty": "Open the menu beside a message to add a note.",
        "write": "Write a note",
        "local": "Only on this device, in this room.",
        "by": "By handle",
        "use": "Use handle",
        "warn": "This handle could belong to someone else later. The note stays with the handle.",
        "unknown": "Choose a message with a handle or a platform ID. Viewers can share a display name.",
        "cancel": "Cancel",
        "close": "Close",
        "save": "Save",
        "remove": "Delete",
        "discard": "Discard",
        "unsaved": "Discard changes?",
        "editing": "Keep editing",
        "confirm": "Delete this note?",
        "saved": "Note saved",
        "deleted": "Note deleted",
        "problem": "Could not save. Your draft is still here. Try again.",
        "unavailable": "Notes unavailable. Reopen Chat History.",
        "changed": "Note changed in another window",
        "latest": "Latest note",
        "draft": "Your draft",
        "useLatest": "Use latest",
        "useDraft": "Keep my draft",
        "removed": "Note was deleted"
    };
    let labels = {};
    const text = key => labels['history-' + key] || english[key];
    const direction = () => /[\u0590-\u08ff]/.test(text('note')) ? 'rtl' : 'ltr';
    const el = (tag, className, content) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (content) node.textContent = content;
        return node;
    };
    function button(label, click, style) {
        const b = el('button', style, text(label));
        b.type = 'button';
        b.onclick = click;
        return b;
    }

    function viewerOf(row) {
        const type = String(row.type || '').trim().toLowerCase();
        const handle = String(row.username ?? '').trim().replace(/^@+/, '');
        const name = String(row.chatname || '').trim();
        // Joystick can put a slug or login in userid. Don't treat it as a stable ID.
        const valid = typeof row.userid === 'string' || Number.isSafeInteger(row.userid);
        const id = valid && type !== 'joystick' ? String(row.userid).trim() : '';
        return { type, handle, name, id };
    }

    function matches(row, selected) {
        const viewer = viewerOf(row);
        if (viewer.type !== selected.type) return false;
        if (selected.id) return viewer.id === selected.id;
        if (selected.handle) return viewer.handle.toLowerCase() === selected.handle.toLowerCase();
        return viewer.name.toLowerCase() === selected.name.toLowerCase();
    }

    function person(viewer) {
        const node = el('span', 'ha-person');
        node.append(el('bdi', '', viewer.name || viewer.handle || viewer.type));
        const subtitle = el('small');
        subtitle.append(el('bdi', '', viewer.type));
        if (viewer.handle) subtitle.append(' · ', el('bdi', '', '@' + viewer.handle));
        if (!viewer.id && viewer.handle) subtitle.append(' · ' + text('by'));
        node.append(subtitle);
        return node;
    }

    function notify(key) {
        const toast = el('div', 'ha-toast', text(key));
        toast.setAttribute('role', 'status');
        document.querySelector('.ha-toast')?.remove();
        document.body.append(toast);
        setTimeout(() => toast.remove(), 2300);
    }

    // One key per room in the extension's existing local area. The Web Lock
    // serializes a read/modify/write across windows, including deletes.
    async function extensionNotes() {
        async function activeRoom() {
            const device = globalThis.SSNStoreSession && await SSNStoreSession.getDevice();
            return device || chrome.storage.sync.get(['streamID']);
        }
        const { streamID } = await activeRoom();
        if (!streamID || !navigator.locks) return null;
        const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(streamID));
        const area = 'historyNotes.' + Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, '0')).join('');
        return request => navigator.locks.request(area, async () => {
            const current = await activeRoom();
            if (current.streamID !== streamID) return { closed: true };
            if (request.op === 'check') return { ok: true };
            const notes = (await chrome.storage.local.get([area]))[area] || {};
            if (request.op === 'list') return Object.values(notes).map(item => item.viewer);
            const { viewer, version, op, text } = request;
            const key = JSON.stringify([viewer.type, viewer.id ? 'id' : 'handle', viewer.id || viewer.handle.toLowerCase()]);
            const previous = notes[key];
            if (op === 'read') return { note: previous };
            if (op !== 'write' || !viewer.type || !(viewer.id || viewer.handle) || typeof text !== 'string' || text.length > 1000) return { invalid: true };
            if (version !== previous?.version) return { conflict: true, note: previous };
            if (text) notes[key] = { viewer, text, version: crypto.randomUUID() };
            else delete notes[key];
            if (Object.keys(notes).length) await chrome.storage.local.set({ [area]: notes });
            else await chrome.storage.local.remove(area);
            return { ok: true };
        });
    }

    function editor(request, translations) {
        labels = translations || {};
        const panel = el('dialog');
        panel.dir = direction();
        panel.id = 'ha-editor';
        panel.setAttribute('aria-labelledby', 'ha-title');
        const title = el('h2');
        title.id = 'ha-title';
        const head = el('header');
        const detail = el('div', 'ha-detail');
        const tools = el('footer');
        const x = button('close', () => back(), 'ha-close');
        x.setAttribute('aria-label', text('close'));
        x.textContent = '×';
        head.append(title, x);
        panel.append(head, detail, tools);
        document.body.append(panel);
        let back, watch, busy = false;

        function close() {
            clearInterval(watch);
            panel.close();
            detail.replaceChildren();
            tools.replaceChildren();
            back = close;
        }
        function expired() {
            close();
            notify('unavailable');
        }
        // Check the active room while the editor is visible, including after
        // a window switch. Writes also check ownership in the storage owner.
        function check() {
            if (panel.open) request({ op: 'check' }).then(r => { if (r.closed) expired(); }).catch(expired);
        }
        window.addEventListener('focus', check);
        panel.oncancel = e => { e.preventDefault(); back(); };
        function show(label, body, cancel = close) {
            back = () => { if (!busy) cancel(); };
            title.textContent = text(label);
            detail.replaceChildren(body);
            tools.replaceChildren();
            if (!panel.open) {
                panel.showModal();
                watch = setInterval(check, 2000);
            }
            panel.scrollTop = 0;
        }
        function action(label, fn, style) {
            const b = button(label, () => { if (!busy) fn(); }, style);
            tools.append(b);
            return b;
        }
        async function load(query, next) {
            if (busy) return;
            busy = true;
            try {
                const result = await request(query);
                if (result.closed || result.invalid) return expired();
                next(result);
            } catch (_) { expired(); }
            finally { busy = false; }
        }
        function list() {
            load({ op: 'list' }, viewers => {
                const entries = el('div', 'ha-list');
                show('notes', entries);
                viewers.sort((a, b) => a.name.localeCompare(b.name) || a.type.localeCompare(b.type) || a.handle.localeCompare(b.handle));
                for (const viewer of viewers) {
                    const b = el('button');
                    b.append(person(viewer), direction() === 'rtl' ? '‹' : '›');
                    b.onclick = () => edit(viewer, list);
                    entries.append(b);
                }
                if (entries.firstChild) entries.firstChild.focus();
                else {
                    entries.textContent = text('empty');
                    action('close', close).focus();
                }
            });
        }
        function open(row) {
            if (busy || panel.open) return;
            const viewer = viewerOf(row);
            if (!viewer.type || (!viewer.id && !viewer.handle)) {
                show('note', el('p', '', text('unknown')));
                action('close', close).focus();
            } else if (!viewer.id) {
                show('note', person(viewer));
                detail.append(el('p', '', text('warn')));
                action('cancel', close).focus();
                action('use', () => edit(viewer), 'ha-primary');
            } else edit(viewer);
        }
        function edit(viewer, done = close) {
            load({ op: 'read', viewer }, result => {
                let original = result.note;
                let draft = original?.text || '';
                function cancel() {
                    if (draft === (original?.text || '')) return done();
                    show('unsaved', person(viewer), write);
                    action('editing', write).focus();
                    action('discard', done, 'ha-confirm');
                }
                function remove() {
                    show('confirm', person(viewer), write);
                    action('cancel', write).focus();
                    action('remove', () => save(''), 'ha-confirm');
                }
                function conflict(latest) {
                    show('changed', person(viewer), () => { original = latest; write(); });
                    const first = el('p', 'ha-review', latest?.text || text('removed'));
                    const second = el('p', 'ha-review', draft);
                    first.dir = second.dir = 'auto';
                    detail.append(el('strong', '', text('latest')), first, el('strong', '', text('draft')), second);
                    action('useLatest', () => { original = latest; draft = latest?.text || ''; write(); }).focus();
                    action('useDraft', back, 'ha-primary');
                }
                async function save(value) {
                    busy = true;
                    try {
                        const result = await request({ op: 'write', viewer, text: value, version: original?.version });
                        if (!panel.open) return;
                        if (result.closed) return expired();
                        if (result.conflict) return conflict(result.note);
                        if (!result.ok) throw Error();
                    } catch (_) {
                        if (!panel.open) return;
                        write();
                        const error = el('p', 'ha-error', text('problem'));
                        error.setAttribute('role', 'alert');
                        detail.append(error);
                        return;
                    } finally { busy = false; }
                    done();
                    notify(value ? 'saved' : 'deleted');
                }
                function write() {
                    show('note', person(viewer), cancel);
                    const input = el('textarea');
                    input.value = draft;
                    input.maxLength = 1000;
                    input.spellcheck = false;
                    input.dir = 'auto';
                    input.placeholder = text('write');
                    input.setAttribute('aria-label', text('note'));
                    detail.append(input, el('small', '', text('local')));
                    if (original) action('remove', remove, 'ha-delete');
                    action('cancel', cancel);
                    const submit = action('save', () => save(draft), 'ha-primary');
                    input.oninput = () => {
                        draft = input.value;
                        submit.disabled = !draft.trim() || draft === original?.text;
                    };
                    input.onkeydown = e => {
                        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                            e.preventDefault();
                            submit.click();
                        }
                    };
                    input.oninput();
                    input.focus();
                    input.setSelectionRange(draft.length, draft.length);
                }
                write();
            });
        }
        return { list, open, labels };
    }

    const rows = new WeakMap();
    let menu, active, notes, menuScrollTop;

    function dismiss(restore) {
        if (!active) return;
        const target = active;
        active = null;
        menu.hidden = true;
        menu.replaceChildren();
        target.setAttribute('aria-expanded', 'false');
        if (restore) target.focus({ preventScroll: true });
    }
    function decorate(wrapper, row) {
        if (!menu || rows.has(wrapper)) return;
        const line = wrapper.querySelector('.message');
        if (!line) return;
        const trigger = el('button', 'ha-trigger');
        trigger.type = 'button';
        trigger.title = text('actions');
        trigger.setAttribute('aria-label', [text('actions'), row.chatname, row.username, row.type].filter(Boolean).join(' '));
        trigger.setAttribute('aria-haspopup', 'menu');
        trigger.setAttribute('aria-expanded', 'false');
        trigger.onclick = () => active === trigger ? dismiss(true) : showMenu(wrapper);
        line.append(trigger);
        rows.set(wrapper, row);
    }
    function filter(viewer) {
        filters.viewer = viewer;
        filters.username = '';
        filters.type = viewer.type;
        typeFilter.value = viewer.type;
        usernameFilter.value = viewer.handle ? '@' + viewer.handle : viewer.name || viewer.id;
        debounceFilters();
        usernameFilter.focus();
    }
    async function copy(value) {
        try {
            await navigator.clipboard.writeText(value);
            notify('copied');
        } catch (_) { notify('failed'); }
    }
    function showMenu(wrapper, event) {
        const row = rows.get(wrapper);
        if (!row) return;
        dismiss();
        document.querySelector('.ha-toast')?.remove();
        active = wrapper.querySelector('.ha-trigger');
        active.setAttribute('aria-expanded', 'true');
        const viewer = viewerOf(row);
        menu.append(person(viewer));
        function item(label, fn) {
            const b = button(label, () => { dismiss(true); fn(); });
            b.setAttribute('role', 'menuitem');
            menu.append(b);
        }
        if (viewer.name || viewer.handle || viewer.id) {
            item(viewer.id ? 'viewer' : viewer.handle ? 'handle' : 'name', () => filter(viewer));
            if (notes) item('note', () => notes.open(row));
            if (viewer.handle || viewer.name) item(viewer.handle ? 'login' : 'display', () => copy(viewer.handle ? '@' + viewer.handle : viewer.name));
        }
        const body = wrapper.querySelector('.message-text');
        if (body?.textContent) item('copy', () => copy(body.textContent));
        if (!menu.querySelector('button')) return dismiss();
        menuScrollTop = messagesContainer.scrollTop;
        menu.hidden = false;
        const box = active.getBoundingClientRect();
        const left = event ? event.clientX : box.right - menu.offsetWidth;
        const top = event ? event.clientY : box.bottom;
        menu.style.left = Math.max(6, Math.min(left, innerWidth - menu.offsetWidth - 8)) + 'px';
        menu.style.top = Math.max(6, Math.min(top, innerHeight - menu.offsetHeight - 8)) + 'px';
        menu.querySelector('button').focus({ preventScroll: true });
    }

    async function mount(config = {}) {
        const snapshot = typeof snapshotMode !== 'undefined' && snapshotMode;
        labels = config.labels || {};
        if (snapshot && config.notes) {
            const send = data => window.parent.postMessage({ type: 'ssapp-chat-history-note', ...data }, '*');
            notes = {
                list: () => send({ list: true }),
                open: row => send({ id: row.id, page: snapshotArchive ? Math.floor(snapshotArchive.positions.get(row) / snapshotArchive.pageSize) : null })
            };
        } else if (config.available && window.ssappHistoryNotes) {
            notes = editor(window.ssappHistoryNotes, labels);
        } else if (window === window.top && /^(chrome|moz)-extension:$/.test(location.protocol)) {
            try {
                const request = await extensionNotes();
                if (request) notes = editor(request, labels);
            } catch (_) { /* Search and copy remain available without local storage. */ }
        }
        if (notes) {
            const manage = button('notes', notes.list);
            manage.id = 'history-notes';
            manage.title = text('notes');
            manage.setAttribute('aria-label', manage.title);
            manage.replaceChildren(el('span', '', manage.title));
            document.getElementById('search-container').classList.add('ha-enabled');
            clearFiltersButton.after(manage);
        }
        menu = el('div');
        menu.id = 'ha-menu';
        menu.dir = direction();
        menu.hidden = true;
        menu.setAttribute('role', 'menu');
        menu.setAttribute('aria-label', text('actions'));
        document.body.append(menu);
        Array.from(messagesContainer.children).forEach((wrapper, i) => {
            if (messages[i]) decorate(wrapper, messages[i]);
        });
        messagesContainer.addEventListener('contextmenu', e => {
            const wrapper = e.target.closest('.message-wrapper');
            if (!rows.has(wrapper) || e.ctrlKey || e.metaKey || e.shiftKey || !window.getSelection().isCollapsed ||
                e.target.closest('a, input, textarea, [contenteditable], video, audio, img:not(.avatar):not(.type-image)')) return;
            e.preventDefault();
            showMenu(wrapper, e);
        });
        messagesContainer.addEventListener('keydown', e => {
            if (!e.target.matches('.ha-trigger')) return;
            if (e.key === 'ContextMenu' || e.key === 'ArrowDown' || (e.key === 'F10' && e.shiftKey)) {
                e.preventDefault();
                showMenu(e.target.closest('.message-wrapper'));
            }
        });
        menu.onkeydown = e => {
            const items = Array.from(menu.querySelectorAll('button'));
            const i = items.indexOf(document.activeElement);
            const positions = { ArrowDown: (i + 1) % items.length, ArrowUp: (i + items.length - 1) % items.length, Home: 0, End: items.length - 1 };
            if (e.key === 'Escape' || e.key === 'Tab') dismiss(true);
            else if (items[positions[e.key]]) items[positions[e.key]].focus();
            else return;
            if (e.key !== 'Tab') e.preventDefault();
        };
        document.addEventListener('pointerdown', e => {
            if (active && !menu.contains(e.target) && !active.contains(e.target)) dismiss();
        });
        messagesContainer.addEventListener('scroll', () => {
            if (active && menuScrollTop !== messagesContainer.scrollTop) dismiss();
        });
        window.addEventListener('blur', () => dismiss());
        window.addEventListener('resize', () => dismiss());
    }

    return { mount, decorate, editor, matches, text, dismiss };
})();
