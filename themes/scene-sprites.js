/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* Low-resolution foreground animation over the six illustrated scene plates. */
(function () {
    'use strict';
    function sprite(rows, palette) {
        var sheet = document.createElement('canvas');
        sheet.width = Math.max.apply(null, rows.map(function (row) { return row.length; }));
        sheet.height = rows.length;
        var ctx = sheet.getContext('2d');
        rows.forEach(function (row, y) {
            for (var x=0; x<row.length; x++) if (palette[row[x]]) {
                ctx.fillStyle = palette[row[x]]; ctx.fillRect(x,y,1,1);
            }
        });
        return sheet;
    }
    var coupler = [
        '    aaaaaaaaaaaaaaaaaaaa   ', '  aabbbbbbbbbbbbbbbbbbbbaa ',
        ' acdddddddddddddddddddddcca', ' aeafffafffafffafffafffaeea',
        ' aeafggafggafggafggafggaeea', ' aeeaaaiaaaiaaaiaaaiaaaieea',
        ' ahhhhhhhhhhhhhhhhhhhhhhhha', ' aeeeeeeeeeeeeeeeeeeeeeeeea',
        '  aaaaaaaaaaaaaaaaaaaaaaaa ', '    ajaaaj      ajaaaj     '
    ];
    var motorcar = [
        '     aaa   aa               ', '    aabba  abaaaaaaa        ',
        '  aabbbbbbbbbbbbbbbba       ', ' acddddddddddddddddddaa     ',
        ' aeafffafffafffafffaeea     ', ' aeafggafggafggafggaeeaa    ',
        ' aeeaaaiaaaiaaaiaaaieeefa   ', ' ahhhhhhhhhhhhhhhhhhhhheeaa ',
        ' aeeeaeeeeeeeeeeeeeeeeeefea ', '  aaaaaaaaaaaaaaaaaaaaaaaah ',
        '    ajaaaj       ajaaaj     '
    ];
    var trainInk = {a:'#1b2532', b:'#5d7171', c:'#a3b7aa', d:'#c69758', e:'#356467', f:'#ffe6a0', g:'#cfab75', h:'#eaac63', i:'#9d896e', j:'#adb2a1'};
    var ferry = [
        '       aa               ', '       ab   aaaaaa      ', '       ab  acccccca     ',
        '     aaabaaeefeefea     ', '   aadbbbbbbbbbbbbba    ', 'addddddddddddddddddddaa ',
        ' ayyyyyyyyyyyyyyyyyyya  ', '  abbbbbbbbbbbbbbbbba   ', '   aaaaaaaaaaaaaaaa     '
    ];
    var ferryInk = {a:'#283e40',b:'#47726c',c:'#9f5843',d:'#e3ad6e',e:'#faf0c3',f:'#516b6b',y:'#bf8759'};
    var minnow = ['     a    ', 'b  aaccaa ', 'bbaacccdca', 'bbacccefff', 'b  acffaa ', '     f    '];
    var fishInks = [
        {a:'#186177',b:'#ffbd5e',c:'#ffb352',d:'#fbfecc',e:'#193c48',f:'#ffc997'},
        {a:'#287282',b:'#6ed5bf',c:'#82dadd',d:'#edffcb',e:'#0e475d',f:'#cbf2df'}
    ];
    function spark(ctx,x,y,intensity) {
        ctx.fillStyle='rgba(255,233,169,' + intensity + ')'; ctx.fillRect(x-1,y,3,1);ctx.fillRect(x,y-1,1,3);
        ctx.fillStyle='#fff6d6';ctx.fillRect(x,y,1,1);
    }
    function centerGlow(ctx,x,y,r,rgb,alpha) {
        var lamp=ctx.createRadialGradient(x,y,0,x,y,r);
        lamp.addColorStop(0,'rgba('+rgb+','+alpha+')'); lamp.addColorStop(1,'rgba('+rgb+',0)');
        ctx.fillStyle=lamp;ctx.fillRect(x-r,y-r,2*r,2*r);
    }
    window.createSceneSprites = function (canvas,name) {
        var ctx=canvas.getContext('2d');
        if (!ctx) return null;
        var train, coach, boat, fish;
        if (name==='platform') { train=sprite(motorcar,trainInk);coach=sprite(coupler,trainInk); }
        if (name==='canal') boat=sprite(ferry,ferryInk);
        if (name==='reef') fish=fishInks.map(function (ink) { return sprite(minnow,ink); });
        function railway(t) {
            var x=Math.floor((t*20+132)%470)-88, y=72;
            var beam=ctx.createLinearGradient(x+24,0,x+67,0);beam.addColorStop(0,'rgba(255,229,156,.37)');beam.addColorStop(1,'rgba(255,229,156,0)');
            ctx.fillStyle=beam;ctx.beginPath();ctx.moveTo(x+25,y+6);ctx.lineTo(x+67,y+2);ctx.lineTo(x+67,y+11);ctx.closePath();ctx.fill();
            ctx.drawImage(coach,x-57,y+1);ctx.drawImage(coach,x-29,y+1);ctx.drawImage(train,x,y);
            ctx.fillStyle='#d3ac6f';ctx.fillRect(x-2,y+9,2,1);ctx.fillRect(x-30,y+9,2,1);
        }
        function reef(t) {
            for(var i=0;i<12;i++) {
                var x=Math.floor(((i%4)*11+Math.floor(i/4)*4+t*12+54)%375)-19;
                var y=Math.round(28+Math.floor(i/4)*6+Math.sin(t*2.2+i*.8)*2+i%3);
                ctx.drawImage(fish[i%5===0?1:0],x,y);
            }
            for(var j=0;j<10;j++){
                var by=85-(j*13+t*(3+j%3))%90,bx=243+j%3*3+Math.sin(by*.12+j)*2;
                ctx.fillStyle='rgba(183,241,246,.65)';ctx.fillRect(Math.round(bx),Math.round(by),1,2);
            }
        }
        function bakery(t,energy) {
            for(var j=0;j<4;j++){
                for(var i=0;i<19;i++){
                    var age=(t*.29+i/20+j*.17)%1;
                    var x=43+j*6+Math.sin(age*8.5+j+t*.25)*(1+5*age);
                    var y=64-age*28;
                    ctx.fillStyle='rgba(255,244,209,'+((1-age)*(.13+energy*.08))+')';
                    ctx.fillRect(Math.round(x),Math.round(y),age>.5?3:2,2);
                }
            }
            centerGlow(ctx,48,60,23,'255,178,75',.08+.035*Math.sin(t*3.2));
        }
        function observatory(t) {
            var travel=(t%5.5)/2.5;
            if(travel<1) {
                var hx=65+travel*141, hy=7+travel*25,alpha=Math.sin(Math.PI*travel);
                for(var i=0;i<22;i++) {
                    ctx.fillStyle='rgba(180,211,255,'+(alpha*(1-i/22)*.72)+')';
                    ctx.fillRect(Math.round(hx-i),Math.round(hy-i*.18),2,1);
                }
                if(alpha>.24) spark(ctx,Math.round(hx),Math.round(hy),alpha*.8);
            }
            for(var j=0;j<5;j++){var glint=Math.max(0,Math.sin(t*1.24+j*2.0)-.90)*7;if(glint>.12)spark(ctx,28+j*57,7+j*13%24,glint);}
        }
        function canal(t) {
            var x=Math.floor((t*8.5+125)%370)-25, y=Math.round(68+Math.sin(t*1.3)*.6);
            ctx.drawImage(boat,x,y);
            for(var i=0;i<15;i++){
                ctx.fillStyle='rgba(207,225,190,'+(.38*(1-i/16))+')';
                ctx.fillRect(x-2-i*2, y+8+Math.round(Math.sin(i*.66-t*2)*1.6),3,1);
            }
            ctx.save();ctx.globalAlpha=.16;ctx.translate(x,y+17);ctx.scale(1,-.6);ctx.drawImage(boat,0,0);ctx.restore();
        }
        function forge(t,energy) {
            centerGlow(ctx,51,53,40,'255,101,24',.1+.09*energy+.05*Math.sin(t*4.7));
            for(var i=0;i<22;i++){
                var age=(t*(.42+i%3*.05)+i*.38)%1;
                var x=53+Math.sin(i*17)*(7+age*21)+age*9;
                var y=54-Math.sin(age*1.7)*27-age*(i%5);
                ctx.fillStyle='rgba(255,'+(165+i%5*14)+',79,'+(1-age)*.93+')';
                ctx.fillRect(Math.round(x),Math.round(y),i%7===0?2:1,1);
            }
        }
        var render={platform:railway,reef:reef,bakery:bakery,observatory:observatory,canal:canal,forge:forge}[name];
        if (!render) return null;
        return function (time,energy) {
            ctx.clearRect(0,0,320,90); ctx.imageSmoothingEnabled=false;
            render(time+.68,energy);
        };
    };
}());
