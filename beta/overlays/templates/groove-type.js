/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
// Rounded display alphabet, drawn as curves so the lines can bend together like a printed poster.
(function () {
	"use strict";
	var alphabet={
		A:[78,"M1 88 Q8 66 15 20 C19 -4 55 -9 61 16 Q66 46 77 87 C84 107 49 104 48 91 L46 76 Q40 73 32 76 L30 90 C27 105 -6 104 1 88Z M33 55 Q39 58 44 55 L39 22Z"],
		B:[76,"M4 10 C6 -4 70 -13 73 22 Q76 36 61 46 C82 56 79 85 62 94 Q48 102 13 100 Q-1 99 2 82 Q7 48 4 10Z M33 19 L33 40 C50 40 49 14 33 19Z M33 57 L32 81 C51 85 50 52 33 57Z"],
		C:[72,"M68 34 C63 46 40 44 43 29 C46 16 30 11 30 48 C30 88 45 86 43 69 C41 55 65 53 70 66 C80 104 7 123 2 61 C-6 -13 65 -13 70 17 Q72 27 68 34Z"],
		D:[77,"M3 14 Q3 0 19 1 C53 -2 76 7 76 50 C77 90 51 103 13 99 Q0 98 3 81 Q7 50 3 14Z M33 20 L32 79 C51 84 52 14 33 20Z"],
		E:[69,"M3 15 Q2 2 17 1 L53 0 C78 -1 72 31 55 26 L32 22 L32 39 L49 37 C67 34 65 63 49 59 L32 57 L31 77 L54 73 C74 68 76 101 55 100 L14 99 Q-1 99 2 83 Q7 50 3 15Z"],
		F:[67,"M3 12 Q2 0 17 1 L51 0 C75 -1 71 32 53 26 L32 23 L33 42 L47 39 C68 32 67 68 47 64 L32 62 L35 86 C37 106 -3 106 2 85 Q7 51 3 12Z"],
		G:[78,"M72 28 C68 43 45 41 44 28 C43 14 29 16 30 51 C30 88 47 89 47 67 C31 70 33 48 45 47 L65 44 Q77 44 75 58 L75 87 C76 107 54 96 39 100 C4 105 -3 74 2 36 C8 -11 80 -10 72 28Z"],
		H:[78,"M3 17 C-2 -6 37 -6 33 13 L31 39 Q39 41 46 38 L44 12 C42 -5 79 -6 75 14 Q70 51 76 86 C79 106 41 106 44 86 L46 60 L31 61 L33 87 C36 105 -2 106 2 85 Q8 51 3 17Z"],
		I:[39,"M3 16 C-3 -5 42 -6 36 16 Q30 54 37 84 C42 106 -4 106 2 83 Q8 51 3 16Z"],
		J:[67,"M35 18 C29 -5 70 -6 65 15 Q60 43 64 69 C67 105 1 115 1 75 C0 55 26 52 26 70 C27 86 40 84 35 18Z"],
		K:[79,"M2 16 C-2 -5 37 -5 33 14 L30 42 Q41 28 44 14 C49 -12 91 1 72 24 L53 47 Q63 62 76 82 C88 104 49 108 44 89 L31 60 L33 86 C36 106 -3 106 2 85 Q7 51 2 16Z"],
		L:[68,"M3 17 C-3 -5 42 -6 36 16 Q30 46 32 75 L52 71 C74 65 74 101 55 100 L14 99 Q-2 99 2 83 Q7 54 3 17Z"],
		M:[95,"M2 84 Q7 52 4 17 C2 -4 33 -8 38 12 L48 45 L57 13 C62 -8 94 -4 92 16 Q88 57 94 85 C98 104 65 105 66 89 L67 51 L57 84 C53 97 42 97 38 84 L28 51 L29 88 C30 106 -3 103 2 84Z"],
		N:[79,"M2 87 Q8 52 3 16 C0 -5 27 -5 34 10 L49 45 L46 14 C44 -6 79 -5 76 12 Q71 53 77 86 C80 103 55 106 48 92 L29 52 L32 88 C34 104 -2 106 2 87Z"],
		O:[78,"M39 0 C89 -2 89 101 38 100 C-11 101 -11 1 39 0Z M39 21 C28 21 26 81 39 80 C51 80 50 21 39 21Z"],
		P:[74,"M4 12 C3 -5 74 -12 73 33 Q73 69 33 66 L36 86 C39 105 -2 106 2 85 Q8 54 4 12Z M33 20 L33 46 C51 48 49 15 33 20Z"],
		Q:[79,"M40 0 C79 0 84 55 67 77 C89 92 75 111 50 96 C-10 118 -16 -1 40 0Z M40 21 C27 20 28 79 39 79 C51 79 52 22 40 21Z"],
		R:[79,"M3 12 C1 -2 70 -14 73 23 Q76 44 56 53 Q68 70 76 82 C88 102 47 109 43 89 L31 60 L34 87 C37 105 -3 106 2 85 Q8 53 3 12Z M32 18 L32 43 C53 46 49 14 32 18Z"],
		S:[71,"M66 28 C62 39 45 36 41 26 C35 14 22 23 37 34 L56 47 C85 66 68 102 34 100 C-6 100 -5 65 14 65 C26 65 27 78 35 78 C43 78 43 71 34 65 L14 52 C-16 30 10 -6 43 1 C61 3 71 16 66 28Z"],
		T:[75,"M14 1 Q38 4 60 1 C82 -2 78 33 62 29 L52 26 Q50 54 56 85 C60 105 16 107 19 85 Q25 45 21 26 L12 29 C-4 33 -5 -2 14 1Z"],
		U:[78,"M3 16 C-3 -5 37 -5 33 14 C25 102 51 98 45 15 C42 -5 80 -5 75 15 Q72 43 75 65 C80 113 -2 113 3 65 Q6 43 3 16Z"],
		V:[77,"M2 16 C-4 -5 34 -5 33 12 L39 73 L45 12 C44 -5 82 -5 75 16 Q64 47 59 83 C57 106 22 106 18 84 Q13 48 2 16Z"],
		W:[99,"M2 16 C-3 -5 34 -5 31 15 L31 56 L42 21 Q49 3 57 21 L68 55 L68 15 C64 -5 103 -5 97 17 L87 88 C83 107 61 103 57 89 L49 63 L40 90 C37 103 16 106 12 88Z"],
		X:[77,"M5 20 C-11 1 28 -10 33 13 L39 33 L45 13 C50 -9 87 2 73 20 L56 48 L75 81 C89 101 48 110 44 87 L38 66 L32 87 C27 110 -10 100 4 82 L22 48Z"],
		Y:[76,"M2 17 C-7 -3 30 -6 33 13 L38 39 L44 13 C47 -8 83 0 74 18 L52 62 L55 87 C57 106 19 104 21 87 L24 62Z"],
		Z:[70,"M14 1 L56 1 Q75 2 65 26 L34 77 L55 72 C74 70 72 101 56 100 L14 99 Q-5 99 5 75 L34 23 L14 27 C-3 31 -5 1 14 1Z"],
		1:[52,"M6 17 Q18 11 28 3 C41 -4 52 2 49 19 Q45 49 50 84 C54 105 12 106 16 86 L19 38 C1 47 -4 24 6 17Z"],
		2:[72,"M2 26 C7 -14 79 -7 69 33 Q65 52 37 76 L56 72 C75 68 76 102 55 100 L14 99 C-9 99 4 69 18 57 C51 28 41 12 32 24 Q27 39 17 39 Q0 39 2 26Z"],
		3:[73,"M2 23 C6 -8 73 -9 71 22 Q71 39 58 46 C106 84 17 124 3 83 C-5 62 20 54 29 72 C39 92 53 61 31 60 C14 59 15 38 31 37 C49 36 44 11 31 26 C21 41 -1 38 2 23Z"],
		4:[79,"M22 8 C34 -8 62 1 51 22 L33 55 L45 54 L52 32 C57 16 78 19 73 38 L70 54 C82 55 79 77 71 76 L73 87 C77 105 38 105 42 87 L44 75 L16 76 Q-5 77 4 53Z"],
		5:[73,"M5 13 Q6 0 20 1 L57 0 C76 -2 73 31 54 26 L30 22 L29 38 C79 20 89 103 36 100 C-6 101 -6 64 14 64 C28 64 27 79 36 79 C48 79 44 48 26 58 Q-3 65 3 44Z"],
		6:[74,"M68 18 C67 38 47 32 42 24 Q32 14 28 44 C68 12 97 93 43 100 C-4 108 -5 49 9 20 C20 -5 66 -7 68 18Z M37 57 C25 57 29 83 38 81 C48 80 48 57 37 57Z"],
		7:[71,"M14 1 L54 0 Q80 0 66 31 Q48 63 50 84 C51 108 10 105 14 81 Q18 57 39 24 L15 29 C-2 33 -6 0 14 1Z"],
		8:[75,"M12 47 C-27 -18 104 -14 62 47 C83 59 77 99 38 100 C-3 101 -6 63 12 47Z M37 17 C27 17 27 38 37 38 C48 38 47 17 37 17Z M37 56 C26 56 26 82 37 82 C48 82 48 56 37 56Z"],
		9:[74,"M6 80 C9 64 27 66 34 76 Q46 85 47 54 C-3 85 -17 -2 37 0 C81 0 79 59 65 81 C50 108 2 105 6 80Z M37 19 C26 18 26 43 38 43 C48 43 47 20 37 19Z"],
		"!":[39,"M2 15 C0 -6 39 -5 37 15 L31 54 C30 67 8 67 7 53Z M19 69 C41 69 41 100 19 100 C-3 100 -3 69 19 69Z"],
		"?":[70,"M2 24 C7 -15 83 -5 66 33 C60 48 46 46 44 58 C42 69 19 67 19 54 C19 36 45 32 36 22 C31 16 29 36 15 36 Q0 36 2 24Z M32 70 C54 70 54 100 32 100 C10 100 10 70 32 70Z"],
		"'":[30,"M2 13 C0 -3 31 -5 28 12 Q24 35 8 34 Q9 24 2 13Z"],
		".":[37,"M19 69 C41 69 41 100 19 100 C-3 100 -3 69 19 69Z"],
		":":[37,"M19 14 C41 14 41 45 19 45 C-3 45 -3 14 19 14Z M19 59 C41 59 41 90 19 90 C-3 90 -3 59 19 59Z"],
		"-":[55,"M14 38 Q30 42 43 38 C57 35 57 64 43 62 Q29 59 14 62 C-2 65 -3 34 14 38Z"],
		" ":[29,""]
	};
	alphabet[0]=alphabet.O;
	function lines(s) {
		var words=s.trim().split(/\s+/), at=0, gap=Infinity;
		if (s.length<8 || words.length<2) return [s];
		for(var i=1;i<words.length;i++) {
			var diff=Math.abs(words.slice(0,i).join(" ").length - words.slice(i).join(" ").length-1);
			if(diff<gap) {gap=diff; at=i;}
		}
		return [words.slice(0,at).join(" "),words.slice(at).join(" ")];
	}
	function row(s,base,w,h,second) {
		var x=0, total=0, path=new Path2D();
		for(var i=0;i<s.length;i++)total+=alphabet[s[i]][0]+3;
		for(i=0;i<s.length;i++){
			var glyph=alphabet[s[i]];
			if(glyph[1]) {
				var data=glyph[1].replace(/(-?\d+) (-?\d+)/g,function(_,a,b) {
					var u=(x+Number(a))/(total-3), v=Number(b)/100, arch=Math.cos((u-0.5)*Math.PI);
					var bend=second ? -12*arch+v*(26*arch-12) : -22*arch+v*(10*arch+2);
					return ((u-0.5)*w).toFixed(2)+" "+(base+v*h+bend+6*Math.sin(u*6.28+0.5)).toFixed(2);
				});
				path.addPath(new Path2D(data));
			}
			x+=glyph[0]+3;
		}
		return path;
	}
	SSO.grooveType=function(c,ratio) {
		var s=Array.from(c.title.trim().toUpperCase()).slice(0,100).join("");
		if(!s)return null;
		var words=lines(s), two=words.length===2, paths=[], w=two?550:Math.min(548,111*s.length+32);
		var h=two?306:213, border="#24102f", scale=Math.min(3,Math.max(1,ratio));
		var canvas=SSO.kit.canvas(Math.ceil((w+85)*scale),Math.ceil(h*scale));
		var g=canvas.getContext("2d");
		g.scale(scale,scale);g.translate(w/2+39,two?49:42);
		g.font='900 110px Georgia, "Times New Roman", serif';
		g.textAlign="center";g.textBaseline="alphabetic";g.lineJoin="round";
		var curved=Path2D.prototype.addPath && Array.from(s).every(function(ch){return !!alphabet[ch];});
		words.forEach(function(word,i){
			var width=two && i?w*0.87:w, y=i?111:0;
			var curve=curved && word.length<=13;
			paths.push({shape:curve?row(word,y,width,two?102:122,i):null,word:word,width:width,y:y});
		});
		function paint(color,pen,dx,dy) {
			g.save();g.translate(dx,dy);
			g.fillStyle=g.strokeStyle=color;g.lineWidth=pen||1;
			paths.forEach(function(p) {
				if(p.shape) {
					if(pen)g.stroke(p.shape);
					else g.fill(p.shape,"evenodd");
				} else {
					g.save();g.translate(0,p.y);g.scale(p.width/Math.max(g.measureText(p.word).width,1),1.23);
					if(pen)g.strokeText(p.word,0,75);
					else g.fillText(p.word,0,75);
					g.restore();
				}
			});
			g.restore();
		}
		paint(border,25,6,17);paint("#dd365c",20,5,15);paint("#ff9033",18,4,10);
		paint("#ffd348",16,2,5);paint(border,16,0,0);paint(border,3,0,1);
		paint(SSO.color(c.fg,"#fff1bc"),0,0,0);
		return {cv:canvas,w:w+85,h:h};
	};
})();
