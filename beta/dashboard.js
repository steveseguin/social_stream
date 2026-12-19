// dashboard.js - Supporting JavaScript for Social Stream Ninja background page

function dashboardTranslation(key, fallback, values) {
    if (!window.SSNPageI18n || typeof window.SSNPageI18n.t !== 'function') return fallback;
    return window.SSNPageI18n.t(key, fallback, values);
}

function updateConnectionStatus() {
    const settings = window.settings || {};
    const connected = dashboardTranslation('status-connected', 'Connected');
    const inactive = dashboardTranslation('status-inactive', 'Inactive');

    function setStatus(id, state, text) {
        document.getElementById(id).className = 'status-indicator status-' + state;
        document.getElementById(id + '-text').textContent = text;
    }

    function socketStatus(id, enabled, socket) {
        if (!enabled) {
            setStatus(id, 'inactive', dashboardTranslation('status-disabled', 'Disabled'));
        } else if (socket && socket.readyState === 1) {
            setStatus(id, 'active', connected);
        } else if (!window.isExtensionOn) {
            setStatus(id, 'inactive', inactive);
        } else {
            setStatus(id, 'warning', dashboardTranslation('status-connecting', 'Connecting...'));
        }
    }

    socketStatus('websocket-status', settings.socketserver, window.socketserver);
    socketStatus('websocket-dock-status', settings.server2 || settings.server3, window.socketserverDock);

    const bridge = window.ninjaBridge;
    const signalingReady = window.iframe || (bridge && bridge.vdo && bridge.vdo.state && bridge.vdo.state.connected);
    const transportReady = window.iframe || (bridge && typeof bridge.isReady === 'function' && bridge.isReady());
    const peers = Object.keys(window.connectedPeers || {}).length;
    document.getElementById('peer-count').textContent = peers;
    setStatus('signaling-status', signalingReady ? 'active' : 'inactive', window.iframe
        ? dashboardTranslation('status-active-iframe', 'Active (iframe)')
        : signalingReady ? connected : inactive);

    if (transportReady && peers) {
        setStatus('webrtc-status', 'active', connected);
    } else if (transportReady) {
        setStatus('webrtc-status', 'inactive', signalingReady
            ? dashboardTranslation('dash-wait', 'Waiting for peers')
            : dashboardTranslation('status-waiting-transport', 'Waiting for transport'));
    } else {
        setStatus('webrtc-status', 'inactive', dashboardTranslation('status-transport-not-initialized', 'Transport not initialized'));
    }

    setStatus('extension-status', window.isExtensionOn ? 'active' : 'inactive',
        window.isExtensionOn ? dashboardTranslation('status-active', 'Active') : inactive);
    updateDashboardSessionId();
}

function updateDashboardSessionId() {
    const settings = window.settings || {};
    const show = settings.showsessiondetails && settings.showsessiondetails.setting === true &&
        !(settings.hideyourlinks && settings.hideyourlinks.setting);
    document.getElementById('session-id').textContent = window.streamID
        ? (show ? window.streamID : '••••••••')
        : dashboardTranslation('status-not-set', 'Not set');
}

// Use the existing session and per-tab counters. Viewer metadata covers only
// tabs that report audience counts and can outlive a tab's chat activity.
const dashboardSamples = [];
let dashboardLastCount = 0;
let dashboardTabCounts = {};

function updateMessageStats() {
    const now = performance.now();
    const count = window.dashboardMessageCount || 0;
    const tabs = window.tabMessageActivityCounter || {};
    const changed = Object.keys(tabs).filter(id => tabs[id] > (dashboardTabCounts[id] || 0));
    const last = dashboardSamples[dashboardSamples.length - 1];
    const gap = last && now - last.time >= 60000;
    if (gap || count < dashboardLastCount) dashboardSamples.length = 0;

    dashboardSamples.push({
        time: now,
        messages: gap ? 0 : Math.max(0, count - dashboardLastCount),
        tabs: gap ? [] : changed
    });
    dashboardTabCounts = Object.assign({}, tabs);
    dashboardLastCount = count;
    while (now - dashboardSamples[0].time >= 60000 || dashboardSamples.length > 12) dashboardSamples.shift();

    let recent = 0;
    let peak = 0;
    const active = new Set();
    for (const sample of dashboardSamples) {
        recent += sample.messages;
        peak = Math.max(peak, sample.messages);
        sample.tabs.forEach(id => active.add(id));
    }
    document.getElementById('message-count').textContent = count.toLocaleString();
    document.getElementById('recent-messages').textContent = recent.toLocaleString();
    document.getElementById('active-sources').textContent = active.size;
    const trend = document.getElementById('message-trend');
    trend.textContent = '';
    if (peak && dashboardSamples.length >= 3) {
        for (const sample of dashboardSamples) {
            const bar = document.createElement('span');
            bar.style.height = (100 * sample.messages / peak) + '%';
            trend.appendChild(bar);
        }
    }
}

function updateFeatureStatus() {
    const settings = window.settings || {};
    const features = {
        midi: 'midi',
        sentiment: 'addkarma',
        waitlist: 'waitlistmode',
        hype: 'hypemode',
        spotify: 'spotifyEnabled',
        streamerbot: 'streamerbot',
        customjs: 'customJsEnabled'
    };
    let enabled = 0;
    for (const [id, key] of Object.entries(features)) {
        const el = document.getElementById(id + '-status');
        const active = !!settings[key];
        if (active) enabled++;
        el.className = 'status-indicator ' + (active ? 'status-active' : 'status-inactive');
        el.textContent = active ? dashboardTranslation('status-active', 'Active') : dashboardTranslation('status-disabled', 'Disabled');
    }
    document.getElementById('feature-count').textContent = enabled + ' / ' + Object.keys(features).length;
}

// Batch updates so a burst of console output costs one scroll, even with filters on.
const dashboardLogLimit = 200;
const dashboardPending = [];
let dashboardPaused = false;
let dashboardFlushTimer = null;

function addLogMessage(message, level = 'info') {
    // Older callers pass a boolean error flag.
    if (typeof level === 'boolean') level = level ? 'error' : 'info';
    dashboardPending.push({
        time: new Date().toTimeString().slice(0, 8),
        level,
        message: window.SSNLinkPrivacy ? SSNLinkPrivacy.maskLog(message) : String(message)
    });
    if (dashboardPending.length > dashboardLogLimit) dashboardPending.shift();
    if (!dashboardPaused && !dashboardFlushTimer) {
        dashboardFlushTimer = setTimeout(flushDashboardLog, 100);
    }
}

function filterDashboardLog() {
    const output = document.getElementById('debugOutput');
    const level = document.getElementById('log-level').value;
    const query = document.getElementById('log-search').value.toLowerCase().trim();
    let visible = 0;
    for (const row of output.children) {
        const hide = (level !== 'all' && level !== row.dataset.level) ||
            (query !== '' && !row.textContent.toLowerCase().includes(query));
        if (row.hidden !== hide) row.hidden = hide;
        if (!hide) visible++;
    }
    const total = output.childElementCount;
    document.getElementById('log-count').textContent = visible === total ? total : visible + ' / ' + total;
    const empty = document.getElementById('log-empty');
    empty.hidden = visible > 0;
    if (!visible) {
        empty.textContent = total ? dashboardTranslation('dash-no-results', 'No matching entries')
            : dashboardTranslation('system-initialized-waiting', 'System initialized. Waiting for events...');
    }
    output.hidden = !visible;
}

function flushDashboardLog(follow = false) {
    clearTimeout(dashboardFlushTimer);
    dashboardFlushTimer = null;
    if (dashboardPaused) return;
    const output = document.getElementById('debugOutput');
    const atEnd = follow || output.scrollHeight - output.clientHeight - output.scrollTop < 8;
    const fragment = document.createDocumentFragment();
    for (const entry of dashboardPending) {
        const row = document.createElement('div');
        row.className = 'log-entry ' + (entry.level === 'error' ? 'error-message' : 'log-message');
        row.dataset.level = entry.level;
        const time = document.createElement('time');
        time.textContent = entry.time;
        row.appendChild(time);
        if (entry.level !== 'info') {
            const badge = document.createElement('b');
            badge.textContent = entry.level.toUpperCase();
            row.appendChild(badge);
        }
        const message = document.createElement('span');
        message.dir = 'auto';
        message.textContent = entry.message;
        row.appendChild(message);
        fragment.appendChild(row);
    }
    dashboardPending.length = 0;
    output.appendChild(fragment);
    while (output.childElementCount > dashboardLogLimit) output.firstElementChild.remove();
    filterDashboardLog();
    if (atEnd) output.scrollTop = output.scrollHeight;
}

function updateDashboardLogControls() {
    const button = document.getElementById('log-pause');
    button.classList.toggle('paused', dashboardPaused);
    button.querySelector('path').setAttribute('d', dashboardPaused ? 'M6 4l13 8-13 8z' : 'M8 5v14M16 5v14');
    button.querySelector('span').textContent = dashboardPaused
        ? dashboardTranslation('dash-resume', 'Resume') : dashboardTranslation('dash-pause', 'Pause');
    document.getElementById('log-search').placeholder = dashboardTranslation('dash-search', 'Search logs');
    document.getElementById('log-level').setAttribute('aria-label', dashboardTranslation('dash-level', 'Log level'));
    filterDashboardLog();
}

function setupDashboardLog() {
    function applyFilters() {
        filterDashboardLog();
        const output = document.getElementById('debugOutput');
        output.scrollTop = output.scrollHeight;
    }
    document.getElementById('log-search').addEventListener('input', applyFilters);
    document.getElementById('log-level').addEventListener('change', applyFilters);
    document.getElementById('log-pause').addEventListener('click', function () {
        if (!dashboardPaused) flushDashboardLog();
        dashboardPaused = !dashboardPaused;
        updateDashboardLogControls();
        if (!dashboardPaused) flushDashboardLog(true);
    });
    updateDashboardLogControls();
}

// Function to update the detailed peer list
function updatePeerList() {
    const peerListContent = document.getElementById('peer-list-content');
    if (!peerListContent) return;

    const connectedPeers = window.connectedPeers || {};
    const peerCount = Object.keys(connectedPeers).length;
    
    if (peerCount === 0) {
        peerListContent.textContent = dashboardTranslation('no-connected-peers', 'No connected peers');
        return;
    }
    
    // Group peers by label
    const peersByLabel = Object.create(null);
    Object.entries(connectedPeers).forEach(([uuid, label]) => {
        const peerLabel = label || dashboardTranslation('unlabeled-peer', 'Unlabeled');
        if (!peersByLabel[peerLabel]) {
            peersByLabel[peerLabel] = [];
        }
        // Store just first 8 chars of UUID to keep display compact
        peersByLabel[peerLabel].push(uuid.substring(0, 8) + '...');
    });
    
    peerListContent.textContent = '';
    const heading = document.createElement('strong');
    heading.textContent = dashboardTranslation('connected-peers-label', 'Connected Peers:');
    peerListContent.appendChild(heading);
    peerListContent.appendChild(document.createElement('br'));

    Object.entries(peersByLabel).forEach(([label, uuids]) => {
        const name = document.createElement('span');
        name.style.color = 'var(--accent)';
        name.textContent = label;
        peerListContent.appendChild(name);
        const peers = uuids.length <= 3 ? uuids.join(', ') :
            uuids.slice(0, 2).join(', ') + ' ' + dashboardTranslation('and-more-peer-count', 'and {count} more', { count: uuids.length - 2 });
        peerListContent.appendChild(document.createTextNode(' (' + uuids.length + '): ' + peers));
        peerListContent.appendChild(document.createElement('br'));
    });
}

// Set up periodically updated data
function setupPeriodicUpdates() {
    function refresh() {
        updateMessageStats();
        updateConnectionStatus();
        updateFeatureStatus();
        updatePeerList();
    }

    // dashboard.js loads before the background service and its counters.
    setTimeout(function () {
        refresh();
        setInterval(refresh, 5000);
    }, 2000);
}

function setupConsoleHook() {
    function formatArguments(args) {
        // Browser console style arguments such as "%cmessage", "color: blue"
        // are presentation instructions, not part of the log message.
        if (typeof args[0] === 'string' && args[0].includes('%c')) {
            let styles = 0;
            args[0] = args[0].replace(/%c/g, function (token) {
                const style = args[styles + 1];
                if (typeof style !== 'string' || (style && !/^\s*[\w-]+\s*:/.test(style))) return token;
                styles++;
                return '';
            });
            args.splice(1, styles);
        }
        return args.map(arg => {
            let text;
            try {
                if (arg instanceof Error) text = arg.name + ': ' + arg.message;
                else if (arg && typeof arg === 'object') text = JSON.stringify(arg, function (key, value) {
                    if (window.SSNLinkPrivacy && SSNLinkPrivacy.privateLogName(key)) return '********';
                    return value;
                });
                if (text === undefined) text = String(arg);
            } catch (e) {
                text = '[Object]';
            }
            return text.length > 500 ? text.slice(0, 500) + '... (truncated)' : text;
        }).join(' ');
    }

    const originalError = console.error.bind(console);
    const originalWarn = console.warn.bind(console);
    console.log = (...args) => addLogMessage(formatArguments(args));
    console.error = (...args) => {
        originalError(...args);
        addLogMessage(formatArguments(args), 'error');
    };
    console.warn = (...args) => {
        originalWarn(...args);
        addLogMessage(formatArguments(args), 'warn');
    };
}

function showEditorView() {
    document.getElementById("dash").style.display = 'none';
    document.getElementById("editorstyle").removeAttribute("disabled");
    
    document.getElementById("editor").style.opacity = '0';
    document.getElementById("editor").style.display = 'block';
    
    void document.getElementById("editor").offsetWidth;
    document.getElementById("editor").style.opacity = '1';
    
    document.getElementById("dashstyle").setAttribute("disabled", "true");
    
    document.body.style.padding = '0';
    document.body.style.overflow = 'hidden';
   
}

function showDashboardView() {
    document.getElementById("editor").style.display = 'none';
    
    document.getElementById("dashstyle").removeAttribute("disabled");
    document.getElementById("dash").style.display = 'block';
    
    document.body.style.padding = '0';
    document.body.style.overflow = 'auto';
    updateConnectionStatus();
    
    if (!dashboardPaused) flushDashboardLog(true);

    // Close test panel if open
    if (window.testOverlay && window.testPanel) {
        window.testOverlay.style.display = 'none';
        window.testPanel.style.display = 'none';
    }
    
}

// Duplicate showEditorView removed - using the one defined earlier

function setupReturnButton() {
    const returnButton = document.getElementById('return-to-dashboard');
    if (returnButton) {
        returnButton.addEventListener('click', function() {
            showDashboardView();
        });
    }
	
	const showEditorViewButton = document.getElementById('showEditorViewButton');
    if (showEditorViewButton) {
        showEditorViewButton.addEventListener('click', function() {
            showEditorView();
        });
    }
    
    const backToDashboardButton = document.getElementById('back-to-dashboard');
    if (backToDashboardButton) {
        backToDashboardButton.addEventListener('click', function() {
            if (window.location.hash === '#editor') history.replaceState(history.state, '', '#dashboard');
            showDashboardView();
        });
    }
}
// Main initialization function
function initDashboard() {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.has('ssapp')) {
        document.body.classList.add('ssapp');
    }
    document.getElementById("editorstyle").setAttribute("disabled", "true");
    setupDashboardLog();
    setupConsoleHook();
    setupPeriodicUpdates();
	setupReturnButton();
	window.addEventListener('ssn-page-language-changed', function() {
		updateConnectionStatus();
		updateFeatureStatus();
		updateDashboardLogControls();
		updatePeerList();
	});
	
	// Listen for postMessage from parent window (for cross-origin communication)
	window.addEventListener('message', function(event) {
		// Only handle messages with the expected structure
		if (event.data && event.data.action) {
			if (event.data.action === 'showDashboardView' && typeof showDashboardView === 'function') {
				showDashboardView();
			} else if (event.data.action === 'showEditorView' && typeof showEditorView === 'function') {
				showEditorView();
			}
		}
	});
	
	// Check if we should show the editor view initially
	if (urlParams.get('view') === 'editor') {
		// Show editor view initially
		setTimeout(() => {
			showEditorView();
		}, 100);
	}
	
	// Check if we should show editor based on hash
	if (window.location.hash === '#editor') {
		setTimeout(() => {
			showEditorView();
		}, 100);
	}
	
	// Listen for hash changes to switch views
	window.addEventListener('hashchange', function() {
		if (window.location.hash === '#editor') {
			showEditorView();
		} else if (window.location.hash === '#dashboard' || !window.location.hash) {
			showDashboardView();
		}
	});
}

if (document.readyState === "complete" || document.readyState === "interactive") {
    // DOM is already loaded
    initDashboard();
} else {
    // DOM isn't loaded yet, wait for it
    document.addEventListener("DOMContentLoaded", initDashboard);
}
