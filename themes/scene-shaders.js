/*! Copyright (c) Social Stream Ninja contributors. https://socialstream.ninja/
 * SPDX-License-Identifier: GPL-3.0-only
 * When redistributing, retain the copyright, license and warranty notices. Mark and date modifications.
 */
/* WebGL 1 paintings for the six light studies. Each program compiles only its own scene. */
(function () {
    'use strict';
    var shared = [
        '#ifdef GL_FRAGMENT_PRECISION_HIGH',
        'precision highp float;',
        '#else',
        'precision mediump float;',
        '#endif',
        'uniform vec2 size;',
        'uniform float clock, pulse;',
        'float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*4375.5453); }',
        'float noise(vec2 p) { vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y); }',
        'float cloud(vec2 p) { float a=0.; float w=.52; for(int i=0;i<4;i++){a+=w*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+.41;w*=.5;} return a; }',
        'float line(float d,float w){return 1.-smoothstep(0.,w,abs(d));}',
        'float stars(vec2 p){p*=55.;vec2 i=floor(p);float k=hash(i);vec2 s=fract(p)-vec2(k,hash(i+23.))*.65-.17;return step(.963,k)*(1.-smoothstep(.025,.15,length(s)))*(.48+.52*hash(i-11.));}',
        'mat2 turn(float a){return mat2(cos(a),-sin(a),sin(a),cos(a));}'
    ].join('\n');
    var paintings = {
        aurora: `
            vec3 paint(vec2 p, vec2 uv) {
                float t=clock*.12, h=uv.y;
                vec3 col=mix(vec3(.025,.105,.14),vec3(.033,.045,.15),h);
                col+=stars(p)*vec3(.8,.94,1.);
                for(int k=0;k<3;k++){
                    float j=float(k), x=p.x+sin(p.x*2.+t+j)*.29;
                    float edge=.40+j*.10+.14*sin(x*3.7+t+j*1.8)+.05*sin(x*7.8-j+t);
                    float up=h-edge, pleat=.28+.72*noise(vec2(x*54.+j*8.,t));
                    float silk=exp(-max(0.,up)*(6.+3.*j))*smoothstep(-.016,.012,up)*pleat;
                    col+=mix(vec3(.10,.88,.53),vec3(.45,.20,.85),j*.43)*silk*(.8+pulse*.25);
                }
                float ridge=.17+.11*noise(vec2(p.x*4.1,4.))+.055*noise(vec2(p.x*14.,7.));
                col=mix(col,vec3(.045,.15,.18),1.-smoothstep(ridge-.007,ridge,h));
                float pine=.11+.09*noise(vec2(p.x*6.,8.))+.022*abs(fract(p.x*27.)-.5)*2.;
                return mix(col,vec3(.018,.070,.095),1.-smoothstep(pine-.006,pine,h));
            }`,
        solar: `
            vec3 paint(vec2 p, vec2 uv) {
                vec2 q=p-vec2(-.25,-1.22);
                float r=length(q), d=r-1.29, a=atan(q.y,q.x), t=clock*.07;
                vec2 grainUV=q*23.+vec2(t,-t);
                float granule=cloud(grainUV+2.6*vec2(cloud(q*6.),cloud(q*7.+4.)));
                vec3 col=vec3(.045,.018,.055)+stars(p)*.45;
                float flame=cloud(vec2(a*24.-t,r*7.+t));
                float halo=exp(-abs(d)*(8.+flame*8.));
                col+=vec3(1.,.32,.06)*halo*(.36+.6*flame);
                float rim=exp(-abs(d)*75.);
                col+=vec3(1.,.85,.41)*rim;
                float plume=sin(a*24.+t)*.5+.5;
                float loops=d-(.04+.15*plume)*abs(sin(a*13.+t));
                col+=vec3(.95,.25,.055)*line(loops,.013)*smoothstep(.005,.035,d)*(.3+.7*flame)*(1.+.3*pulse);
                float filaments=abs(sin(granule*18.+cloud(q*41.)*3.));
                vec3 surface=mix(vec3(.72,.20,.035),vec3(1.,.70,.29),granule);
                surface*=.80+.16*filaments+.08*noise(q*207.);
                return mix(col,surface+vec3(.35,.25,.09)*rim,1.-smoothstep(-.008,.008,d));
            }`,
        abyss: `
            vec3 paint(vec2 p, vec2 uv) {
                vec3 col=mix(vec3(.015,.037,.13),vec3(.016,.14,.20),uv.y);
                col+=vec3(.03,.12,.16)*cloud(p*3.+clock*.024);
                for(int i=0;i<4;i++){
                    float n=float(i), s=.23+.06*sin(n*4.5), t=clock*.65+n*1.8;
                    vec2 c=vec2(-1.26+n*.78+.13*sin(n*1.5+t*.3),-.045+.20*sin(n*2.1+t*.4));
                    vec2 v=(p-c)/s;v.x+=.12*sin(t+v.y*2.);
                    float bell=length(vec2(v.x,v.y*1.22));
                    float cap=(1.-smoothstep(.94,1.04,bell))*smoothstep(-.20,-.13,v.y);
                    vec3 tint=mix(vec3(.15,.87,.93),vec3(.74,.40,1.),.5+.45*sin(n*4.));
                    float ribs=pow(abs(cos(atan(v.y+.15,v.x)*8.+.4*sin(v.y*6.))),4.);
                    col+=tint*cap*(.13+.42*line(bell-.91,.14)+.19*ribs+.19*line(bell-.66,.12));
                    col+=tint*cap*line(v.y+.12-.06*sin(v.x*14.+t),.09);
                    for(int j=0;j<5;j++){
                        float k=float(j)-2., cord=v.x-k*.23-(.12-v.y*.06)*sin(t+v.y*4.+k);
                        col+=tint*line(cord,.052)*smoothstep(-2.1+.21*abs(k),-.55,v.y)*(1.-smoothstep(-.19,-.1,v.y))*.70;
                    }
                }
                return col+stars(p+vec2(0.,-clock*.01))*.25*vec3(.45,.94,1.);
            }`,
        basalt: `
            vec3 paint(vec2 p, vec2 uv) {
                vec2 q=p*4.7+vec2(.4,.2);
                q+=vec2(noise(q+5.),noise(q-6.))*.51;
                vec2 cell=floor(q), f=fract(q);
                float first=10.,second=10.;vec2 stone=vec2(0.);
                for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
                    vec2 off=vec2(float(x),float(y)),key=cell+off;
                    vec2 seed=.18+.64*vec2(hash(key),hash(key+37.));
                    float dist=length(off+seed-f);
                    if(dist<first){second=first;first=dist;stone=key;}else{second=min(dist,second);}
                }
                float edge=second-first, grit=cloud(q*4.+hash(stone)*3.);
                float heat=.5+.5*sin(q.x*1.2+q.y*1.8-clock*.7+grit*3.);
                vec3 rock=mix(vec3(.065,.065,.10),vec3(.23,.18,.22),grit+hash(stone)*.12);
                rock+=vec3(.31,.17,.16)*line(edge-.10,.063)*(.3+.7*grit);
                vec3 lava=mix(vec3(.86,.15,.045),vec3(1.,.79,.29),heat*.86+.12*pulse);
                return rock+lava*(exp(-edge*31.)+.23*exp(-edge*8.));
            }`,
        horizon: `
            vec3 paint(vec2 p, vec2 uv) {
                vec2 v=turn(-.095)*(p-vec2(.07,-.045));float r=length(v),a=atan(v.y,v.x);
                vec3 col=vec3(.028,.024,.075)+cloud(v*4.+7.)*vec3(.06,.03,.11);
                col+=stars(p)*.82;
                float core=.225;
                float warp=.315*exp(-pow(abs(v.x)/.355,1.7));
                float band=abs(v.y-warp);
                float disk=exp(-band*(35.+3.*abs(v.x)))*exp(-abs(v.x)*1.05);
                float orbit=cloud(vec2(r*52.-clock*.65,a*1.4+r*11.));
                vec3 light=mix(vec3(1.,.33,.12),vec3(1.,.92,.64),.55+.43*orbit);
                col+=light*disk*(.80+pulse*.2);
                col+=vec3(.93,.37,.12)*exp(-abs(v.y+warp*.80)*52.)*.30*exp(-abs(v.x)*1.5);
                col*=smoothstep(core-.008,core+.012,r);
                float rim=exp(-abs(r-core)*65.);
                col+=light*rim*(.43+.50*smoothstep(-.5,1.,sin(a)));
                float fore=exp(-abs(v.y+.057+v.x*.025)*(44.+5.*abs(v.x)))*exp(-abs(v.x)*1.08);
                return col+light*fore*(.75+.45*orbit);
            }`,
        crystal: `
            vec3 paint(vec2 p, vec2 uv) {
                vec2 q=p*3.5;
                q=turn(.32)*q; q.x+=q.y*.24;
                vec2 id=floor(q), f=fract(q);
                bool upper=f.x+f.y>1.;
                float face=hash(id+vec2(upper?7.:0.,upper?13.:0.));
                float edge=min(min(min(f.x,1.-f.x),min(f.y,1.-f.y)),abs(1.-f.x-f.y)*.707);
                float seam=line(edge,.023);
                float light=.5+.5*sin(p.x*1.45+p.y*2.3-clock*.31+face*5.);
                vec3 col=mix(vec3(.075,.21,.35),vec3(.51,.84,.90),face*.55+light*.44);
                float prism=exp(-abs(p.x-.35*p.y-sin(clock*.23+face*.6)*1.35)*9.);
                col+=prism*mix(vec3(.20,.24,.53),vec3(.48,.33,.19),face)*(.6+pulse*.35);
                return col+vec3(.6,.81,.9)*seam*(.23+.6*light);
            }`
    };
    window.createSceneShader = function (canvas, name) {
        var gl;
        try { gl = canvas.getContext('webgl', {alpha:false, antialias:false, depth:false, stencil:false, powerPreference:'low-power'}); } catch (e) {}
        if (!gl || !paintings[name]) return null;
        function compile(type, source) {
            var shader = gl.createShader(type);
            gl.shaderSource(shader, source);
            gl.compileShader(shader);
            if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) { gl.deleteShader(shader); return null; }
            return shader;
        }
        var vertex = compile(gl.VERTEX_SHADER, 'attribute vec2 position; void main(){gl_Position=vec4(position,0.,1.);}');
        var fragment = compile(gl.FRAGMENT_SHADER, shared + '\n' + paintings[name] +
            '\nvoid main(){vec2 uv=gl_FragCoord.xy/size;vec2 p=(uv-.5)*vec2(size.x/size.y,1.);vec3 c=paint(p,uv);gl_FragColor=vec4(clamp(c,0.,1.),1.);}');
        if (!vertex || !fragment) return null;
        var program = gl.createProgram();
        gl.attachShader(program, vertex); gl.attachShader(program, fragment); gl.linkProgram(program);
        gl.deleteShader(vertex); gl.deleteShader(fragment);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
        gl.useProgram(program);
        var buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
        var pos = gl.getAttribLocation(program, 'position');
        gl.enableVertexAttribArray(pos);
        gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
        var size = gl.getUniformLocation(program,'size'), clock = gl.getUniformLocation(program,'clock'), pulse = gl.getUniformLocation(program,'pulse');
        return function (time, energy) {
            gl.viewport(0,0,canvas.width,canvas.height);
            gl.uniform2f(size,canvas.width,canvas.height);
            gl.uniform1f(clock,time); gl.uniform1f(pulse,energy);
            gl.drawArrays(gl.TRIANGLES,0,3);
        };
    };
}());
