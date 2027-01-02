(function () {
	'use strict';
	var P = window.SSNWeatherPress,
		form = document.getElementById('lookup'),
		input = document.getElementById('code'),
		plate = document.getElementById('plate'),
		name = document.getElementById('plate-name'),
		message = document.getElementById('message');
	var canvas = document.createElement('canvas');
	canvas.width = 720;
	canvas.height = 420;
	var context = canvas.getContext('2d');
	context.scale(2, 2);
	input.placeholder = P.encode(123);
	form.addEventListener('submit', function (event) {
		event.preventDefault();
		var order = P.decode(input.value);
		plate.hidden = !order;
		if (!order) {
			name.textContent = '';
			message.textContent = 'Check the three digits and final letter on the game screen.';
			input.focus();
			return;
		}
		input.value = order.code;
		P.paintPlate(context, order);
		plate.src = canvas.toDataURL('image/png');
		name.textContent =
			P.symbols[order.symbol] +
			' symbol, ' +
			order.notches +
			' notch' +
			(order.notches === 1 ? '' : 'es') +
			', ' +
			P.edges[order.edge].toLowerCase() +
			' corners.';
		message.textContent = 'Order ' + order.code + '. Describe this plate to the audience.';
		plate.alt = name.textContent;
	});
})();
