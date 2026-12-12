/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	"use strict";
	var K = SSO.kit;
	function preset(id, name, values, tags) {
		return {name:name, values:values, tags:["retro","psychedelic","1960s","flower power","groovy"].concat(tags||[]),
			thumbnail:"thumbs/groove-" + id + ".webp"};
	}
	SSO.register({
		id:"groovetrip", name:"Groovy Intermission", category:"worlds",
		description:"A psychedelic poster comes to life. Take a four-stop trip or stay in one scene. Change the lettering, add a countdown or let the art play on its own.",
		size:[1920,1080], sizeFor:K.stageSize,
		libs:["overlays/templates/groove-type.js?v=4d590bcfc1","overlays/templates/groove-art.js?v=221827ed8a"],
		fields:[
			{key:"scene",label:"Scene",type:"select",group:"Show",default:"tour",options:[
				["tour","The whole trip"],["meadow","Sunshine Freeway"],["reef","Bubblegum Bay"],["garden","Mushroom Moon"],["flower","Cosmic Bloom"]]},
			{key:"hold",label:"Seconds per scene",type:"range",group:"Show",default:48,min:15,max:120,step:1,show:{scene:"tour"}},
			{key:"transition",label:"Scene change",type:"select",group:"Show",default:"iris",options:[["iris","Flower wipe"],["fade","Dissolve"]],show:{scene:"tour"}},
			{key:"title",label:"Message",type:"text",group:"Text",default:"Be Right Back"},
			{key:"subtitle",label:"Small print",type:"text",group:"Text",default:""},
			{key:"size",label:"Lettering size",type:"range",group:"Text",default:1,min:0.4,max:1.35,step:0.05},
			{key:"position",label:"Position",type:"select",group:"Text",default:"auto",options:[["auto","Match scene"],["upper","Top"],["center","Middle"],["lower","Bottom"]]},
			{key:"fg",type:"color",group:"Text",label:"Lettering",default:"fff1bc"}
		].concat(K.breakClockFields, [
			{key:"travel",label:"Motion speed",type:"range",group:"Motion",default:1,min:0.25,max:1.75,step:0.05},
			{key:"calm",label:"Gentle motion",type:"bool",group:"Motion",default:false,help:"Slow the sky and ornaments, steady the lettering and use a dissolve between scenes."},
			{key:"visitors",label:"Visiting characters",type:"bool",group:"Motion",default:true},
			{key:"grain",label:"Paper grain",type:"range",group:"Style",default:0.45,min:0,max:1,step:0.05},
			{key:"fps",label:"Frame rate",type:"select",group:"Motion",default:"",options:[["","Adaptive"],["60","60 fps"],["30","30 fps"],["24","24 fps"]]},
			K.CANVAS_FIELD
		]),
		presets:[
			preset("tour","The whole trip BRB",{},["journey"]),
			preset("meadow","Sunshine Freeway BRB",{scene:"meadow"},["van","sun","road"]),
			preset("reef","Bubblegum Bay BRB",{scene:"reef"},["ocean","whale","underwater"]),
			preset("garden","Mushroom Moon BRB",{scene:"garden"},["forest","night"]),
			preset("flower","Cosmic Bloom BRB",{scene:"flower"},["kaleidoscope","mandala"]),
			preset("timer","Five-minute flower break",{clock:"timer",title:"BRB",transition:"fade"},["countdown","brb"]),
			preset("vertical","Pocket flower power BRB",{canvas:"tall"},["vertical"]),
			preset("soon","Sunshine starting soon",{scene:"meadow",title:"Starting soon",clock:"timer"},["countdown"]),
			preset("quiet","Moon garden intermission",{scene:"garden",title:"Intermission",calm:true,clock:"12"},["night"]),
			preset("bloom","Cosmic Bloom backdrop",{scene:"flower",title:""},["abstract","kaleidoscope","mandala"]),
			preset("scenery","Psychedelic road show",{title:"",hold:60},["landscape","scenery"])
		],
		render:function(root,c) { SSO.grooveShow(root,c); }
	});
})();
