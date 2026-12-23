/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	'use strict';
	if (!window.SSO) return;
	SSO.register({
		id: 'seasonalvisitor', name: 'Seasonal corner visitors', category: 'corners',
		description: 'A visitor appears in one lower corner, finishes a little task and slips away.',
		size: [1920, 1080], libs: ['games/seasonal-visitors.js?v=cd782500e8'],
		sizeFor: function (c, thumb) { return SSO.kit.stageSize(c, thumb); },
		fields: [
			{ key: 'visitor', label: 'Visitor', type: 'select', group: 'Decoration', default: 'mouse', options: [['mouse', 'Christmas mouse'], ['turkey', 'Cranberry turkey']] },
			{ key: 'side', label: 'Corner', type: 'select', group: 'Decoration', default: 'left', options: [['left', 'Bottom left'], ['right', 'Bottom right']] },
			{ key: 'size', label: 'Size', type: 'range', group: 'Decoration', default: 1, min: 0.5, max: 1.5, step: 0.05 },
			{ key: 'interval', label: 'Seconds between visits', type: 'number', group: 'Movement', default: 75, min: 15, max: 900, step: 5 },
			SSO.kit.CANVAS_FIELD
		],
		presets: [
			{ name: 'Christmas mouse and fairy lights', thumbnail: 'thumbs/christmasmouse.webp', tags: ['christmas','winter','cozy','cute'], values: { visitor: 'mouse' } },
			{ name: 'Thanksgiving cranberry turkey', thumbnail: 'thumbs/cranberryturkey.webp', tags: ['autumn','holiday','cute'], values: { visitor: 'turkey' } }
		],
		render: function (root, c, ctx) {
			var visitor = window.SSNSeasonalVisitor(root, { kind: c.visitor, side: c.side, size: c.size, interval: c.wake || ctx.micTrigger ? 0 : ctx.preview ? 9 : c.interval });
			if (c.wake) SSO.petEvents.bind(root, c, ctx, function () { visitor.visit(); });
			else if (ctx.micTrigger) ctx.micTrigger(visitor.visit);
			SSO.onCleanup(root, visitor.stop);
		}
	});
})();
