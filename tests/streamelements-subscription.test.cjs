const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../sources/streamelements.js'), 'utf8');

function receiveSubscriptions(transport, details) {
	const output = [];
	let receive;
	const window = { ninjafy: { onWebSocketMessage(callback) { receive = callback; } } };
	const runtime = { id: 'fixture-extension', sendMessage(_id, { message }) { output.push(message); } };
	vm.runInNewContext(source, { window, URL, URLSearchParams, location: { search: '' }, chrome: { runtime } });
	for (const [i, data] of details.entries()) {
		const record = { provider: 'twitch', type: 'subscription', _id: 'subscription-' + i, data };
		if (transport === 'legacy') {
			receive({ url: 'wss://streamelements.com/socket.io/', type: 'message', data: '42' + JSON.stringify(['event', record]) });
		} else {
			receive({ url: 'wss://astro.streamelements.com/', type: 'message', data: JSON.stringify({
				type: 'message', topic: 'channel.activities', data: record
			}) });
		}
	}
	return output.slice(1); // Skip the interceptor initialization notification.
}

for (const transport of ['legacy', 'astro']) {
	test(`${transport} subscription alerts use one duration for speech and display`, () => {
		const actual = receiveSubscriptions(transport, [
			{ username: 'Fixture', months: 6 },
			{ username: 'Fixture', amount: 4, months: 6 },
			{ username: 'Fixture', amount: '1' },
			{ username: 'Fixture' },
			{ username: 'Fixture', months: 3, message: 'Happy to resubscribe!' },
			{ username: 'Fixture', months: 3, gifted: true, sender: 'GiftBuyer' }
		]);
		assert.deepEqual(actual.map(({ event, subtitle, chatmessage }) => [event, subtitle, chatmessage]), [
			['new-subscriber', '6 months', 'Subscribed for 6 months!'],
			['new-subscriber', '4 months', 'Subscribed for 4 months!'],
			['new-subscriber', '1 month', 'Subscribed for 1 month!'],
			['new-subscriber', '1 month', 'Subscribed for 1 month!'],
			['new-subscriber', '3 months', 'Happy to resubscribe!'],
			['giftredemption', '3 months', 'Gift subscription from GiftBuyer!']
		]);
	});
}
