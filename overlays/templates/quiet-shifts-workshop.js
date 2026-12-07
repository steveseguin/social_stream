/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Shared illustrated props and stage directions for the glasshouse and rooftop. */
(function () {
	"use strict";
	var W = SSO.shiftWorkshop = {};
	W.mix = function (a,b,p) { return a+(b-a)*p; };
	W.part = function (p,start,end) { return Math.max(0,Math.min(1,(p-start)/(end-start))); };
	W.ease = function (p) { return p*p*(3-2*p); };
	W.edge = function (bounds,right) { return right ? bounds.x+bounds.w+34 : bounds.x-34; };
	W.visit = function (bounds,p,mark,fromRight,toRight) {
		if (p<.32) return W.mix(W.edge(bounds,fromRight),mark,W.ease(p/.32));
		return W.mix(mark,W.edge(bounds,toRight),W.ease(W.part(p,.66,1)));
	};
	W.image = function (name) {
		var img = new Image(); img.src=SSO.assetBase()+"overlays/scenery/quiet-shifts/"+name+".webp"; return img;
	};
	function sheet(name) {
		var img=W.image(name), cool, blend;
		return function(g,frame,x,y,scale,face,night) {
			if(!img.complete || !img.naturalWidth) return;
			var base=Math.floor(frame), fraction=frame-base;
			var u=(base%4)*192,v=Math.floor(base/4)*160, size=(scale==null?1:scale)/3;
			g.save();g.translate(x,y);g.scale(size*(face || 1),size);
			if(fraction) {
				// Dissolve adjacent cutouts on transparency before putting them on the painting.
				if(!blend){var cell=document.createElement("canvas");cell.width=192;cell.height=160;blend=cell.getContext("2d");}
				blend.globalCompositeOperation="copy";blend.globalAlpha=1-fraction;
				blend.drawImage(img,u,v,192,160,0,0,192,160);
				blend.globalCompositeOperation="lighter";blend.globalAlpha=fraction;
				blend.drawImage(img,((base+1)%4)*192,Math.floor((base+1)/4)*160,192,160,0,0,192,160);
				if(night>.02){blend.globalCompositeOperation="source-atop";blend.globalAlpha=night*.43;blend.fillStyle="#1d2449";blend.fillRect(0,0,192,160);}
				g.drawImage(blend.canvas,-96,-149);g.restore();return;
			}
			g.drawImage(img,u,v,192,160,-96,-149,192,160);
			if(night>.02) {
				if(!cool) {
					cool=document.createElement("canvas");cool.width=img.width;cool.height=img.height;
					var cg=cool.getContext("2d");cg.drawImage(img,0,0);cg.globalCompositeOperation="source-atop";
					cg.fillStyle="rgba(29,36,73,.43)";cg.fillRect(0,0,cool.width,cool.height);
				}
				g.globalAlpha*=night;g.drawImage(cool,u,v,192,160,-96,-149,192,160);
			}
			g.restore();
		};
	}
	W.sheet=sheet;
	W.guest=sheet("shiftwings");
	W.curio=sheet("shiftcurios");
})();
