'use strict';
// The points games (predictions, derby, jackpot, crash, slots, duels) against a real IndexedDB wallet:
// every stake is held, every result is decided on the host, and the books balance after each one.
const {chromium}=require('playwright');
const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const os=require('node:os');
const path=require('node:path');
// The chat side: what viewers type is turned into the right host action, for the right game, or answered with a hint.
async function chatCommands(){
 const context={setTimeout,clearTimeout,Date,Math,Map,JSON,Number,String,Array,Object,console};
 context.globalThis=context;
 vm.runInNewContext(fs.readFileSync('shared/giveaway/games-host.js','utf8'),context);
 const H=context.SSNPointsGamesHost;
 let runs=[],replies=[],said=[],answer={ok:true,giveaway:{config:{kind:'predict'}}};
 H.init({
  run:async(action,value)=>{runs.push([action,Object.assign({},value)]);return answer;},
  reply:(message,text)=>replies.push(text),say:text=>said.push(text),
  operation:message=>message.id==null?undefined:'chat:'+message.id,
  key:message=>message.type+':'+message.chatname,balance:async()=>37.6
 });
 let id=0;
 const round=(giveawayId,kind,extra)=>({giveawayId,roundId:'r-'+giveawayId,open:true,config:Object.assign({kind,maxTickets:100,options:['Yes','No','Not sure'],lanes:6,ticketCost:1},extra||{})});
 const send=async(text,rounds,message)=>{runs=[];replies=[];said=[];return H.chat(Object.assign({chatname:'Avery',type:'youtube',id:++id},message||{}),rounds,text);};
 const last=()=>runs.length?runs[runs.length-1]:null;
 const predict=round('predict','predict'),derby=round('derby','derby'),crash=round('crash','crash'),jackpot=round('friday','jackpot',{ticketCost:5}),slots=round('slots','slots',{maxTickets:50}),duel=round('duel','duel');

 assert.equal(await send('!bet 50 1',[]),false,'with no game open the message is left for the ordinary commands');
 assert.equal(await send('hello !bet 50 1',[predict]),false);
 assert.equal(await send('!bet 50 1',[Object.assign({},predict,{open:false})]),false,'a closed game takes no bets');
 assert.equal(await send('!bet 50 1',[predict]),true);
 // The receipt is the message alone, so it cannot bet again in another round or another game. The round ID says which
 // round the viewer was answering, so the host can refuse the bet if that round has been replaced meanwhile.
 assert.deepEqual(last(),['buygiveawaytickets',{giveawayId:'predict',roundId:'r-predict',operationId:'chat:'+id,count:50,side:'1'}]);
 await send('!BET 20 no',[predict]);assert.equal(last()[1].side,'2','an answer can be typed out');
 await send('!bet 20 y',[predict]);assert.equal(last()[1].side,'1','or shortened, when only one answer starts that way');
 await send('!bet 20 n',[predict]);assert.equal(runs.length,0,'an ambiguous answer is not guessed at');assert.match(replies[0],/!bet POINTS ANSWER/);
 await send('!bet 20',[predict]);assert.equal(runs.length,0);
 await send('!bet lots 1',[predict]);assert.equal(runs.length,0,'a bet needs a number of points');
 await send('!bet all 2',[predict]);assert.deepEqual([last()[1].count,last()[1].side],['all','2']);
 await send('!bet max 2',[predict]);assert.deepEqual([last()[1].count,last()[1].side],['all','2']);
 await send('!bet 5 3',[derby]);assert.deepEqual([last()[1].count,last()[1].side],[5,'3']);
 // Two betting games open: the name decides, and leaving it out gets a hint rather than a guess.
 await send('!bet 5 3',[derby,predict]);assert.equal(runs.length,0);assert.match(replies[0],/More than one game is open/);
 await send('!bet derby 5 3',[derby,predict]);assert.equal(last()[1].giveawayId,'derby');
 await send('!bet PREDICT 5 yes',[derby,predict]);assert.deepEqual([last()[1].giveawayId,last()[1].side],['predict','1']);
 for(const [text,target] of [['!bet 50 2.5',250],['!bet 50 2.5x',250],['!bet 50 x10',1000],['!bet 50 1.01',101],['!bet 50 100',10000]]){await send(text,[crash]);assert.deepEqual([last()[1].count,last()[1].target,last()[1].side],[50,target,undefined],text);}
 for(const text of ['!bet 50 1','!bet 50 100.5','!bet 50','!bet 50 high','!bet 50 2.555']){await send(text,[crash]);assert.equal(runs.length,0,text);assert.match(replies[0],/1\.01 to 100/);}
 await send('!bet 5',[jackpot]);assert.deepEqual([last()[1].giveawayId,last()[1].count,last()[1].side,last()[1].target],['friday',5,undefined,undefined]);
 // A bet that an Event Flow action already placed for this message is not placed again.
 assert.equal(await send('!bet 50 1',[predict],{meta:{giveawayHandled:['predict']}}),true);
 assert.deepEqual([runs.length,replies.length],[0,0]);
 assert.equal(await send('!bet 50 1',[predict,derby],{meta:{giveawayHandled:['derby']}}),true,'even when the message alone would be ambiguous');
 assert.deepEqual([runs.length,replies.length],[0,0]);
 // A flow that dealt with the message for one game does not swallow a bet the viewer placed on another by name.
 await send('!bet predict 50 1',[predict,derby],{meta:{giveawayHandled:['derby']}});
 assert.deepEqual([runs.length,last()[1].giveawayId,replies.length],[1,'predict',0]);
 // A paid command is answered once. When the host says it has seen this message before, nothing is run and nothing is said.
 let seenBefore=false,askedAbout=0;
 H.init({run:async(action,value)=>{runs.push([action,Object.assign({},value)]);return answer;},reply:(message,text)=>replies.push(text),say:text=>said.push(text),
  operation:message=>message.id==null?undefined:'chat:'+message.id,key:message=>message.type+':'+message.chatname,balance:async()=>37.6,seen:async()=>{askedAbout++;return seenBefore;}});
 await send('!bet 50 1',[predict]);assert.deepEqual([runs.length,askedAbout],[1,1]);
 seenBefore=true;
 assert.equal(await send('!bet 50 1',[predict]),true);assert.deepEqual([runs.length,replies.length],[0,0]);
 assert.equal(await send('!bet 50 1',[predict,derby]),true);assert.deepEqual([runs.length,replies.length],[0,0],'not even the hint to name a game');
 await send('!decline',[duel]);assert.deepEqual([runs.length,replies.length],[0,0],'a duel reply seen before is not answered again either');
 await send('!bet 50 1',[]);assert.equal(askedAbout,4,'nothing is asked about a command sent while no such game is open');
 seenBefore=false;
 await send('!bet 50 1',[predict],{meta:{giveawayHandled:['derby','friday']}});
 assert.equal(runs.length,1);
 // The round was replaced while the bet was being worked out: the viewer is told, in their words, and nothing is spent.
 const before=answer;answer={ok:false,error:'The round changed. Refresh before trying again.'};
 await send('!bet all 1',[predict]);assert.deepEqual(replies,['That round just ended. No points spent.']);
 answer=before;
 // A message seen before whose details no longer match is refused by the host, and the viewer is not told anything.
 const usual=answer;answer={ok:false,error:'This operation ID was already used for a different action.'};
 await send('!bet all 1',[predict]);assert.deepEqual([runs.length,replies.length],[1,0]);
 answer=usual;
 // A source that cannot say which message this was is never charged.
 await send('!bet 50 1',[predict],{id:null});assert.equal(runs.length,0);assert.match(replies[0],/No points spent/);

 await send('!spin 20',[slots]);assert.deepEqual([last()[0],last()[1].count],['spingiveaway',20]);
 await send('!spin 20',[slots]);assert.equal(runs.length,0,'one spin every three seconds per viewer');
 await send('!slots',[slots],{chatname:'Morgan'});assert.equal(last()[1].count,10,'a bare !spin plays ten points');
 await send('!spin',[round('slots','slots',{maxTickets:4})],{chatname:'Sam'});assert.equal(last()[1].count,4);

 answer={ok:true,giveaway:{config:{kind:'duel'}}};
 await send('!duel @Morgan 50',[duel]);assert.deepEqual([last()[0],last()[1].count,last()[1].to],['duelgiveaway',50,'@Morgan']);
 assert.match(said[0],/^@Morgan, Avery challenges you to a duel for 50 points\. Type !accept or !decline\.$/);
 await send('!duel 50 Sir Drinks-a-lot',[duel]);assert.equal(last()[1].to,'Sir Drinks-a-lot');
 await send('!duel 1',[duel]);assert.equal(last()[1].to,'');assert.match(said[0],/^Avery wants a duel for 1 point\. Type !accept to take it\.$/);
 await send('!duel @Morgan',[duel]);assert.equal(runs.length,0);
 await send('!accept',[duel]);assert.equal(last()[0],'acceptduel');
 await send('!decline',[duel]);assert.equal(last()[0],'declineduel');
 answer={ok:false,error:'Not enough points. This duel needs 50 points.'};
 await send('!duel @Morgan 50',[duel]);assert.deepEqual([replies[0],said.length],['Not enough points. This duel needs 50 points.',0],'a refused challenge is explained and not announced');

 // Rules the host cannot get wrong, whatever is left in the ticket fields.
 assert.deepEqual(H.rules({kind:'crash',ticketCost:0,prizePoints:9,winnerCount:3,durationSeconds:30,loop:true}),{kind:'crash',ticketCost:1,prizePoints:0,winnerCount:1,durationSeconds:30,loop:true});
 assert.deepEqual(H.rules({kind:'jackpot',ticketCost:0,prizePoints:9,winnerCount:3,durationSeconds:0,loop:true}),{kind:'jackpot',ticketCost:1,prizePoints:9,winnerCount:1,durationSeconds:0,loop:true},'a self-running game with no betting time is left for the host to be told about');
 assert.deepEqual(H.rules({kind:'slots',ticketCost:7,durationSeconds:30,loop:true}),{kind:'slots',ticketCost:1,prizePoints:0,winnerCount:1,durationSeconds:0,loop:false});
 assert.deepEqual(H.rules({kind:'giveaway',ticketCost:7}),{kind:'giveaway',ticketCost:7},'other round types are left alone');

 // A self-running game starts its next round only after a round its own timer drew, and says nothing about it in chat.
 const done={giveawayId:'derby',roundId:'r1',status:'completed',config:{kind:'derby',loop:true,lanes:6},draw:1,winners:[{name:'Avery',points:40}],game:{pot:40,result:{label:'Racer 2',seconds:20}}};
 runs=[];answer={ok:true,giveaway:done};
 H.after('drawgiveaway',{giveawayId:'derby'},{ok:true,giveaway:done});
 await H.next('derby',done);
 assert.equal(runs.length,0,'a round drawn by hand does not restart');
 // Anything the host does to the round by hand stops the restart, even an action the host then refuses (cancelling a paid round).
 for(const action of ['cancelgiveaway','closegiveaway','resetgiveaway','startgiveaway']){
  H.after('drawgiveaway',{giveawayId:'derby',endsAt:1},{ok:true,giveaway:done});
  H.before(action,action==='closegiveaway'?{giveawayId:'derby',roundId:'r1'}:{giveawayId:'derby',operationId:'by-hand'});
  await H.next('derby',done);
  assert.equal(runs.length,0,action+' stops a self-running game');
 }
 H.after('drawgiveaway',{giveawayId:'derby',endsAt:1},{ok:true,giveaway:done});
 H.before('cancelgiveaway',{giveawayId:'another'});
 // A stale request aimed at an earlier round is refused by the host, and must not stop this round's restart either.
 H.before('closegiveaway',{giveawayId:'derby',roundId:'an-earlier-round'});
 H.before('drawgiveaway',{giveawayId:'derby'});
 H.before('resetgiveaway',{giveawayId:'derby',operationId:'loop:r1:reset'});
 let quiet=null;
 H.init({run:async(action,value)=>{runs.push([action,value]);if(action==='startgiveaway')quiet=H.announce('startgiveaway',{giveaway:Object.assign({},done,{status:'open'}),previousStatus:'draft'});return {ok:true,giveaway:done};},reply(){},say(){},operation(){},key(){},balance(){}});
 await H.next('derby',done);
 assert.deepEqual(runs.map(r=>[r[0],r[1].operationId]),[['resetgiveaway','loop:r1:reset'],['startgiveaway','loop:r1:start']]);
 assert.equal(quiet,'');
 assert.match(H.announce('startgiveaway',{giveaway:Object.assign({},done,{status:'open'}),previousStatus:'draft'}),/Derby bets are open, racers 1 to 6/);
 assert.equal(H.announce('drawgiveaway',{giveaway:done,previousDraw:0}),'','and its results stay on the display');
 assert.equal(H.announce('drawgiveaway',{giveaway:Object.assign({},done,{config:{kind:'derby',lanes:6}}),previousDraw:0}),'Racer 2 wins! 1 winner shared 40 points.');
 assert.equal(H.announce('drawgiveaway',{giveaway:{giveawayId:'p',config:{kind:'predict'},draw:0,winners:[],game:{pot:40,result:{label:'No',refunded:true}}},previousDraw:0,previousStatus:'locked'}),'Result: No. Nobody had it, so every bet was returned.');
 H.reset();
}
// The whole path in the real extension: the popup's controls, chat messages through the host, payouts, and the manager.
async function extensionFlow(){
 const root=path.resolve(__dirname,'..');
 const context=await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(),'ssn-points-games-')),{
  channel:'chromium',headless:true,args:['--load-extension='+root,'--disable-extensions-except='+root],viewport:{width:700,height:1000}
 });
 try {
  await context.route(/^https?:/,route=>route.abort());
  const worker=context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
  const extensionId=new URL(worker.url()).host;
  let background;
  for(let attempt=0;attempt<100;attempt++){
   background=context.pages().find(p=>p.url().includes('/background.html'));
   if(background)break;
   await new Promise(resolve=>setTimeout(resolve,100));
  }
  assert(background,'The extension background page is open');
  await background.waitForFunction(()=>typeof handleGiveawayAction==='function'&&typeof SSNPointsGamesHost!=='undefined'&&window.pointsSystem);
  await background.evaluate(async()=>{
   window.__packets=[];window.__said=[];
   sendTargetP2P=async function(payload,target){window.__packets.push({payload,target});return true;};
   sendMessageToTabs=async function(message){window.__said.push(message.response);return true;};
   settings.enablePointsSystem={setting:true};
   for(const name of ['Avery','Morgan','Sam'])await window.pointsSystem.addPoints(name,'youtube',500);
  });
  let messageId=0;
  // A chat message as the host's own giveaway reader sees it. It awards no engagement points, so the books can be checked exactly.
  // The host records which rounds were open when a message arrives, then handles it. Both steps, as in the real pipeline.
  const chat=(name,text)=>background.evaluate(([name,text,id])=>{const message={chatname:name,type:'youtube',chatmessage:text,textonly:true,meta:{messageId:'fixture-'+id}};return holdGiveawayArrival(message).then(()=>processGiveawayEntry(message));},[name,text,++messageId]);
  const arrive=message=>background.evaluate(message=>holdGiveawayArrival(message),message);
  // What a reload of the host page loses: its memory of which messages arrived. The wallet's store is untouched.
  // The host starts again, as it does when its page reloads: rounds that were open are locked for review (a slot machine
  // and a duel arena stay open), and what the store holds about earlier arrivals is read back.
  const reload=()=>background.evaluate(async()=>{giveawayArrivals.clear();giveawayArrivalsRestored=null;giveawayArrivalLog.incomplete=false;giveawayHostSession=null;await getGiveawayHost();await giveawayArrivalsRestore();});
  const handle=message=>background.evaluate(message=>processGiveawayEntry(message),message);
  const recorded=id=>background.waitForFunction(id=>giveawayArrivals.has(giveawayMessageIdentity({type:'youtube',meta:{messageId:'fixture-'+id}})),id);
  const round=id=>background.evaluate(async id=>(await (await getGiveawayHost()).run('getgiveawaystate',{giveawayId:id})).giveaway,id);
  const balances=()=>background.evaluate(async()=>{const out={};for(const name of ['Avery','Morgan','Sam']){const u=await window.pointsSystem.getUserPoints(name,'youtube');if(u.pointsReserved)throw new Error(name+' still has points held');out[name]=u.points-u.pointsSpent;}out.total=out.Avery+out.Morgan+out.Sam;return out;});
  const said=()=>background.evaluate(()=>window.__said.splice(0));
  const status=text=>popup.waitForFunction(text=>document.getElementById('giveaway-control-status').textContent.includes(text),text);
  const popup=await context.newPage();
  await popup.goto('chrome-extension://'+extensionId+'/popup.html');
  await popup.waitForFunction(()=>window.popupStartupSettingsHydrated&&document.body.classList.contains('loaded'));
  if(await popup.locator('#beginnerWelcomeAdvanced').isVisible())await popup.locator('#beginnerWelcomeAdvanced').click();
  await popup.click('#popup-tab-interactive');
  await popup.click('.link[data-panel-section="giveaway"] .popup-feature-toggle');
  await popup.locator('label[for="wrapper-giveaway-options"]').click();
  const start=popup.locator('[data-giveaway-action="startgiveaway"]'),draw=popup.locator('[data-giveaway-action="drawgiveaway"]');

  // ---- Derby: the controls a game shows, bets from chat, the race from the popup ----
  assert.equal(await popup.locator('#giveaway-game-options').isVisible(),false,'a plain giveaway shows no game settings');
  await popup.locator('#giveaway-kind').selectOption('derby');
  assert.equal(await popup.locator('#giveaway-id').getAttribute('placeholder'),'derby','with no ID typed the game uses its own name');
  assert.deepEqual(await popup.evaluate(()=>['giveaway-keyword','giveaway-match','giveaway-cost','giveaway-prediction','giveaway-rtp','giveaway-bonus','giveaway-maxbet','giveaway-duration'].map(id=>!!document.getElementById(id).getClientRects().length)),[false,false,false,false,false,false,true,true]);
  assert.equal(await popup.locator('[data-setting="giveawayLoop"]').locator('..').isVisible(),true);
  assert.equal(await popup.locator('label[for="giveaway-duration"]').textContent(),'Betting time (seconds, 0 = you close it)');
  assert.match(await popup.locator('#giveaway-game-help').textContent(),/!bet 50 3/);
  assert.equal(await start.textContent(),'▶ Open game');
  assert.equal(await draw.textContent(),'▶ Start the race');
  await popup.locator('#giveaway-maxbet').fill('200');
  await start.click();
  await status('Open - 0 players, 0 points in.');
  assert.match((await said()).join('|'),/^$/,'nothing is announced unless the host asked for it');
  await chat('Avery','!bet 50 3');
  await chat('Morgan','!bet 30 1');
  const derbyBet=messageId;
  await chat('Sam','!bet 500 2');
  assert.match((await said())[0],/^@Sam .*200/,'a bet above the limit is refused with the reason');
  await chat('Sam','!bet all 9');
  assert.match((await said())[0],/^@Sam /,'a racer that is not running is refused');
  let state=await round('derby');
  assert.deepEqual([state.config.kind,state.config.maxTickets,state.config.ticketCost,state.count,state.game.pot,state.game.pools['3'].stake,state.game.pools['1'].stake],['derby',200,1,2,80,50,30]);
  assert.equal((await round('default')).roundId,'','the default giveaway is untouched');
  await popup.locator('[data-giveaway-action="getgiveawaystate"]').click();
  await status('2 players, 80 points in.');
  await draw.click();
  await status('Finished - 2 players, 80 points in. Result: Racer ');
  state=await round('derby');
  let money=await balances();
  assert.equal(money.total,1500,'a derby neither made nor lost points');
  const winner=state.game.result.side;
  assert.deepEqual([money.Avery,money.Morgan],winner==='3'?[530,470]:winner==='1'?[450,550]:[500,500],'racer '+winner+' won');
  assert.equal(await draw.textContent(),'✓ Paid out');
  // One press opens the next round of a game: the finished one is filed away first.
  await start.click();
  await status('Open - 0 players, 0 points in.');
  assert.notEqual((await round('derby')).roundId,state.roundId);
  await popup.locator('[data-giveaway-action="cancelgiveaway"]').click();
  await status('Cancelled');
  assert.ok(await background.evaluate(()=>window.__packets.some(p=>p.target==='giveaway'&&p.payload.meta.giveaway.giveawayId==='derby'&&p.payload.meta.giveaway.game.result)),'the result reached the display feed');

  // ---- Prediction: a question, answers typed by name or number, and the host pays out the answer that came true ----
  await popup.locator('#giveaway-kind').selectOption('predict');
  await status('Refresh to inspect this giveaway.');
  assert.equal(await draw.isVisible(),false,'a prediction has no draw button');
  await start.click();
  await status('A prediction needs 2 to 6 answers');
  await popup.locator('#giveaway-prediction').fill('Will we beat the boss?');
  await popup.locator('#giveaway-options').fill('Yes, No');
  await popup.locator('[data-setting="giveawayAnnounce"]').locator('..').click();
  await background.waitForFunction(()=>getSettingFlag('giveawayAnnounce'));
  await start.click();
  await status('Open - 0 players');
  assert.equal((await said())[0],'Will we beat the boss? 1) Yes  2) No. Bet with !bet POINTS ANSWER, for example !bet 50 1.');
  assert.equal(await popup.locator('#giveaway-outcomes').isVisible(),false,'nothing to pay out before anyone has bet');
  // The message that bet on the derby turns up again now that a prediction is the only game open. It named no game,
  // and it is still the same message: it bets nothing here.
  await background.evaluate(id=>processGiveawayEntry({chatname:'Morgan',type:'youtube',chatmessage:'!bet 30 1',textonly:true,meta:{messageId:'fixture-'+id}}),derbyBet);
  assert.deepEqual([(await round('predict')).count,(await said()).length],[0,0],'a message accepted by one game did not bet again in another');
  await chat('Avery','!bet 40 yes');
  await chat('Morgan','!bet 60 2');
  await popup.locator('[data-giveaway-action="getgiveawaystate"]').click();
  await status('2 players, 100 points in.');
  const payYes=popup.locator('#giveaway-outcomes button').first();
  assert.deepEqual(await popup.locator('#giveaway-outcomes button').allTextContents(),['Pay out 1: Yes','Pay out 2: No']);
  const before=await background.evaluate(async()=>(await window.pointsSystem.getUserPoints('Avery','youtube')).pointsReserved);
  assert.equal(before,40);
  await payYes.click();
  assert.equal(await payYes.textContent(),'Confirm 1: Yes?','the first press only asks');
  assert.equal((await round('predict')).status,'open');
  await payYes.click();
  await status('Result: Yes.');
  const afterYes=await balances();
  assert.deepEqual([afterYes.Avery-money.Avery,afterYes.Morgan-money.Morgan,afterYes.total],[60,-60,1500]);
  assert.match((await said()).join('|'),/Result: Yes\. 1 winner shared 100 points; Avery got 100\./);
  assert.equal(await popup.locator('#giveaway-outcomes').isVisible(),false);
  await popup.locator('[data-setting="giveawayAnnounce"]').locator('..').click();
  await background.waitForFunction(()=>!getSettingFlag('giveawayAnnounce'));

  // ---- The manager page pays out a prediction too ----
  await popup.locator('[data-giveaway-action="resetgiveaway"]').click();
  await status('Not started');
  await start.click();
  await status('Open - 0 players');
  await chat('Sam','!bet 25 no');
  const managerOpened=context.waitForEvent('page');
  await popup.locator('#giveaway-manage').click();
  const manager=await managerOpened;
  await manager.waitForLoadState();
  await manager.waitForFunction(()=>document.getElementById('status').textContent.includes('1 players, 25 points in.'));
  assert.equal(new URL(manager.url()).searchParams.get('giveaway'),'predict');
  assert.match(await manager.locator('#rules').textContent(),/^Will we beat the boss\? 1\) Yes {2}2\) No\. Viewers type !bet POINTS ANSWER/);
  const payNo=manager.getByRole('button',{name:'Pay out 2: No',exact:true});
  await payNo.click();
  await manager.getByRole('button',{name:'Confirm 2: No?',exact:true}).click();
  await manager.waitForFunction(()=>document.getElementById('status').textContent.includes('Result: No.'));
  assert.equal((await balances()).total,1500);
  await manager.close();
  // Pause an all-in bet before it reaches the wallet, then replace the question.
  const swapRound=options=>background.evaluate(async options=>{await handleGiveawayAction('cancelgiveaway',{giveawayId:'predict'});await handleGiveawayAction('resetgiveaway',{giveawayId:'predict'});return handleGiveawayAction('startgiveaway',{giveawayId:'predict',config:{kind:'predict',ticketCost:1,maxTickets:10,options:options}});},options);
  await background.evaluate(()=>handleGiveawayAction('resetgiveaway',{giveawayId:'predict'}));
  assert.equal((await swapRound('Heads,Tails')).ok,true);
  await said();
  await background.evaluate(()=>{
   const hooks=giveawayGameHooks(), run=hooks.run;
   hooks.run=async function(...args){
    SSNPointsGamesHost.init(giveawayGameHooks());
    await new Promise(resolve=>{window.__releaseBet=resolve;});
    return run(...args);
   };
   SSNPointsGamesHost.init(hooks);
  });
  const pendingId=++messageId;
  await background.evaluate(async id=>{const message={chatname:'Avery',type:'youtube',chatmessage:'!bet all 1',textonly:true,meta:{messageId:'fixture-'+id}};await holdGiveawayArrival(message);window.__pendingBet=processGiveawayEntry(message);},pendingId);
  await background.waitForFunction(()=>typeof window.__releaseBet==='function');
  assert.equal((await swapRound('Red,Blue')).giveaway.config.options[0],'Red');
  await background.evaluate(async()=>{window.__releaseBet();await window.__pendingBet;});
  state=await round('predict');
  assert.deepEqual([state.count,state.config.options[0],(await balances()).total],[0,'Red',1500],'a bet made on Heads was not placed on Red');
  assert.deepEqual(await said(),['@Avery That round just ended. No points spent.']);
  await background.evaluate(()=>handleGiveawayAction('cancelgiveaway',{giveawayId:'predict'}));
  // The same, when it is a saved Event Flow that holds the message: the whole message pipeline is used here, and the
  // flow step is held up while Heads/Tails is swapped for Red/Blue. The bet belongs to the round that was open when
  // the message arrived.
  await background.evaluate(()=>handleGiveawayAction('resetgiveaway',{giveawayId:'predict'}));
  assert.equal((await swapRound('Heads,Tails')).ok,true);
  await said();
  await background.evaluate(()=>{const real=window.eventFlowSystem.processMessage;window.__flowHeld=new Promise(release=>{window.__flowRelease=release;});window.eventFlowSystem.processMessage=async function(){await window.__flowHeld;window.eventFlowSystem.processMessage=real;return real.apply(this,arguments);};});
  const delayedId=++messageId;
  await background.evaluate(id=>{window.__delayed=processIncomingMessage({chatname:'Avery',type:'youtube',chatmessage:'!bet 6 1',textonly:true,meta:{messageId:'fixture-'+id}});},delayedId);
  await recorded(delayedId);
  assert.equal((await swapRound('Red,Blue')).giveaway.config.options[0],'Red');
  await background.evaluate(async()=>{window.__flowRelease();await window.__delayed;});
  state=await round('predict');
  assert.deepEqual([state.count,state.config.options[0],await background.evaluate(async()=>(await window.pointsSystem.getUserPoints('Avery','youtube')).pointsReserved||0)],[0,'Red',0],'a bet made on Heads was held by a flow and placed on Red');
  assert.ok((await said()).includes('@Avery That round just ended. No points spent.'),'the viewer is told the round ended');
  // The same message delivered a second time (two captures of one chat line overlap) finds the same arrival record and is
  // refused the same way; the first delivery did not use the record up.
  await handle({chatname:'Avery',type:'youtube',chatmessage:'!bet 6 1',textonly:true,meta:{messageId:'fixture-'+delayedId}});
  assert.equal((await round('predict')).count,0,'a second delivery of a held message bet on the replacement question');
  await said();
  // A saved flow that buys the tickets itself, after holding the message, is bound to the same round: Heads/Tails was
  // open when this message arrived, and the flow's purchase runs once Red/Blue has replaced it.
  await background.evaluate(()=>handleGiveawayAction('cancelgiveaway',{giveawayId:'predict'}));
  await background.evaluate(()=>handleGiveawayAction('resetgiveaway',{giveawayId:'predict'}));
  assert.equal((await swapRound('Heads,Tails')).ok,true);
  const heldByFlow={chatname:'Avery',type:'youtube',chatmessage:'heads please',textonly:true,meta:{messageId:'fixture-'+(++messageId)}};
  await arrive(heldByFlow);
  assert.equal((await swapRound('Red,Blue')).giveaway.config.options[0],'Red');
  const lateFlow=await background.evaluate(message=>handleGiveawayAction('buygiveawaytickets',{giveawayId:'predict',count:10,side:'1',operationId:'flow:'+JSON.stringify(['flow-2','buy',message.meta.messageId,'youtube'])},message),heldByFlow);
  assert.deepEqual([lateFlow.ok,(await round('predict')).count,await background.evaluate(async()=>(await window.pointsSystem.getUserPoints('Avery','youtube')).pointsReserved||0)],[false,0,0],'a flow that held a bet on Heads placed it on Red');
  // The host page reloads and the same message arrives again, looking new, with Red/Blue open. What it was answering is in
  // the wallet, not only in the page's memory, so the flow's purchase is refused again.
  await reload();
  await arrive(heldByFlow);
  const afterReload=await background.evaluate(message=>handleGiveawayAction('buygiveawaytickets',{giveawayId:'predict',count:10,side:'1',operationId:'flow:'+JSON.stringify(['flow-2','buy',message.meta.messageId,'youtube'])},message),heldByFlow);
  assert.deepEqual([afterReload.ok,(await round('predict')).count],[false,0],'a refused bet on Heads was placed on Red after the host reloaded');
  // Closing the game, giving it new answers and reopening it (no new round asked for) replaces the question just the same.
  await background.evaluate(()=>handleGiveawayAction('cancelgiveaway',{giveawayId:'predict'}));
  await background.evaluate(()=>handleGiveawayAction('resetgiveaway',{giveawayId:'predict'}));
  assert.equal((await swapRound('Heads,Tails')).ok,true);
  const beforeEdit={chatname:'Avery',type:'youtube',chatmessage:'!bet 6 1',textonly:true,meta:{messageId:'fixture-'+(++messageId)}};
  await arrive(beforeEdit);
  const reopened=await background.evaluate(async()=>{await handleGiveawayAction('closegiveaway',{giveawayId:'predict'});return handleGiveawayAction('startgiveaway',{giveawayId:'predict',config:{kind:'predict',ticketCost:1,maxTickets:10,options:'Red,Blue'}});});
  assert.deepEqual([reopened.ok,reopened.giveaway.open,reopened.giveaway.config.options[0]],[true,true,'Red']);
  await said();
  await handle(beforeEdit);
  assert.deepEqual([(await round('predict')).count,await said()],[0,['@Avery That round just ended. No points spent.']],'a bet on Heads landed on Red after the answers were edited');
  // And the same for a bet typed in chat: refused, then replayed after a reload.
  await reload();
  await arrive(beforeEdit);
  await handle(beforeEdit);
  assert.deepEqual([(await round('predict')).count,await said()],[0,[]],'a refused chat bet was placed, or answered a second time, after the host reloaded');
  // The host reloads while a message is still held, before it has reached the wallet at all. What it was answering was
  // written down when it arrived, so when the same message arrives again with Red/Blue open it is still a bet on Heads.
  await background.evaluate(()=>handleGiveawayAction('cancelgiveaway',{giveawayId:'predict'}));
  await background.evaluate(()=>handleGiveawayAction('resetgiveaway',{giveawayId:'predict'}));
  assert.equal((await swapRound('Heads,Tails')).ok,true);
  const interrupted={chatname:'Avery',type:'youtube',chatmessage:'!bet 5 1',textonly:true,meta:{messageId:'fixture-'+(++messageId)}};
  await arrive(interrupted);
  await reload();
  assert.equal((await swapRound('Red,Blue')).giveaway.config.options[0],'Red');
  await said();
  await arrive(interrupted);
  await handle(interrupted);
  assert.deepEqual([(await round('predict')).count,await said()],[0,['@Avery That round just ended. No points spent.']],'a reload during the hold moved a bet on Heads to Red');
  // The same for a message that is not a command at all, which a saved flow buys for after holding it. Nothing has to be
  // known about the flow when the message arrives: every arrival is written down.
  await background.evaluate(()=>handleGiveawayAction('cancelgiveaway',{giveawayId:'predict'}));
  await background.evaluate(()=>handleGiveawayAction('resetgiveaway',{giveawayId:'predict'}));
  assert.equal((await swapRound('Heads,Tails')).ok,true);
  const heldPlain={chatname:'Avery',type:'youtube',chatmessage:'heads for me',textonly:true,meta:{messageId:'fixture-'+(++messageId)}};
  const rewritten={chatname:'Avery',type:'youtube',chatmessage:'heads please',textonly:true,meta:{messageId:'fixture-'+(++messageId)}};
  await arrive(heldPlain);await arrive(rewritten);
  assert.equal(await background.evaluate(async message=>!!(await SSNGiveawayArrivals.read(giveawayMessageIdentity(message))),heldPlain),true,'the arrival of an ordinary message is in the store');
  await reload();
  assert.equal((await swapRound('Red,Blue')).giveaway.config.options[0],'Red');
  await said();
  await arrive(heldPlain);
  const afterInterrupt=await background.evaluate(message=>handleGiveawayAction('buygiveawaytickets',{giveawayId:'predict',count:5,side:'1',operationId:'flow:'+JSON.stringify(['fixture-buying-flow','buy',message.meta.messageId,'youtube'])},message),heldPlain);
  assert.deepEqual([afterInterrupt.ok,(await round('predict')).count],[false,0],'a reload during a flow\'s delay moved its purchase from Heads to Red');
  // And for a message a flow rewrites into a command (Modify Message) after holding it: the chat handler then sees !bet 5 1
  // under the same message, which was sent while Heads was open.
  await arrive(rewritten);
  await handle(Object.assign({},rewritten,{chatmessage:'!bet 5 1'}));
  assert.deepEqual([(await round('predict')).count,await said()],[0,['@Avery That round just ended. No points spent.']],'a message rewritten into a bet after a reload landed on Red');
  // A bet typed while no game was open is held to that. It stays out of a game opened later: with no reload, after a
  // reload, sent as HTML (!bet&nbsp;7 is a bet to the chat handler), or with a flow doing the buying.
  await background.evaluate(()=>handleGiveawayAction('cancelgiveaway',{giveawayId:'predict'}));
  const early=text=>({chatname:'Avery',type:'youtube',chatmessage:text,textonly:true,meta:{messageId:'fixture-'+(++messageId)}});
  const tooEarly=early('!bet 4 1'),tooEarlyHtml=Object.assign(early('!bet&nbsp;7&nbsp;1'),{textonly:false}),tooEarlyFlow=early('heads if it opens'),tooEarlySame=early('!bet 3 1');
  for(const message of [tooEarly,tooEarlyHtml,tooEarlyFlow,tooEarlySame])await arrive(message);
  await handle(tooEarly);
  await background.evaluate(()=>handleGiveawayAction('resetgiveaway',{giveawayId:'predict'}));
  assert.equal((await swapRound('Red,Blue')).ok,true);
  await handle(tooEarlySame);
  assert.equal((await round('predict')).count,0,'a bet typed before the game opened was placed when it did, with no reload');
  await reload();
  await background.evaluate(()=>handleGiveawayAction('startgiveaway',{giveawayId:'predict'}));
  await said();
  for(const message of [tooEarly,tooEarlyHtml]){await arrive(message);await handle(message);}
  await arrive(tooEarlyFlow);
  const earlyFlow=await background.evaluate(message=>handleGiveawayAction('buygiveawaytickets',{giveawayId:'predict',count:5,side:'1',operationId:'flow:'+JSON.stringify(['fixture-buying-flow','buy',message.meta.messageId,'youtube'])},message),tooEarlyFlow);
  state=await round('predict');
  assert.deepEqual([state.open,state.count,earlyFlow.ok,await said()],[true,0,false,[]],'a message sent before any game was open was bet after a reload');
  // Another part of the host holds a message at the very start of the pipeline (it waits to learn whether these same words
  // were its own forwarded reply). The round is noted before that wait, not after it.
  await background.evaluate(()=>handleGiveawayAction('cancelgiveaway',{giveawayId:'predict'}));
  await background.evaluate(()=>handleGiveawayAction('resetgiveaway',{giveawayId:'predict'}));
  assert.equal((await swapRound('Heads,Tails')).ok,true);
  await said();
  const waited=await background.evaluate(()=>{if(!window.ssnCommands||typeof window.ssnCommands.returned!=='function')return false;const real=window.ssnCommands.returned;window.__sendHeld=new Promise(release=>{window.__sendRelease=release;});window.ssnCommands.returned=function(){const self=this,args=arguments;window.ssnCommands.returned=real;return window.__sendHeld.then(()=>real.apply(self,args));};return true;});
  assert.equal(waited,true,'the forwarding check is there to be held up');
  const forwardedId=++messageId;
  await background.evaluate(id=>{window.__forwarded=processIncomingMessage({chatname:'Avery',type:'youtube',chatmessage:'!bet 5 1',textonly:true,meta:{messageId:'fixture-'+id}});},forwardedId);
  await recorded(forwardedId);
  assert.equal((await swapRound('Red,Blue')).giveaway.config.options[0],'Red');
  await background.evaluate(async()=>{window.__sendRelease();await window.__forwarded;});
  state=await round('predict');
  assert.deepEqual([state.count,state.config.options[0]],[0,'Red'],'a bet held at the start of the pipeline landed on Red');
  assert.ok((await said()).includes('@Avery That round just ended. No points spent.'));
  // An installation that has never run a giveaway keeps nothing in the store, but still notes arrivals in memory: a bet
  // typed then is not placed in the first game ever opened. (The flag and the host are put back as they were.)
  await background.evaluate(()=>handleGiveawayAction('cancelgiveaway',{giveawayId:'predict'}));
  const fresh=early('!bet 5 1');
  const logged=await background.evaluate(async message=>{const before=(await SSNGiveawayArrivals.recent(0)).length,used=giveawaysUsed,host=giveawayHost,session=giveawayHostSession,rounds=Array.from(giveawayRouting);giveawaysUsed=false;giveawaysUsedSettled=true;giveawayHost=null;giveawayHostSession=null;giveawayRouting.clear();await holdGiveawayArrival(message);const noted=giveawayArrivals.has(giveawayMessageIdentity(message))&&giveawayArrivals.get(giveawayMessageIdentity(message)).rounds.length===0,started=!!giveawayHost;giveawaysUsed=used;giveawayHost=host;giveawayHostSession=session;rounds.forEach(pair=>giveawayRouting.set(pair[0],pair[1]));return [noted,started,(await SSNGiveawayArrivals.recent(0)).length-before];},fresh);
  assert.deepEqual(logged,[true,false,0],'with no giveaway ever run: noted in memory as answering nothing, host not started, nothing written');
  await background.evaluate(()=>handleGiveawayAction('resetgiveaway',{giveawayId:'predict'}));
  assert.equal((await swapRound('Red,Blue')).ok,true);
  await said();
  await handle(fresh);
  assert.equal((await round('predict')).count,0,'a bet typed before the first giveaway ever was placed in it');
  // An installation that ran giveaways before this version has no flag saying so. The wallet's store is asked once, and from
  // the first message on its arrivals are written down like anyone's.
  const afterUpgrade=early('hello after the upgrade');
  const learned=await background.evaluate(async message=>{window.localStorage.removeItem('ssnGiveawaysUsed');giveawaysUsed=false;giveawaysUsedSettled=false;giveawaysUsedAsked=null;await holdGiveawayArrival(message);return [giveawaysUsed,window.localStorage.getItem('ssnGiveawaysUsed'),!!(await SSNGiveawayArrivals.read(giveawayMessageIdentity(message)))];},afterUpgrade);
  assert.deepEqual(learned,[true,'1',true],'an installation with giveaways from before this version was treated as never having run one');
  // A busy chat does not push an arrival out of memory: 25,000 later messages, and the bet typed before the game opened is
  // still held to that. And if memory ever does have to let go, the store is asked.
  await background.evaluate(()=>handleGiveawayAction('cancelgiveaway',{giveawayId:'predict'}));
  const beforeFlood=early('!bet 5 1');
  await arrive(beforeFlood);
  await background.evaluate(()=>{for(let i=0;i<25000;i++)noteGiveawayArrival({type:'flood',id:'flood-message-'+i+'-0123456789abcdef'});});
  await background.evaluate(()=>handleGiveawayAction('resetgiveaway',{giveawayId:'predict'}));
  assert.equal((await swapRound('Red,Blue')).ok,true);
  await said();
  await handle(beforeFlood);
  assert.deepEqual([(await round('predict')).count,await background.evaluate(()=>giveawayArrivals.size>25000)],[0,true],'25,000 later arrivals pushed an earlier one out, and its bet was placed');
  const letGo=early('!bet 6 1');
  await background.evaluate(()=>handleGiveawayAction('cancelgiveaway',{giveawayId:'predict'}));
  await arrive(letGo);
  await background.evaluate(message=>{giveawayArrivals.delete(giveawayMessageIdentity(message));giveawayArrivalLog.incomplete=true;},letGo);
  await background.evaluate(()=>handleGiveawayAction('resetgiveaway',{giveawayId:'predict'}));
  assert.equal((await swapRound('Red,Blue')).ok,true);
  await arrive(letGo);
  await handle(letGo);
  assert.equal((await round('predict')).count,0,'an arrival memory had let go of was not looked up in the store');
  await background.evaluate(()=>{giveawayArrivalLog.incomplete=false;});
  // The wallet is busy (a long transaction is open on it). The arrival is written all the same, at once: it has a store
  // of its own. Nothing was spent for it meanwhile.
  const whileBusy=early('!bet 7 1');
  const busy=await background.evaluate(async message=>{const host=await getGiveawayHost();let release;const until=new Promise(resolve=>{release=resolve;}),started=performance.now();
   const hold=host.transaction(async tx=>{let open=true;until.then(()=>{open=false;});while(open)await tx.get(tx.records.get('migration'));});
   await holdGiveawayArrival(message);const took=performance.now()-started,stored=!!(await SSNGiveawayArrivals.read(giveawayMessageIdentity(message)));release();await hold;return [stored,took<1000];},whileBusy);
  assert.deepEqual(busy,[true,true],'a busy wallet held up the note of an arrival');
  await background.evaluate(()=>handleGiveawayAction('cancelgiveaway',{giveawayId:'predict'}));
  await background.evaluate(()=>handleGiveawayAction('resetgiveaway',{giveawayId:'predict'}));
  assert.equal((await swapRound('Red,Blue')).ok,true);
  await said();
  // A command the chat handler answered itself, without the wallet: two betting games are open, so the viewer is asked
  // which one. After a reload the same message arrives again with only one game open. It was answered; it is not a new bet.
  await background.evaluate(()=>handleGiveawayAction('startgiveaway',{giveawayId:'derby2',config:{kind:'derby',ticketCost:1}}));
  const unclear={chatname:'Avery',type:'youtube',chatmessage:'!bet 3 1',textonly:true,meta:{messageId:'fixture-'+(++messageId)}};
  await arrive(unclear);
  await handle(unclear);
  assert.match((await said())[0],/^@Avery More than one game is open/);
  await background.evaluate(()=>handleGiveawayAction('cancelgiveaway',{giveawayId:'derby2'}));
  await reload();
  await arrive(unclear);
  await handle(unclear);
  assert.deepEqual([(await round('predict')).count,await said()],[0,[]],'a command the host had asked the viewer to clarify bet by itself after a reload');
  // A message this host never saw arrive (it came in before the host was keeping records) cannot spend points, whatever
  // is open by the time it is handled.
  // (The reload above locked the round, as a reload does. The host opens it again, unchanged.)
  assert.equal((await background.evaluate(()=>handleGiveawayAction('startgiveaway',{giveawayId:'predict'}))).giveaway.open,true);
  await said();
  await handle({chatname:'Avery',type:'youtube',chatmessage:'!bet 4 1',textonly:true,meta:{messageId:'fixture-never-arrived'}});
  assert.deepEqual([(await round('predict')).count,await said()],[0,['@Avery The game was not open when this message was sent. No points spent.']],'a message with no arrival record entered the game');
  // A message that arrived before any game was open does not bet in a game opened while a flow held it.
  await background.evaluate(()=>handleGiveawayAction('cancelgiveaway',{giveawayId:'predict'}));
  await background.evaluate(()=>{const real=window.eventFlowSystem.processMessage;window.__flowHeld=new Promise(release=>{window.__flowRelease=release;});window.eventFlowSystem.processMessage=async function(){await window.__flowHeld;window.eventFlowSystem.processMessage=real;return real.apply(this,arguments);};});
  const earlyId=++messageId;
  await background.evaluate(id=>{window.__delayed=processIncomingMessage({chatname:'Avery',type:'youtube',chatmessage:'!bet 6 1',textonly:true,meta:{messageId:'fixture-'+id}});},earlyId);
  await recorded(earlyId);
  await background.evaluate(()=>handleGiveawayAction('resetgiveaway',{giveawayId:'predict'}));
  assert.equal((await swapRound('Red,Blue')).ok,true);
  await background.evaluate(async()=>{window.__flowRelease();await window.__delayed;});
  assert.equal((await round('predict')).count,0,'a message sent before the game opened did not bet in it');
  await background.evaluate(()=>handleGiveawayAction('cancelgiveaway',{giveawayId:'predict'}));

  // ---- Slots: paid on the spot, one spin every few seconds per viewer ----
  await popup.locator('#giveaway-kind').selectOption('slots');
  assert.deepEqual(await popup.evaluate(()=>['giveaway-rtp','giveaway-duration','giveaway-maxbet'].map(id=>!!document.getElementById(id).getClientRects().length)),[true,false,true]);
  await start.click();
  await status('Open - 0 points played');
  money=await balances();
  await chat('Avery','!spin 10');
  await chat('Avery','!spin 10');
  await chat('Morgan','!spin');
  // The same spin through the remote API, as a bot or a deck key would send it.
  const viaApi=await background.evaluate(()=>handleStreamDeckBackgroundRequest({action:'spingiveaway',protocol:2,get:'api-spin',value:{giveawayId:'slots',count:5,operationId:'api-spin-1',actor:{chatname:'Sam',type:'youtube'}}}));
  assert.equal(viaApi.ok,true);
  state=await round('slots');
  assert.deepEqual([state.game.spins.length,state.game.staked,state.config.rtp],[3,25,95],'the second spin inside three seconds was not played');
  const afterSpins=await balances();
  assert.equal(afterSpins.total,money.total-state.game.staked+state.game.paid,'the slot machine books balance');
  // Twitch sends its own message ID in id, not in meta. The same message arriving again after the host page reloads is
  // still the same message. A reload gives the page a new capture epoch and an empty spin cooldown; both are set here.
  await background.evaluate(()=>window.pointsSystem.addPoints('Tess','twitch',100));
  const twitchSpin={chatname:'Tess',type:'twitch',chatmessage:'!spin 10',textonly:true,id:'a3f1c9d2-7b64-4e1f-9c0a-5d2e8f7b6a41'};
  await arrive(twitchSpin);
  await handle(twitchSpin);
  const stakedOnce=(await round('slots')).game.staked;
  assert.equal(stakedOnce,state.game.staked+10,'the Twitch spin was played');
  await background.evaluate(()=>{giveawayCaptureEpoch='a-later-page-load';giveawayArrivals.clear();SSNPointsGamesHost.reset();SSNPointsGamesHost.init(giveawayGameHooks());});
  await arrive(twitchSpin);
  await handle(twitchSpin);
  assert.equal((await round('slots')).game.staked,stakedOnce,'the same Twitch message was charged again after a reload');
  // One Twitch chat line captured two ways at once: the socket sends its ID in id with a user ID, the page capture sends
  // the same ID in meta.messageId with no user ID. It is one message and one spin.
  const bySocket={chatname:'Tess',type:'twitch',chatmessage:'!spin 10',textonly:true,id:'5b1e0c77-93ad-4f02-8d16-2c9a7e4f0b35',userid:'12345'};
  const byPage={chatname:'Tess',type:'twitch',chatmessage:'!spin 10',textonly:true,id:9001,meta:{messageId:'5b1e0c77-93ad-4f02-8d16-2c9a7e4f0b35'}};
  await background.evaluate(()=>{SSNPointsGamesHost.reset();SSNPointsGamesHost.init(giveawayGameHooks());});
  await arrive(bySocket);await arrive(byPage);
  await handle(bySocket);
  assert.equal(await background.evaluate(([a,b])=>{const hooks=giveawayGameHooks();return hooks.key(a)===hooks.key(b);},[bySocket,byPage]),true,'one viewer, one spin cooldown, however the chat is captured');
  await background.evaluate(()=>{SSNPointsGamesHost.reset();SSNPointsGamesHost.init(giveawayGameHooks());});
  await handle(byPage);
  assert.equal((await round('slots')).game.staked,stakedOnce+10,'one Twitch message captured two ways was charged twice');
  assert.equal(await background.evaluate(([a,b])=>giveawayMessageIdentity(a)===giveawayMessageIdentity(b),[bySocket,byPage]),true);
  // The host starts again (a reload) with the slot machine open. A spin that arrives while it is still reading its rounds
  // waits for them instead of seeing none.
  const duringStart={chatname:'Tess',type:'twitch',chatmessage:'!spin 5',textonly:true,id:'0d4c8b1e-6f2a-4e97-a3b5-9c7d1e2f4a60'};
  const stakedBeforeStart=(await round('slots')).game.staked;
  await background.evaluate(async message=>{SSNPointsGamesHost.reset();giveawayArrivals.clear();giveawayArrivalsRestored=null;giveawayHostSession=null;const starting=getGiveawayHost();await holdGiveawayArrival(message);await starting;await processGiveawayEntry(message);},duringStart);
  assert.equal((await round('slots')).game.staked,stakedBeforeStart+5,'a spin that arrived while the host was starting was lost');
  // The host's own counter IDs mean nothing after a reload, so the same number is a new message there.
  assert.deepEqual(await background.evaluate(()=>[giveawayMessageKey({id:'a3f1c9d2-7b64-4e1f-9c0a-5d2e8f7b6a41'}),giveawayMessageKey({id:41},1),giveawayMessageKey({id:'41'}),giveawayMessageKey({id:'short-id-0041'}),giveawayMessageKey({id:41,meta:{messageId:'n1'}}),giveawayMessageKey({})]),
   ['native:a3f1c9d2-7b64-4e1f-9c0a-5d2e8f7b6a41','capture:a-later-page-load:41','capture:a-later-page-load:41','capture:a-later-page-load:short-id-0041','native:n1',null]);

  // ---- Duels: a challenge, the call-out in chat, and an even flip ----
  await popup.locator('#giveaway-kind').selectOption('duel');
  await start.click();
  await status('Open - 0 waiting');
  await said();
  await chat('Avery','!duel @Morgan 40');
  assert.deepEqual(await said(),['@Morgan, Avery challenges you to a duel for 40 points. Type !accept or !decline.']);
  await chat('Sam','!accept');
  assert.match((await said())[0],/^@Sam /,'a challenge that names someone else cannot be taken');
  await chat('Morgan','!accept');
  state=await round('duel');
  assert.deepEqual([state.game.pending.length,state.game.results.length,state.game.results[0].stake],[0,1,40]);
  const afterDuel=await balances();
  assert.equal(afterDuel.total,afterSpins.total,'a duel neither made nor lost points');
  assert.equal(Math.abs(afterDuel.Avery-afterSpins.Avery),40);
  // An unanswered challenge is handed back by the host's own timer.
  await background.evaluate(()=>{window.__realNow=Date.now;});
  await chat('Sam','!duel 15');
  assert.equal((await round('duel')).game.pending.length,1);
  await background.evaluate(async()=>{const real=Date.now;Date.now=()=>real()+61000;try{await handleGiveawayAction('expireduels',{giveawayId:'duel'});}finally{Date.now=real;}});
  assert.equal((await round('duel')).game.pending.length,0);
  assert.equal((await balances()).total,afterDuel.total);
  // A reply held by a flow answers the challenge that was waiting when it was sent. Sam offers 5 to anyone and Morgan
  // accepts; while that message is held, Sam takes the offer back and Avery offers 80. Morgan is not put into that one.
  await chat('Sam','!duel 5');
  const reply={chatname:'Morgan',type:'youtube',chatmessage:'!accept',textonly:true,meta:{messageId:'fixture-'+(++messageId)}};
  await arrive(reply);
  await chat('Sam','!decline');
  await chat('Avery','!duel 80');
  await said();
  await handle(reply);
  state=await round('duel');
  assert.deepEqual([state.game.pending.length,state.game.pending[0].stake,state.game.results.length,await said()],[1,80,1,['@Morgan That challenge is no longer waiting. No points spent.']],'a held reply to a 5-point challenge settled an 80-point one');
  await chat('Avery','!decline');
  assert.deepEqual([(await round('duel')).game.pending.length,(await balances()).total],[0,afterDuel.total]);
  // A !decline sent when nothing was waiting was answered then. After a reload the same message arrives again while a new
  // challenge to that viewer is waiting. It does not cancel it.
  const oldDecline={chatname:'Morgan',type:'youtube',chatmessage:'!decline',textonly:true,meta:{messageId:'fixture-'+(++messageId)}};
  await said();
  await arrive(oldDecline);
  await handle(oldDecline);
  assert.deepEqual(await said(),['@Morgan There is no challenge waiting for you.']);
  await reload();
  await chat('Avery','!duel @Morgan 25');
  await said();
  await arrive(oldDecline);
  await handle(oldDecline);
  state=await round('duel');
  assert.deepEqual([state.game.pending.length,state.game.pending[0].stake,await said()],[1,25,[]],'an old !decline cancelled a challenge made after it');
  await chat('Avery','!decline');
  assert.deepEqual([(await round('duel')).game.pending.length,(await balances()).total],[0,afterDuel.total]);

  // ---- Crash, running itself: the countdown starts with the first bet, the host's timer flies it, and the next round opens ----
  await popup.locator('#giveaway-kind').selectOption('crash');
  await popup.locator('#giveaway-duration').fill('2');
  await popup.locator('[data-setting="giveawayLoop"]').locator('..').click();
  await start.click();
  await status('Open - 0 players');
  state=await round('crash');
  assert.deepEqual([state.endsAt,state.config.loop,state.config.durationSeconds],[null,true,2]);
  money=await balances();
  await chat('Sam','!bet 10 1.5x');
  const firstBet=messageId;
  state=await round('crash');
  assert.ok(state.endsAt>Date.now(),'the first bet started the countdown');
  assert.equal(state.entrants[0].target,150);
  const firstRound=state.roundId;
  for(let wait=0;wait<60&&state.status!=='completed';wait++){await new Promise(resolve=>setTimeout(resolve,250));state=await round('crash');}
  assert.deepEqual([state.roundId,state.status],[firstRound,'completed'],'the host timer closed the bets and flew the round');
  const crashed=state.game.result.crash,afterCrash=await balances();
  assert.equal(afterCrash.Sam-money.Sam,crashed>=150?5:-10,'a 1.5x cash-out at a crash of '+crashed);
  // The wait before the next round is the length of the show; the test calls it due.
  await background.evaluate(state=>SSNPointsGamesHost.next('crash',state),state);
  state=await round('crash');
  assert.ok(state.open&&state.roundId!==firstRound&&state.config.loop&&state.endsAt===null&&state.count===0,'the next round opened by itself and waits for a bet');
  // The chat message that bet in the last round turns up again: it is recognised, and bets nothing in this one.
  await said();
  await background.evaluate(id=>processGiveawayEntry({chatname:'Sam',type:'youtube',chatmessage:'!bet 10 1.5x',textonly:true,meta:{messageId:'fixture-'+id}}),firstBet);
  state=await round('crash');
  assert.deepEqual([state.count,state.endsAt,(await said()).length],[0,null,0],'a replayed message did not bet again');
  // Cancelling during the result is refused, because the round is paid, and still stops it from starting again.
  const secondRound=state.roundId;
  await chat('Sam','!bet 10 1.5');
  for(let wait=0;wait<60&&state.status!=='completed';wait++){await new Promise(resolve=>setTimeout(resolve,250));state=await round('crash');}
  assert.deepEqual([state.roundId,state.status],[secondRound,'completed']);
  await status('Finished - 1 player');
  await popup.locator('[data-giveaway-action="cancelgiveaway"]').click();
  await status('A completed draw cannot be cancelled');
  await background.evaluate(state=>SSNPointsGamesHost.next('crash',state),state);
  assert.deepEqual([(await round('crash')).roundId,(await round('crash')).status],[secondRound,'completed'],'the host stopped the game, so no new round opened');

  // ---- Many finished giveaways, a refused flow purchase, and a flow interrupted by a reload ----
  // Fifty cancelled giveaways sit ahead of the one open game. Its bets are still accepted.
  await background.evaluate(async()=>{for(let i=0;i<50;i++){await handleGiveawayAction('startgiveaway',{giveawayId:'old'+i,config:{keyword:'!old'+i}});await handleGiveawayAction('cancelgiveaway',{giveawayId:'old'+i});}return handleGiveawayAction('startgiveaway',{giveawayId:'pool',config:{kind:'jackpot',ticketCost:1,maxTickets:100}});});
  await said();
  await chat('Avery','!bet pool 7');
  assert.deepEqual([(await round('pool')).ticketCount,await said()],[7,[]],'fifty closed giveaways kept a bet out of the one open game');
  // A saved flow's purchase is refused for lack of points. The viewer then gets points and the same message arrives
  // again: that flow action was answered, and does not spend now. Another action for the message is its own question.
  await background.evaluate(()=>window.pointsSystem.addPoints('Penny','youtube',3));
  const short={chatname:'Penny',type:'youtube',chatmessage:'!bet pool 50',textonly:true,meta:{messageId:'fixture-'+(++messageId)}};
  const flowBuy=(node,count,message)=>background.evaluate(([node,count,message])=>handleGiveawayAction('buygiveawaytickets',{giveawayId:'pool',count:count,operationId:'flow:'+JSON.stringify(['flow-3',node,message.meta&&message.meta.messageId||message.id,message.type])},message),[node,count,message]);
  await arrive(short);
  const refusedBuy=await flowBuy('buy',50,short);
  assert.deepEqual([refusedBuy.ok,refusedBuy.error],[false,'Not enough points. This bet needs 50 points.']);
  await background.evaluate(()=>window.pointsSystem.addPoints('Penny','youtube',200));
  const retried=await flowBuy('buy',50,short);
  assert.deepEqual([retried.ok,retried.error,(await round('pool')).ticketCount],[false,'Not enough points. This bet needs 50 points.',7],'a flow spent a bet it had already refused');
  assert.equal((await flowBuy('bonus-buy',4,short)).ok,true,'a separate action for the same message was held back');
  assert.equal((await round('pool')).ticketCount,11);
  // The same when the purchase is refused because loyalty points are switched off: switching them back on does not send
  // the same message through.
  const whileOff={chatname:'Avery',type:'youtube',chatmessage:'buy me in',textonly:true,meta:{messageId:'fixture-'+(++messageId)}};
  await arrive(whileOff);
  await background.evaluate(()=>{settings.enablePointsSystem={setting:false};});
  const offBuy=await flowBuy('buy',6,whileOff);
  await background.evaluate(()=>{settings.enablePointsSystem={setting:true};});
  const onBuy=await flowBuy('buy',6,whileOff);
  assert.deepEqual([offBuy.ok,onBuy.ok,onBuy.error,(await round('pool')).ticketCount],[false,false,'Loyalty points are switched off. No points spent.',11],'switching points back on revived a refused purchase');
  // And when it is refused because host controls are off.
  const controlsOff={chatname:'Avery',type:'youtube',chatmessage:'buy me in too',textonly:true,meta:{messageId:'fixture-'+(++messageId)}};
  await arrive(controlsOff);
  await background.evaluate(()=>{settings.disablehost=true;});
  const lockedBuy=await flowBuy('buy',6,controlsOff),lockedHost=await background.evaluate(()=>handleGiveawayAction('closegiveaway',{giveawayId:'pool'}));
  await background.evaluate(()=>{settings.disablehost=false;});
  const unlockedBuy=await flowBuy('buy',6,controlsOff);
  assert.deepEqual([lockedBuy.error,lockedHost.error,unlockedBuy.ok,unlockedBuy.error,(await round('pool')).open,(await round('pool')).ticketCount],['Host controls are disabled.','Host controls are disabled.',false,'Host controls are disabled.',true,11],'switching host controls back on revived a refused purchase');
  // Tickets bought through chat under the version before this one are known by message. The same message coming back does
  // not buy again: not through the other capture of the chat, and not in a round opened since.
  const oldNative='c4f7a1d9-2b6e-4f80-9a3c-5e8d7b1f0a26',oldSocket='e9b2c6a4-7d1f-4a35-8c0e-2f6b9d4a1c73';
  await background.evaluate(async([a,b])=>{const host=await getGiveawayHost();await host.transaction(async tx=>{for(const operation of ['chat:'+JSON.stringify(['twitch','12345','native:'+a,'an-earlier-round']),'chat:'+JSON.stringify(['twitch','12345','capture:an-earlier-load:'+b,'an-earlier-round'])])tx.records.put({id:'operation:'+JSON.stringify([host.session,operation]),version:1,fingerprint:'x',roundKey:'x',roundId:'an-earlier-round',createdAt:1});});},[oldNative,oldSocket]);
  await reload();
  assert.equal((await background.evaluate(()=>handleGiveawayAction('startgiveaway',{giveawayId:'pool'}))).giveaway.open,true);
  await said();
  for(const again of [{chatname:'Tess',type:'twitch',chatmessage:'!ticket pool 5',textonly:true,id:9300,meta:{messageId:oldNative}},{chatname:'Tess',type:'twitch',chatmessage:'!ticket pool 5',textonly:true,id:oldSocket,userid:'12345'},{chatname:'Tess',type:'twitch',chatmessage:'!bet pool 5',textonly:true,id:9301,meta:{messageId:oldSocket}}]){await arrive(again);await handle(again);}
  assert.deepEqual([(await round('pool')).ticketCount,await said()],[11,[]],'a ticket bought under the earlier version was bought again');
  // The same holds across routes. A ticket purchase made through chat under the earlier version is not made again when the
  // message comes back and a saved flow's Buy tickets action picks it up; nor is one a flow made then made again by chat now.
  const paidByChat='a7d3f0c2-9e41-4b68-8f15-6c2e0b9d3a74',paidByFlow='f1c8e5b7-3a90-4d26-b7e4-0d9a6c2f8e31';
  await background.evaluate(async([chatId,flowId])=>{const host=await getGiveawayHost(),bought='["buygiveawaytickets","pool",null,null,5,null,null,null,["twitch","12345","Tess"]]';await host.transaction(async tx=>{for(const operation of ['chat:'+JSON.stringify(['twitch','12345','native:'+chatId,'an-earlier-round']),'flow:'+JSON.stringify(['an-earlier-flow','buy',flowId,'twitch'])])tx.records.put({id:'operation:'+JSON.stringify([host.session,operation]),version:1,fingerprint:bought,roundKey:'x',roundId:'an-earlier-round',createdAt:1});});},[paidByChat,paidByFlow]);
  await reload();
  assert.equal((await background.evaluate(()=>handleGiveawayAction('startgiveaway',{giveawayId:'pool'}))).giveaway.open,true);
  await said();
  const backThroughFlow={chatname:'Tess',type:'twitch',chatmessage:'!ticket pool 5',textonly:true,id:9400,meta:{messageId:paidByChat}};
  await arrive(backThroughFlow);
  const boughtAgain=await flowBuy('buy',5,backThroughFlow);
  const backThroughChat={chatname:'Tess',type:'twitch',chatmessage:'!bet pool 5',textonly:true,id:9401,meta:{messageId:paidByFlow}};
  await arrive(backThroughChat);await handle(backThroughChat);
  assert.deepEqual([boughtAgain.ok,boughtAgain.duplicate,(await round('pool')).ticketCount,await said()],[true,true,11,[]],'a purchase made under the earlier version was made again through the other route');
  const previousSessionMessage={...backThroughFlow,meta:{messageId:'previous-session-purchase'}};
  await background.evaluate(async message=>{
   const host=await getGiveawayHost();
   const operation='chat:'+JSON.stringify(['twitch','12345','native:'+message.meta.messageId,'old-round']);
   await host.transaction(tx=>tx.records.put({id:'operation:'+JSON.stringify(['other-session',operation]),version:1,
    fingerprint:JSON.stringify(['buygiveawaytickets','pool',null,null,5,null,null,null,['twitch','12345','Tess']]),roundKey:'old-pool',roundId:'old-round',createdAt:1}));
  },previousSessionMessage);
  await reload();
  await background.evaluate(()=>handleGiveawayAction('startgiveaway',{giveawayId:'pool'}));
  await arrive(previousSessionMessage);
  const previousSessionBuy=await flowBuy('buy',5,previousSessionMessage);
  assert.deepEqual([previousSessionBuy.duplicate,previousSessionBuy.giveaway,(await round('pool')).ticketCount],[true,null,11],'a session change allowed a second purchase');
  // An upgrade from the previous commit, which kept its arrival log in the wallet's store. It had noted this message while
  // Heads was open. The host starts in this version, Red/Blue replaces the question, and the message arrives again: what
  // the old log said is carried over, not thrown away, so the bet is still a bet on Heads.
  await background.evaluate(()=>handleGiveawayAction('cancelgiveaway',{giveawayId:'predict'}));
  await background.evaluate(()=>handleGiveawayAction('resetgiveaway',{giveawayId:'predict'}));
  assert.equal((await swapRound('Heads,Tails')).ok,true);
  const notedBefore={chatname:'Avery',type:'youtube',chatmessage:'!bet predict 5 1',textonly:true,meta:{messageId:'fixture-'+(++messageId)}};
  await background.evaluate(async message=>{const host=await getGiveawayHost(),heads=giveawayRouting.get('predict');
   await host.transaction(async tx=>{tx.records.put({id:'operation:'+JSON.stringify(['arrived',Date.now(),'previous-load:1']),version:1,createdAt:Date.now(),entries:[[giveawayMessageIdentity(message),Date.now()-2000,0]],sets:[[{giveawayId:'predict',roundId:heads.roundId,open:true,status:'open',keyword:heads.keyword,config:heads.config,pending:null}]]});});},notedBefore);
  await background.evaluate(()=>{
   const transaction=IDBDatabase.prototype.transaction;
   IDBDatabase.prototype.transaction=function(stores,mode){
    const tx=transaction.apply(this,arguments);
    if(this.name==='ssnGiveawayArrivals'&&mode==='readwrite'){
     IDBDatabase.prototype.transaction=transaction;
     queueMicrotask(()=>tx.abort());
    }
    return tx;
   };
  });
  await reload();
  assert.deepEqual(await background.evaluate(async message=>{
   const host=await getGiveawayHost();
   await host.forget(GIVEAWAY_ARRIVAL_MEMORY);
   return [(await host.earlierArrivals(GIVEAWAY_ARRIVAL_MEMORY)).length,await SSNGiveawayArrivals.read(giveawayMessageIdentity(message))];
  },notedBefore),[1,null],'cleanup discarded the only copy after the arrival-store transaction aborted');
  await reload();
  assert.equal((await swapRound('Red,Blue')).giveaway.config.options[0],'Red');
  await said();
  await arrive(notedBefore);
  await handle(notedBefore);
  assert.deepEqual([(await round('predict')).count,await said()],[0,['@Avery That round just ended. No points spent.']],'an upgrade threw away what the previous version had noted, and a bet on Heads went on Red');
  assert.deepEqual(await background.evaluate(async message=>{const host=await getGiveawayHost();return [(await host.earlierArrivals(3600000)).length,!!(await SSNGiveawayArrivals.read(giveawayMessageIdentity(message)))];},notedBefore),[0,true],'the earlier log was not moved to the arrival store');
  await background.evaluate(()=>handleGiveawayAction('cancelgiveaway',{giveawayId:'predict'}));
  // (That reload locked the jackpot too, as a reload does. The host opens it again, unchanged.)
  assert.equal((await background.evaluate(()=>handleGiveawayAction('startgiveaway',{giveawayId:'pool'}))).giveaway.open,true);
  // A flow with two purchases is interrupted by a reload after the first. The message comes back through the other
  // capture of the same chat (the socket, which also knows the user ID): the first purchase is recognised, the second runs.
  const native='7c2d9e41-0a5b-4f63-b8d7-3e1f6a9c2b50';
  const viaPage={chatname:'Tess',type:'twitch',chatmessage:'two purchases',textonly:true,id:9100,meta:{messageId:native}};
  const viaSocket={chatname:'Tess',type:'twitch',chatmessage:'two purchases',textonly:true,id:native,userid:'12345'};
  await arrive(viaPage);
  assert.equal((await flowBuy('first',5,viaPage)).ok,true);
  await reload();
  assert.equal((await background.evaluate(()=>handleGiveawayAction('startgiveaway',{giveawayId:'pool'}))).giveaway.open,true);
  await arrive(viaSocket);
  const firstAgain=await flowBuy('first',5,viaSocket),second=await flowBuy('second',7,viaSocket);
  assert.deepEqual([firstAgain.ok,firstAgain.duplicate,second.ok,(await round('pool')).ticketCount],[true,true,true,23],'a flow interrupted by a reload was stopped by the other capture of the same message');
  const oldSocketFlow={...viaSocket,id:'bc25e0de-87de-410d-b10d-4d3d6e761c3a',chatmessage:'!ticket pool 5'};
  const freeFlow={...viaPage,meta:{messageId:'old-free-tickets'},chatmessage:'!ticket pool 5'};
  await background.evaluate(async([socket,free])=>{
   const host=await getGiveawayHost(),operation='flow:'+JSON.stringify(['flow-3','first','1795883744390-0.52731:'+socket.id,'twitch']);
   await host.run('buygiveawaytickets',{giveawayId:'pool',count:5,operationId:operation},socket);
   await host.transaction(async tx=>{
    const key=id=>'operation:'+JSON.stringify([host.session,id]);
    const receipt=await tx.get(tx.records.get(key(operation)));
    delete receipt.pointsCharged;
    tx.records.put(receipt);
    const oldRound={version:1,roundId:'old-free-round',roundKey:host.key('free')};
    const opening=(cost,at)=>({...oldRound,id:key('free-open-'+at),createdAt:at,
     fingerprint:JSON.stringify(['startgiveaway','free',null,{ticketCost:cost},null,null,null,null,null])});
    tx.records.put(opening(0,1));
    tx.records.put({...oldRound,id:key('flow:'+JSON.stringify(['flow-3','free',free.meta.messageId,'twitch'])),createdAt:2,
     fingerprint:JSON.stringify(['buygiveawaytickets','free',null,null,5,null,null,null,['twitch','12345','Tess']])});
    tx.records.put(opening(3,3));
   });
  },[oldSocketFlow,freeFlow]);
  await reload();
  await background.evaluate(()=>handleGiveawayAction('startgiveaway',{giveawayId:'pool'}));
  await arrive(oldSocketFlow);
  await handle(oldSocketFlow);
  assert.equal((await round('pool')).ticketCount,28,'chat repeated a purchase whose flow receipt used a page-prefixed Twitch ID');
  const oldNode=await flowBuy('first',5,oldSocketFlow),nextNode=await flowBuy('second',7,oldSocketFlow);
  assert.deepEqual([oldNode.duplicate,nextNode.ok,!!nextNode.duplicate,(await round('pool')).ticketCount],[true,true,false,35],'a resumed flow should run only the unfinished purchase');
  await arrive(freeFlow);
  await handle(freeFlow);
  assert.equal((await round('pool')).ticketCount,40,'zero-cost flow tickets blocked a paid chat command after a price change');
  await background.evaluate(()=>handleGiveawayAction('cancelgiveaway',{giveawayId:'pool'}));

  // ---- Jackpot from stored settings, as a remote button would start it ----
  await popup.locator('#giveaway-kind').selectOption('jackpot');
  await popup.locator('[data-setting="giveawayLoop"]').locator('..').click();
  await popup.locator('#giveaway-duration').fill('0');
  await popup.locator('#giveaway-bonus').fill('25');
  await popup.locator('#giveaway-bonus').press('Tab');
  await background.waitForFunction(()=>settings.giveawayKind&&settings.giveawayKind.optionsetting==='jackpot'&&getNumericSettingValue('giveawayBonus',0)===25&&getNumericSettingValue('giveawayMaxBet',0)===200&&!getSettingFlag('giveawayLoop'));
  state=(await background.evaluate(()=>handleGiveawayAction('startgiveaway',{giveawayId:'friday'}))).giveaway;
  assert.deepEqual([state.config.kind,state.config.ticketCost,state.config.maxTickets,state.config.prizePoints,state.config.winnerCount],['jackpot',1,200,25,1]);
  money=await balances();
  // An Event Flow action placed this message's bet already; the chat handler must not place it again.
  await background.evaluate(()=>processGiveawayEntry({chatname:'Sam',type:'youtube',chatmessage:'!bet friday 10',textonly:true,meta:{messageId:'fixture-flow',giveawayHandled:['friday']}}));
  assert.equal((await round('friday')).count,0,'a bet Event Flow handled was not placed twice');
  await chat('Avery','!bet friday 30');
  // The same purchase arrives a second time from an Event Flow that runs after "Continue asynchronously": the chat
  // handler has already placed it, so the flow's copy changes nothing.
  const flowCopy=await background.evaluate(id=>handleGiveawayAction('buygiveawaytickets',{giveawayId:'friday',count:30,operationId:'flow:'+JSON.stringify(['flow-1','node-1','fixture-'+id,'youtube'])},{chatname:'Avery',type:'youtube',chatmessage:'!bet friday 30',textonly:true,meta:{messageId:'fixture-'+id}}),messageId);
  assert.deepEqual([flowCopy.ok,flowCopy.duplicate,(await round('friday')).ticketCount],[true,true,30],'an asynchronous flow charged the same bet again');
  // And the other way round: the flow gets there first, then the chat handler sees the same message without a marker.
  const flowFirst={chatname:'Sam',type:'youtube',chatmessage:'!bet friday 10',textonly:true,meta:{messageId:'fixture-flow-first'}};
  await arrive(flowFirst);
  await background.evaluate(message=>handleGiveawayAction('buygiveawaytickets',{giveawayId:'friday',count:10,operationId:'flow:'+JSON.stringify(['flow-1','node-1','fixture-flow-first','youtube'])},message),flowFirst);
  await handle(flowFirst);
  assert.equal((await round('friday')).ticketCount,40,'the chat handler charged a bet a flow had already placed');
  // Tickets bought the older way, with !ticket.
  const ticketMessage={chatname:'Sam',type:'youtube',chatmessage:'!ticket friday 5',textonly:true,meta:{messageId:'fixture-ticket'}};
  await arrive(ticketMessage);
  await handle(ticketMessage);
  assert.equal((await round('friday')).ticketCount,45);
  await chat('Morgan','!bet 20');
  state=(await background.evaluate(()=>handleGiveawayAction('drawgiveaway',{giveawayId:'friday'}))).giveaway;
  assert.deepEqual([state.winners.length,state.winners[0].points,(await balances()).total],[1,90,money.total+25],'the pot and the bonus went to one player');
  // The next round opens and the same !ticket message arrives again: it is the same message, and buys nothing.
  await background.evaluate(async()=>{await handleGiveawayAction('resetgiveaway',{giveawayId:'friday'});return handleGiveawayAction('startgiveaway',{giveawayId:'friday'});});
  await said();
  await background.evaluate(message=>processGiveawayEntry(message),ticketMessage);
  state=await round('friday');
  assert.deepEqual([state.open,state.count,(await said()).length,(await balances()).total],[true,0,0,money.total+25],'a replayed !ticket message bought again in the next round');
  await background.evaluate(()=>handleGiveawayAction('cancelgiveaway',{giveawayId:'friday'}));
  // A flow bet for a message that named no game. That game is then closed and another opened, and the message arrives
  // again at the chat handler with no marker on it. It has spent its points once: it bets nothing in the other game.
  await background.evaluate(async()=>{await handleGiveawayAction('resetgiveaway',{giveawayId:'friday'});return handleGiveawayAction('startgiveaway',{giveawayId:'friday'});});
  const unnamed={chatname:'Morgan',type:'youtube',chatmessage:'!bet 5',textonly:true,meta:{messageId:'fixture-flow-unnamed'}};
  await arrive(unnamed);
  const byFlow=await background.evaluate(message=>handleGiveawayAction('buygiveawaytickets',{giveawayId:'friday',count:5,operationId:'flow:'+JSON.stringify(['flow-1','node-1','fixture-flow-unnamed','youtube'])},message),unnamed);
  assert.deepEqual([byFlow.ok,byFlow.giveaway.ticketCount],[true,5]);
  await background.evaluate(async()=>{await handleGiveawayAction('closegiveaway',{giveawayId:'friday'});return handleGiveawayAction('startgiveaway',{giveawayId:'saturday',config:{kind:'jackpot',ticketCost:1}});});
  await said();
  await background.evaluate(message=>processGiveawayEntry(message),unnamed);
  assert.deepEqual([(await round('saturday')).open,(await round('saturday')).count,await background.evaluate(async()=>(await window.pointsSystem.getUserPoints('Morgan','youtube')).pointsReserved),(await said()).length],[true,0,5,0],'a message a flow had bet with bet again in the game opened afterwards');
  await background.evaluate(async()=>{await handleGiveawayAction('cancelgiveaway',{giveawayId:'friday'});await handleGiveawayAction('cancelgiveaway',{giveawayId:'saturday'});});

  // With points switched off nothing can be bet.
  const off=await background.evaluate(async()=>{settings.enablePointsSystem={setting:false};try{return await handleGiveawayAction('spingiveaway',{giveawayId:'slots',count:1},{chatname:'Avery',type:'youtube'});}finally{settings.enablePointsSystem={setting:true};}});
  assert.equal(off.ok,false);
  // ---- A complete backup with a duel stake still waiting, restored through the manager page on a fresh host ----
  await chat('Sam','!duel 25');
  const held=await background.evaluate(async()=>{const u=await window.pointsSystem.getUserPoints('Sam','youtube');return {reserved:u.pointsReserved,free:u.points-u.pointsSpent,data:await window.pointsSystem.exportAllPoints()};});
  assert.equal(held.reserved,25);
  const freshHost=await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(),'ssn-points-games-restored-')),{channel:'chromium',headless:true,args:['--load-extension='+root,'--disable-extensions-except='+root]});
  try {
   await freshHost.route(/^https?:/,route=>route.abort());
   const freshWorker=freshHost.serviceWorkers()[0] || await freshHost.waitForEvent('serviceworker');
   const freshId=new URL(freshWorker.url()).host;
   let freshBackground;
   for(let attempt=0;attempt<100;attempt++){freshBackground=freshHost.pages().find(p=>p.url().includes('/background.html'));if(freshBackground)break;await new Promise(resolve=>setTimeout(resolve,100));}
   assert(freshBackground,'The fresh host background page is open');
   await freshBackground.waitForFunction(()=>window.pointsSystem&&typeof getGiveawayHost==='function');
   const recovery=await freshHost.newPage();
   await recovery.goto('chrome-extension://'+freshId+'/giveaway-control.html?giveaway=duel');
   await recovery.waitForFunction(()=>!document.getElementById('refresh').disabled);
   await recovery.locator('#recover').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(held.data)});
   await recovery.waitForFunction(()=>document.getElementById('status').textContent.startsWith('Recovered '));
   const back=await freshBackground.evaluate(async()=>{const u=await window.pointsSystem.getUserPoints('Sam','youtube');return {reserved:u.pointsReserved||0,free:u.points-u.pointsSpent};});
   assert.deepEqual(back,{reserved:0,free:held.free+25},'the waiting duel stake came back with the restore, with no timer or restart needed');
  } finally { await freshHost.close(); }
  for(const colorScheme of ['light','dark']){
   await popup.emulateMedia({colorScheme});
   await popup.waitForTimeout(400);
   await popup.locator('#wrapper-giveaway-options').locator('..').screenshot({path:path.join(os.tmpdir(),'ssn-points-games-popup-'+colorScheme+'.png')});
  }
 } finally { await context.close(); }
}
// A saved flow that buys tickets must give the wallet the same operation for the same chat message, whether the source put
// its ID in meta.messageId (a page capture) or in id (the Twitch socket), and must keep the form it has always used for
// meta.messageId. The host's own naming function is read straight out of background.js.
async function flowReceipts(){
 const host=fs.readFileSync('background.js','utf8'),from=host.indexOf('function giveawayMessageKey(message) {'),to=host.indexOf('\n}',from);
 assert.ok(from>0&&to>from,'the host names messages in giveawayMessageKey');
 const calls=[];
 const sandbox={window:{location:{search:''},handleGiveawayAction:async(action,value,actor)=>{calls.push({action,value,actor});return {ok:true};}},console:{warn(){}},setTimeout,clearTimeout,setInterval,clearInterval,indexedDB:{open:()=>({})}};
 vm.createContext(sandbox);
 vm.runInContext("var giveawayCaptureEpoch='this-page-load';"+host.slice(from,to+2)+'\nwindow.giveawayMessageKey=giveawayMessageKey;'+fs.readFileSync('actions/EventFlowSystem.js','utf8')+'\nwindow.EFS=EventFlowSystem;',sandbox);
 const system=Object.create(sandbox.window.EFS.prototype);
 const node={id:'buy',actionType:'giveawayControl',config:{command:'buygiveawaytickets',giveawayId:'friday',count:5}},flow={id:'flow-1'},native='a3f1c9d2-7b64-4e1f-9c0a-5d2e8f7b6a41';
 await system.executeAction(node,{chatname:'Tess',type:'twitch',id:native,userid:'12345'},flow);
 await system.executeAction(node,{chatname:'Tess',type:'twitch',id:77,meta:{messageId:native}},flow);
 assert.equal(calls[0].value.operationId,calls[1].value.operationId,'one message, one operation, in either shape');
 assert.equal(calls[0].value.operationId,'flow:'+JSON.stringify(['flow-1','buy',native,'twitch']),'and in the form meta.messageId has always given');
 await system.executeAction(node,{chatname:'Tess',type:'twitch',id:77},flow);
 await system.executeAction(node,{chatname:'Tess',type:'twitch',id:78},flow);
 assert.notEqual(calls[2].value.operationId,calls[3].value.operationId);
 assert.match(calls[2].value.operationId,/:77"/,'the host counter is still tied to the page load');
}
(async()=>{
 await chatCommands();
 await flowReceipts();
 const browser=await chromium.launch({headless:true});
 try {
  const page=await browser.newPage();
  await page.route('http://economy.test/**',r=>r.fulfill({body:'<!doctype html><title>Isolated points games tests</title>',contentType:'text/html'}));
  await page.goto('http://economy.test/');
  const source=fs.readFileSync('points.js','utf8');
  await page.addScriptTag({content:'const POINTS_MS_PER_MINUTE=60000,POINTS_MS_PER_HOUR=3600000;'+source.slice(source.indexOf('class PointsSystem {'),source.indexOf('\nconst configuredPointsPerEngagement'))+';window.PointsSystem=PointsSystem;'});
  await page.addScriptTag({content:fs.readFileSync('shared/giveaway/service.js','utf8')});
  await page.addScriptTag({content:fs.readFileSync('shared/giveaway/arrivals.js','utf8')});
  const summary=await page.evaluate(async()=>{
   const wallet=new PointsSystem({dbName:'isolated-points-games'});
   await wallet.ensureDB();
   const host=new SSNGiveawayService(wallet,'fixture');
   const who=(name,type,extra)=>Object.assign({chatname:name,type:type||'youtube',userid:name.toLowerCase(),chatimg:'https://example.test/'+name+'.png'},extra||{});
   const A=who('Avery'),B=who('Morgan','twitch'),C=who('Sam','kick'),D=who('Riley');
   const check=(ok,message)=>{if(!ok)throw new Error(message);};
   const fails=async(work,message)=>{let failed=false;try{await work();}catch(_){failed=true;}check(failed,message);};
   const user=actor=>wallet.getUserPoints(actor.chatname,actor.type);
   const balance=async actor=>{const u=await user(actor);return u.points-u.pointsSpent;};
   const total=async()=>{let sum=0;for(const actor of [A,B,C,D]){const u=await user(actor);check(!u.pointsReserved,'A stake is still held for '+actor.chatname);sum+=u.points-u.pointsSpent;}return sum;};
   for(const actor of [A,B,C,D])await wallet.addPoints(actor.chatname,actor.type,1000);
   const bet=(id,actor,count,extra,op)=>host.run('buygiveawaytickets',Object.assign({giveawayId:id,count:count,operationId:op},extra||{}),actor);

   const smallWallet=who('SmallBalance');
   await wallet.addPoints(smallWallet.chatname,smallWallet.type,37.6);
   for(const kind of ['predict','derby','crash']){
    const id='topup-'+kind, choice=kind==='crash'?{target:250}:{side:'1'};
    await host.run('startgiveaway',{giveawayId:id,config:{kind,ticketCost:1,maxTickets:100,options:['Yes','No']}});
    for(const [actor,expected] of [[A,100],[smallWallet,37]]){
     await bet(id,actor,20,choice);
     const source={route:'chat',id:id+actor.userid};
     await bet(id,actor,'all',Object.assign({source},choice));
     check((await user(actor)).pointsReserved===expected,kind+' all-in held the wrong amount');
    }
    await host.run('cancelgiveaway',{giveawayId:id});
   }

   // Older game types keep exactly the settings they had.
   const plain=(await host.run('startgiveaway',{giveawayId:'plain',config:{}})).giveaway;
   check(!('rtp' in plain.config)&&!('options' in plain.config)&&!plain.game,'A plain giveaway gained game settings');
   check(!('img' in ((await host.run('entergiveaway',{giveawayId:'plain'},A)).giveaway.entrants[0])),'A plain giveaway entry gained game fields');

   // ---- Predictions: named answers, the host picks the result, winners split the losing stakes ----
   await fails(()=>host.run('startgiveaway',{giveawayId:'p',config:{kind:'predict',ticketCost:1,options:'Only one'}}),'A prediction with one answer was accepted');
   await fails(()=>host.run('startgiveaway',{giveawayId:'p',config:{kind:'predict',ticketCost:2,options:'Yes,No'}}),'A prediction with a ticket price was accepted');
   await host.run('startgiveaway',{giveawayId:'p',config:{kind:'predict',ticketCost:1,maxTickets:500,title:'Win this match?',options:['Yes','No','Draw']}});
   await bet('p',A,30,{side:'1'},'p-a');
   check((await bet('p',A,30,{side:'1'},'p-a')).duplicate,'A repeated bet was not recognised');
   await bet('p',B,10,{side:'1'});
   await bet('p',C,20,{side:'2'});
   await bet('p',D,15,{side:'3'});
   await fails(()=>bet('p',A,5,{side:'2'}),'A bettor changed sides');
   await fails(()=>bet('p',A,5,{side:'4'}),'A bet on an answer that does not exist was accepted');
   await fails(()=>bet('p',A,5,{}),'A bet with no answer was accepted');
   await fails(()=>bet('p',A,600,{side:'1'}),'A bet above the limit was accepted');
   await fails(()=>bet('p',who('Bot','youtube',{bot:true}),5,{side:'1'}),'A bot placed a bet');
   await fails(()=>host.run('grantgiveawaytickets',{giveawayId:'p',count:5,side:'1'},A),'A free stake was granted in a points game');
   check((await user(A)).pointsReserved===30&&await balance(A)===970,'The stake was not held');
   let state=(await host.run('getgiveawaystate',{giveawayId:'p'})).giveaway;
   check(state.game.pot===75&&state.game.pools['1'].stake===40&&state.game.pools['1'].count===2&&state.entrants[0].img==='https://example.test/Avery.png'&&state.entrants[0].side==='1','The public pools are wrong');
   await fails(()=>host.run('drawgiveaway',{giveawayId:'p'}),'A prediction was settled without a result');
   await fails(()=>host.run('drawgiveaway',{giveawayId:'p',outcome:'9'}),'A prediction was settled with an answer that does not exist');
   state=(await host.run('drawgiveaway',{giveawayId:'p',outcome:'1',operationId:'p-draw'})).giveaway;
   check((await host.run('drawgiveaway',{giveawayId:'p',outcome:'1',operationId:'p-draw'})).duplicate,'A repeated settlement was not recognised');
   // 35 losing points shared 30:10 is 26.25 and 8.75: the spare point goes to the larger remainder.
   check(await balance(A)===1026&&await balance(B)===1009&&await balance(C)===980&&await balance(D)===985,'The pot was shared wrongly');
   check(state.status==='completed'&&state.outcome==='Yes'&&state.game.result.side==='1'&&state.winners[0].name==='Avery'&&state.winners[0].points===56,'The result was recorded wrongly');
   check(await total()===4000,'A prediction created or destroyed points');
   await fails(()=>host.run('cancelgiveaway',{giveawayId:'p'}),'A settled prediction was cancelled');
   // Nobody picked the answer: every stake goes back.
   await host.run('resetgiveaway',{giveawayId:'p'});
   await host.run('startgiveaway',{giveawayId:'p',config:{kind:'predict',ticketCost:1,options:'Yes,No'}});
   await bet('p',C,40,{side:'1'});
   state=(await host.run('drawgiveaway',{giveawayId:'p',outcome:'2'})).giveaway;
   check(state.game.result.refunded===true&&!state.winners.length&&await balance(C)===980,'An unbacked result did not refund');

   // ---- Lifetime totals: winning back an earlier loss is not newly earned points ----
   check((await user(C)).points===1000&&(await user(C)).pointsSpent===20&&(await user(C)).wagerNet===-20,'A loss was not recorded as a wager');
   await host.run('resetgiveaway',{giveawayId:'p'});
   await host.run('startgiveaway',{giveawayId:'p',config:{kind:'predict',ticketCost:1,options:'Yes,No'}});
   await bet('p',C,30,{side:'1'});await bet('p',D,30,{side:'2'});
   await host.run('drawgiveaway',{giveawayId:'p',outcome:'1'});
   let c=await user(C);
   check(c.points===1010&&c.pointsSpent===0&&c.wagerNet===10,'Winnings were counted as new points before earlier losses were made good: '+JSON.stringify([c.points,c.pointsSpent,c.wagerNet]));
   check(await total()===4000,'Points were created or destroyed');

   // A choice sent as the number 1 is the same choice as the text "1": both are paid when answer 1 wins.
   await host.run('resetgiveaway',{giveawayId:'p'});
   await host.run('startgiveaway',{giveawayId:'p',config:{kind:'predict',ticketCost:1,options:'Yes,No'}});
   const typed={A:await balance(A),B:await balance(B),D:await balance(D)};
   await bet('p',A,10,{side:1});await bet('p',B,15,{side:'1'});await bet('p',D,25,{side:2});
   state=(await host.run('getgiveawaystate',{giveawayId:'p'})).giveaway;
   check(state.game.pools['1'].count===2&&state.game.pools['1'].stake===25&&state.entrants.every(e=>typeof e.side==='string'),'A numeric choice was stored apart from the same choice as text');
   await fails(()=>bet('p',A,5,{side:'2'}),'A bettor who chose by number changed sides');
   await host.run('drawgiveaway',{giveawayId:'p',outcome:1});
   check(await balance(A)===typed.A+10&&await balance(B)===typed.B+15&&await balance(D)===typed.D-25&&await total()===4000,'A correct bet sent as a number was not paid');
   // A round is its rules. Closed, given new answers and reopened before anyone bet, it is a different round with a new
   // ID, so a bet still on its way to the old question is refused. Reopened unchanged, it is the same round.
   await host.run('startgiveaway',{giveawayId:'edit',config:{kind:'predict',ticketCost:1,options:'Heads,Tails'}});
   const asked=(await host.run('closegiveaway',{giveawayId:'edit'})).giveaway;
   const same=(await host.run('startgiveaway',{giveawayId:'edit',config:{kind:'predict',ticketCost:1,options:'Heads,Tails'}})).giveaway;
   check(same.roundId===asked.roundId,'Reopening a round unchanged gave it a new ID');
   await host.run('closegiveaway',{giveawayId:'edit'});
   const edited=(await host.run('startgiveaway',{giveawayId:'edit',config:{kind:'predict',ticketCost:1,options:'Red,Blue'}})).giveaway;
   check(edited.roundId!==asked.roundId&&edited.generation>asked.generation&&edited.open,'New answers left the round with its old ID');
   await fails(()=>host.run('buygiveawaytickets',{giveawayId:'edit',roundId:asked.roundId,count:6,side:'1'},A),'A bet on Heads was accepted by the round that now asks Red or Blue');
   check(!(await user(A)).pointsReserved,'A refused bet held points');
   await host.run('cancelgiveaway',{giveawayId:'edit'});
   // Win, lose, win: the same 50 points are counted once in the lifetime total, however often they change hands.
   const X=who('Xena'),Y=who('Yann');
   for(const actor of [X,Y])await wallet.addPoints(actor.chatname,actor.type,1000);
   for(const outcome of ['1','2','1']){
    await host.run('resetgiveaway',{giveawayId:'p'});
    await host.run('startgiveaway',{giveawayId:'p',config:{kind:'predict',ticketCost:1,options:'Yes,No'}});
    await bet('p',X,50,{side:'1'});await bet('p',Y,50,{side:'2'});
    await host.run('drawgiveaway',{giveawayId:'p',outcome:outcome});
   }
   const x=await user(X),y=await user(Y);
   check(x.points===1050&&x.pointsSpent===0&&x.wagerNet===50,'Winning the same points twice raised the lifetime total: '+JSON.stringify([x.points,x.pointsSpent,x.wagerNet]));
   check(y.points===1000&&y.pointsSpent===50&&y.wagerNet===-50,'The other side of those bets is wrong: '+JSON.stringify([y.points,y.pointsSpent,y.wagerNet]));
   // ---- Derby: the whole finishing order is drawn on the host; the pot is shared the same way ----
   await fails(()=>host.run('startgiveaway',{giveawayId:'d',config:{kind:'derby',ticketCost:1,loop:true}}),'A self-running derby with no betting time was accepted');
   state=(await host.run('startgiveaway',{giveawayId:'d',config:{kind:'derby',ticketCost:1,durationSeconds:30,loop:true,lanes:4}})).giveaway;
   check(state.endsAt===null&&state.config.loop===true&&state.config.lanes===4,'The derby countdown started before anyone bet');
   state=(await bet('d',A,10,{side:'1'})).giveaway;
   check(state.endsAt>Date.now()+25000,'The first bet did not start the countdown');
   const firstDeadline=state.endsAt;
   state=(await bet('d',B,10,{side:'2'})).giveaway;
   check(state.endsAt===firstDeadline,'A later bet moved the countdown');
   await bet('d',C,10,{side:'3'});await bet('d',D,10,{side:'4'});
   await fails(()=>bet('d',A,1,{side:'5'}),'A bet on a racer that is not running was accepted');
   state=(await host.run('drawgiveaway',{giveawayId:'d'})).giveaway;
   check(state.game.result.order.slice().sort().join()==='1,2,3,4'&&state.game.result.order[0]===state.game.result.side&&state.outcome==='Racer '+state.game.result.side,'The finishing order is not a full order of the field');
   check(state.winners.length===1&&state.winners[0].points===40&&await total()===4000,'The derby pot went astray');

   // ---- Jackpot: one ticket holder takes every stake, plus the host bonus, which is the only new points ----
   await fails(()=>host.run('startgiveaway',{giveawayId:'j',config:{kind:'jackpot',ticketCost:0}}),'A free jackpot was accepted');
   await host.run('startgiveaway',{giveawayId:'j',config:{kind:'jackpot',ticketCost:5,prizePoints:10}});
   await bet('j',A,3);await bet('j',B,1);
   state=(await host.run('getgiveawaystate',{giveawayId:'j'})).giveaway;
   check(state.game.pot===30&&(await user(A)).pointsReserved===15,'The jackpot pot is wrong');
   state=(await host.run('drawgiveaway',{giveawayId:'j'})).giveaway;
   check(state.winners.length===1&&state.winners[0].points===30&&['Avery','Morgan'].includes(state.winners[0].name)&&await total()===4010,'The jackpot did not pay the pot and the bonus exactly once');

   // A bonus is new points, so nobody collects one alone, and a round that restarts itself cannot carry one.
   await host.run('resetgiveaway',{giveawayId:'j'});
   await host.run('startgiveaway',{giveawayId:'j',config:{kind:'jackpot',ticketCost:1,prizePoints:500}});
   const lone=await balance(C);
   state=(await bet('j',C,40)).giveaway;
   check(state.game.pot===40,'A lone player was shown the bonus');
   state=(await host.run('drawgiveaway',{giveawayId:'j'})).giveaway;
   check(await balance(C)===lone&&state.game.result.refunded===true&&state.winners[0].points===40&&await total()===4010,'A lone jackpot player collected the bonus');
   await fails(()=>host.run('startgiveaway',{giveawayId:'j2',config:{kind:'jackpot',ticketCost:1,prizePoints:5,durationSeconds:30,loop:true}}),'A self-running jackpot with a bonus was accepted');
   // One chat message reaching a giveaway by two routes (the chat handler and an automation) is one bet, whichever
   // arrives first. The same route may still act more than once for a message: a flow with two actions does.
   await host.run('startgiveaway',{giveawayId:'two',config:{kind:'jackpot',ticketCost:1}});
   await host.run('buygiveawaytickets',{giveawayId:'two',count:10,operationId:'chat:m1',source:{route:'chat',id:'m1'}},A);
   const again2=await host.run('buygiveawaytickets',{giveawayId:'two',count:10,operationId:'flow:m1',source:{route:'flow',id:'m1'}},A);
   check(again2.duplicate&&again2.giveaway.ticketCount===10&&(await user(A)).pointsReserved===10,'One message bet twice through two routes');
   await host.run('buygiveawaytickets',{giveawayId:'two',count:3,operationId:'flow:m2:a',source:{route:'flow',id:'m2'}},B);
   await host.run('buygiveawaytickets',{giveawayId:'two',count:4,operationId:'flow:m2:b',source:{route:'flow',id:'m2'}},B);
   const late=await host.run('buygiveawaytickets',{giveawayId:'two',count:5,operationId:'chat:m2',source:{route:'chat',id:'m2'}},B);
   check(late.duplicate&&(await user(B)).pointsReserved===7,'A flow acting twice for one message was blocked, or the chat route then bet as well');
   // The message has spent its points once. It cannot spend them again in another game either: this is the message a
   // flow bet with, turning up at the chat handler after the host has moved on to a different game.
   await host.run('startgiveaway',{giveawayId:'three',config:{kind:'jackpot',ticketCost:1}});
   const elsewhere=await host.run('buygiveawaytickets',{giveawayId:'three',count:5,operationId:'chat:m2',source:{route:'chat',id:'m2'}},B);
   check(elsewhere.duplicate&&elsewhere.giveaway.ticketCount===0&&(await user(B)).pointsReserved===7,'A message a flow had bet with bet again in another game');
   // A free entry spends nothing, so it does not use the message up: a flow that enters every chatter into a free
   // giveaway must not stop that chatter's own bet.
   await host.run('entergiveaway',{giveawayId:'plain',operationId:'flow:m4',source:{route:'flow',id:'m4'}},D);
   const own=await host.run('buygiveawaytickets',{giveawayId:'three',count:5,operationId:'chat:m4',source:{route:'chat',id:'m4'}},D);
   check(!own.duplicate&&own.giveaway.ticketCount===5&&(await user(D)).pointsReserved===5,'A free entry made by a flow blocked the viewer\'s own bet');
   await host.run('cancelgiveaway',{giveawayId:'three'});
   // What a message was answering is written down the first time it tries to spend, and is what counts from then on.
   const bound=await host.bind('m9',[{giveawayId:'g',roundId:'r1',open:true}]);
   const rebound=await host.bind('m9',[{giveawayId:'g',roundId:'r2',open:true}]);
   check(bound.rounds[0].roundId==='r1'&&rebound.rounds[0].roundId==='r1'&&rebound.rounds.length===1,'A later arrival replaced what a message was first answering');
   await host.run('resetgiveaway',{giveawayId:'three'});
   await host.run('startgiveaway',{giveawayId:'three',config:{kind:'jackpot',ticketCost:1}});
   await host.run('buygiveawaytickets',{giveawayId:'three',count:2,operationId:'chat:m9',source:{route:'chat',id:'m9'}},D);
   const kept=await host.bind('m9',[]);
   check(kept.rounds[0].roundId==='r1'&&kept.route==='chat','Spending lost the record of what the message was answering');
   // The chat handler answers a message once: the first mark says it is new, every later one says it has been seen.
   check(!(await host.bind('m10',[{giveawayId:'g',roundId:'r1',open:true}],true)).repeat&&(await host.bind('m10',[],true)).repeat&&(await host.bind('m10',[])).rounds[0].roundId==='r1','A message was not marked as answered once');
   check(!(await host.bind('m9',[],true)).repeat&&(await host.bind('m9',[],true)).repeat,'A message a flow had spent for could not be answered once by chat, or was answered twice');
   // The note belongs to the message, not to the session the host happened to be using.
   const elsewhereHost=new SSNGiveawayService(wallet,'another-session');
   check((await elsewhereHost.bind('m10',[{giveawayId:'g',roundId:'r9',open:true}],true)).repeat&&(await elsewhereHost.bind('m10',[])).rounds[0].roundId==='r1','Switching the session forgot a message');
   // A refusal is kept with its operation: the same message and action do not go through later, another action can.
   check(await host.refuse('flow:refused','Not enough points. This bet needs 50 points.')&&!(await host.refuse('flow:refused','again')),'A refusal was not kept, or was kept twice');
   await host.run('startgiveaway',{giveawayId:'four',config:{kind:'jackpot',ticketCost:1}});
   const heldBefore=(await user(A)).pointsReserved||0;
   let told='';try{await host.run('buygiveawaytickets',{giveawayId:'four',count:5,operationId:'flow:refused'},A);}catch(error){told=error.message;}
   check(told==='Not enough points. This bet needs 50 points.'&&(await user(A)).pointsReserved===heldBefore,'An operation that had been refused went through: '+told);
   check((await host.run('buygiveawaytickets',{giveawayId:'four',count:5,operationId:'flow:another-action'},A)).giveaway.ticketCount===5,'Another action for the same message was held back');
   check(!(await host.refuse('flow:another-action','too late')),'A refusal replaced a receipt');
   // A receipt compares the wallet, not what one capture of the chat happens to know about the viewer.
   const withId=Object.assign({},A,{userid:'user-77',username:'avery77'}),withoutId=Object.assign({},A,{userid:undefined});
   await host.run('buygiveawaytickets',{giveawayId:'four',count:2,operationId:'flow:two-captures'},withoutId);
   const sameAgain=await host.run('buygiveawaytickets',{giveawayId:'four',count:2,operationId:'flow:two-captures'},withId);
   check(sameAgain.duplicate&&sameAgain.giveaway.ticketCount===7,'The same operation seen through another capture was refused or charged again');
   // A purchase made by the earlier version left a receipt that names the viewer by user ID. The same request retried now
   // is the same request: recognised, not refused as a different action, and not charged again.
   const before4=(await host.run('buygiveawaytickets',{giveawayId:'four',count:3,operationId:'made-by-earlier-version'},A)).giveaway;
   await host.transaction(async tx=>{const key='operation:'+JSON.stringify(['fixture','made-by-earlier-version']),receipt=await tx.get(tx.records.get(key));
    receipt.fingerprint=JSON.stringify(['buygiveawaytickets','four',null,null,3,null,null,null,[A.type,A.userid,A.chatname]]);tx.records.put(receipt);});
   const retried=await host.run('buygiveawaytickets',{giveawayId:'four',count:3,operationId:'made-by-earlier-version'},A);
   check(retried.duplicate&&retried.giveaway.ticketCount===before4.ticketCount,'A retry of a purchase made by the earlier version was refused or charged again');
   // An interrupted flow from the earlier version: its receipt has no round (the host now adds the one the message was
   // answering) and names the viewer by a user ID that this capture of the chat does not know. Same operation, same request.
   await host.run('buygiveawaytickets',{giveawayId:'four',count:5,operationId:'flow:["f","first","m-old","youtube"]'},A);
   await host.transaction(async tx=>{const key='operation:'+JSON.stringify(['fixture','flow:["f","first","m-old","youtube"]']),receipt=await tx.get(tx.records.get(key));
    receipt.fingerprint=JSON.stringify(['buygiveawaytickets','four',null,null,5,null,null,null,[A.type,'a-user-id-this-capture-lacks',A.chatname]]);tx.records.put(receipt);});
   const resumed=await host.run('buygiveawaytickets',{giveawayId:'four',roundId:before4.roundId,count:5,operationId:'flow:["f","first","m-old","youtube"]'},withoutId);
   check(resumed.duplicate,'A flow purchase made by the earlier version was not recognised when its message came back');
   await fails(()=>host.run('buygiveawaytickets',{giveawayId:'four',count:6,operationId:'flow:["f","first","m-old","youtube"]'},A),'The same operation asking for a different amount was accepted');
   // That leniency is for a viewer's message, whose operation names the message. Anyone else's operation ID still has to match exactly.
   await host.run('buygiveawaytickets',{giveawayId:'four',count:1,operationId:'api-request-1'},A);
   await fails(()=>host.run('buygiveawaytickets',{giveawayId:'four',count:1,operationId:'api-request-1'},B),'An operation ID reused for another viewer was accepted');
   // What earlier versions recorded for a message, listed by message: whatever user ID or round it was filed under, with a
   // long text ID that version took for its own counter read as the chat source's ID, for chat and for saved flows, and
   // saying which of them were ticket purchases. Refusals, and flow receipts named by a page load, are not messages to hold.
   const bought='["buygiveawaytickets","four",null,null,5,null,null,null,["twitch","12345","Tess"]]',entered='["entergiveaway","four",null,null,null,null,null,null,["twitch","12345","Tess"]]';
   await host.transaction(async tx=>{for(const [operation,fingerprint,refused] of [
     ['chat:'+JSON.stringify(['twitch','12345','native:old-message-1','round-then']),bought],
     ['chat:'+JSON.stringify(['twitch','Tess','capture:oldload-x1:5b1e0c77-93ad-4f02-8d16-2c9a7e4f0b35','round-then']),entered],
     ['chat:'+JSON.stringify(['twitch','native:new-style']),bought],
     ['flow:'+JSON.stringify(['flow-9','buy','old-message-2','twitch']),bought],
     ['flow:'+JSON.stringify(['flow-9','enter','old-message-3','twitch']),entered],
     ['flow:'+JSON.stringify(['flow-9','buy','1795883744390-0.52731:41','twitch']),bought],
     ['flow:'+JSON.stringify(['flow-9','buy','old-message-4','twitch']),undefined,true]])
    tx.records.put({id:'operation:'+JSON.stringify(['fixture',operation]),version:1,fingerprint:fingerprint,refused:refused,roundKey:'x',roundId:'round-then',createdAt:1});});
   const earlierPurchases=(await host.earlierMessages()).filter(item=>item[0]==='twitch').map(item=>JSON.stringify(item)).sort();
   check(JSON.stringify(earlierPurchases)===JSON.stringify(['["twitch","capture:oldload-x1:5b1e0c77-93ad-4f02-8d16-2c9a7e4f0b35","chat",false]','["twitch","native:5b1e0c77-93ad-4f02-8d16-2c9a7e4f0b35","chat",false]','["twitch","native:old-message-1","chat",true]','["twitch","native:old-message-2","flow",true]'].sort()),'Earlier records were not listed by message: '+earlierPurchases.join(' '));
   // The arrival log the previous version kept in the wallet's store can still be read (it is carried over when the host starts).
   await host.transaction(async tx=>{tx.records.put({id:'operation:'+JSON.stringify(['arrived',Date.now(),'earlier:1']),version:1,createdAt:Date.now(),entries:[['["youtube","native:noted-then"]',Date.now()-1000,0]],sets:[[{giveawayId:'four',roundId:'r-then',open:true}]]});});
   const carriedOver=await host.earlierArrivals(60000);
   check(carriedOver.length===1&&carriedOver[0].entries[0][0]==='["youtube","native:noted-then"]'&&carriedOver[0].sets[0][0].roundId==='r-then'&&!(await host.earlierArrivals(-1)).length,'The earlier arrival log was not read');
   // The arrival store: a database of its own. The first note of a message is the one kept; a set of rounds still in use is
   // not dropped before the arrivals that name it; old records go.
   const store=SSNGiveawayArrivals,when=Date.now();
   await store.write([{id:'m-a',at:when-5000,set:'s1'},{id:'m-b',at:when-4000,set:'s1'}],[{id:'s1',at:when-5000,rounds:[{giveawayId:'four',roundId:'r-then',open:true}]}]);
   await store.write([{id:'m-a',at:when,set:'s2'},{id:'m-c',at:when,set:'s1'}],[{id:'s1',at:when,rounds:[{giveawayId:'four',roundId:'r-then',open:true}]},{id:'s2',at:when,rounds:[]}]);
   const noted=await store.read('m-a');
   check(noted.at===when-5000&&noted.rounds[0].roundId==='r-then'&&(await store.read('never'))===null,'The first note of a message was replaced, or a message never seen was found');
   check((await store.recent(when-4500)).map(pair=>pair[0]).join()==='m-b,m-c'&&(await store.recent(when-4500))[0][1].rounds[0].roundId==='r-then','Recent arrivals were not read back in order with their rounds');
   check(await store.prune(when-1000)===2&&(await store.read('m-a'))===null&&(await store.read('m-c')).rounds[0].roundId==='r-then','Old arrivals were not dropped, or a set still in use went with them');
   await host.run('cancelgiveaway',{giveawayId:'four'});
   // Notes that never went on to spend anything are dropped when old; a note that carries a spend is kept.
   // Uncopied arrivals expire, but a real session named "arrived" also has ordinary operation receipts.
   const sessionReceipt='operation:'+JSON.stringify(['arrived','open-fixture']);
   await host.transaction(async tx=>{
    tx.records.put({id:'operation:'+JSON.stringify(['arrived',Date.now(),'fixture:1']),version:1,createdAt:Date.now(),entries:[],sets:[]});
    tx.records.put({id:sessionReceipt,version:1,createdAt:1,fingerprint:bought,roundKey:'x',roundId:'r-then'});
   });
   const dropped=await host.forget(-60000);
   const remain=await host.transaction(tx=>tx.get(tx.records.getAllKeys(IDBKeyRange.bound('operation:["arrived",','operation:["arrived",\uffff'))),true);
   check(remain.length===1&&remain[0]===sessionReceipt,'Arrival cleanup must remove expired batches and preserve ordinary purchase receipts');
   check(dropped>0&&(await host.bind('m10',[{giveawayId:'z',roundId:'rz',open:true}])).rounds[0].roundId==='rz'&&(await host.bind('m9',[])).rounds[0].roundId==='r1','Old notes were not cleared, or a spent one was');
   check(!(await host.forget(3600000)),'A fresh note was cleared');
   check((await host.run('buygiveawaytickets',{giveawayId:'three',count:2,operationId:'flow:m9',source:{route:'flow',id:'m9'}},D)).duplicate,'The other route spent again for a bound message');
   await host.run('cancelgiveaway',{giveawayId:'three'});
   // One viewer seen two ways. The page capture knows a login; the socket also knows the user ID. That is one entrant,
   // whichever comes first, and both bets count. A different user ID under the same name is someone else, and is refused.
   const page=who('Tess','twitch',{userid:undefined,username:'tess'}),socket=who('Tess','twitch',{userid:'12345',username:'tess'});
   await wallet.addPoints('Tess','twitch',100);
   for(const [id,order] of [['cap',[page,socket]],['cap2',[socket,page]]]){
    await host.run('startgiveaway',{giveawayId:id,config:{kind:'jackpot',ticketCost:1}});
    await bet(id,order[0],7);
    state=(await bet(id,order[1],7)).giveaway;
    check(state.count===1&&state.ticketCount===14&&state.game.pot===14,'A viewer captured two ways was refused or counted twice in '+id+': '+JSON.stringify([state.count,state.ticketCount]));
    await fails(()=>bet(id,who('Tess','twitch',{userid:'99999',username:'tess'}),7),'A different user with the same name entered on the first one\'s wallet');
    state=(await bet(id,order[0],1)).giveaway;
    check(state.count===1&&state.ticketCount===15,'The first capture was refused after the second had been seen');
    await host.run('cancelgiveaway',{giveawayId:id});
   }
   check((await wallet.getUserPoints('Tess','twitch')).pointsReserved===0,'A cancelled jackpot kept a stake');
   // The claim outlives the round: the other route cannot use the same message in the next one.
   await host.run('cancelgiveaway',{giveawayId:'two'});
   await host.run('resetgiveaway',{giveawayId:'two'});
   await host.run('startgiveaway',{giveawayId:'two',config:{kind:'jackpot',ticketCost:1}});
   check((await host.run('buygiveawaytickets',{giveawayId:'two',count:10,operationId:'flow:m1:later',source:{route:'flow',id:'m1'}},A)).duplicate&&!(await user(A)).pointsReserved,'A message bet again by the other route in the next round');
   await host.run('cancelgiveaway',{giveawayId:'two'});
   // ---- Crash: paid from a table, so the books are checked bet by bet ----
   await host.run('startgiveaway',{giveawayId:'c',config:{kind:'crash',ticketCost:1,rtp:95}});
   await fails(()=>bet('c',A,10,{target:100}),'A cash-out at 1.00x was accepted');
   await fails(()=>bet('c',A,10,{target:10001}),'A cash-out above 100x was accepted');
   await fails(()=>bet('c',A,10,{}),'A crash bet with no cash-out was accepted');
   const before={A:await balance(A),B:await balance(B),C:await balance(C)};
   await bet('c',A,10,{target:101});await bet('c',B,10,{target:250});await bet('c',C,7,{target:10000});
   await fails(()=>bet('c',A,10,{target:300}),'A crash bettor changed their cash-out');
   state=(await host.run('drawgiveaway',{giveawayId:'c'})).giveaway;
   const crash=state.game.result.crash;
   check(Number.isInteger(crash)&&crash>=100&&crash<=10000&&state.outcome===(crash/100).toFixed(2)+'x','The crash point is out of range');
   for(const [actor,stake,target,start] of [[A,10,101,before.A],[B,10,250,before.B],[C,7,10000,before.C]])
   {
    // Whole points: 10.10 owed is 10 or 11, decided by a fair draw; an exact amount is paid exactly.
    const got=await balance(actor)-(start-stake),owed=target<=crash?stake*target/100:0;
    check(got===Math.floor(owed)||got===Math.ceil(owed),'A crash bet was paid wrongly for '+actor.chatname+' at '+crash+': '+got);
   }
   check(state.winners.every(w=>w.points>0)&&state.game.result.seconds>=9,'The crash result is incomplete');
   // The share of rounds reaching 2.00x should be near 95% / 2. A one-point bet must return what a large one does:
   // at 1.99x it is owed 1.99 points, which rounding down alone would cut to 1.
   let reached=0;
   const small=await balance(C);
   for(let i=0;i<300;i++){
    await host.run('resetgiveaway',{giveawayId:'c'});
    await host.run('startgiveaway',{giveawayId:'c',config:{kind:'crash',ticketCost:1,rtp:95}});
    await bet('c',D,1,{target:200});
    await bet('c',C,1,{target:199});
    if((await host.run('drawgiveaway',{giveawayId:'c'})).giveaway.game.result.crash>=200)reached++;
   }
   check(reached>105&&reached<180,'Crash reached 2.00x in '+reached+' of 300 rounds; about 142 expected');
   const smallBack=await balance(C)-small+300;
   check(smallBack>215&&smallBack<355,'300 one-point bets at 1.99x returned '+smallBack+' points; about 285 expected at 95%');
   await total();

   // ---- Slots: one draw per spin, paid on the spot ----
   await host.run('startgiveaway',{giveawayId:'s',config:{kind:'slots',ticketCost:1,maxTickets:50,rtp:95}});
   await fails(()=>host.run('spingiveaway',{giveawayId:'s',count:51},A),'A spin above the limit was accepted');
   await fails(()=>host.run('spingiveaway',{giveawayId:'s',count:0},A),'A spin of nothing was accepted');
   await fails(()=>bet('s',A,5),'A ticket was sold at the slot machine');
   await fails(()=>host.run('drawgiveaway',{giveawayId:'s'}),'The slot machine was drawn');
   await fails(()=>host.run('spingiveaway',{giveawayId:'s',count:5},who('Echo','youtube',{replay:true})),'A replayed message span the reels');
   const poor=who('Pauper');
   await wallet.addPoints('Pauper','youtube',3);
   await fails(()=>host.run('spingiveaway',{giveawayId:'s',count:5},poor),'A spin was paid for with points the viewer does not have');
   check(await balance(poor)===3,'A refused spin changed a balance');
   const startA=await balance(A);
   let staked=0,paid=0,wins=0;
   for(let i=0;i<2500;i++){
    const spin=(await host.run('spingiveaway',{giveawayId:'s',count:2,operationId:'spin-'+i},A)).giveaway.game.spins[0];
    staked+=spin.stake;paid+=spin.payout;if(spin.mult)wins++;
    const same=spin.reels[0]===spin.reels[1]&&spin.reels[1]===spin.reels[2];
    check(spin.payout===spin.stake*spin.mult&&same===!!spin.mult&&spin.reels.every(r=>r>=0&&r<6),'The reels do not match the result: '+JSON.stringify(spin));
    if(spin.mult)check([50,25,10,5,3,2][spin.reels[0]]===spin.mult,'The winning symbol does not match the multiplier');
   }
   check((await host.run('spingiveaway',{giveawayId:'s',count:2,operationId:'spin-0'},A)).duplicate,'A repeated spin was played twice');
   state=(await host.run('getgiveawaystate',{giveawayId:'s'})).giveaway;
   check(await balance(A)===startA-staked+paid&&state.game.staked===staked&&state.game.paid===paid&&state.game.spins.length===8,'The slot machine books do not balance');
   check(paid/staked>0.7&&paid/staked<1.2&&wins>650&&wins<930,'Slots returned '+(paid/staked).toFixed(2)+' with '+wins+' wins in 2500 spins; about 0.95 and 788 expected');
   check(!(await user(A)).pointsReserved,'A spin left a hold behind');

   // ---- Duels: the challenger's stake is held, an even flip decides, the loser's stake goes to the winner ----
   await host.run('startgiveaway',{giveawayId:'x',config:{kind:'duel',ticketCost:1,maxTickets:100}});
   const duelStart={A:await balance(A),B:await balance(B),C:await balance(C),D:await balance(D)};
   await fails(()=>host.run('duelgiveaway',{giveawayId:'x',count:20,to:'@avery'},A),'A viewer challenged themselves');
   await fails(()=>host.run('duelgiveaway',{giveawayId:'x',count:101,to:'Morgan'},A),'A duel above the limit was accepted');
   state=(await host.run('duelgiveaway',{giveawayId:'x',count:20,to:'@Morgan',operationId:'duel-1'},A)).giveaway;
   check(state.game.pending.length===1&&state.game.pending[0].to==='Morgan'&&state.game.pending[0].from.name==='Avery'&&(await user(A)).pointsReserved===20,'The challenge was not held');
   await fails(()=>host.run('duelgiveaway',{giveawayId:'x',count:5,to:'Sam'},A),'A second challenge was sent while one was waiting');
   await fails(()=>host.run('acceptduel',{giveawayId:'x'},C),'Someone else accepted a challenge that named another viewer');
   await fails(()=>host.run('acceptduel',{giveawayId:'x'},A),'The challenger accepted their own challenge');
   state=(await host.run('acceptduel',{giveawayId:'x',operationId:'accept-1'},B)).giveaway;
   const fight=state.game.results[0];
   check(!state.game.pending.length&&fight.a.name==='Avery'&&fight.b.name==='Morgan'&&fight.stake===20&&['a','b'].includes(fight.winner),'The duel was not recorded');
   check(await balance(A)===duelStart.A+(fight.winner==='a'?20:-20)&&await balance(B)===duelStart.B+(fight.winner==='a'?-20:20),'The duel stake did not change hands exactly');
   check((await host.run('acceptduel',{giveawayId:'x',operationId:'accept-1'},B)).duplicate,'A repeated accept fought twice');
   // An open challenge can be taken by anyone else; a declined or expired one is handed back.
   await host.run('duelgiveaway',{giveawayId:'x',count:10},C);
   await host.run('acceptduel',{giveawayId:'x'},D);
   check(await balance(C)+await balance(D)===duelStart.C+duelStart.D,'An open duel created or destroyed points');
   const beforeDecline=await balance(C);
   await host.run('duelgiveaway',{giveawayId:'x',count:15,to:'Riley'},C);
   await host.run('declineduel',{giveawayId:'x'},D);
   check(await balance(C)===beforeDecline&&!(await user(C)).pointsReserved,'A declined duel was not refunded');
   await host.run('duelgiveaway',{giveawayId:'x',count:15,to:'Riley'},C);
   await host.run('declineduel',{giveawayId:'x'},C);
   check(await balance(C)===beforeDecline,'A withdrawn duel was not refunded');
   await host.run('duelgiveaway',{giveawayId:'x',count:15,to:'Nobody'},C);
   check((await host.run('expireduels',{giveawayId:'x'})).duplicate,'A fresh challenge was expired');
   const realNow=Date.now;
   Date.now=()=>realNow()+61000;
   await fails(()=>host.run('acceptduel',{giveawayId:'x'},who('Nobody')),'An expired challenge was accepted');
   state=(await host.run('expireduels',{giveawayId:'x'})).giveaway;
   Date.now=realNow;
   check(!state.game.pending.length&&await balance(C)===beforeDecline,'An expired duel was not refunded');
   // A reply answers one challenge. Sam offers 5; it is withdrawn and Avery offers 80 to anyone; a reply that named the
   // 5-point challenge does not settle the 80-point one.
   const smallDuel=(await host.run('duelgiveaway',{giveawayId:'x',count:5},C)).giveaway.game.pending[0].id;
   await host.run('declineduel',{giveawayId:'x'},C);
   const large=(await host.run('duelgiveaway',{giveawayId:'x',count:80},A)).giveaway.game.pending[0].id;
   const dBefore=await balance(D),resultsBefore=(await host.run('getgiveawaystate',{giveawayId:'x'})).giveaway.game.results.length;
   await fails(()=>host.run('acceptduel',{giveawayId:'x',duelId:smallDuel},D),'A reply to a withdrawn challenge settled a different one');
   state=(await host.run('getgiveawaystate',{giveawayId:'x'})).giveaway;
   check(state.game.pending.length===1&&state.game.pending[0].id===large&&state.game.results.length===resultsBefore&&await balance(D)===dBefore,'The larger challenge was touched');
   // A challenge waiting in the arena locks its rules, as a ticket does: it cannot be turned into another game and left held.
   await fails(()=>host.run('startgiveaway',{giveawayId:'x',config:{kind:'slots',ticketCost:1}}),'An arena with a challenge waiting was turned into a slot machine');
   check((await host.run('getgiveawaystate',{giveawayId:'x'})).giveaway.config.kind==='duel'&&(await user(A)).pointsReserved===80,'The refused change altered the arena');
   await host.run('declineduel',{giveawayId:'x',duelId:large},A);
   check(!(await user(A)).pointsReserved,'A withdrawn challenge stayed held');
   // Closing the arena, or a restart, returns whatever is still waiting.
   await host.run('duelgiveaway',{giveawayId:'x',count:15},C);
   await fails(()=>host.run('resetgiveaway',{giveawayId:'x'}),'A new round discarded a held duel stake');
   await host.run('closegiveaway',{giveawayId:'x'});
   check(await balance(C)===beforeDecline,'Closing the arena kept a stake');
   await host.run('startgiveaway',{giveawayId:'x'});
   await host.run('duelgiveaway',{giveawayId:'x',count:15},C);
   await host.run('startgiveaway',{giveawayId:'open',config:{kind:'derby',ticketCost:1}});
   await bet('open',D,5,{side:'1'});
   wallet.db.close();
   const again=new PointsSystem({dbName:'isolated-points-games'}),restored=new SSNGiveawayService(again,'fixture');
   await restored.recoverRounds();
   const after=await restored.list();
   const byId=id=>after.find(r=>r.giveawayId===id);
   check(byId('x').open&&!byId('x').game.pending.length&&byId('s').open&&byId('open').status==='locked','A restart did not leave the games in the right state');
   const cAfter=await again.getUserPoints('Sam','kick');
   check(cAfter.points-cAfter.pointsSpent===beforeDecline&&!cAfter.pointsReserved,'A restart kept a duel stake');
   const cancelled=(await restored.run('cancelgiveaway',{giveawayId:'open'})).giveaway;
   check(cancelled.entrants[0].stake===5&&cancelled.game.pot===5&&cancelled.game.pools['1'].stake===5,'A refunded bet was shown as a bet of nothing');
   const dAfter=await again.getUserPoints('Riley','youtube');
   check(!dAfter.pointsReserved,'A cancelled derby kept a stake');
   // A complete backup taken after these games, with a duel stake still waiting, restores into a fresh wallet.
   await restored.run('duelgiveaway',{giveawayId:'x',count:15},C);
   const backup=await again.exportAllPoints();
   check(!JSON.parse(backup).economyRecords.some(r=>r.id.indexOf('operation:["source",')===0&&!r.route)&&JSON.parse(backup).economyRecords.some(r=>r.id.indexOf('operation:["source",')===0&&r.route),'The backup carries short-lived message notes, or lost a claim');
   const fresh=new PointsSystem({dbName:'isolated-points-games-restored'});
   await fresh.ensureDB();
   await fresh.recoverEconomyBackup(backup);
   const cRestored=await fresh.getUserPoints('Sam','kick');
   // The restore itself hands back the waiting duel stake: no later step, timer or host restart is needed for it.
   check(!cRestored.pointsReserved&&cRestored.points-cRestored.pointsSpent===beforeDecline&&cRestored.wagerNet===cAfter.wagerNet,'A duel stake waiting in a backup stayed held after the restore: '+JSON.stringify([cRestored.pointsReserved,cRestored.points-cRestored.pointsSpent,beforeDecline]));
   const restoredRound=(await new SSNGiveawayService(fresh,'fixture').list()).find(r=>r.giveawayId==='x');
   check(restoredRound&&!restoredRound.open&&!restoredRound.game.pending.length,'The restored duel round still lists a waiting challenge');
   const tampered=JSON.parse(backup);
   tampered.economyRecords.find(r=>r.id.startsWith('giveaway:')&&r.duels&&r.duels.length).duels[0].stake=1;
   await fails(()=>new PointsSystem({dbName:'isolated-points-games-tampered'}).recoverEconomyBackup(JSON.stringify(tampered)),'A backup whose duel stakes do not match the held points was accepted');
   return 'predictions, derby, jackpot, crash ('+reached+'/300 reached 2.00x), slots (returned '+(paid/staked).toFixed(3)+' over 2500 spins), duels';
  });
  console.log('Points games on a real IndexedDB wallet passed: '+summary+'.');
 } finally { await browser.close(); }
 await extensionFlow();
 console.log('Points games in the real extension passed: popup controls, chat commands, payouts, the manager page and self-running rounds.');
})().catch(error=>{console.error(error);process.exit(1);});
