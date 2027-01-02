// The existing quick picker still loads a saved copy. Browse and Build preview unsaved drafts.
class EventFlowTemplates {
    constructor(transfer) {
        this.transfer = transfer;
        this.catalog = transfer.format.catalog();
    }

    open() {
        const { dialog, input, summary, footer } = this.transfer.dialog('Templates', '');
        const header = dialog.querySelector('header');
        const title = header.querySelector('h3');
        const content = document.createElement('div');
        content.className = 'flow-library';
        input.replaceWith(content);
        const map = dialog.querySelector('.flow-map');
        const accept = this.transfer.button(footer, 'Open draft', () => {
            if (this.flow && this.transfer.openDraft(this.flow, false)) dialog.close();
        });
        accept.className = 'btn btn-primary';
        this.preview = makeFlow => {
            this.flow = null;
            accept.disabled = true;
            summary.textContent = map.textContent = '';
            try {
                const flow = this.transfer.prepare(makeFlow());
                const review = this.transfer.inspect(flow);
                this.transfer.drawMap(map, flow, review.missing);
                summary.textContent = [flow.description, ...review.issues].filter(Boolean).join(' ');
                this.flow = flow;
                accept.disabled = false;
            } catch (error) {
                summary.textContent = error.message;
            }
        };
        const search = document.createElement('input');
        search.type = 'search';
        search.placeholder = 'Search templates and nodes';
        search.setAttribute('aria-label', search.placeholder);
        const results = document.createElement('div');
        results.className = 'flow-library-results';
        const back = this.transfer.button(header, 'All templates', () => browse());
        const build = this.transfer.button(header, 'Build a flow', () => {
            detail('Build a flow');
            this.build(content);
        });
        const detail = name => {
            title.textContent = name;
            back.hidden = accept.hidden = false;
            build.hidden = true;
            content.textContent = '';
        };
        const browse = () => {
            title.textContent = 'Templates';
            back.hidden = accept.hidden = true;
            build.hidden = false;
            summary.textContent = map.textContent = '';
            content.textContent = '';
            content.append(search, results);
            search.focus();
        };
        const options = Array.from(document.getElementById('template-select').options);
        const entries = Object.entries(FLOW_TEMPLATES).map(([id, flow]) => {
            const option = options.find(item => item.value === id);
            const terms = [flow.name, flow.description, option?.label, option?.parentNode.label];
            for (const node of flow.nodes) {
                const kind = node[node.type + 'Type'];
                terms.push(kind, this.catalog[node.type][kind]?.name, node.config?.text);
            }
            return { flow, terms: terms.join(' ').toLowerCase() };
        });
        search.oninput = () => {
            const words = search.value.trim().toLowerCase().split(/\s+/);
            results.textContent = '';
            for (const { flow, terms } of entries) {
                if (!words.every(word => terms.includes(word))) continue;
                const button = this.transfer.button(results, flow.name, () => {
                    detail(flow.name);
                    this.preview(() => flow);
                    back.focus();
                });
                button.title = flow.description || flow.name;
            }
            if (!results.childElementCount) results.textContent = 'No matching templates.';
        };
        search.oninput();
        browse();
    }

    build(content) {
        const fields = document.createElement('div');
        fields.className = 'flow-builder';
        content.appendChild(fields);
        const choice = (label, options) => {
            const row = document.createElement('label');
            const select = document.createElement('select');
            for (const [value, text] of Object.entries(options)) select.add(new Option(text, value));
            row.append(label, select);
            fields.appendChild(row);
            return select;
        };
        const question = (label, options) => {
            const select = choice(label, Object.fromEntries(Object.entries(options).map(([id, [name]]) => [id, name])));
            const row = document.createElement('label');
            const prompt = document.createTextNode('');
            const input = document.createElement('input');
            row.append(prompt, input);
            fields.appendChild(row);
            const values = new Map();
            const update = () => {
                const [, field, initial] = options[select.value];
                row.hidden = !field;
                prompt.textContent = field || '';
                input.value = values.get(select.value) ?? initial ?? '';
            };
            select.onchange = update;
            input.oninput = () => values.set(select.value, input.value);
            update();
            const command = () => select.value + '(' + (row.hidden ? '' : JSON.stringify(input.value)) + ')';
            return { select, command, update };
        };
        const when = question('When', {
            messageEquals: ['Message equals', 'Message', '!hello'],
            messageContains: ['Message contains', 'Text to find', 'hello'],
            messageStartsWith: ['Message starts with', 'Beginning', '!question '],
            messageEndsWith: ['Message ends with', 'Ending', '?'],
            containsLink: ['Message contains a link'], anyMessage: ['Any message'],
            hasDonation: ['Someone donates'], eventNewFollower: ['Someone follows'],
            apiTrigger: ['Stream Deck / API', 'Trigger name', 'welcome']
        });
        const role = choice('Who', { '': 'Anyone', mod: 'Moderators', vip: 'VIPs', member: 'Members', subscriber: 'Subscribers' });
        const then = question('Then', {
            addPrefix: ['Add a prefix', 'Prefix', '[Hello] '],
            addSuffix: ['Add a suffix', 'Suffix', ' [Seen]'],
            sendMessage: ['Reply in chat', 'Reply', 'Hello {chatname}!'],
            showText: ['Show text', 'Text', 'Welcome {chatname}!'],
            ttsSpeak: ['Speak text', 'Text to speak', '{chatname} says {message}'],
            featureMessage: ['Feature message'], blockMessage: ['Block message'], playAudioClip: ['Play a chime']
        });
        const refresh = () => {
            const eventOnly = ['apiTrigger', 'eventNewFollower'].includes(when.select.value);
            role.parentNode.hidden = eventOnly;
            for (const option of then.select.options) {
                option.disabled = eventOnly && !['showText', 'ttsSpeak', 'playAudioClip'].includes(option.value);
            }
            if (then.select.selectedOptions[0]?.disabled) {
                then.select.value = 'playAudioClip';
                then.update();
            }
            this.preview(() => {
                const flow = this.transfer.format.commands(when.command() + ' -> ' + then.command());
                if (!eventOnly && role.value) {
                    flow.nodes.push({ id: 'role', type: 'trigger', triggerType: 'userRole', config: { role: role.value } },
                        { id: 'both', type: 'logic', logicType: 'AND', config: {} });
                    flow.connections = [{ from: flow.nodes[0].id, to: 'both' }, { from: 'role', to: 'both' },
                        { from: 'both', to: flow.nodes[1].id }];
                }
                return flow;
            });
        };
        fields.onchange = refresh;
        fields.oninput = event => { if (event.target.tagName === 'INPUT') refresh(); };
        refresh();
        fields.querySelector('select').focus();
    }
}
