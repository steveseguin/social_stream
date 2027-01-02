(function(){
const H='https://joystick.tv',API='https://api.joystick.tv',WSH='wss://api.joystick.tv/cable',ID=JSON.stringify({channel:'GatewayChannel'});
try{if(window.__SSN_JOYSTICK_WS_LOADED__)return;window.__SSN_JOYSTICK_WS_LOADED__=true;}catch(_){ }
const CK='joystickWsConfig',TK='joystickWsTokens',AK='joystickAuthMethod',SK='joystickOAuthState';
const els={
 cid:document.getElementById('client-id'),sec:document.getElementById('client-secret'),slug:document.getElementById('channel-slug'),chid:document.getElementById('channel-id'),
 redir:document.getElementById('redirect-uri'),code:document.getElementById('auth-code'),save:document.getElementById('save-config'),start:document.getElementById('start-auth'),
 ex:document.getElementById('exchange-code'),rf:document.getElementById('refresh-token'),clr:document.getElementById('clear-auth'),con:document.getElementById('connect-btn'),
 dis:document.getElementById('disconnect-btn'),ar:document.getElementById('auto-reconnect'),schip:document.getElementById('socket-chip'),achip:document.getElementById('auth-chip'),
 cchip:document.getElementById('channel-chip'),status:document.getElementById('status-text'),feed:document.getElementById('feed'),log:document.getElementById('log'),
 input:document.getElementById('chat-input'),send:document.getElementById('send-btn'),method:document.getElementById('auth-method-selector'),
 sd:document.getElementById('stream-details'),stitle:document.getElementById('stream-title'),stags:document.getElementById('stream-tags'),ssave:document.getElementById('save-stream-details'),
 sreload:document.getElementById('reload-stream-details'),sstatus:document.getElementById('stream-details-status'),sprev:document.getElementById('stream-details-preview')
};
const st={cfg:{clientId:'',clientSecret:'',channelSlug:'',channelId:'',redirectUri:'',autoReconnect:true,authMethod:'external'},tokens:null,socket:null,sub:false,map:{},detectedChannel:null,settings:{},rt:null,tt:null};
const R={CONNECTING:0,OPEN:1,CLOSING:2,CLOSED:3};
const wsProxy={readyState:R.CLOSED,close:()=>disconnect(true),send:(raw)=>{if(!raw)return;let t=''+raw;let i=t.indexOf(' :');send(i>=0?t.slice(i+2):t,true).catch(()=>{});}};
try{window.websocket=wsProxy;}catch(_){ }
const ext=()=>typeof chrome!=='undefined'&&chrome&&chrome.runtime&&typeof chrome.runtime.sendMessage==='function';
const esc=(v)=>{v=v==null?'':String(v);return v.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;');};
const slug=v=>(v?String(v).trim().replace(/^@+/,'').toLowerCase():'');
const strip=(v)=>{if(!v||typeof v!=='string')return '';const d=document.createElement('div');d.innerHTML=v.replace(/<[^>]*>/g,' ');return (d.textContent||'').replace(/\s+/g,' ').trim();};
const plain=v=>{v=v==null?'':String(v);if(/<\/?[a-z][^>]*>/i.test(v)){const d=document.createElement('textarea');d.innerHTML=v.replace(/<\/?[a-z][^>]*>/gi,' ');v=d.value;}return v.replace(/\s+/g,' ').trim();};
const msg=/* Capture contract: textonly=true means a literal chatmessage string, not HTML. Do not add formatting tags or HTML-encode it; viewer-typed <i> / &amp; stays literal. HTML mode may include markup for the normal relay checks. The flag applies only to chatmessage. */ /* textonlymode selects literal chatmessage text versus constructed HTML. Keep plain characters unchanged; add reply/emote markup only in HTML mode. */ v=>st.settings&&st.settings.textonlymode?plain(v):esc(v);
const pjson=v=>{if(!v)return null; if(typeof v==='object')return v; try{return JSON.parse(String(v));}catch(_){return null;}};
const b64=v=>{try{return btoa(unescape(encodeURIComponent(v)));}catch(_){return btoa(v);}};
const exp=v=>{const n=Number(v);if(!Number.isFinite(n)||n<=0)return null;return n>31536000?n*1000:Date.now()+n*1000;};
const now=()=>new Date().toLocaleTimeString();
const defaultRedirect=()=>{const h=String(window.location.href||'').split('#')[0].split('?')[0];if(window.location.origin&&window.location.origin!=='null')return `${window.location.origin}${window.location.pathname}`;return h||window.location.pathname||'';};
const line=(p,html)=>{if(!p)return;const d=document.createElement('div');d.className='entry';d.innerHTML=html;p.appendChild(d);while(p.children.length>250)p.removeChild(p.firstChild);p.scrollTop=p.scrollHeight;};
const log=(m,l='info')=>{let c='#89b6ff';if(l==='error')c='#ff9eaa';else if(l==='warn')c='#ffd983';else if(l==='success')c='#81f2d7';line(els.log,`<div class="meta" style="color:${c};">${now()} [${l.toUpperCase()}]</div><div>${esc(m||'')}</div>`);};
const feed=(n,m,meta='')=>line(els.feed,`<div class="meta">${now()} ${esc(meta)}</div><div><span class="name">${esc(n)}</span>${esc(m)}</div>`);
const relay=(o)=>{if(!o||typeof o!=='object')return;try{if(ext()&&chrome.runtime.id){chrome.runtime.sendMessage(chrome.runtime.id,o,()=>{});return;}}catch(_){ }
 try{if(window.ninjafy&&typeof window.ninjafy.sendMessage==='function'){window.ninjafy.sendMessage(null,o,null,typeof window.__SSAPP_TAB_ID__!=='undefined'?window.__SSAPP_TAB_ID__:null);return;}}catch(_){ }
 try{const f=Object.assign({},o);if(typeof window.__SSAPP_TAB_ID__!=='undefined')f.__tabID__=window.__SSAPP_TAB_ID__;window.postMessage(f,'*');}catch(_){ }};
const wss=(s,m,e={})=>relay({wssStatus:Object.assign({platform:'joystick',status:String(s||''),message:m||''},e||{})});
const jerr=(j,f)=>j&&(j.error_description||j.message||(typeof j.error==='string'?j.error:j.error&&j.error.message))||f;
async function directJson(url,o={}){const r=await fetch(url,{method:o.method||'GET',cache:'no-store',credentials:'omit',headers:o.headers||{Accept:'application/json'},body:o.body});const tx=await r.text();let j={};try{j=tx?JSON.parse(tx):{};}catch(_){j={error:tx||'Invalid JSON response'};}if(!r.ok)throw herr(jerr(j,`HTTP ${r.status}`),r.status);return j;}
// Error that keeps the HTTP status reported by the fetch bridge, when there is one.
function herr(m,s){const e=new Error(m);if(s)e.status=s;return e;}
function runtimeJson(req){return new Promise((res,rej)=>{try{chrome.runtime.sendMessage(chrome.runtime.id,{type:'toBackground',data:req},(r)=>{if(chrome.runtime.lastError){rej(new Error(chrome.runtime.lastError.message||'Joystick background fetch failed'));return;}if(!r||!r.ok){rej(herr((r&&r.error)||'Joystick background fetch failed',r&&r.status));return;}res(r.data||{});});}catch(e){rej(e);}});}
function appJson(req){const b=(window.ninjafy&&typeof window.ninjafy.fetchJoystickJson==='function')?window.ninjafy:((window.__ssapp&&typeof window.__ssapp.fetchJoystickJson==='function')?window.__ssapp:null);if(!b)return null;return Promise.resolve(b.fetchJoystickJson(req)).then(r=>{if(!r||!r.ok)throw herr((r&&r.error)||'Joystick app fetch failed',r&&r.status);return r.data||{};});}
async function apiJson(url,o={}){const req={cmd:'joystickFetchJson',url:url,method:o.method||'GET',body:o.body||'',auth:o.auth||'',authType:o.authType||''};const a=appJson(req);if(a)return a;if(ext())return runtimeJson(req);return directJson(url,o);}
function setStatus(s,msg=''){if(els.status)els.status.textContent=msg; if(!els.schip)return;els.schip.className='chip'; if(s==='connected')els.schip.classList.add('good'); else if(s==='connecting')els.schip.classList.add('warn'); else els.schip.classList.add('bad'); els.schip.textContent=`Socket: ${s}`;}
function setAuth(){if(!els.achip)return;els.achip.className='chip'; if(st.tokens&&st.tokens.access_token){els.achip.classList.add('good');els.achip.textContent='Token: authorized';}else{els.achip.classList.add('warn');els.achip.textContent='Token: not authorized';}}
function activeChannelId() {
 if (st.cfg.channelId) return st.cfg.channelId;
 const detected = st.detectedChannel;
 return detected && detected.slug === st.cfg.channelSlug ? detected.id : '';
}
function setChannel(){if(!els.cchip)return;els.cchip.className='chip';const s=(st.cfg.channelSlug||'').trim(),c=activeChannelId();if(s||c){els.cchip.classList.add('good');els.cchip.textContent=`Channel: ${s?`@${s}`:''}${s&&c?' / ':''}${c||''}`;}else els.cchip.textContent='Channel: unknown';}
function brand(d){if(st.cfg.sourceName)d.sourceName=st.cfg.sourceName;if(st.cfg.sourceImg)d.sourceImg=st.cfg.sourceImg;return d;}
function syncCfg(){st.cfg.clientId=(els.cid?.value||'').trim();st.cfg.clientSecret=(els.sec?.value||'').trim();st.cfg.channelSlug=slug(els.slug?.value||'');st.cfg.channelId=(els.chid?.value||'').trim();st.cfg.redirectUri=(els.redir?.value||'').trim()||defaultRedirect();st.cfg.autoReconnect=!!els.ar?.checked;const r=els.method?.querySelector('input[name="joystick-auth-method"]:checked');if(r)st.cfg.authMethod=r.value;try{localStorage.setItem(CK,JSON.stringify(st.cfg));localStorage.setItem(AK,st.cfg.authMethod||'external');}catch(_){ }setChannel();}
function applyCfg(){if(els.cid)els.cid.value=st.cfg.clientId||'';if(els.sec)els.sec.value=st.cfg.clientSecret||'';if(els.slug)els.slug.value=st.cfg.channelSlug||'';if(els.chid)els.chid.value=st.cfg.channelId||'';if(els.redir)els.redir.value=st.cfg.redirectUri||'';if(els.ar)els.ar.checked=st.cfg.autoReconnect!==false; if(els.method){const show=!!(new URLSearchParams(location.search).has('ssapp')||(window.ninjafy&&typeof window.ninjafy.startJoystickOAuth==='function')||(window.__ssapp&&typeof window.__ssapp.startJoystickOAuth==='function')); els.method.classList.toggle('hidden',!show);els.method.querySelectorAll('input[name="joystick-auth-method"]').forEach(x=>x.checked=x.value===st.cfg.authMethod);}setChannel();}
function loadCfg(){try{const j=JSON.parse(localStorage.getItem(CK)||'{}');if(j&&typeof j==='object')Object.assign(st.cfg,j);}catch(_){ }
 try{const m=localStorage.getItem(AK);if(m==='external'||m==='local')st.cfg.authMethod=m;}catch(_){ }
 const q=new URLSearchParams(location.search),h=new URLSearchParams(location.hash.slice(1));const ch=q.get('channel')||q.get('username')||h.get('channel')||h.get('username');const cid=q.get('channel_id')||q.get('channelId')||h.get('channel_id')||h.get('channelId');const c=q.get('client_id')||h.get('client_id');const r=q.get('redirect_uri')||h.get('redirect_uri');const a=q.get('autoreconnect')||h.get('autoreconnect');
 if(ch)st.cfg.channelSlug=slug(ch); if(cid)st.cfg.channelId=String(cid).trim(); if(c)st.cfg.clientId=String(c).trim(); if(r)st.cfg.redirectUri=String(r).trim(); if(a!=null)st.cfg.autoReconnect=a!=='0'; if(!st.cfg.redirectUri)st.cfg.redirectUri=defaultRedirect();
}
function saveTokens(){if(st.tokens&&st.tokens.access_token){try{localStorage.setItem(TK,JSON.stringify(st.tokens));}catch(_){ }}else{try{localStorage.removeItem(TK);}catch(_){ }}setAuth();}
function loadTokens(){try{const t=JSON.parse(localStorage.getItem(TK)||'null');st.tokens=t&&t.access_token?t:null;}catch(_){st.tokens=null;}setAuth();}
function scheduleRefresh(){if(st.tt){clearTimeout(st.tt);st.tt=null;} if(!st.tokens||!st.tokens.refresh_token||!st.tokens.expires_at)return; const d=Math.max(5000,Number(st.tokens.expires_at)-Date.now()-60000); st.tt=setTimeout(()=>refreshToken().catch(e=>log(`Token refresh failed: ${e.message||e}`,'error')),d);}
async function exchange(code){syncCfg();code=(code||'').trim(); if(!st.cfg.clientId||!st.cfg.clientSecret)throw new Error('Client ID and Client Secret are required for token exchange.'); if(!code)throw new Error('Authorization code is required.');
 const p=new URLSearchParams();p.set('redirect_uri',st.cfg.redirectUri||'/unused');p.set('code',code);p.set('grant_type','authorization_code');
 const j=await apiJson(`${API}/api/oauth/token?${p.toString()}`,{method:'POST',headers:{Authorization:`Basic ${b64(`${st.cfg.clientId}:${st.cfg.clientSecret}`)}`,Accept:'application/json','Content-Type':'application/x-www-form-urlencoded'},auth:`Basic ${b64(`${st.cfg.clientId}:${st.cfg.clientSecret}`)}`,authType:'basic',body:''});
 if(!j.access_token)throw new Error(jerr(j,'Token exchange failed'));
 sdReset();st.tokens={access_token:j.access_token,token_type:j.token_type||'Bearer',refresh_token:j.refresh_token||'',expires_at:exp(j.expires_in)};saveTokens();scheduleRefresh();wss('authorized','Joystick OAuth token acquired');log('OAuth token exchange succeeded.','success');if(els.code)els.code.value='';await loadStreamSettings().catch(()=>{});loadStreamDetails().catch(()=>{});
}
async function refreshToken(){syncCfg(); if(!st.cfg.clientId||!st.cfg.clientSecret)throw new Error('Client ID and Client Secret are required for refresh.'); if(!st.tokens||!st.tokens.refresh_token)throw new Error('No refresh token available.');
 const previousToken=st.tokens.access_token;
 const p=new URLSearchParams();p.set('refresh_token',st.tokens.refresh_token);p.set('grant_type','refresh_token');
 const j=await apiJson(`${API}/api/oauth/token?${p.toString()}`,{method:'POST',headers:{Authorization:`Basic ${b64(`${st.cfg.clientId}:${st.cfg.clientSecret}`)}`,Accept:'application/json','Content-Type':'application/x-www-form-urlencoded'},auth:`Basic ${b64(`${st.cfg.clientId}:${st.cfg.clientSecret}`)}`,authType:'basic',body:''});
 if(!j.access_token)throw new Error(jerr(j,'Token refresh failed'));
 if(streamOwner?.token===previousToken)streamOwner.token=j.access_token;
 if(st.tokens&&st.tokens.access_token===previousToken&&st.sdToken===previousToken)st.sdToken=j.access_token;
 st.tokens={access_token:j.access_token,token_type:j.token_type||st.tokens.token_type||'Bearer',refresh_token:j.refresh_token||st.tokens.refresh_token||'',expires_at:exp(j.expires_in)};saveTokens();scheduleRefresh();wss('authorized','Joystick token refreshed');log('OAuth token refreshed.','success');
 if(!st.sdToken)loadStreamDetails(true).catch(()=>{});
}
async function loadStreamSettings(ownerOnly=false){if(!st.tokens||!st.tokens.access_token)return null;const tk=st.tokens.access_token;let j;try{j=await apiJson(`${API}/api/users/stream-settings`,{headers:{Authorization:`Bearer ${st.tokens.access_token}`,Accept:'application/json','Content-Type':'application/json'},auth:`Bearer ${st.tokens.access_token}`,authType:'bearer'});}catch(e){log(`Stream settings fetch failed: ${e.message||e}`,'warn');return null;} if(!st.tokens||st.tokens.access_token!==tk)return null;const s=slug(j.username||st.cfg.channelSlug||''); const c=j.channel_id!=null?String(j.channel_id).trim():'';
 if(c&&j.username)streamOwner={id:c,slug:s,token:tk};
 // Reloading the editor must leave the current chat configuration alone.
 if(ownerOnly)return j;
 if(s){st.cfg.channelSlug=s;st.cfg.sourceName=s;}if(c)st.cfg.channelId=c;if(j.photo_url)st.cfg.sourceImg=String(j.photo_url);if(typeof j.live==='boolean')st.cfg.live=j.live;if(Number.isFinite(Number(j.number_of_followers)))st.cfg.followers=Number(j.number_of_followers);if(typeof j.stream_title==='string'&&els.stitle&&!els.stitle.value){els.stitle.value=j.stream_title;sdPreview();}applyCfg();syncCfg();log(`Stream settings loaded${s?` for @${s}`:''}${c?` (channel ${c})`:''}.`,'success');return j;}

// Stream details editor: title and tags through the v1 REST API. Saving needs the bot's stream:manage permission.
const STREAM=`${API}/api/v1/me/stream`;
function sdStatus(m,s){if(!els.sstatus)return;els.sstatus.textContent=m||'';if(s)els.sstatus.setAttribute('data-state',s);else els.sstatus.removeAttribute('data-state');}
function sdPreview(){if(els.sprev)els.sprev.textContent=els.stitle?els.stitle.value.trim():'';}
function sdErr(e){
 const m=String((e&&e.message)||e||'Unknown error'),s=e&&e.status;
 // Older app and extension builds only relay the token and legacy settings requests.
 if(/request not allowed/i.test(m))return 'Update the Social Stream Ninja app or extension to edit Joystick stream details.';
 // Joystick answers 403 for a missing permission and for a bad or expired token alike, so pass its reason along.
 if(s===401||s===403||/\b(401|403)\b|forbidden|unauthori[sz]ed|scope/i.test(m))return `Joystick refused the request${/^HTTP \d+$/.test(m)?'':` (${m.length>120?m.slice(0,117)+'...':m})`}. Check that the bot has the stream:manage permission on Joystick, then authorize it again.`;
 return m.length>180?m.slice(0,177)+'...':m;
}
let streamOwner;
const streamEditor=window.SSNStreamEditor?.('joystick',{
 valid:row=>!!st.sdToken&&st.sdToken===st.tokens?.access_token&&
  (!row.id||(streamOwner?.token===st.sdToken&&row.id==='joystick:'+streamOwner.id+':')),
 refresh:refreshStreamDetails,
 onSaved:()=>log('Stream details saved.','success'),
 save:saveStreamDetails
});
function sdReset(){
 streamOwner=null;
 streamEditor?.loaded(null);
 st.sdToken='';
 if(els.stitle)els.stitle.value='';
 if(els.stags){els.stags.value='';els.stags.dataset.current='';els.stags.disabled=true;}
 sdStatus('');sdPreview();
}
function sdApply(j,onlyMissing=false){
 const d=j&&j.stream_title===undefined&&j.data&&typeof j.data==='object'?j.data:(j||{});
 const tags=Array.isArray(d.tags)?d.tags.filter(t=>typeof t==='string').map(t=>t.trim()).filter(Boolean):null;
 if(streamEditor&&st.tokens?.access_token&&typeof d.stream_title==='string'){
  const owner=streamOwner?.token===st.tokens.access_token?streamOwner:null;
  const fields={title:d.stream_title};
  if(tags)fields.tags=tags.join(', ');
  if(els.stags)els.stags.disabled=!tags;
  st.sdToken=st.tokens.access_token;
  streamEditor.loaded(owner?.id,owner?.slug,fields);
  sdPreview();return;
 }
 if(els.stitle&&typeof d.stream_title==='string'&&(!onlyMissing||!els.stitle.value))els.stitle.value=d.stream_title;
 if(els.stags&&tags&&(!onlyMissing||els.stags.disabled)){els.stags.value=tags.join(', ');els.stags.dataset.current=els.stags.value;els.stags.disabled=false;st.sdToken=(st.tokens&&st.tokens.access_token)||'';}
 sdPreview();
}
function sdAuth(tk){return {headers:{Authorization:`Bearer ${tk}`,Accept:'application/json','Content-Type':'application/json'},auth:`Bearer ${tk}`,authType:'bearer'};}
async function loadStreamDetails(onlyMissing=false){
 if(!st.tokens||!st.tokens.access_token)throw new Error('Authorize the bot first.');
 const tk=st.tokens.access_token;
 const j=await apiJson(STREAM,sdAuth(tk));
 if(!st.tokens||st.tokens.access_token!==tk)return null;
 sdApply(j,onlyMissing);return j;
}
async function refreshStreamDetails(explicit=false){
 if(explicit&&streamEditor&&st.tokens?.access_token&&streamOwner?.token!==st.tokens.access_token){
  const tk=st.tokens.access_token;
  await loadStreamSettings(true);
  if(st.tokens?.access_token!==tk)return null;
 }
 const j=await loadStreamDetails();
 return typeof (j?.stream_title??j?.data?.stream_title)==='string'&&j;
}
async function saveStreamDetails(fields){
 if(!st.tokens||!st.tokens.access_token)throw new Error('Authorize the bot first.');
 const tk=st.tokens.access_token,body={},title=fields?(fields.title||'').trim():(els.stitle?.value||'').trim(),tagsText=fields?fields.tags:els.stags?.value;
 if(title)body.stream_title=title;
 // Tags are only sent when they were loaded for this sign-in and then edited.
 if(fields?tagsText!==undefined:els.stags&&!els.stags.disabled&&els.stags.value!==els.stags.dataset.current){
  if(st.sdToken!==tk)throw new Error('Authorization changed. Reload the stream details first.');
  body.tags=tagsText.split(',').map(t=>t.trim()).filter(Boolean);
 }
 if(!Object.keys(body).length)throw new Error('Nothing to save yet.');
 const j=await apiJson(STREAM,Object.assign(sdAuth(tk),{method:'PUT',body:JSON.stringify(body)}));
 if(!st.tokens||st.tokens.access_token!==tk)return false;
 // Only the fresh read can confirm an editor save. A PUT response can echo the draft.
 if(fields)return refreshStreamDetails().catch(()=>false);
 if(body.tags&&els.stags)els.stags.dataset.current=tagsText;
 sdApply(j);
 if(!streamEditor)log('Stream details saved.','success');
 return true;
}
function allowMsg(m){if(!m||typeof m!=='object')return false;const cid=m.channelId!=null?String(m.channelId).trim():'';const ms=slug(m?.streamer?.slug||m?.streamer?.username||m?.author?.slug||m?.author?.username||'');if(cid&&ms)st.map[cid]=ms;const fs=slug(st.cfg.channelSlug||''),fc=activeChannelId();
 if(fc)return cid===fc; if(fs){if(ms)return ms===fs; if(cid&&st.map[cid])return slug(st.map[cid])===fs; return false;} if(cid&&!st.cfg.channelId){st.cfg.channelId=cid;if(ms&&!st.cfg.channelSlug)st.cfg.channelSlug=ms;applyCfg();syncCfg();log(`Auto-selected channel ${st.cfg.channelId}${st.cfg.channelSlug?` (@${st.cfg.channelSlug})`:''}.`,'success');} return true;
}
function toTimestampMs(value) {
    if (typeof value !== "string" && typeof value !== "number") return null;
    if (typeof value === "string") {
        value = value.trim();
        if (!value) return null;
    }
    var numeric = typeof value === "number" || /^[+-]?\d+(?:\.\d+)?$/.test(value);
    var timestamp = numeric ? Number(value) : Date.parse(value);
    // Incoming epoch numbers may be seconds or milliseconds; never parse them as date text.
    if (numeric && Math.abs(timestamp) < 100000000000) timestamp *= 1000;
    return Number.isFinite(timestamp) && Math.abs(timestamp) <= 8640000000000000
        ? Math.trunc(timestamp) : null;
}

function normalize(m){const e=String(m?.event||'').toLowerCase(),t=String(m?.type||'').toLowerCase();if(e==='chatmessage'||t==='new_message'){const a=m.author&&typeof m.author==='object'?m.author:{};const n=(strip(a.displayNameWithFlair||'').replace(/\{\{\{[^}]+\}\}\}/g,'').trim())||a.displayName||a.username||a.slug||'Joystick User';const username=a.username||a.slug||'';const roles={streamer:!!a.isStreamer,moderator:!!a.isModerator,subscriber:!!a.isSubscriber};const data={type:'joystick',chatname:esc(n),chatmessage:msg((m.text||'').trim()),chatimg:a.signedPhotoThumbUrl||a.signedPhotoUrl||'',chatbadges:[roles.streamer?'Streamer':'',roles.moderator?'Moderator':'',roles.subscriber?'Subscriber':''].filter(Boolean),nameColor:a.usernameColor||'',hasDonation:'',membership:roles.subscriber?'Subscriber':'',/* Wire contract: textonly=true means a literal chatmessage string with no app-added HTML; false means HTML for the normal relay sanitization path. */ textonly:!!(st.settings&&st.settings.textonlymode),meta:{rawEvent:m.event||'ChatMessage',rawType:m.type||'',messageId:m.messageId||'',channelId:m.channelId||'',visibility:m.visibility||'',botCommand:m.botCommand||'',botCommandArg:m.botCommandArg||'',mention:!!m.mention,mentionedUsername:m.mentionedUsername||'',highlight:!!m.highlight,createdAt:toTimestampMs(m.createdAt),username:username,slug:a.slug||'',displayName:a.displayName||n,roles:roles,streamer:m.streamer&&typeof m.streamer==='object'?{slug:m.streamer.slug||'',username:m.streamer.username||''}:null}};if(username)data.username=username;if(a.slug||a.username)data.userid=a.slug||a.username;return brand(data);}
 if(e==='userpresence'){if(st.settings&&st.settings.hideevents)return null;let ev='presence',txt=String(m.text||'').trim();if(t==='enter_stream'){ev='user_enter';if(!txt)txt='User entered stream';}else if(t==='leave_stream'){ev='user_leave';if(!txt)txt='User left stream';}const user=slug(txt);const data={type:'joystick',event:ev,chatname:esc(txt&&txt.indexOf(' ')<0?txt:'Joystick'),chatmessage:msg(txt),chatimg:'',hasDonation:'',membership:'',/* Wire contract: textonly=true means a literal chatmessage string with no app-added HTML; false means HTML for the normal relay sanitization path. */ textonly:!!(st.settings&&st.settings.textonlymode),meta:{rawEvent:m.event||'UserPresence',rawType:m.type||'',channelId:m.channelId||'',createdAt:toTimestampMs(m.createdAt),username:user}};if(user){data.username=user;data.userid=user;}return brand(data);}
 const md=pjson(m.metadata);let amt=null,dono='',currency='tokens';if(md&&typeof md==='object'){if(md.how_much!=null&&Number.isFinite(Number(md.how_much)))amt=Number(md.how_much);else if(md.amount!=null&&Number.isFinite(Number(md.amount)))amt=Number(md.amount);if(md.currency)currency=String(md.currency);}
 let ev=t||e||'event';if(t==='started'||t==='streamresuming')ev='stream_online';else if(t==='ended'||t==='streamending')ev='stream_offline';else if(t==='followed')ev='new_follower';else if(t==='tipped'||t==='tipmenu')ev='donation';if(st.settings&&st.settings.hideevents&&ev!=='donation')return null;
 if(ev==='donation'){if(amt!=null)dono=`${amt} ${currency}`;if(!dono&&typeof m.text==='string'){const x=m.text.match(/(\d+)\s*token/i);if(x&&x[1]){dono=`${x[1]} tokens`;amt=Number(x[1]);currency='tokens';}}}
 const actor=strip((md&&typeof md==='object'&&(md.who||md.username||md.user))||m.username||m.user?.username||m.author?.username||'');const plain=strip(String(m.text||''))||String(m.type||m.event||'Joystick event');const meta={rawEvent:m.event||'',rawType:m.type||'',channelId:m.channelId||'',createdAt:toTimestampMs(m.createdAt),supporter:actor,amount:amt,currency:amt!=null?currency:'',tipMenuItem:md&&typeof md==='object'?(md.tip_menu_item||''):'',giftName:md&&typeof md==='object'?(md.tip_menu_item||md.prize||''):'',metadata:md||null};const data={type:'joystick',event:ev,chatname:esc(actor||'Joystick'),chatmessage:msg(plain),chatimg:m.author?.signedPhotoThumbUrl||m.author?.signedPhotoUrl||'',hasDonation:dono,membership:'',/* Wire contract: textonly=true means a literal chatmessage string with no app-added HTML; false means HTML for the normal relay sanitization path. */ textonly:!!(st.settings&&st.settings.textonlymode),meta:meta};if(actor){data.username=slug(actor);data.userid=slug(actor);}return brand(data);
}
function onMsg(m,p){
 if (!allowMsg(m)) return;
 const n = normalize(m);
 if (!n) return;
 if (!activeChannelId() && st.cfg.channelSlug && m.channelId != null) {
  st.detectedChannel = { slug: st.cfg.channelSlug, id: String(m.channelId).trim() };
 }
 if(st.cfg.channelId&&!st.cfg.channelSlug){const s=slug(m?.streamer?.slug||m?.streamer?.username||m?.author?.slug||m?.author?.username||'');if(s)st.cfg.channelSlug=s;}setChannel();
 st._c=(st._c||0)+1;feed(n.event?`${n.chatname||'Joystick'} (${n.event})`:(n.chatname||'Joystick'),strip(String(n.chatmessage||''))||'[event]',`#${st._c}`);relay({message:n});if(n.event==='new_follower')wss('info','Follower event received',{channelId:String(m.channelId||'')});if(p&&p.identifier)log(`Gateway message: ${m.event||m.type||'event'} (${m.channelId||'unknown channel'})`,'info');
}
function socketUrl(){return `${WSH}?token=${encodeURIComponent(b64(`${st.cfg.clientId}:${st.cfg.clientSecret}`))}`;}
function reconnect(r=''){if(st.rt){clearTimeout(st.rt);st.rt=null;} if(!st.cfg.autoReconnect||!st.cfg.clientId||!st.cfg.clientSecret)return;st.rt=setTimeout(()=>connect().catch(e=>log(`Reconnect failed: ${e.message||e}`,'error')),5000);log(`Reconnect scheduled in 5s${r?` (${r})`:''}.`,'warn');}
async function connect(){if(streamEditor?.only)return;syncCfg(); if(!st.cfg.clientId||!st.cfg.clientSecret)throw new Error('Client ID and Client Secret are required.'); if(st.socket&&(st.socket.readyState===WebSocket.OPEN||st.socket.readyState===WebSocket.CONNECTING))return; if(st.rt){clearTimeout(st.rt);st.rt=null;}
 setStatus('connecting','Connecting to Joystick websocket...');wss('connecting','Connecting to Joystick websocket');wsProxy.readyState=R.CONNECTING;const s=new WebSocket(socketUrl(),['actioncable-v1-json']);st.socket=s;st.sub=false;
 s.addEventListener('open',()=>{if(st.socket!==s)return;log('Socket opened. Subscribing to GatewayChannel.','success');setStatus('connecting','Socket open. Waiting for subscription confirmation...');wss('connecting','Socket opened, subscribing');try{s.send(JSON.stringify({command:'subscribe',identifier:ID}));}catch(e){log(`Subscribe send failed: ${e.message||e}`,'error');}});
 s.addEventListener('message',(e)=>{if(st.socket!==s)return;let p;try{p=JSON.parse(e.data);}catch(err){log(`Invalid socket message: ${err.message||err}`,'warn');return;} if(!p||typeof p!=='object'||p.type==='ping')return; if(p.type==='confirm_subscription'){st.sub=true;setStatus('connected','Connected and subscribed to GatewayChannel.');wss('connected','Subscribed to Joystick GatewayChannel');wsProxy.readyState=R.OPEN;return;} if(p.type==='reject_subscription'){setStatus('error','GatewayChannel subscription rejected. Check bot credentials.');wss('error','Gateway subscription rejected');log('Gateway subscription rejected.','error');return;} if(p.message)onMsg(p.message,p);});
 s.addEventListener('close',(e)=>{if(st.socket!==s)return;const c=Number.isFinite(e.code)?e.code:0,r=e.reason||'';st.socket=null;st.sub=false;wsProxy.readyState=R.CLOSED;setStatus('disconnected',`Socket closed${c?` (${c})`:''}${r?`: ${r}`:''}`);wss('disconnected','Joystick websocket closed',{code:c,reason:r});log(`Socket closed${c?` (${c})`:''}${r?`: ${r}`:''}.`,c===1000?'info':'warn');if(c!==1000)reconnect('socket closed');});
 s.addEventListener('error',()=>{if(st.socket!==s)return;setStatus('error','Socket error. Check credentials/network.');wss('error','Joystick websocket error');log('Socket error.','error');});
}
function disconnect(manual){if(st.rt){clearTimeout(st.rt);st.rt=null;} const s=st.socket;st.socket=null;st.sub=false; if(s){try{s.close(1000,manual?'manual_disconnect':'disconnect');}catch(_){ }} wsProxy.readyState=R.CLOSED;setStatus('disconnected',manual?'Disconnected.':'Connection reset.');wss('disconnected',manual?'Manual disconnect':'Disconnected');}
async function send(text, silent) {
 text = (text || '').trim();
 if (!text) throw new Error('Chat message is empty.');
 syncCfg();
 if (!st.socket || st.socket.readyState !== WebSocket.OPEN || !st.sub) throw new Error('Socket is not connected/subscribed.');
 const channelId = activeChannelId();
 if (!channelId) throw new Error('Channel ID is required before sending chat. Wait for auto-detection or enter it manually.');
 const data = JSON.stringify({action: 'send_message', text, channelId});
 st.socket.send(JSON.stringify({command: 'message', identifier: ID, data}));
 if (!silent) {
  feed('You (bot)', text, 'outbound');
  log(`Sent chat message to channel ${channelId}.`, 'success');
 }
}
function authUrl(){syncCfg();if(!st.cfg.clientId)throw new Error('Client ID is required.');const sn=`${Math.random().toString(36).slice(2,12)}${Date.now().toString(36).slice(-6)}`;try{localStorage.setItem(SK,sn);}catch(_){ }
 const p=new URLSearchParams();p.set('response_type','code');p.set('client_id',st.cfg.clientId);p.set('scope','bot');p.set('state',sn);if(st.cfg.redirectUri)p.set('redirect_uri',st.cfg.redirectUri);return `${H}/api/oauth/authorize?${p.toString()}`;}
async function extAuth(){const fn=(window.ninjafy&&typeof window.ninjafy.startJoystickOAuth==='function')?window.ninjafy.startJoystickOAuth:((window.__ssapp&&typeof window.__ssapp.startJoystickOAuth==='function')?window.__ssapp.startJoystickOAuth:null);
 if(!fn){window.open(authUrl(),'_blank');log('Opened Joystick authorize URL in external browser tab.','info');return;}syncCfg();if(!st.cfg.clientId)throw new Error('Client ID is required.');const r=await fn({clientId:st.cfg.clientId,scopes:['bot'],redirectUri:st.cfg.redirectUri||defaultRedirect()});
 if(!r)throw new Error('No OAuth result returned.');
 if (r.code) {
  if (els.code) {
   els.code.value = r.code;
   const options = els.code.closest('details');
   if (options) options.open = true;
  }
  log('Received an authorization code. Select Exchange Code.', 'success');
  return;
 }
 if(r.access_token){sdReset();st.tokens={access_token:r.access_token,token_type:r.token_type||'Bearer',refresh_token:r.refresh_token||'',expires_at:exp(r.expires_in)};saveTokens();scheduleRefresh();log('Received token from external helper.','success');loadStreamDetails().catch(()=>{});return;} throw new Error(r.error||'OAuth flow did not provide code/token.');
}
function bridge(){if(ext()){try{chrome.runtime.onMessage.addListener((req,s,cb)=>{try{if(req?.type==='SSN_STREAM_INFO'&&streamEditor)return streamEditor.respond(req,cb);if(streamEditor?.only){cb(false);return;}if(req==='getSource'){cb('joystick');return;}if(req==='focusChat'){if(els.input){els.input.focus();cb(true);return;}cb(false);return;}if(req&&typeof req==='object'){if(req.settings){st.settings=req.settings;cb(true);return;}if(req.type==='SEND_MESSAGE'&&typeof req.message==='string'){send(req.message,false).then(()=>cb(true)).catch(e=>{log(`SEND_MESSAGE failed: ${e.message||e}`,'error');cb(false);});return true;}}}catch(e){log(`Extension bridge error: ${e.message||e}`,'error');}cb(false);});}catch(e){log(`Failed wiring extension bridge: ${e.message||e}`,'warn');}
 try{chrome.runtime.sendMessage(chrome.runtime.id,{getSettings:true},(r)=>{if(chrome.runtime.lastError)return;if(r&&r.settings)st.settings=r.settings;});}catch(_){ }}
 window.addEventListener('message',(ev)=>{if(!ev||!ev.data||typeof ev.data!=='object')return;let req=ev.data;if(req.__ssappSendToTab)req=req.__ssappSendToTab;if(req&&req.type==='SEND_MESSAGE'&&typeof req.message==='string'){send(req.message,false).catch(e=>log(`postMessage SEND_MESSAGE failed: ${e.message||e}`,'error'));}});
}
function bind(){els.save?.addEventListener('click',()=>{syncCfg();applyCfg();setAuth();log('Configuration saved.','success');if(els.status)els.status.textContent='Configuration saved.';});els.ar?.addEventListener('change',()=>syncCfg());els.method?.querySelectorAll('input[name="joystick-auth-method"]').forEach(r=>r.addEventListener('change',()=>syncCfg()));
 els.start?.addEventListener('click',async()=>{try{syncCfg();if(!st.cfg.clientId)throw new Error('Client ID is required.');if((new URLSearchParams(location.search).has('ssapp')||(window.ninjafy&&typeof window.ninjafy.startJoystickOAuth==='function')||(window.__ssapp&&typeof window.__ssapp.startJoystickOAuth==='function'))&&st.cfg.authMethod==='external'){await extAuth();if(els.status)els.status.textContent='Started external auth flow.';return;}location.href=authUrl();}catch(e){log(`Auth start failed: ${e.message||e}`,'error');if(els.status)els.status.textContent=`Auth start failed: ${e.message||e}`;}});
 els.ex?.addEventListener('click',()=>exchange(els.code?.value||'').catch(e=>{log(`Code exchange failed: ${e.message||e}`,'error');if(els.status)els.status.textContent=`Code exchange failed: ${e.message||e}`;}));
 els.rf?.addEventListener('click',()=>refreshToken().catch(e=>{log(`Refresh failed: ${e.message||e}`,'error');if(els.status)els.status.textContent=`Refresh failed: ${e.message||e}`;}));
 els.clr?.addEventListener('click',()=>{st.tokens=null;sdReset();saveTokens();log('Cleared OAuth tokens.','warn');if(els.status)els.status.textContent='OAuth tokens cleared.';wss('signin_required','OAuth token cleared');});
 els.con?.addEventListener('click',()=>connect().catch(e=>{log(`Connect failed: ${e.message||e}`,'error');if(els.status)els.status.textContent=`Connect failed: ${e.message||e}`;wss('error',e.message||String(e));setStatus('error');}));
 els.dis?.addEventListener('click',()=>disconnect(true));
 els.send?.addEventListener('click',()=>send(els.input?.value||'',false).then(()=>{if(els.input)els.input.value='';}).catch(e=>{log(`Send failed: ${e.message||e}`,'error');if(els.status)els.status.textContent=`Send failed: ${e.message||e}`;}));
 els.input?.addEventListener('keydown',(e)=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();els.send?.click();}});
 els.ssave?.addEventListener('click',()=>{
  sdStatus('Saving...');
  const saving=streamEditor?streamEditor.saveLocal(saveStreamDetails):saveStreamDetails();
  saving.then(confirmed=>{
   if(confirmed)sdStatus('Details saved.','success');
   else sdStatus('Save unconfirmed. Reload to check.','error');
  }).catch(e=>{log(`Stream details save failed: ${e.message||e}`,'error');sdStatus(sdErr(e),'error');});
 });
 els.sreload?.addEventListener('click',()=>{sdStatus('Loading...');refreshStreamDetails(true).then(j=>sdStatus(j?'Loaded current details.':'Could not load current details. Try again.',j?'success':'error')).catch(e=>{log(`Stream details load failed: ${e.message||e}`,'warn');sdStatus(`Could not load details: ${sdErr(e)}`,'error');});});
}
function boot(){loadCfg();loadTokens();applyCfg();setAuth();setStatus('disconnected');bind();bridge();if(els.sd)els.sd.classList.remove('hidden');const q=new URLSearchParams(location.search);const code=q.get('code'),ret=q.get('state'),exp=localStorage.getItem(SK)||'';if(code&&(!exp||!ret||exp===ret)){try{const u=new URL(location.href);u.searchParams.delete('code');u.searchParams.delete('state');history.replaceState({},document.title,u.toString());}catch(_){ }if(els.code)els.code.value=code;exchange(code).catch(e=>log(`Auto exchange failed: ${e.message||e}`,'error'));}
 if(st.tokens&&st.tokens.access_token){scheduleRefresh();loadStreamSettings().catch(()=>{}).then(()=>loadStreamDetails()).catch(()=>{});}
 if(st.cfg.clientId&&st.cfg.clientSecret){if(els.status&&!streamEditor?.only)els.status.textContent='Ready. Connect websocket when you are ready.';}else{if(els.status&&!streamEditor?.only)els.status.textContent='Enter your Joystick bot Client ID/Secret, then connect.';wss('signin_required','Joystick bot credentials required');}
 try{window.__SSAPP_START_JOYSTICK_AUTH__=()=>{if(st.cfg.authMethod==='external')return extAuth();location.href=authUrl();return Promise.resolve();};}catch(_){ }
 window.addEventListener('beforeunload',()=>disconnect(false));
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
