/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
	'use strict';
	var K = SSO.kit;
	var libraries = ['overlays/templates/crossing-art.js?v=4303f43a30'];
	function preset(key, name, tags, values) {
		return { name: name, tags: ['retro', 'pixel-art'].concat(tags.split(' ')), values: values,
			thumbnail: 'thumbs/crossing-' + key + '.webp' };
	}
	var vehicle = { key:'vehicle', type:'select', label:'Route', group:'Scene', default:'rail',
		options:[['rail','Skyline railway'], ['boat','Firefly ferry']] };
	var paint = { key:'paint', label:'Vehicle colour', group:'Style', type:'color', default:'df493e' };
	var direction = { key:'direction', label:'Travel', group:'Motion', type:'select', default:'right',
		options:[['right','Left to right'], ['left','Right to left']] };
	var train = 'The Skyline Express', ferry = 'Firefly Ferry';
	SSO.register({
		id:'pixelcrossing', name:'Pixel Crossing', category:'worlds', size:[1920,1080], sizeFor:K.stageSize, libs:libraries,
		description:'Watch the last train cross a neon skyline or sail a lantern ferry past a forest village. Follow your local sky or let a whole day pass on a break.',
		fields:[
			vehicle,
			{ key:'time', type:'select', label:'Time of day', group:'Scene', default:'local',show:{transparent:false},
				options:[['local','Follow local time'],['cycle','Day and night cycle'],['dawn','Dawn'],['day','Day'],['dusk','Dusk'],['night','Night']] },
			{ key:'minutes', type:'range', label:'Minutes per day', group:'Scene', default:6, min:1, max:60, step:1, show:{ time:'cycle',transparent:false } },
			{ key:'weather', type:'select', label:'Weather', group:'Scene', default:'clear',show:{transparent:false},
				options:[['clear','Clear'],['rain','Rain'],['snow','Snow'],['fog','Mist'],['local','Follow local weather']] },
			SSO.weatherPlaceField({weather:'local',transparent:false}, 'Scene'),
			{ key:'title', label:'Break message', type:'text', group:'Text', default:'' },
			{ key:'subtitle', label:'Second line', type:'text', group:'Text', default:'' },
		].concat(K.breakClockFields, [
			{ key:'textpos', label:'Position', type:'select', group:'Text', default:'upper', options:[['upper','Upper third'],['middle','Middle'],['lower','Lower third']] },
			{ key:'textsize', label:'Text size', type:'range', group:'Text', default:1,min:0.5,max:2,step:0.1 },
			{ key:'transparent', type:'bool', label:'Vehicle only', group:'Style', default:false },
			paint, K.CANVAS_FIELD, direction,
			{ key:'speed', type:'range', label:'Travel speed', group:'Motion', default:1,min:0.4,max:2,step:0.1 },
			{ key:'pause', type:'range', label:'Seconds between crossings', group:'Motion', default:8,min:0,max:120,step:1 },
			{ key:'detail', type:'range', label:'Birds, lights and weather', group:'Motion', show:{transparent:false},default:1,min:0,max:2,step:0.1 }
		]),
		presets:[
			preset('express',train,'city rain gaming',{weather:'rain'}),
			preset('express-brb',train+' BRB','city rain gaming',{weather:'rain',title:'Be right back'}),
			preset('express-snow','Snowbound station','city winter snow',{weather:'snow',time:'night',paint:'25998c'}),
			preset('express-dusk','Sunset commuter','city sunset vertical',{time:'dusk',canvas:'tall'}),
			preset('ferry',ferry,'lake forest cozy',{vehicle:'boat',time:'cycle'}),
			preset('ferry-start',ferry+' starting soon','lake forest cozy',{vehicle:'boat',time:'cycle',title:'Starting soon'}),
			preset('ferry-brb',ferry+' BRB','lake forest cozy',{vehicle:'boat',time:'cycle',title:'Be right back'}),
			preset('ferry-mist','Morning mist on the lake','forest fog cozy',{vehicle:'boat',weather:'fog',time:'dawn',direction:'left'}),
			preset('express-strip','Commuter along the bottom','city transparent',{transparent:true,pause:2})
		],
		render:function (root,c) { SSO.crossingArt(root,c); }
	});
	SSO.register({
		id:'pixelarrival', name:'Pixel Arrival', category:'rewards', size:[1920,1080], sizeFor:K.stageSize, libs:libraries,
		description:'A little electric train or paddle steamer pulls up with a viewer name, pauses and heads off screen.',
		alertTrigger:function (c) { return c.playon || ''; }, donationThreshold:true,
		fields:[
			{ key:'playon', label:'Play on',type:'select',group:'Event alerts',default:'donation',
				options:[['donation','Donation'],['bits','Cheer'],['follow','Follow'],['subscription','Subscription'],['giftsub','Gift subscription'],['raid','Raid'],['like','Like'],['share','Share'],['firstchat','First-time chatter'],['','Manual, timer or OBS']] },
			vehicle,
			{ key:'name',label:'Viewer name',group:'Text',type:'text',default:'River',live:true },
			{ key:'label',label:'Caption',group:'Text',type:'text',default:'Thank you!' },
			{ key:'amount',label:'Amount',group:'Text',type:'text',default:'',live:true },
			{ key:'hideamount',label:'Hide amount',group:'Text',type:'bool',default:false },
			{ key:'size',label:'Size',group:'Style',type:'range',default:1,min:0.5,max:1.6,step:0.05 },
			{ key:'lift',label:'Height above bottom (%)',group:'Style',type:'range',default:4,min:0,max:60,step:1 },
			paint,K.CANVAS_FIELD,direction
		].concat(K.whenFields({length:8,min:4})),
		presets:[
			preset('tip','Tip train','donation gaming',{playon:'donation'}),
			preset('ride','New follower ferry','follow cozy',{playon:'follow',vehicle:'boat',label:'Welcome aboard!'}),
			preset('hello','First ride','cute',{playon:'firstchat',label:'First message',paint:'008b92'}),
			preset('cheer','Bits on the river','bits cozy',{playon:'bits',vehicle:'boat',label:'Cheers!',paint:'8b63cb'}),
			preset('like','Heart line','like gaming',{playon:'like',label:'Liked the stream',paint:'d33371',length:5}),
			preset('share','Share boat','share cozy',{playon:'share',vehicle:'boat',label:'Shared the stream',length:5}),
			preset('raid','Raid express','raid gaming',{playon:'raid',label:'Raid incoming!',direction:'left',paint:'7959ce'})
		],
		render:function (root,c,ctx) {
			var current;
			K.bindTriggers(root,c,ctx,function () {
				if (current) current.stop();
				current = SSO.crossingArt(root,c,true);
			},c.length);
		}
	});
})();
