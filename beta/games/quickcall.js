/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function(){'use strict';
var params=new URLSearchParams(location.search),demo=params.has('demo'),game=new SSNQuickCall({now:function(){return performance.now();}}),revision=-1;
SSNFitCard(document.querySelector('main'),params);
var chatRelay = SocialStreamLocalServer.getChatRelayConfig(params);
if(demo)document.body.classList.add('demo');if(params.has('chroma'))document.body.classList.add('chroma');
function el(tag,value,cls){var e=document.createElement(tag);e.textContent=value;if(cls)e.className=cls;return e;}
var lastPhase;
function render(){document.getElementById('clock').textContent=game.phase==='waiting'?'':Math.max(0,Math.ceil((game.deadline-performance.now())/1000))+'s';if(revision===game.revision)return;revision=game.revision;
if(game.phase!==lastPhase && window.SSNSound && (game.phase==='active'||game.phase==='result')) SSNSound.cue(game.phase==='active'?'beep':'reveal');
lastPhase=game.phase;
document.getElementById('round').textContent=game.phase==='waiting'?'':game.phase==='joining'?'⏳':'Call '+game.round;document.getElementById('queue').textContent=game.queue.length+' waiting';
var calls=document.getElementById('calls');calls.textContent='';game.calls.forEach(function(c){var row=el('article','','call'+(c.time!==null?' done':''));row.appendChild(el('span',c.name,'name'));row.appendChild(el('strong',c.code,'code'));row.appendChild(el('span',c.time!==null?(c.time/1000).toFixed(2)+'s ✓':game.phase==='result'?'✕':'','outcome'));calls.appendChild(row);});
var leaders=document.getElementById('leaders');leaders.textContent='';game.leaders().forEach(function(p,i){var row=el('li','');row.appendChild(el('span',(i+1)+'. '+p.name));row.appendChild(el('b',(p.best/1000).toFixed(2)+'s'));leaders.appendChild(row);});document.querySelector('.scores').hidden=!leaders.children.length;
}
var membersOnly=(params.has('membersonly')||params.has('showonlymembers')||params.has('subsonly'));function receive(payload){(Array.isArray(payload)?payload.slice(0,100):[payload]).forEach(function(m){if(m&&m.content)m=m.content;if(m&&m.type==='captions')return;if(membersOnly&&m&&!m.membership&&!m.hasDonation&&m.type!=='demo')return;if(!m||typeof m.chatmessage!=='string'||m.chatmessage.length>2000)return;var copy=Object.assign({},m);/* Preserve the chatmessage format: textonly=true is literal text, without HTML parsing/filtering; false/missing permits HTML checked at its ingress boundary. */ if(!copy.textonly){var t=document.createElement('template');t.innerHTML=copy.chatmessage;copy.chatmessage=t.content.textContent||'';}game.input(copy);});render();}
setInterval(function(){game.tick();render();},100);render();
if(demo){['Juniper','Milo','Cosmic Cat','Nova','River'].forEach(function(name){receive({type:'demo',chatname:name,chatmessage:'!quick',/* textonly=true declares a literal chatmessage string, not HTML; preserve its characters and keep display formatting out of the payload. */ textonly:true});});setInterval(function(){if(game.phase!=='active')return;var c=game.calls.find(function(c){return c.time===null;});if(c)receive({type:'demo',chatname:c.name,chatmessage:c.code,/* textonly=true declares a literal chatmessage string, not HTML; preserve its characters and keep display formatting out of the payload. */ textonly:true});},2700);return;}
var session=params.get('session')||params.get('room')||params.get('s')||params.get('id');if(!session){return;}
if(chatRelay.enabled){var endpoint=chatRelay.url,socket,retry,closed=false;try{var parsed=new URL(endpoint);if(parsed.protocol!=='ws:'&&parsed.protocol!=='wss:')throw new Error();}catch(_){return;}
 function connect(){if(closed)return;try{socket=new WebSocket(endpoint);}catch(_){return;}socket.onopen=function(){socket.send(JSON.stringify({join:session.split(',')[0],out: chatRelay.out, in: chatRelay.in}));};socket.onmessage=function(event){if(typeof event.data!=='string'||event.data.length>256000)return;try{receive(JSON.parse(event.data));}catch(_){}};socket.onerror=function(){socket.close();};socket.onclose=function(){if(!closed){retry=setTimeout(connect,5000);}};}
 window.addEventListener('beforeunload',function(){closed=true;clearTimeout(retry);if(socket)socket.close();});connect();return;
}
var bridge=document.createElement('iframe');bridge.title='SSN chat connection';bridge.style.cssText='position:fixed;width:0;height:0;border:0;left:-100px;top:-100px';bridge.src='https://vdo.socialstream.ninja/?ln&salt=vdo.ninja&notmobile&password='+encodeURIComponent(params.get('password')||'false')+'&solo&view='+encodeURIComponent(session)+'&novideo&noaudio&label=dock&cleanoutput&room='+encodeURIComponent(session);
window.addEventListener('message',function(event){if(event.source!==bridge.contentWindow)return;var data=event.data&&event.data.dataReceived;if(data&&data.overlayNinja)receive(data.overlayNinja);});document.body.appendChild(bridge);
})();
