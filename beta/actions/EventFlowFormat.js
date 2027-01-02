// The clipboard guide, command parser and desktop tools use the same palette and node defaults.
class EventFlowFormat {
    constructor(transfer) {
        this.transfer = transfer;
    }

    catalog() {
        if (this.definitions) return this.definitions;
        const { editor, types } = this.transfer;
        // Optional controls that do not have a value until the user sets them.
        const media = { sourceType: '', localAssetId: '', localAssetName: '', uploadedMediaName: '' };
        const extra = {
            musicTrackChanged: { source: '' }, musicPlaybackChanged: { source: '', status: '' },
            removeText: { count: 1, untilText: '', prefix: '' },
            reflectionFilter: { policy: '', sourceMode: '', sourceTypes: [], windowMs: 10000 },
            showAiEventOverlay: { variation: '' }, commerceControl: { data: {} },
            webhook: { headers: {}, timeout: 8000 },
            playTenorGiphy: { ...media, localMediaType: '' },
            playAudioClip: { ...media, audioEntrance: false, targetNodeId: '', audioChoices: [] },
            spotifyQueue: { query: '', useMessageText: false },
            spotifyNowPlaying: { format: '', sendToDock: true },
            spotifyShuffle: { state: 'toggle' }, spotifyRepeat: { mode: 'off' },
            ttsSpeak: { text: '', voice: '', force: false, useMessageText: false,
                chatVoiceRules: [], useChatVoiceRules: true, requireChatVoiceRole: false },
            ttsToggle: { enabled: 'toggle' }
        };
        const toggle = ['toggle', true, false, 'true', 'false'];
        const comparison = ['gt', 'lt', 'eq'];
        const music = ['', 'spotify', 'wnp', 'file'];
        const gate = ['ALLOW', 'BLOCK'];
        const choices = {
            messageLength: { comparison }, wordCount: { comparison },
            compareProperty: { operator: [...comparison, 'gte', 'lte', 'ne'] },
            userRole: { role: ['mod', 'vip', 'admin', 'subscriber', 'member', 'follower', 'tiktokTeamMember'] },
            musicTrackChanged: { source: music }, musicPlaybackChanged: { source: music, status: ['', 'playing', 'paused', 'stopped'] },
            restream: { event: Object.keys(editor.restreamEvents) },
            webhook: { method: ['POST', 'GET', 'PUT', 'DELETE', 'PATCH'] },
            giveawayControl: { command: ['entergiveaway', 'buygiveawaytickets', 'grantgiveawaytickets', 'closegiveaway',
                'drawgiveaway', 'cancelgiveaway', 'getgiveawaystate'], side: ['', 'heads', 'tails'] },
            commerceControl: { command: ['show', 'next', 'hide', 'resume', 'boardSave', 'boardSpot', 'boardVisibility',
                'saleAdd', 'saleRemove', 'salesClear', 'salesSettings', 'breakHighlight', 'breakStage', 'breakSettings'] },
            removeText: { removeType: ['removeFirst', 'removeCommand', 'removeUntil', 'removePrefix', 'trimWhitespace'] },
            pinMessage: { mode: ['pin', 'unpin', 'nextPinned'] },
            sendMessage: { sanitizeMode: ['safe', 'preserveUrls', 'raw'] },
            reflectionFilter: { policy: ['block-all', 'allow-first', 'allow-all'], sourceMode: ['none', 'allow', 'block'] },
            playTenorGiphy: { mediaType: ['iframe', 'image', 'video'], sourceType: ['url', 'local'] },
            playAudioClip: { audioPlayback: ['overlap', 'queue', 'interrupt'], sourceType: ['url', 'local'] },
            showText: { animation: ['none', 'fadeIn', 'slideInLeft', 'slideInRight', 'slideInTop', 'slideInBottom', 'bounce', 'pulse', 'shake'],
                textAlign: ['left', 'center', 'right'] },
            clearLayer: { layer: ['all', 'avatar', 'media', 'text'] },
            obsToggleSource: { visible: toggle }, obsSetSourceFilter: { enabled: toggle }, obsMuteSource: { muted: toggle },
            obsMediaControl: { operation: ['play', 'pause', 'restart', 'stop', 'next', 'previous'] },
            obsReplayBufferControl: { operation: ['start', 'stop', 'toggle'] },
            spotifyShuffle: { state: toggle }, spotifyRepeat: { mode: ['off', 'track', 'context'] },
            ttsToggle: { enabled: toggle }, GATE: { defaultState: gate }, setGateState: { state: gate },
            THROTTLE: { dropStrategy: ['DROP_NEWEST', 'DROP_OLDEST'] },
            COUNTER: { mode: ['INCREMENT', 'DECREMENT', 'MATCH'] },
            USER_MEMORY: { persistence: ['session', 'persistent'] }
        };
        // Only unambiguous positional arguments. Every command can take a single config object.
        const args = {
            messageContains: ['text'], messageEquals: ['text'], messageStartsWith: ['text'], messageEndsWith: ['text'],
            messageRegex: ['pattern', 'flags'], messageLength: ['comparison', 'length'], wordCount: ['comparison', 'count'],
            fromSource: ['source'], fromChannelName: ['channelName'], fromUser: ['username'], userRole: ['role'],
            userInGroup: ['group'], apiTrigger: ['trigger'], channelPointRedemption: ['rewardName'],
            randomChance: ['probability'], timeInterval: ['interval'], timeOfDay: ['times'], voicePhrase: ['phrase'],
            compareProperty: ['property', 'operator', 'value'], eventDonation: ['minAmount'], eventRaid: ['minViewers'],
            eventCheer: ['minBits'], eventOther: ['eventType'], eventType: ['eventType'],
            sendMessage: ['template', 'destination'], relay: ['destination', 'template'], modifyMessage: ['newMessage'],
            addPrefix: ['prefix'], addSuffix: ['suffix'], setProperty: ['property', 'value'], findReplace: ['find', 'replace'],
            delay: ['delayMs'], showText: ['text', 'duration'], ttsSpeak: ['text', 'voice'], ttsVolume: ['volume'],
            playAudioClip: ['audioUrl', 'volume'], printThermal: ['text'], addPoints: ['amount'], spendPoints: ['amount'],
            spotifyQueue: ['query'], spotifyVolume: ['volume'], obsChangeScene: ['sceneName'], obsSetText: ['sourceName', 'text'],
            RANDOM: ['probability'], THROTTLE: ['messagesPerSecond', 'burstSize']
        };
        const required = {
            messageContains: ['text'], messageEquals: ['text'], messageStartsWith: ['text'], messageEndsWith: ['text'],
            messageRegex: ['pattern'], sendMessage: ['template'], relay: ['destination'], webhook: ['url'],
            fromUser: ['username'], userInGroup: ['group'], apiTrigger: ['trigger'], findReplace: ['find', 'replace'],
            addPrefix: ['prefix'], addSuffix: ['suffix'], modifyMessage: ['newMessage'], showText: ['text']
        };
        const describe = value => {
            if (Array.isArray(value)) return { type: 'array', items: { type: 'string' } };
            if (typeof value === 'object') {
                const properties = Object.fromEntries(Object.entries(value).map(([k, v]) => [k, describe(v)]));
                return { type: 'object', properties };
            }
            return { type: typeof value };
        };
        const catalog = {};
        for (const [type, options] of Object.entries(types)) {
            catalog[type] = {};
            for (const { id, name } of options) {
                const node = editor.buildNode(type, id, 0, 0);
                const defaults = node.config;
                if (id === 'webhook') defaults.url = '';
                if (id === 'customJs') defaults.code = '';
                const fields = describe({ ...defaults, ...extra[id] }).properties;
                for (const [key, value] of Object.entries(defaults)) fields[key].default = value;
                for (const [key, values] of Object.entries(choices[id] || {})) {
                    fields[key].enum = values;
                    if (values === toggle) fields[key].type = ['string', 'boolean'];
                }
                if (fields.probability) Object.assign(fields.probability, { minimum: 0, maximum: id === 'RANDOM' ? 100 : 1 });
                if (fields.volume) Object.assign(fields.volume, { minimum: 0, maximum: id === 'playAudioClip' ? 1 : 100 });
                if (fields.delayMs) fields.delayMs.minimum = 0;
                if (fields.interval) Object.assign(fields.interval, { minimum: 1, description: 'Seconds' });
                if (fields.times) fields.times.description = 'Local times in HH:MM';
                if (fields.chatVoiceRules) {
                    fields.chatVoiceRules.items = describe({ role: '', group: '', account: '', voice: '' });
                    fields.chatVoiceRules.items.properties.role.enum = ['person', 'vip', 'member', 'follower', 'group'];
                }
                if (fields.headers) fields.headers = { type: 'object', additionalProperties: { type: 'string' } };
                if (fields.lastActivityFilter) {
                    fields.lastActivityFilter.properties.mode.enum = ['within', 'older'];
                    fields.lastActivityFilter.properties.unit.enum = ['minutes', 'hours', 'days'];
                }
                if (id === 'giveawayControl') Object.assign(fields.count, { minimum: 1, maximum: 10000 });
                if (id === 'voicePhrase') Object.assign(fields.cooldown, { minimum: 1, maximum: 300 });
                if (id === 'addPrefix' || id === 'addSuffix') {
                    fields[id === 'addPrefix' ? 'prefix' : 'suffix'].description = 'Variables: {username}, {chatname}, {source}';
                }
                if (id === 'sendMessage') fields.destination.description = 'reply, all, all-except-source or a platform ID';
                if (fields.sourceTypes) fields.sourceTypes.type = ['string', 'array'];
                if (id === 'commerceControl') fields.data = { type: ['string', 'object'] };
                if (id === 'setProperty' || id === 'compareProperty') fields.value.type = ['string', 'number', 'boolean'];
                if (id.startsWith('midi')) {
                    for (const key of ['controller', 'note']) if (fields[key]) fields[key].type = ['string', 'number'];
                }
                if (fields.targetNodeId) {
                    fields.targetNodeId.description = id === 'resetStateNode' ? 'State node ID' :
                        id === 'setGateState' ? 'GATE node ID' : id.endsWith('Counter') ? 'COUNTER node ID' :
                        id === 'playAudioClip' ? 'USER_MEMORY node ID when audioEntrance is true' : 'USER_MEMORY node ID';
                }
                const needsTarget = fields.targetNodeId && id !== 'playAudioClip';
                catalog[type][id] = {
                    name, ...(id === 'customJs' ? { available: !!this.transfer.system.customJsEvalSupported } : {}),
                    args: id === 'customJs' || id === 'USER_MEMORY' ? null : args[id] || [],
                    config: { type: 'object', additionalProperties: false, properties: fields, required: needsTarget ? ['targetNodeId'] : required[id] || [] }
                };
            }
        }
        this.definitions = catalog;
        return catalog;
    }

    guide(kind) {
        const catalog = this.catalog();
        const groups = Object.keys(catalog);
        const id = { type: 'string', minLength: 1 };
        return {
            format: 'Social Stream Ninja Event Flow', version: 1,
            flow: { type: 'object', required: ['nodes'], properties: {
                name: { type: 'string' },
                nodes: { type: 'array', minItems: 1, items: { oneOf: groups.map(group => ({
                    type: 'object', required: ['id', 'type', group + 'Type', 'config'],
                    properties: { id, type: { const: group }, [group + 'Type']: { enum: Object.keys(catalog[group]) },
                        config: { type: 'object' }, label: { type: 'string' }, x: { type: 'number' }, y: { type: 'number' } }
                })) } },
                connections: { type: 'array', items: { type: 'object', required: ['from', 'to'], properties: { from: id, to: id } } }
            } },
            instructions: [
                'Return a JSON flow with name, nodes and connections. Omit coordinates for automatic layout.',
                'Give each node a unique string id, type, matching triggerType/actionType/logicType/stateType and config.',
                'Look up each config schema in types[group][subtype]. Use only listed settings. Ask for missing requirements. Leave private URLs, credentials and custom code blank for local editing.',
                'Connect nodes using from and to IDs. Triggers have no inputs. Use AND or OR for multiple triggers.',
                'USER_MEMORY is referenced via config.targetNodeId, never wired. Keep state targets in the same flow.',
                'For a chain, use subtype(JSON arguments) -> subtype(...). Use the listed args in order or one config object. Null args means JSON only. No inline scripts.'
            ],
            templateVariables: ['{chatname}', '{username}', '{message}', '{source}', '{type}', '{donation}', '{donoValue}', '{event}', '{userid}', '{subtitle}', '{displayname}', '{chatmessage}', '{chatimg}', '{contentimg}', '{membership}', '{rewardTitle}', '{hasDonation}', '{donationAmount}'],
            example: { name: 'Tag questions', nodes: [
                { id: 'a', type: 'trigger', triggerType: 'messageEndsWith', config: { text: '?' } },
                { id: 'b', type: 'action', actionType: 'addPrefix', config: { prefix: '[Q] ' } }
            ], connections: [{ from: 'a', to: 'b' }] },
            command: 'messageEquals("!hello") -> sendMessage("Hello {chatname}!")',
            types: kind ? { [kind]: catalog[kind] } : catalog
        };
    }

    validate(value, field, path) {
        const type = Array.isArray(value) ? 'array' : typeof value;
        const allowed = [].concat(field.type);
        if (value == null || !allowed.includes(type) || (type === 'number' && !Number.isFinite(value))) {
            throw new Error(path + ' must be ' + (/^[aeiou]/.test(allowed[0]) ? 'an ' : 'a ') + allowed.join(' or ') + '.');
        }
        if (field.enum && !field.enum.includes(value)) throw new Error(path + ' must be one of ' + field.enum.join(', ') + '.');
        if (value < field.minimum) throw new Error(path + ' must be at least ' + field.minimum + '.');
        if (value > field.maximum) throw new Error(path + ' must be at most ' + field.maximum + '.');
        if (type === 'object' && field.additionalProperties) {
            for (const item of Object.values(value)) this.validate(item, field.additionalProperties, path);
        }
        if (type === 'array') value.forEach((item, i) => this.validate(item, field.items, path + '[' + i + ']'));
        if (type === 'object' && field.properties) {
            for (const [key, item] of Object.entries(value)) {
                if (!Object.prototype.hasOwnProperty.call(field.properties, key)) throw new Error('Unknown setting "' + key + '" for ' + path + '.');
                this.validate(item, field.properties[key], path + '.' + key);
            }
            for (const key of field.required || []) {
                if (!Object.prototype.hasOwnProperty.call(value, key) || (value[key] === '' && key !== 'replace')) throw new Error(path + ' needs "' + key + '".');
            }
        }
    }

    // Read the argument list as JSON. Parentheses and arrows inside a quoted string are ordinary text.
    commands(source) {
        const catalog = this.catalog();
        const nodes = [], connections = [], names = [];
        let cursor = 0;
        while (cursor < source.length) {
            const match = /^(\w+)\s*\(/.exec(source.slice(cursor));
            if (!match) throw new Error('Expected a node name and parentheses at character ' + (cursor + 1) + '.');
            const id = match[1];
            const type = Object.keys(catalog).find(group => Object.prototype.hasOwnProperty.call(catalog[group], id));
            if (!type) throw new Error('Unknown node "' + id + '". See Copy format guide for available names.');
            const spec = catalog[type][id];
            if (spec.args === null) throw new Error('Use JSON for "' + id + '".');
            if (nodes.length && type === 'trigger') throw new Error('Triggers cannot receive connections. Use JSON for multiple triggers.');
            cursor += match[0].length;
            const start = cursor;
            let quoted = false;
            for (; cursor < source.length; cursor++) {
                const c = source[cursor];
                if (quoted && c === '\\') cursor++;
                else if (c === '"') quoted = !quoted;
                else if (!quoted && c === ')') break;
            }
            if (cursor >= source.length) throw new Error('Check the quotes and closing parenthesis for ' + id + '.');
            let values;
            try {
                values = JSON.parse('[' + source.slice(start, cursor) + ']');
            } catch (_) {
                throw new Error('Use JSON values in ' + id + '(). Put text in double quotes.');
            }
            let config = values[0];
            if (values.length !== 1 || !config || typeof config !== 'object' || Array.isArray(config)) {
                if (values.length > spec.args.length) throw new Error('Use ' + id + '(' + spec.args.join(', ') + ') or a config object.');
                config = Object.fromEntries(values.map((v, i) => [spec.args[i], v]));
            }
            if (config.customCondition) throw new Error('Commands cannot include custom code.');
            this.validate(config, spec.config, id);
            const node = this.transfer.editor.buildNode(type, id, 0, 0);
            node.id = String(nodes.length + 1);
            node.config = { ...node.config, ...config };
            if (nodes.length) connections.push({ from: nodes[nodes.length - 1].id, to: node.id });
            names.push(spec.name.replace(/^[^a-z0-9]+/i, ''));
            nodes.push(node);
            const rest = source.slice(++cursor);
            if (!rest.trim()) break;
            const arrow = /^\s*(?:->|\u2192)\s*/.exec(rest);
            if (!arrow || arrow[0].length === rest.length) throw new Error('Connect nodes with -> followed by a node name and parentheses.');
            cursor += arrow[0].length;
        }
        return { name: names.length === 1 ? names[0] : names[0] + ' / ' + names[names.length - 1], nodes, connections };
    }

    async parse(text) {
        const source = text.trim().replace(/^\x60{3}(?:json|ssn)?\s*([\s\S]*?)\s*\x60{3}$/i, '$1');
        if (/^SSN\d+\./.test(source)) return this.decode(source);
        if (/^\w+\s*\(/.test(source)) return this.commands(source);
        return this.transfer.read(source);
    }

    // Self-contained, versioned URL-safe codes. Bound decompressed output before parsing it.
    async transform(bytes, stream) {
        const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader();
        const chunks = [];
        let length = 0;
        for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            length += value.length;
            if (length > 1048576) {
                await reader.cancel();
                throw new RangeError('This flow is too large for a share code. Use JSON instead.');
            }
            chunks.push(value);
        }
        return new Uint8Array(await new Blob(chunks).arrayBuffer());
    }

    async encode(text) {
        const bytes = new TextEncoder().encode(text);
        if (bytes.length > 1048576) throw new RangeError('This flow is too large for a share code. Use JSON instead.');
        const compressed = await this.transform(bytes, new CompressionStream('deflate'));
        let binary = '';
        for (let i = 0; i < compressed.length; i += 8192) binary += String.fromCharCode(...compressed.subarray(i, i + 8192));
        return 'SSN1.' + btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }

    async decode(source) {
        if (!source.startsWith('SSN1.')) throw new Error('This share code needs a newer version of the editor.');
        if (typeof DecompressionStream === 'undefined') throw new Error('Share codes are unavailable here. Paste JSON instead.');
        try {
            if (source.length > 1398110 || !/^SSN1\.[\w-]+$/.test(source)) throw new Error();
            const binary = atob(source.slice(5).replace(/-/g, '+').replace(/_/g, '/'));
            const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
            const data = await this.transform(bytes, new DecompressionStream('deflate'));
            return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(data));
        } catch (error) {
            if (error instanceof RangeError) throw error;
            throw new Error('Could not read this share code. Copy the entire code, including SSN1.');
        }
    }
}
