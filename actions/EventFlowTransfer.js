// The file importer and clipboard share the same node IDs, settings and connection format.
class EventFlowTransfer {
    constructor(editor) {
        this.editor = editor;
        this.system = editor.eventFlowSystem;
        this.canvas = document.getElementById('flow-canvas');
        this.status = document.getElementById('flow-edit-status');
        this.types = {
            trigger: editor.triggerTypes, action: editor.actionTypes,
            logic: editor.logicNodeTypes, state: editor.stateNodeTypes
        };
        this.format = new EventFlowFormat(this);
        document.getElementById('browse-flows-btn').onclick = () => new EventFlowTemplates(this).open();
        const more = document.getElementById('flow-more-btn');
        const menu = document.getElementById('flow-more-list');
        const setMenu = open => {
            menu.hidden = !open;
            more.setAttribute('aria-expanded', String(open));
            if (open) document.getElementById('nodes-copy-btn').disabled = !this.selection().length;
        };
        more.onclick = () => setMenu(menu.hidden);
        more.parentNode.addEventListener('keydown', event => {
            if (event.key === 'Escape') {
                setMenu(false);
                more.focus();
            }
        });
        document.addEventListener('click', event => {
            if (!menu.hidden && !more.contains(event.target)) setMenu(false);
        });
        document.getElementById('paste-flow-btn').onclick = () => this.paste();
        document.getElementById('flow-copy-btn').onclick = () => this.share();
        document.getElementById('nodes-copy-btn').onclick = () => this.copySelection();
        document.getElementById('flow-arrange-btn').onclick = () => this.arrange();

        // Scope clipboard shortcuts to the canvas. Names, settings and code use ordinary text editing.
        this.canvas.addEventListener('paste', event => {
            if (!event.clipboardData || event.target.closest('input,textarea,[contenteditable]')) return;
            const text = event.clipboardData.getData('text/plain');
            if (!text) return;
            event.preventDefault();
            this.paste(text);
        });
        this.canvas.addEventListener('copy', event => {
            if (!event.clipboardData || event.target.closest('input,textarea,[contenteditable]')) return;
            if (this.selection().length) {
                event.preventDefault();
                this.copySelection(event.clipboardData);
            }
        });
        this.canvas.addEventListener('keydown', event => {
            if (event.key === 'z' && (event.metaKey || event.ctrlKey) && !event.shiftKey && this.undo) {
                event.preventDefault();
                this.undo();
            }
        });
    }

    showRecovery() {
        const panel = document.getElementById('flow-recovery');
        panel.textContent = '';
        const items = this.system.unreadableFlows;
        if (!items || !items.length) return;
        const details = document.createElement('details');
        const summary = document.createElement('summary');
        summary.textContent = 'Could not load ' + items.length + (items.length === 1 ? ' flow' : ' flows');
        details.appendChild(summary);
        for (const { flow, reason } of items) {
            const row = document.createElement('div');
            row.textContent = (typeof flow.name === 'string' && flow.name || 'Untitled flow') + '. ' + reason;
            this.button(row, 'Export', () => this.editor.exportFlow(flow.id, flow));
            this.button(row, 'Delete', () => this.editor.deleteFlow(flow.id));
            details.appendChild(row);
        }
        panel.appendChild(details);
    }

    button(parent, label, click) {
        const button = document.createElement('button');
        button.className = 'flow-link';
        button.type = 'button';
        button.textContent = label;
        button.onclick = click;
        parent.appendChild(button);
        return button;
    }

    // The palette no longer offers some node types that existing flows can still use.
    known(node) {
        const kind = node[node.type + 'Type'];
        const group = this.types[node.type];
        if (Array.isArray(group) && group.some(item => item.id === kind)) return true;
        if (node.type === 'trigger') return ['userPool', 'accumulator', 'counter'].includes(kind);
        if (node.type === 'action') return kind === 'triggerOBSScene';
        if (node.type === 'state') return ['QUEUE', 'SEMAPHORE', 'LATCH', 'SEQUENCER'].includes(kind);
        return false;
    }

    read(text) {
        const source = text.trim().replace(/^\x60{3}(?:json)?\s*([\s\S]*?)\s*\x60{3}$/i, '$1');
        if (!source) throw new Error('Paste a flow or a selection of nodes.');
        try {
            return JSON.parse(source);
        } catch (error) {
            const line = error.message.match(/line (\d+)/);
            throw new Error('Could not read the JSON' + (line ? ' on line ' + line[1] : '') + '. Check that you copied all the text.');
        }
    }

    prepare(data, file = false) {
        const fragment = Array.isArray(data) || (data && (!data.nodes || data.selection));
        if (Array.isArray(data)) data = { nodes: data };
        if (data && data.type && data[data.type + 'Type'] && !data.nodes) data = { nodes: [data] };
        if (!data || !Array.isArray(data.nodes) || (!data.nodes.length && !(file && data.name && Array.isArray(data.connections)))) {
            throw new Error('No flow nodes found. Copy a flow or a selection of nodes.');
        }
        const flow = { ...data, connections: data.connections == null ? [] : data.connections };
        // A temporary ID must never turn a missing state reference into a link.
        const reserved = new Set();
        for (const node of data.nodes) {
            reserved.add(node?.id);
            reserved.add(node?.config?.targetNodeId);
        }
        let nextId = 0;
        flow.nodes = data.nodes.map((node, index) => {
            if (!node || typeof node.type !== 'string' || typeof node[node.type + 'Type'] !== 'string' ||
                !node[node.type + 'Type'].trim()) throw new Error('Check the type of node ' + (index + 1) + '.');
            const copy = { ...node, config: node.config == null ? {} : node.config };
            if (copy.id == null && !flow.connections.length) {
                do {
                    copy.id = 'item_' + nextId++;
                } while (reserved.has(copy.id));
            }
            return copy;
        });
        const reason = this.system.flowReadError(flow);
        if (reason) throw new Error(reason);
        for (const [index, node] of flow.nodes.entries()) {
            if (!this.known(node)) continue;
            for (const key of ['sources', 'requiredProperties', 'forbiddenProperties', 'chatVoiceRules', 'audioChoices']) {
                if (node.config[key] != null && !Array.isArray(node.config[key])) {
                    throw new Error('Use a list for "' + key + '" on node ' + (index + 1) + '.');
                }
            }
        }
        if (typeof flow.name !== 'string' || !flow.name.trim()) flow.name = 'Untitled flow';
        if (!file || fragment) {
            delete flow.id;
            delete flow.order;
            delete flow.version;
            delete flow.exportedBy;
            delete flow.exportDate;
        }
        const review = this.inspect(flow, file && !fragment);
        if (!file || fragment || review.issues.length || (flow.active != null && typeof flow.active !== 'boolean')) {
            flow.reviewBeforeRun = true;
        }
        if (flow.reviewBeforeRun) flow.active = false;
        const stacked = !file && flow.nodes.length > 1 && flow.nodes.every(node =>
            node.x === flow.nodes[0].x && node.y === flow.nodes[0].y);
        if (stacked || flow.nodes.some(node => !Number.isFinite(node.x) || !Number.isFinite(node.y))) {
            this.layout({ nodes: flow.nodes, connections: flow.connections.filter(wire => !review.missing.has(wire)) });
        }
        return flow;
    }

    inspect(flow, restoring = false) {
        const nodes = new Map(flow.nodes.map(node => [node.id, node]));
        const issues = [];
        const missing = new Set();
        const effects = new Set();
        const notes = [];
        flow.connections.forEach((wire, index) => {
            if (!nodes.has(wire.from) || !nodes.has(wire.to)) {
                missing.add(wire);
                issues.push('Connection ' + (index + 1) + ' has a missing ' + (nodes.has(wire.from) ? 'destination' : 'source') + ' node.');
            } else if (nodes.get(wire.to).type === 'trigger' || nodes.get(wire.to).stateType === 'USER_MEMORY' ||
                nodes.get(wire.from).stateType === 'USER_MEMORY') {
                missing.add(wire);
                issues.push('Connection ' + (index + 1) + ' cannot connect these nodes.');
            }
        });
        flow.nodes.forEach((node, index) => {
            const kind = node[node.type + 'Type'];
            const config = node.config || {};
            if (!this.known(node)) issues.push('Node ' + (index + 1) + ' has an unrecognized type ("' + kind + '").');
            const memory = this.editor.isUserMemoryReferenceNode(node) && kind !== 'resetStateNode';
            let target = nodes.get(config.targetNodeId);
            // Older files can point to state in another saved flow. Clipboard drafts must stand alone.
            if (!target && restoring && config.targetNodeId) {
                for (const other of this.system.flows) {
                    target = other.nodes.find(candidate => candidate.id === config.targetNodeId);
                    if (target) break;
                }
            }
            const counter = ['setCounter', 'incrementCounter', 'checkCounter'].includes(kind);
            const stateType = memory ? 'USER_MEMORY' : counter ? 'COUNTER' : kind === 'setGateState' ? 'GATE' : '';
            if (stateType || kind === 'resetStateNode' || (config.targetNodeId != null && config.targetNodeId !== '')) {
                if (!target || target.type !== 'state' || (stateType && target.stateType !== stateType)) {
                    issues.push('Choose a target state node for node ' + (index + 1) + '.');
                }
            }
            if (['messageContains', 'messageStartsWith', 'messageEndsWith', 'messageEquals'].includes(kind) && typeof config.text !== 'string') {
                issues.push('Node ' + (index + 1) + ' needs a text value in quotes.');
            }
            if (kind === 'sendMessage' || kind === 'relay') {
                if (config.template && typeof config.template !== 'string') {
                    issues.push('Use text in quotes for config.template on node ' + (index + 1) + '.');
                } else if (!config.template) {
                    notes.push('Node ' + (index + 1) + ' uses the default message. Set config.template to change it.');
                }
            }
            if (kind === 'webhook' && !config.url) issues.push('Enter a webhook URL on node ' + (index + 1) + '.');
            if (kind === 'customJs' || config.customCondition) effects.add('run custom code');
            if (kind === 'webhook') effects.add('call a webhook');
            if (kind === 'sendMessage' || kind === 'relay') effects.add('post to chat');
            if (node.type === 'action' && !['modifyMessage', 'addPrefix', 'addSuffix', 'findReplace', 'removeText',
                'setProperty', 'blockMessage', 'returnMessage', 'delay', 'customJs', 'webhook', 'sendMessage', 'relay'].includes(kind)) {
                effects.add('run real actions');
            }
        });
        return { issues, notes, missing, effects: Array.from(effects) };
    }

    // Group nodes by depth for both the preview and the canvas. Only explicit wires set dependencies.
    // A cycle stays visible on the last row without adding or removing any edges.
    layout(flow, previewWidth = 0) {
        const nodes = flow.nodes;
        const graph = new Map(nodes.map(node => [node.id, { node, next: [], count: 0, depth: 0 }]));
        for (const wire of flow.connections) {
            const source = graph.get(wire.from), target = graph.get(wire.to);
            if (!source || !target) continue;
            source.next.push(target);
            target.count++;
        }
        const queue = Array.from(graph.values()).filter(item => !item.count);
        let last = -1;
        for (const item of queue) {
            last = Math.max(last, item.depth);
            for (const target of item.next) {
                target.depth = Math.max(target.depth, item.depth + 1);
                if (!--target.count) queue.push(target);
            }
        }
        const rows = [];
        let columns = 1;
        for (const item of graph.values()) {
            const level = item.count ? last + 1 : item.depth;
            const row = rows[level] || (rows[level] = []);
            columns = Math.max(columns, row.push(item.node));
        }
        const pad = previewWidth ? 12 : 48;
        const step = previewWidth ? Math.max(130, Math.min(180, (previewWidth - pad * 2) / columns)) : 260;
        const height = previewWidth ? 62 : 175;
        const width = step * columns + pad * 2;
        rows.forEach((row, y) => row.forEach((node, x) => {
            const item = graph.get(node.id);
            item.x = Math.round((width - step * row.length) / 2 + x * step);
            item.y = pad + y * height;
            if (!previewWidth) {
                node.x = item.x;
                node.y = item.y;
            }
        }));
        return { graph, width, height: rows.length * height, size: step - 12 };
    }

    previewValue(node) {
        const config = node.config || {};
        if (node.type === 'trigger') {
            switch (node.triggerType) {
                case 'messageEquals': case 'messageContains': case 'messageStartsWith': case 'messageEndsWith': return config.text;
                case 'userRole': return config.role;
                case 'apiTrigger': return config.trigger;
                case 'fromSource': return config.source;
                case 'fromUser': return config.username;
                case 'timeInterval': return config.interval && config.interval + ' s';
            }
        }
        if (node.type === 'action') {
            switch (node.actionType) {
                case 'sendMessage': case 'relay': return this.editor.chatMessageSummary(node);
                case 'addPrefix': return config.prefix;
                case 'addSuffix': return config.suffix;
                case 'modifyMessage': return config.newMessage;
                case 'showText': return config.text;
                case 'ttsSpeak': return config.useMessageText || config.chatVoiceRules ? '' : config.text;
                case 'delay': return config.delayMs == null ? '' : config.delayMs + ' ms';
                case 'obsChangeScene': return config.sceneName;
            }
        }
        return '';
    }

    drawMap(parent, flow, missing) {
        const visible = { nodes: flow.nodes, connections: flow.connections.filter(wire => !missing.has(wire)) };
        const sheet = document.createElement('div');
        // An empty map is hidden, so measure its available width after adding the sheet.
        parent.appendChild(sheet);
        const { graph, width, height, size } = this.layout(visible, parent.clientWidth || 480);
        sheet.style.width = width + 'px';
        sheet.style.height = height + 'px';
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('width', width);
        svg.setAttribute('height', height);
        sheet.appendChild(svg);
        for (const { node, x, y, next } of graph.values()) {
            const chip = document.createElement('span');
            chip.className = this.known(node) ? node.type : 'unknown';
            chip.style.left = (x + 6) + 'px';
            chip.style.top = (y - 4) + 'px';
            chip.style.width = size + 'px';
            // Use the actual type, even if a label hides it.
            const title = this.editor.getNodeTitle({ ...node, label: '' }, true);
            const detail = this.previewValue(node);
            const label = document.createElement('b');
            label.textContent = title;
            chip.appendChild(label);
            chip.title = title + (node.label ? ' (' + node.label + ')' : '');
            if (typeof detail === 'string' && detail.trim()) {
                const value = document.createElement('small');
                value.textContent = detail;
                chip.title += '\n' + detail;
                chip.appendChild(value);
            }
            sheet.appendChild(chip);
            const memory = graph.get(node.config?.targetNodeId);
            if (memory?.node.stateType === 'USER_MEMORY' && this.editor.isUserMemoryReferenceNode(node)) {
                const line = document.createElementNS(svg.namespaceURI, 'path');
                line.setAttribute('stroke-dasharray', '4 4');
                line.setAttribute('d', 'M' + (x + size / 2) + ' ' + (y + 18) + ' L' + (memory.x + size / 2) + ' ' + (memory.y + 18));
                svg.appendChild(line);
            }
            for (const target of next) {
                const line = document.createElementNS(svg.namespaceURI, 'path');
                const start = x + 6 + size / 2, end = target.x + 6 + size / 2;
                line.setAttribute('d', 'M' + start + ' ' + (y + 40) + ' C' + start + ' ' + (y + 51) +
                    ' ' + end + ' ' + (target.y - 15) + ' ' + end + ' ' + (target.y - 4));
                svg.appendChild(line);
            }
        }
    }

    dialog(title, text, readOnly = false) {
        const dialog = document.createElement('dialog');
        dialog.className = 'flow-transfer';
        dialog.setAttribute('aria-label', title);
        dialog.innerHTML = '<header><h3></h3></header><textarea spellcheck="false" autofocus></textarea>' +
            '<div class="flow-summary" aria-live="polite"></div><div class="flow-map"></div><footer></footer>';
        dialog.querySelector('h3').textContent = title;
        const input = dialog.querySelector('textarea');
        input.setAttribute('aria-label', title);
        input.readOnly = readOnly;
        input.value = text;
        const summary = dialog.querySelector('.flow-summary');
        const footer = dialog.querySelector('footer');
        this.button(footer, readOnly ? 'Close' : 'Cancel', () => dialog.close()).className = 'btn';
        dialog.onclose = () => dialog.remove();
        document.body.appendChild(dialog);
        dialog.showModal();
        input.focus();
        if (readOnly) {
            input.select();
            input.scrollTop = 0;
        }
        return { dialog, input, summary, footer };
    }

    async copy(text, message) {
        try {
            await navigator.clipboard.writeText(text);
            const hint = document.querySelector('dialog.flow-transfer[open] footer small');
            if (hint) hint.textContent = message;
            else this.editor.showNotification(message, 'success');
        } catch (_) {
            this.dialog('Select and copy', text, true);
        }
    }

    guide() {
        return JSON.stringify(this.format.guide());
    }

    async parse(text) {
        let data = await this.format.parse(text);
        if (data && Array.isArray(data.flows)) {
            if (data.flows.length !== 1) throw new Error('Use Import to restore a file with multiple flows.');
            data = data.flows[0];
        }
        return this.prepare(data);
    }

    paste(text = '') {
        const { dialog, input, summary, footer } = this.dialog('Paste', text);
        const map = dialog.querySelector('.flow-map');
        input.placeholder = 'Paste JSON, a share code or a command such as\nmessageEndsWith("?") -> addPrefix("[Q] ")';
        this.button(dialog.querySelector('header'), 'Copy format guide', () => this.copy(this.guide(), 'Format guide copied.'));
        const hint = document.createElement('small');
        footer.prepend(hint);
        let incoming;
        const insert = this.button(footer, 'Insert nodes', () => {
            if (incoming && this.openDraft(incoming, true)) dialog.close();
        });
        insert.className = 'btn';
        const open = this.button(footer, 'Open draft', () => {
            if (incoming && this.openDraft(incoming, false)) dialog.close();
        });
        open.className = 'btn btn-primary';
        const report = message => {
            const issue = document.createElement('div');
            issue.className = 'flow-warning';
            issue.textContent = message;
            summary.appendChild(issue);
            this.button(summary, 'Copy details', () => this.copy(message, 'Details copied.'));
        };
        let revision = 0;
        input.oninput = async () => {
            const current = ++revision;
            incoming = null;
            summary.textContent = map.textContent = hint.textContent = '';
            open.disabled = true;
            insert.hidden = true;
            dialog.classList.remove('has-preview');
            if (!input.value.trim()) return;
            try {
                const flow = await this.parse(input.value);
                if (current !== revision || !dialog.open) return;
                const { issues, notes, missing, effects } = this.inspect(flow);
                const heading = document.createElement('strong');
                heading.textContent = flow.name;
                const counts = document.createElement('small');
                const nodes = flow.nodes.length, links = flow.connections.length - missing.size;
                counts.textContent = nodes + (nodes === 1 ? ' node' : ' nodes') + ' · ' + links + (links === 1 ? ' connection' : ' connections');
                summary.append(heading, counts);
                if (issues.length || notes.length) report([...issues, ...notes].join('\n'));
                else if (!links) {
                    const tip = document.createElement('div');
                    tip.textContent = nodes === 1 ? 'Connect this node in the editor.' : 'Connect these nodes in the editor.';
                    summary.appendChild(tip);
                }
                if (effects.length) {
                    const warning = document.createElement('div');
                    warning.className = 'flow-warning';
                    warning.textContent = 'Testing can ' + effects.join(' and ') + '.';
                    summary.appendChild(warning);
                }
                dialog.classList.add('has-preview');
                this.drawMap(map, flow, missing);
                incoming = flow;
                open.disabled = false;
                insert.hidden = !this.editor.currentFlow.nodes.length || !!issues.length;
                hint.textContent = insert.hidden ? 'Opens with Active off.' : 'No changes until saved.';
            } catch (error) {
                if (current === revision && dialog.open) report(error.message);
            }
        };
        input.oninput();
    }

    openDraft(flow, insert) {
        const editor = this.editor;
        if (!insert && editor.unsavedChanges && !confirm('Discard unsaved changes and open a new draft?')) return false;
        const copy = this.system.cloneFlowWithFreshNodeIds(flow);
        delete copy.selection;
        if (!insert) {
            const names = new Set(this.system.flows.map(item => item.name));
            let suffix = 1;
            while (names.has(copy.name)) copy.name = flow.name + ' (' + suffix++ + ')';
            editor.currentFlow = copy;
            editor.originalFlowName = copy.name;
            document.getElementById('flow-name').value = copy.name;
            document.getElementById('flow-active').checked = false;
            document.querySelectorAll('.flow-item.selected-flow').forEach(el => el.classList.remove('selected-flow'));
            editor.toggleFlowHelpBanner(false);
            editor.selectNode(null);
            editor.markUnsavedChanges(true);
            editor.renderFlow();
        } else {
            const current = editor.currentFlow;
            let y = 48;
            current.nodes.forEach(node => {
                const el = this.canvas.querySelector('.node[data-id="' + CSS.escape(String(node.id)) + '"]');
                y = Math.max(y, (Number(node.y) || 0) + (el ? el.offsetHeight : 90) + 64);
            });
            const top = Math.min(...copy.nodes.map(n => n.y));
            copy.nodes.forEach(node => { node.y += y - top; });
            this.change('Nodes inserted.', () => {
                current.nodes = current.nodes.concat(copy.nodes);
                current.connections = current.connections.concat(copy.connections);
                current.reviewBeforeRun = true;
            });
        }
        this.reveal(copy.nodes);
        return true;
    }

    reveal(nodes) {
        if (!nodes.length) return;
        const scroller = this.canvas.parentNode;
        scroller.scrollLeft = Math.max(0, Math.min(...nodes.map(n => n.x)) - 48);
        scroller.scrollTop = Math.max(0, Math.min(...nodes.map(n => n.y)) - 48);
    }

    edited() {
        this.undo = null;
        const flow = this.editor.currentFlow;
        this.status.textContent = '';
        this.status.hidden = true;
        if (!flow || !flow.reviewBeforeRun) return;
        const { issues, missing } = this.inspect(flow);
        if (!issues.length) return;
        this.status.hidden = false;
        this.status.textContent = issues.join(' ');
        if (missing.size) this.button(this.status, 'Remove broken connections', () => {
            this.change('Broken connections removed.', () => {
                flow.connections = flow.connections.filter(wire => !missing.has(wire));
            });
        });
    }

    canRun(test = false) {
        const flow = this.editor.currentFlow;
        if (!flow.reviewBeforeRun) return true;
        const { issues, effects } = this.inspect(flow);
        if (issues.length) {
            alert(issues.join('\n') + '\nFix these items before testing or enabling this flow.');
            return false;
        }
        if (!effects.length) return true;
        return confirm((test ? 'Testing' : 'Saving this active flow') + ' can ' + effects.join(' and ') + '. Continue?');
    }

    change(message, mutate) {
        const editor = this.editor, flow = editor.currentFlow;
        const before = JSON.stringify(flow), dirty = editor.unsavedChanges;
        const scroller = this.canvas.parentNode;
        const left = scroller.scrollLeft, top = scroller.scrollTop;
        mutate();
        editor.selectNode(null);
        editor.markUnsavedChanges(true);
        editor.renderFlow();
        this.undo = () => {
            editor.currentFlow = JSON.parse(before);
            editor.selectNode(null);
            editor.markUnsavedChanges(dirty);
            editor.renderFlow();
            scroller.scrollLeft = left;
            scroller.scrollTop = top;
        };
        this.status.hidden = false;
        this.status.append(' ' + message);
        this.button(this.status, 'Undo', this.undo);
        this.canvas.focus({ preventScroll: true });
    }

    arrange() {
        const flow = this.editor.currentFlow;
        if (!flow.nodes.length) return;
        this.change('Nodes arranged.', () => this.layout(flow));
        this.reveal(flow.nodes);
    }

    selection() {
        return Array.from(this.canvas.querySelectorAll('.node.selected'), el => el.dataset.id);
    }

    toggleNode(id) {
        id = String(id);
        const selected = new Set(this.selection());
        if (selected.has(id)) selected.delete(id);
        else selected.add(id);
        this.editor.selectNode(selected.size === 1 ? selected.values().next().value : null);
        this.canvas.querySelectorAll('.node').forEach(el => el.classList.toggle('selected', selected.has(el.dataset.id)));
        if (selected.size > 1) {
            this.editor.container.classList.add('show-node-properties');
            const panel = document.getElementById('node-properties-content');
            panel.textContent = selected.size + ' nodes selected. ';
            this.button(panel, 'Copy nodes', () => this.copySelection());
        }
    }

    copySelection(clipboard) {
        const selected = new Set(this.selection());
        const flow = this.editor.currentFlow;
        const nodes = flow.nodes.filter(n => selected.has(String(n.id)));
        if (!nodes.length) return;
        const connections = flow.connections.filter(w => selected.has(String(w.from)) && selected.has(String(w.to)));
        const text = JSON.stringify({ selection: true, nodes, connections });
        if (clipboard) {
            clipboard.setData('text/plain', text);
            this.editor.showNotification('Nodes copied.');
        } else this.copy(text, 'Nodes copied.');
    }

    // Backups and local node copy stay lossless. Sharing and desktop inspection use a separate copy.
    shareData({ name, nodes, connections }, mask = '') {
        let removed = false;
        const text = JSON.stringify({ name, active: false, nodes, connections }, (key, value) => {
            if (value && (/password|secret|token|api[_-]?key|^auth|headers|localAsset|deviceId|printerName|^code$|customCondition|^body$|^url$/i.test(key)
                || (typeof value === 'string' && /(?:https?|file|wss?):\/\/|[a-z]:[\\/]|^\\\\|^\/(?:Users|home)\/|\bBearer\s/i.test(value)))) {
                removed = true;
                return !mask && key === 'headers' ? {} : mask;
            }
            return value;
        });
        return { text, removed };
    }

    share() {
        const flow = this.editor.currentFlow;
        if (!flow.nodes.length) return this.editor.showNotification('Add a node before sharing.', 'warning');
        const { text, removed } = this.shareData(flow);
        const { dialog, footer, summary } = this.dialog('Copy for sharing', text, true);
        summary.textContent = (removed ? 'Some fields were removed. ' : '') + 'Check the remaining text before sharing.';
        if (typeof CompressionStream !== 'undefined') {
            const code = this.button(footer, 'Copy share code', async () => {
                code.disabled = true;
                try {
                    const encoded = await this.format.encode(text);
                    if (!dialog.open) return;
                    dialog.close();
                    await this.copy(encoded, 'Share code copied.');
                } catch (error) {
                    summary.textContent = error instanceof RangeError ? error.message : 'Could not create a share code. Copy JSON instead.';
                }
            });
            code.className = 'btn';
            code.title = 'Copy this same flow as a single line to paste into Event Flow';
        }
        this.button(footer, 'Copy JSON', async () => {
            dialog.close();
            await this.copy(text, 'Flow copied.');
        }).className = 'btn btn-primary';
    }

    async importFiles(files) {
        const editor = this.editor;
        const saved = [], problems = [];
        for (const file of files) {
            try {
                const data = this.read(await file.text());
                const rows = data && Array.isArray(data.flows) ? data.flows : [data];
                if (!rows.length) throw new Error('No flows found.');
                for (const [index, row] of rows.entries()) {
                    const label = file.name + (rows.length > 1 ? ' (' + (index + 1) + ')' : '');
                    try {
                        const flow = this.prepare(row, true);
                        const result = await editor.importSingleFlow(flow, true);
                        if (!result) throw new Error('Could not save this flow.');
                        saved.push(result);
                        const { issues } = this.inspect(result, !result.reviewBeforeRun);
                        if (issues.length) problems.push(label + ' imported inactive. ' + issues.join(' '));
                    } catch (error) {
                        problems.push(label + ' - ' + error.message);
                    }
                }
            } catch (error) {
                problems.push(file.name + ' - ' + error.message);
            }
        }
        if (saved.length) {
            document.getElementById('flow-search').value = '';
            await editor.loadFlowList();
            editor.notifyParentToReloadFlows();
            if (saved.length === 1 && !editor.unsavedChanges) {
                await editor.loadFlow(saved[0].id);
                document.querySelector('#flow-list .selected-flow')?.scrollIntoView({ block: 'nearest' });
                this.reveal(saved[0].nodes);
            }
        }
        const message = saved.length === 1 ? 'Imported "' + saved[0].name + '".' : 'Imported ' + saved.length + ' flows.';
        if (problems.length) alert((saved.length ? message + '\n' : '') + problems.join('\n'));
        else if (saved.length) editor.showNotification(message, 'success');
    }
}
