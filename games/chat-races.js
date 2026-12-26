/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
(function () {
    'use strict';
    var K = window.SSNArcade, D = window.SSNArcadeDisplay;
    var game = document.body.dataset.game, lift = game === 'lanternlift', reef = game === 'reefrush', ski = game === 'skiweave';
    var title = lift ? 'Lantern Lift' : reef ? 'Reef Rush' : ski ? 'Switchback Sprint' : 'Orbit Dash';
    var stage = K.stage(), status = document.getElementById('game-status');
    var goal = Math.round(K.num('goal', 15, 3, 200)), turn = K.num('heat', 90, 15, 900) * 1000;
    var racers = new Map(), ranked = [], heat = 1, start = 0, result = 0, revealAt = 0, background;
    var W, H, top, bottom, middle, wide, live, lanes, now;
    var ink = '#10182d', white = '#fffaf3', gold = '#ffd667', mint = '#64ffe9';
    var sin = Math.sin, cos = Math.cos, tau = 2*Math.PI;
    function scatter(i, seed) {
        var n = Math.sin(i*12.9898 + seed*78.233)*43758.5453;
        return n - Math.floor(n);
    }
    function gradient(g, h, colors) {
        var grad = g.createLinearGradient(0, 0, 0, h);
        colors.forEach(function (color, i) { grad.addColorStop(i / (colors.length-1), color); });
        return grad;
    }
    function line(g, a, b, x, y, color, width) {
        g.beginPath(); g.moveTo(a,b); g.lineTo(x,y); g.lineWidth = width; g.strokeStyle = color; g.stroke();
    }
    function disc(g, x, y, r, color) { D.oval(g, x, y, r, r, color); }
    function ridge(g, h, amp, color, seed) {
        g.beginPath(); g.moveTo(0,H);
        for (var x = 0; x <= W+8; x += 8) {
            g.lineTo(x, h - amp*(.45*sin(x*.01+seed)+.21*sin(x*.025+seed)+.09*sin(x*.059+seed)+K.hash('r'+x)*.11));
        }
        g.lineTo(W,H); g.fillStyle = color; g.fill();
    }
    function position(p, lane) {
        var t = (lane+.5)/lanes, y = bottom - top;
        if (lift) return [44+t*(W-88), bottom - y*p];
        if (reef) return [86+(W-172)*p, top-22 + t*(y+28)];
        if (ski) return [W*(.5 - .29*cos(p*4*Math.PI)) + (t-.5)*92, top + y*p];
        var angle = tau*p - Math.PI/2;
        return [W/2 + (W*.387 + (t-.5)*66)*cos(angle), middle + (y*.48 + (t-.5)*60)*sin(angle)];
    }
    function paint(g) {
        var i, j, x, y, r;
        var colors = lift ? ['#131642','#623b87','#e46383','#ffc073'] : reef ? ['#088baf','#055b84','#0f3459','#091833'] :
            ski ? ['#4d83ad','#b2e8fe','#82b9df'] : ['#0b1031','#25164a','#582760'];
        g.fillStyle = gradient(g, H, colors); g.fillRect(0,0,W,H);
        for (i = 0; i < 200; i++) {
            disc(g, scatter(i,1)*W, scatter(i,2)*H, i%13 ? 1 : 2.3, i%7 ? '#fff6' : '#fff');
        }
        if (lift) {
            for (i = 7; i > 0; i--) disc(g,W*.78,top+60,57+i*14,'#ffb1650d');
            disc(g,W*.78,top+60,58,'#ffedb7');
            ridge(g,H*.76,124,'#763f78',1);
            ridge(g,H*.83,120,'#492e63',3);
            ridge(g,H*.9,160,'#251d4a',8);
            for (i=0; i<72; i++) {
                x = scatter(i,3)*W;
                y = H-62 - scatter(i,4)*54;
                D.panel(g,x,y,24,150,3,'#161535');
                for (j=0; j<4; j++) D.panel(g,x+3+(j%2)*10,y+6+Math.floor(j/2)*13,5,7,1, j%3 ? '#ffbc61' : '#ffefae');
            }
        } else if (reef) {
            for (i=0; i<12; i++) {
                x = i*105;
                g.beginPath(); g.moveTo(x,0); g.lineTo(x+28,0); g.lineTo(x-98,H); g.lineTo(x-260,H);
                g.fillStyle = '#b3fff40d'; g.fill();
            }
            for (i=0; i<46; i++) {
                x = scatter(i,5)*W; y = H-55-scatter(i,6)*100;
                var color = ['#2f9a9a','#e9738e','#fa9b62','#167081'][i%4];
                g.lineCap='round';
                line(g,x,H,x,y,color,9);
                for (j=-1; j<=1; j+=2) {
                    line(g,x,y+50,x+j*17,y+38,color,8);
                    line(g,x+j*17,y+38,x+j*17,y+15-j*8,color,8);
                }
            }
            ridge(g,H-80,50,'#113058',6);
        } else if (ski) {
            ridge(g,top+68,140,'#477da7',3);
            ridge(g,top+84,86,'#e9f9ff',9);
            for (i=0;i<110;i++) {
                x = (i%2 ? .85 : 0)*W + scatter(i,7)*W*.15;
                y = top+55 + scatter(i,8)*(H-top);
                r = 12 + K.hash('treeH'+i)*28;
                for (j=0;j<3;j++) {
                    var py = y-j*.57*r, dx = r*(.78-.14*j);
                    g.beginPath(); g.moveTo(x,py-r); g.lineTo(x+dx,py); g.lineTo(x-dx,py);
                    g.fillStyle = j===2 ? '#317382' : '#1c526c'; g.fill();
                    line(g,x-dx*.6,py-r*.4,x,py-r,'#cef1ff',3);
                }
            }
        } else {
            r = Math.min(W*.22,(bottom-top)*.34);
            g.save(); g.translate(W/2,middle); g.rotate(-.26);
            g.beginPath(); g.ellipse(0,0,r*1.6,r*.32,0,0,tau);
            g.strokeStyle='#ffd98f'; g.lineWidth=13; g.stroke();
            disc(g,0,0,r,'#ec747e');
            g.save(); g.clip();
            for (i=0;i<24;i++) {
                y = -r + i*r/12;
                line(g,-r,y,r,y,['#ffbd80','#fa927b','#e85d75','#ae4275','#782c66'][Math.floor(i/5)],r/10);
            }
            disc(g,r*.51,r*.53,r,'#300f562a');
            g.restore();
            g.beginPath(); g.ellipse(0,0,r*1.6,r*.32,0,0,Math.PI); g.strokeStyle='#ffdf99'; g.lineWidth=13; g.stroke();
            g.restore();
        }
        if (ski || (!lift && !reef)) {
            g.lineJoin = g.lineCap = 'round';
            g.beginPath();
            for (i=0;i<=360;i++) {
                var point = position(i/360,(lanes-1)/2);
                g.lineTo(point[0],point[1]);
            }
            g.strokeStyle = ski ? '#3777a9' : '#aab7ff44'; g.lineWidth = ski ? 78 : 68; g.stroke();
            g.strokeStyle = ski ? '#a7dcfc' : '#161b49'; g.lineWidth = ski ? 69 : 62; g.stroke();
            g.setLineDash([9,14]); g.lineWidth=3; g.strokeStyle=white; g.stroke(); g.setLineDash([]);
            if (ski) {
                for (i=1;i<5;i++) {
                    var gate=position(i/4,(lanes-1)/2);
                    x=gate[0]+(i%2 ? 46 : -46); y=gate[1];
                    line(g,x,y,x,y-42,ink,4);
                    D.panel(g,x,y-42,26,17,3,i%2 ? '#ee3451' : '#1963bc');
                }
            }
        }
        var end = position(1,(lanes-1)/2);
        g.globalAlpha = .72;
        var n = reef ? Math.floor((bottom-top)/20) : lift ? Math.floor((W-70)/20) : 6;
        for (i=-n; i<n; i++) for (j=0;j<2;j++) {
            g.fillStyle = (i+j)%2 ? white : ink;
            if (!lift && !ski) g.fillRect(end[0]+j*10-10,end[1]+i*10,10,10);
            else g.fillRect(end[0]+i*10,end[1]+j*10-10,10,10);
        }
        g.globalAlpha=1;
    }
    function vehicle(g, entry, x, y, t) {
        var p = entry.player, c = p.color;
        var hot = now - entry.last < 570;
        if (!K.calm) y += sin(t*3+entry.lane)*2;
        g.save(); g.translate(x,y);
        if (lift) {
            for (var i = 5; i>0; i--) disc(g,0,-6,30+i*5,hot ? '#ffb9291a' : '#ffbc5c0a');
            D.oval(g,0,-10,32,37,c); D.oval(g,0,-10,21,37,'#ffdda2');
            D.oval(g,0,-10,13,37,c);
            D.panel(g,-13,-51,26,9,4,'#6d313e');
            D.panel(g,-14,20,28,9,4,'#562636');
            D.oval(g,0,33,6,hot ? 14 : 6,gold);
        } else if (reef) {
            D.panel(g,-9,-37,8,21,4,gold);
            D.panel(g,-8,-38,18,8,3,gold);
            D.oval(g,-43,0,6,hot ? 18 : 12,'#ffe291');
            D.panel(g,-40,-8,28,16,4,ink);
            D.oval(g,0,0,36,25,c);
            D.panel(g,-21,-19,18,4,2,'#ffffff99');
            disc(g,32,0,6,gold);
            D.oval(g,-26,11,13,6,'#e5e7fa');
            g.translate(6,0);
        } else if (ski) {
            g.rotate(-.33*cos(entry.shown*4*Math.PI));
            D.oval(g,0,23,36,9,'#205ab744');
            for(var side=-1;side<=1;side+=2) {
                D.panel(g,side*13-5,-5,10,42,5,ink);
                D.panel(g,side*13-5,19,10,13,4,c);
                line(g,side*15,4,side*30,21,ink,3);
                disc(g,side*18,6,6,c);
            }
            D.panel(g,-18,-7,36,29,10,c);
            g.translate(0,-11);
        } else {
            g.rotate(entry.shown*tau);
            D.oval(g,-34,0,hot ? 25 : 14,8,gold);
            for(var d=-1;d<=1;d+=2) {
                g.beginPath(); g.moveTo(2,0); g.lineTo(-32,d*30); g.lineTo(-22,0); g.fillStyle=c; g.fill();
            }
            D.oval(g,0,0,38,19,white);
            g.beginPath();g.moveTo(22,-15);g.lineTo(42,0);g.lineTo(22,15);g.fillStyle=c;g.fill();
            g.rotate(-entry.shown*tau);
        }
        disc(g,0,0,21,ink); K.face(g,p,0,0,18);
        g.restore();
    }
    function command(at) {
        var elapsed = Math.max(0,at-start);
        if (lift) return elapsed % 10000 >= 6000 ? '!rise' : '';
        if (reef) return Math.floor(elapsed/6500)%2 ? '!surface' : '!dive';
        if (ski) return Math.floor(elapsed/7500)%2 ? '!left' : '!right';
        return '!boost';
    }
    function reset() {
        racers.clear(); ranked=[]; revealAt=result=start=0; heat++;
    }
    function finish(at) {
        if (result) return;
        result = at;
        K.awardRound(ranked.map(function (entry) { return entry.player; }));
    }
    K.useVoterFaces = true;
    K.includeDisplayName = true;
    K.onChat(function (msg) {
        if (result || msg.private || msg.event || (!msg.text && !msg.emote) || msg.receivedAt < live) return;
        var at=msg.receivedAt;
        if (!start) start=at;
        if (at >= start+turn) return;
        var entry = racers.get(msg.voterKey);
        if (!entry) {
            if (racers.size >= 1000) return;
            entry={ player: msg.player, score: 0, shown: 0, lane: racers.size % lanes, last: -1000, boost: -10000 };
            racers.set(msg.voterKey,entry);
            ranked.push(entry);
        }
        entry.displayName = msg.displayName || msg.player.name;
        if (at-entry.last < 750) return;
        var bonus = msg.lower === command(at);
        if (!lift && !reef && !ski) {
            bonus = bonus && at-entry.boost >= 6000;
            if (bonus) entry.boost=at;
            if (bonus && window.SSNSound) SSNSound.cue(null, 900);
        }
        entry.last=at;
        entry.score = Math.min(goal, entry.score + (bonus ? (lift || reef || ski ? 2 : 3) : 1));
        ranked.sort(function (a,b) { return b.score-a.score || a.last-b.last; });
        if (entry.score >= goal) finish(performance.now());
    });

    function setup() {
        wide = stage.winW >= stage.winH;
        W = wide ? 1000 : 670;
        H = wide ? 625 : 930;
        top=wide ? 130 : 170;
        bottom=H-144; middle=(top+bottom)/2;
        lanes=lift ? (wide ? 7 : 5) : reef ? (wide ? 5 : 7) : 8;
        background = K.layer(W,H,paint);
    }
    stage.onresize = setup;
    setup();
    live = performance.now();
    function label(g, text, x, y, size, color, width) {
        D.label(g,text,x,y,size,color,'center',width);
    }
    // Keep the end of a name visible when several players share a prefix.
    var segments = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter() : null;
    function racerName(entry, limit) {
        if (entry.lastName !== entry.displayName) {
            entry.lastName = entry.displayName;
            entry.letters = segments ? Array.from(segments.segment(entry.lastName), function (s) { return s.segment; }) : Array.from(entry.lastName);
            entry.names = {};
        }
        if (entry.letters.length <= limit) return entry.lastName;
        if (!entry.names[limit]) entry.names[limit] = entry.letters.slice(0,limit-4).join('') + '\u2026' + entry.letters.slice(-3).join('');
        return entry.names[limit];
    }
    var cardHalfW = 271, cardHalfH = 119;
    function nameplates(g, racers, reveal) {
        var placed = [];
        racers.forEach(function (point, i) {
            var entry = point[0], cx = point[1], cy = point[2];
            var x, y, left = cx > W/2 ? -1 : 1;
            // Leave space for the medal and its border. No detached tag for a hidden racer.
            if (reveal && Math.abs(cx-W/2)<cardHalfW && Math.abs(cy-middle)<cardHalfH) return;
            function place(dx,dy) {
                x=K.clamp(cx+dx,65,W-65); y=cy+dy;
                if (y < 98 || y > H-122) return false;
                if (reveal && Math.abs(x-W/2)<cardHalfW+59 && Math.abs(y-middle)<cardHalfH+15) return false;
                for (var j=0;j<placed.length;j++) {
                    if (Math.abs(x-placed[j][0])<119 && Math.abs(y-placed[j][1])<31) return false;
                }
                for (var k=0;k<racers.length;k++) {
                    if (Math.abs(x-racers[k][1])<103 && Math.abs(y-racers[k][2])<(lift ? 60 : 43)) return false;
                }
                return true;
            }
            // Beside a submarine, above or below a lantern. Use the next open side on a bend.
            var found = reef && place(left*112,0);
            if (!found) found = place(0,lift ? 63 : 46) || place(0,lift ? -68 : -46);
            if (!found && !reef) found = place(left*112,0);
            if (!found && !place(-left*112,0) && !place(0,79) && !place(0,-79)) return;
            placed.push([x,y]);
            var color = i ? white : gold;
            if (Math.abs(y-cy)>70) line(g,x,y+(y<cy?13:-13),cx,cy+(y<cy?-33:33),'#10213b9c',2);
            D.panel(g,x-58,y-14,116,28,10,'#0d1326f5',i ? null : gold);
            label(g,racerName(entry,11),x,y,18,color,104);
        });
    }
    function standings(g) {
        var dx=(W-54)/3;
        for (var i=0;i<3 && i<ranked.length;i++) {
            var entry=ranked[i], x=32+dx*i, color=i===0 ? gold : white;
            var score=entry.score+'/'+goal, width=dx-14, space=goal>=100 ? 80 : goal>=10 ? 54 : 34;
            disc(g,x+16,H-44,13,color);
            label(g,i+1,x+16,H-44,18,ink);
            D.label(g,racerName(entry,wide?16:11),x+36,H-44,21,color,'left',width-42-space);
            D.label(g,score,x+width,H-44,20,color,'right',space);
            D.panel(g,x+3,H-25,width-3,5,2.5,'#ffffff35');
            D.panel(g,x+3,H-25,Math.max(5,(width-3)*entry.score/goal),5,2.5,i ? mint : gold);
        }
    }
    function victory(g, elapsed, u) {
        if (!u) return;
        var entry=ranked[0], side, j, a;
        g.save();
        g.globalAlpha=u;
        g.translate(W/2,middle+25*Math.pow(1-u,3));
        var pop=1+0.022*sin(u*Math.PI);
        g.scale(pop,pop);
        D.panel(g,-cardHalfW,-cardHalfH,2*cardHalfW,2*cardHalfH,31,'#080d21ed',gold);
        disc(g,0,-54,48,gold);
        disc(g,0,-54,44,ink);
        K.face(g,entry.player,0,-54,40);
        for (side=-1;side<=1;side+=2) {
            g.save(); g.scale(side,1);
            for(j=0;j<6;j++) {
                a=0.14+j*.23;
                g.save();g.translate(35+47*sin(a),-2-65*(1-cos(a)));
                g.rotate(-a-.42);
                D.oval(g,0,0,9,3.8,gold);g.restore();
            }
            g.restore();
        }
        label(g,'WINNER',0,23,22,gold);
        label(g,racerName(entry,22),0,64,43,white,480);
        D.panel(g,-142,99,284,4,2,'#ffffff44');
        D.panel(g,-142,99,Math.max(4,284*(1-elapsed/6000)),4,2,gold);
        g.restore();
    }
    function draw(t) {
        var box=K.fit(stage,W,H);
        var g=K.begin(stage,box);
        g.drawImage(background,0,0);
        if (!K.calm) {
            for(var i=0;i<48;i++) {
                var x = scatter(i,9)*W, y = (K.hash('driftY'+i)*H+t*(i%5+1)*(ski ? 19 : 7))%H;
                if (lift) D.panel(g,x,H-y,5,9,2,'#ffde8588');
                else disc(g,x+sin(t+i)*7,ski ? y : H-y,reef ? 2+i%5 : i%3+1,reef ? '#85edff66' : '#ffffff99');
            }
        }
        var visible=ranked.slice(0,lanes), labels=[], used=[];
        visible.forEach(function (entry) {
            // Assign each visible racer a free lane when the leaders change.
            if (entry.lane >= lanes || used[entry.lane]) entry.lane=0;
            while (used[entry.lane]) entry.lane++;
            used[entry.lane]=true;
            var point = position(entry.shown,entry.lane);
            if (!lift && !reef) {
                // Try the nearest open spot first. At a tight bend use a second row
                // instead of pinning several tied racers against the edge.
                var baseX=point[0], baseY=point[1];
                for (var shift=0;shift<27;shift++) {
                    var column=shift%9, inward=baseY<middle ? 55 : -55;
                    point[0]=baseX+(column%2 ? 1 : -1)*Math.ceil(column/2)*55;
                    point[1]=baseY+(shift<9 ? 0 : (shift<18 ? inward : -inward));
                    if (shift && (point[0]<44 || point[0]>W-44 || point[1]<111 || point[1]>H-138)) continue;
                    if (!labels.some(function (p) {
                        var dx=point[0]-p[1], dy=point[1]-p[2];
                        return dx*dx+dy*dy<52*52;
                    })) break;
                }
                if (shift===27) point=[baseX,baseY];
            }
            labels.push([entry, point[0], point[1]]);
        });
        labels.slice().reverse().forEach(function (p) { vehicle(g,p[0],p[1],p[2],t); });
        var reveal = revealAt ? (K.calm ? 1 : K.clamp((now-revealAt)/400,0,1)) : 0;
        nameplates(g,labels,reveal);
        D.panel(g,16,14,W-32,66,19,'#0c1329e6');
        D.label(g,title,38,46,32,white,'left',W*.43);
        var clock = result ? 'Final' : start ? Math.ceil(Math.max(0,turn-(now-start))/1000)+'s' : 'Ready';
        var count = ranked.length ? ranked.length + (ranked.length===1 ? ' racer' : ' racers') + '    /    ' : '';
        D.label(g,count+'Heat '+heat+'    /    '+clock,W-39,46,wide ? 24 : 21,gold,'right',W*.48);
        var cmd=command(now);
        var hint=lift ? (cmd ? 'Updraft! Type !rise for double lift' : 'Chat to climb. Watch for the updraft!') :
            reef ? 'Chat to swim. Type '+cmd+' for double speed' :
            ski ? 'Chat to ski. Type '+cmd+' for a shortcut' : 'Chat to fly. Type !boost every 6s for triple speed';
        var prompt=ranked.length ? hint : 'Send a chat message to join the race';
        if (result) {
            prompt='Next race in '+Math.ceil(Math.max(0,6000-now+result)/1000)+'s';
            victory(g,now-result,reveal);
        }
        var spoken = result ? ranked[0].displayName+' wins' : prompt;
        if (status.textContent!==spoken) status.textContent=spoken;
        D.panel(g,16,H-102,W-32,88,20,'#0c1329eb');
        label(g,prompt,W/2,H-75,wide ? 28 : 26,mint,W-76);
        if (ranked.length) {
            standings(g);
        } else label(g,'First to '+goal+' points wins',W/2,H-40,21,white);
        K.fx.draw(g);
    }
    K.loop(function (dt) {
        now=performance.now();
        if (result && now-result>=6000) { live=now; reset(); }
        else if (!result && start && now>=start+turn && !K.hasQueuedChatBefore(start+turn)) finish(now);
        for (var i=0;i<Math.min(lanes,ranked.length);i++) {
            var r=ranked[i];
            r.shown=K.approach(r.shown,r.score/goal,5,dt);
        }
        // A boost can win a short race in one jump. Let the vehicle reach the line
        // before celebrating, without extending the six-second rest on a slow source.
        if (result && !revealAt && (K.calm || ranked[0].score < goal || ranked[0].shown >= 0.99 || now-result >= 1250)) {
            revealAt = K.clamp(now, result+220, result+1250);
            if (window.SSNSound) SSNSound.cue("finish");
            if (!K.calm) K.fx.burst(W/2,middle-80,null,110,480);
        }
        K.fx.update(dt);
    },draw);
    if (K.demo) {
        for (var n=0;n<5;n++) K.say(K.names[n],'go');
        K.every(function () {
            var cmd=command(performance.now());
            K.say(K.names[Math.floor(Math.random()*5)],cmd && Math.random()<.52 ? cmd : 'go');
        },240,530);
    }
    K.start();
})();
