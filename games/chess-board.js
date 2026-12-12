// Chessboard and notation used by Chat Chess and Mate in One.
window.SSNChessBoard = function (board, game) {
	'use strict';
	var files = 'abcdefgh', pieces = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
	var squares = [];
	function draw(previous) {
		var ranks = game.board(), fen = game.fen();
		board.setAttribute('aria-label', 'Chess position ' + fen.split(' ')[0] + '. ' + (game.turn() === 'w' ? 'White' : 'Black') + ' to move.');
		ranks.forEach(function (row, r) {
			row.forEach(function (piece, f) {
				var name = files[f] + (8 - r), i = r * 8 + f, square = squares[i];
				if (!square) {
					square = document.createElement('div');
					square.className = 'square' + ((r + f) % 2 ? ' dark' : '');
					var token = document.createElement('span');
					square.appendChild(token);
					if (f === 0) addCoordinate(square, 'rank', 8 - r);
					if (r === 7) addCoordinate(square, 'file', files[f]);
					squares[i] = square;
					board.appendChild(square);
				}
				square.firstChild.className = 'piece' + (piece && piece.color === 'w' ? ' white' : '');
				square.firstChild.textContent = piece ? pieces[piece.type] + '\uFE0E' : '';
				square.classList.toggle('last', !!previous && (name === previous.to || name === previous.from));
				square.classList.toggle('check', !!piece && piece.type === 'k' && piece.color === game.turn() && game.in_check());
			});
		});
	}
	function addCoordinate(square, kind, text) {
		var node = document.createElement('small');
		node.className = kind;
		node.textContent = text;
		square.appendChild(node);
	}
	function normalize(s) { return s.replace(/[+#?!]+$/g, '').replace(/0/g, 'O'); }
	function moveIndex(text, moves) {
		var input = normalize(text.trim()), folded = input.toLowerCase(), fallback = -1, matches = 0;
		for (var i = 0; i < moves.length; i++) {
			var m = moves[i], san = normalize(m.san), coord = m.from + m.to + (m.promotion || '');
			if (input === san || folded === coord) return i;
			if (folded === san.toLowerCase()) { fallback = i; matches++; }
		}
		return matches === 1 ? fallback : -1;
	}
	return { draw: draw, moveIndex: moveIndex };
};
