/* Tunnel meshes have fixed topology. Their motion, articulation and lighting
   are evaluated on the GPU. */
(function () {
	"use strict";
	var vertexHead = `
		precision highp float;
		attribute vec4 part;
		uniform vec2 lens;
		uniform vec3 phase;
		const float tau = 6.28318530718;
		varying vec3 point, norm;
		varying vec4 paint;
		varying vec2 uv;
		float travel() { return phase.x * (48.0/tau); }
		mat2 rot(float a) { return mat2(cos(a),sin(a),-sin(a),cos(a)); }
	`;

	var camera = `
		void project(vec3 p,vec3 n) {
			float t = travel();
			point = p + vec3(path(t+p.z)-path(t),0.0);
			norm = normalize(n);
			vec3 forward = normalize(vec3((path(t+4.0)-path(t))*0.20,1.0));
			vec3 right = normalize(vec3(1.,0.,-forward.x/forward.z));
			float depth = dot(point,forward);
			gl_Position = vec4(dot(point,right)*lens.x,dot(point,cross(forward,right))*lens.y,1.002*depth-0.14,depth);
		}
	`;
	var fragmentHead = `
		precision highp float;
		uniform vec3 phase;
		const float tau = 6.28318530718;
		varying vec3 point, norm;
		varying vec4 paint;
		varying vec2 uv;
		float peak(float x, float width) { return exp(-width*x*x); }
		vec3 finish(vec3 c) { return pow(1.0-exp(-max(c,vec3(0.0))), vec3(0.78)); }
	`;

	// The two loom coordinates index the opposing strands. Both surfaces use the
	// same radius at a given angle, then cross on opposite sides of that radius.
	var loomPath = `
		vec2 path(float z) {
			float s=z*tau/48.0;
			return vec2(0.55*sin(2.0*s)+0.26*cos(3.0*s+0.4),0.47*cos(2.0*s-0.6));
		}
	`;
	var loomVertex = `
		varying vec3 yarn;
		float winding(float s) {
			return 2.0*s+phase.y+0.43*sin(2.0*s+phase.y)+0.16*sin(3.0*s-phase.y+phase.z);
		}
		const float pitch=tau/8.;
		vec3 ribbon(float edge,float z,float id,float bank,out vec4 weave) {
			float s=(travel()+z)*tau/48.;
			float dir=bank<.5?1.:-1.;
			float w=winding(s), twist=.27*sin(s+phase.z)+.18*cos(2.*s);
			// A closed lenticular section gives the silk two faces and a rounded hem.
			float u=-cos(tau*edge), crown=sin(tau*edge);
			float offset=u*(.161+.012*cos(2.*s+id));
			float angle=id*pitch+dir*w+twist+offset;
			float other=(angle-twist+dir*w)/pitch;
			float lift=dir*cos(3.141593*(other+id-.66*offset/pitch));
			float radius=2.16+.18*sin(3.*angle-2.*s)+.14*cos(2.*angle+s);
			radius+=.166*lift-.023*(1.-u*u)+.024*crown;
			weave=vec4(bank,id,lift,other);
			if(bank>1.5){
				angle=id*tau/12.+s-.32*sin(phase.y)+u*.082;
				radius=3.24+.13*cos(3.*angle-2.*s)+.022*crown;
			}
			if(bank>2.5){angle=(id+edge-.5)*pitch;radius=5.6;}
			return vec3(radius*cos(angle),radius*sin(angle)*.96,z);
		}
		void main() {
			float e=part.x,z=-1.2+41.*part.y;
			vec4 ignored;
			vec3 across=ribbon(e+.001,z,part.z,part.w,ignored)-ribbon(e-.001,z,part.z,part.w,ignored);
			vec3 along=ribbon(e,z+.018,part.z,part.w,ignored)-ribbon(e,z-.018,part.z,part.w,ignored);
			vec3 p=ribbon(e,z,part.z,part.w,paint);
			uv=vec2(part.w>2.5?2.*e-1.:-cos(tau*e),(travel()+z)*tau/48.);
			yarn=normalize(along);
			project(p,cross(along,across));
		}
	`;
	var loomFragment = `
		varying vec3 yarn;
		void main() {
			vec3 n=normalize(norm),view=normalize(-point);
			if(dot(n,view)<0.) n=-n;
			float u=uv.x,s=uv.y,id=floor(paint.y+.5), depth=point.z;
			float side=abs(u);
			vec3 warp=mix(vec3(.42,.009,.084),vec3(.88,.12,.040),.5+.5*sin(id*2.1));
			vec3 weft=mix(vec3(.016,.055,.31),vec3(.079,.19,.62),.5+.5*cos(id*1.6));
			if(mod(id,4.0)>2.9) weft=vec3(.76,.40,.42);
			vec3 dye=paint.x<.5?warp:weft;
			float band=1.0-smoothstep(.023,.075,abs(side-.76));
			float hem=smoothstep(.89,.95,side);
			dye=mix(dye,vec3(.98,.66,.30),max(hem,band*.83));
			float braid=sin(41.0*u + 2.1*sin(24.0*s)+ (u<0.?-1.:1.)*120.0*s);
			float detail=1.0-smoothstep(4.,17.,depth);
			float pick=128.0*s/tau+u*2.5;
			float warpThread=.5+.5*cos(52.0*u);
			float over=.5+.5*cos(tau*pick+3.6*u);
			dye*=(.85+.15*detail*braid)*(1.-.21*detail*(1.-warpThread)*over);
			float stripe=(1.-smoothstep(.038,.12,abs(abs(u)-.46)))*(.5+.5*cos(35.0*s+id));
			dye+=stripe*vec3(.26,.12,.14)*detail;
			if(paint.x>1.5) dye=vec3(.39,.23,.41);
			vec3 key=normalize(vec3(-1.4,1.7,2.0)-point);
			vec3 fill=normalize(vec3(1.5,-.35,7.0)-point);
			float wrapped=.26+.74*max(0.,dot(n,key));
			// The facing edge of the upper strand casts a soft band across the underpass.
			float crossing=abs(fract(paint.w+.54)-.5);
			float under=smoothstep(.08,.84,paint.z)*(1.-smoothstep(.20,.42,crossing));
			float shade=paint.x<1.5?1.-.66*under:1.;
			vec3 c=dye*(.18+wrapped*.87+.47*max(dot(n,fill),0.))*shade;
			// Small chevrons follow the yarn into the bend. Fade the weave before it
			// becomes subpixel in the distance.
			float motif=abs(abs(fract(12.*s/tau+id*.25+.5)-.5)*2.-abs(u)*1.22);
			float brocade=(1.-smoothstep(.03,.082,motif))*detail*(1.-smoothstep(.55,.70,side));
			if(paint.x<1.5)c+=mix(vec3(.29,.12,.043),vec3(.14,.21,.36),paint.x)*brocade*shade;
			vec3 h=normalize(key+view),h2=normalize(fill+view),axis=normalize(yarn);
			float threadLight=dot(axis,h),secondLight=dot(axis,h2);
			float satin=pow(max(0.,1.-threadLight*threadLight),13.)*max(.0,dot(n,key));
			float selvedge=max(hem,.74*band);
			c+=shade*(dye*.48+vec3(.13,.085,.07))*satin;
			c+=shade*vec3(.071,.14,.31)*pow(max(0.,1.-secondLight*secondLight),16.)*max(.0,dot(n,fill));
			// A paired running stitch follows each hem. The tiny inset shadow gives
			// the thread a raised edge when the cloth passes under the next strand.
			float stitch=abs(fract(100.*s/tau+.26*u+.5)-.5);
			float seam=peak((side-.865)/.029,1.)*(1.-smoothstep(.18,.42,stitch))*detail;
			c+=shade*vec3(.64,.42,.18)*seam;
			c*=1.-.29*detail*peak((side-.817)/.020,1.);
			float glint=pow(max(0.,dot(n,h)),28.);
			c+=vec3(1.,.76,.43)*shade*glint*(.25+.91*selvedge);
			c+=dye*.25*pow(1.-abs(dot(n,view)),2.);
			float run=.5+.5*cos(3.*s+id*.67-2.*phase.y+.74*sin(2.*s+phase.z));
			c+=vec3(.96,.72,.56)*pow(run,6.)*detail*(.045+.15*warpThread*over+.16*band);
			if(paint.x>1.5) {
				c*=.41+.18*run;
				c+=vec3(.38,.22,.49)*detail*(.4+.6*run)*peak((side-.70)/.065,1.);
			}
			if(paint.x>2.5){
				float a=(id+.5*u)*tau/8.;
				float shaft=pow(.5+.5*cos(3.*a+2.*s+.45*sin(2.*s-phase.y)),5.);
				float pleat=.5+.5*cos(54.*a-8.*s+.6*sin(3.*a+s));
				c=mix(vec3(.025,.012,.050),vec3(.18,.064,.15),shaft)*(.74+.26*pleat);
			}
			c=mix(c,vec3(.069,.023,.112),smoothstep(6.,39.,depth));
			gl_FragColor=vec4(finish(c),1.);
		}
	`;

	var hallPath = `
		vec2 path(float z) { float s=z*tau/48.;return vec2(.48*sin(s-.4)+.19*cos(2.*s),0.); }
	`;
	var hallSwing = `
		float swing(float bay,float side) {
			return .48*sin((6.+mod(bay,6.))*(phase.y+.46)+.33*side+.14*sin(phase.z));
		}
	`;
	var hallVertex =
		hallSwing +
		`
		varying vec3 chamber;
		uniform float mirror;
		vec2 turning(float e){
			if(e<.57)return mix(vec2(0.,.151),vec2(.68,.140),e/.57);
			if(e<.714)return mix(vec2(.68,.140),vec2(.82,.159),(e-.57)/.144);
			if(e<.857)return mix(vec2(.82,.159),vec2(.952,.135),(e-.714)/.143);
			return mix(vec2(.952,.135),vec2(1.,0.),(e-.857)/.143);
		}
		void main(){
			float u=part.x,v=part.y,id=part.z,kind=part.w;
			float a=u*tau;vec3 p,n;
			float bay=floor(id*.5),side=mod(id,2.)<.5?-1.:1.;
			float z=mod(bay*2.0-travel()+1.8,48.)-1.8;
			float swingAngle=swing(bay,side);
			uv=part.xy;paint=vec4(kind,id,swingAngle,0.);
			if(kind<.5) { // barrel vault and fluted side walls
				float rel=-1.3+42.*v;
				float angle=u*3.14159265;
				p=vec3(3.19*cos(angle),-1.48+4.40*sin(angle),rel);
				n=normalize(vec3(-cos(angle),-.68*sin(angle),0.));
				uv=vec2(angle,(travel()+rel)*.5);
			} else if(kind<1.5){ // polished dark stone floor
				p=vec3((u-.5)*6.40,-1.49,-1.3+42.*v);n=vec3(0,1,0);
				uv=vec2(p.x,(travel()+p.z)*.5);
			} else if(kind<2.5) { // rolled brass arch section
				float arc=3.14159265*u, bevel=tau*v;
				vec2 outward=normalize(vec2(cos(arc),.68*sin(arc)));
				p=vec3(vec2(3.04*cos(arc),-1.48+4.18*sin(arc))+outward*.105*cos(bevel),z+.49+.105*sin(bevel));
				n=vec3(outward*cos(bevel),sin(bevel));
			} else {
				// The brackets sit behind the swing plane, with their feet on the arch.
				vec3 pivot=vec3(side*1.46,1.31,z);
				vec3 local;
				if(kind>6.5 && kind<8.5) {
					float anchor=kind<7.5?.71:.53;
					vec3 start=vec3(side*3.04*cos(anchor),-1.48+4.18*sin(anchor),z+.49);
					vec3 end=pivot+vec3(0.,0.,.34);
					vec3 axis=normalize(end-start), tangent=normalize(cross(axis,vec3(0,0,1)));
					n=tangent*cos(a)+cross(axis,tangent)*sin(a);
					float rim=1.+.20*pow(abs(2.*v-1.),8.);
					p=mix(start,end,v)+n*(kind<7.5?.061:.035)*rim;
				} else {
					if(kind<3.5){ // tapered suspension shaft, seated inside the top of the bob
						float radius=.017+.012*pow(abs(2.*v-1.),5.);
						local=vec3(radius*cos(a),-1.39*v,radius*sin(a));
						n=vec3(cos(a),0.,sin(a));
					} else if(kind<4.5){
						float e=2.*min(v,1.-v),face=v<.5?-1.:1.;
						vec2 section=turning(e);
						vec2 slope=turning(min(1.,e+.016))-turning(max(0.,e-.016));
						uv=section.x*vec2(cos(a),sin(a));
						local=vec3(.308*uv.x,-1.62+.326*uv.y,face*section.y);
						n=normalize(vec3(-slope.y*cos(a),-.945*slope.y*sin(a),face*.308*slope.x));
					} else if(kind<5.5){ // bearing sleeve reaches back to the bracket
						float radius=.078+.032*pow(abs(2.*v-1.),7.);
						local=vec3(radius*cos(a),radius*sin(a),-.23+.59*v); n=vec3(cos(a),sin(a),0.);
					} else if(kind<6.5){
						float tooth=smoothstep(.20,.39,abs(fract(12.*u)-.5));
						float drive=side*(phase.y+bay*.28-.035*sin((6.+mod(bay,6.))*phase.y*2.));
						float angle=a+drive;
						vec2 spoke=vec2(cos(angle),sin(angle));
						local=vec3(.272*v*(.91+.09*tooth)*spoke,-.205-.026*(1.-v*v));
						n=vec3(.23*v*spoke,-1.);
					} else if(kind>11.5) { // stepped plinth at the foot of the arch
						float corner=a+.785398, cap=v>.77?0.:1.;
						float width=.242-.053*smoothstep(.25,.68,v);
						local=vec3(side*3.04-pivot.x+cap*width*cos(corner),
							-1.49-pivot.y+.17*min(1.,v*1.5),.49+cap*width*sin(corner));
						n=v>.77?vec3(0,1,0):normalize(vec3(cos(corner),.19,sin(corner)));
					} else if(kind>9.5) { // faceted opal wall lantern and its rear mounting boss
						float mount=.43;
						vec3 lamp=vec3(side*3.04*cos(mount),-1.48+4.18*sin(mount),z+.205);
						if(kind<10.5) {
							float profile=.84+.16*sin(3.141593*v);
							local=vec3(.109*cos(a)*profile,(v-.5)*.54,.109*sin(a)*profile);
							n=normalize(vec3(cos(a),-.10*cos(3.141593*v),sin(a)));
						} else {
							local=vec3(.073*cos(a),.073*sin(a),.08+.21*v);n=vec3(cos(a),sin(a),0.);
						}
						local+=lamp-pivot;
					} else { // fixed enamel chapter ring behind the wheel
						float b=v*3.14159265;
						local=vec3(.35*cos(a)*sin(b),.35*cos(b),.16+.058*sin(a)*sin(b));
						n=normalize(vec3(cos(a)*sin(b),cos(b),5.8*sin(a)*sin(b)));
						uv=vec2(cos(a)*sin(b),cos(b));
					}
					if(kind<4.5){local.xy=rot(swingAngle)*local.xy;n.xy=rot(swingAngle)*n.xy;}
					p=pivot+local;
				}
			}
			chamber=p;
			if(mirror>.5) { p.y=-2.98-p.y; n.y=-n.y; }
			project(p,n);
		}
	`;
	var hallFragment =
		hallSwing +
		`
		varying vec3 chamber;
		uniform float mirror;
		void main(){
			float kind=paint.x,z=point.z;
			vec3 n=normalize(norm),eye=normalize(-point),c;
			float dist=abs(fract(uv.y+.5)-.5);
			if(kind<.5){
				float rib=pow(.5+.5*cos(uv.x*40.),7.);
				float lantern=peak((abs(uv.x-1.5708)-.86)/.16,1.)*peak(dist/.19,1.);
				float inset=smoothstep(.08,.21,dist)*smoothstep(.045,.12,abs(sin(5.*uv.x)));
				c=mix(vec3(.096,.151,.141),vec3(.012,.049,.064),inset);
				c+=(.036+.077*lantern)*rib*vec3(.52,.67,.62);
				float frame=abs(fract(uv.x*3.82+.5)-.5);
				float trim=peak((dist-.373)/.011,1.)*smoothstep(.06,.12,frame)+peak((frame-.355)/.014,1.)*smoothstep(.11,.19,dist);
				float fan=abs(sin(11.*atan((dist-.19)*1.7,max(.005,frame))));
				c+=vec3(.30,.19,.075)*trim + vec3(.029,.045,.041)*inset*pow(fan,6.);
				c+=vec3(1.1,.59,.19)*lantern*(.40+.60*smoothstep(.24,.43,abs(sin(23.*uv.x))));
			} else if(kind<1.5){
				float panel=abs(fract(uv.x*.53+.5)-.5);
				float bay=mod(floor(uv.y+.5),24.),side=sign(uv.x);
				float bobX=side*1.46+1.62*sin(swing(bay,side));
				float stone=uv.y*tau/24.;
				c=mix(vec3(.019,.043,.049),vec3(.044,.066,.065),.5+.5*cos(uv.x*5.6+sin(8.*stone)));
				c+=vec3(.22,.14,.051)*(peak((abs(uv.x)-1.04)/.012,1.)+.38*peak(dist/.012,1.));
				c+=vec3(.14,.22,.19)*peak(panel/.017,1.)*.39;
				float grain=abs(sin(9.*uv.x+15.*stone+.65*sin(17.*uv.x-27.*stone)));
				c+=vec3(.035,.044,.038)*peak(grain/.065,1.)*(1.-smoothstep(4.,15.,z));
				c*=1.-.54*peak((uv.x-bobX)/.39,1.)*peak(dist/.21,1.);
				float lamplight=peak((abs(uv.x)-2.64)/.42,1.)*peak((fract((uv.y-.25)/4.+.25)-.50)*4./.40,1.);
				c+=vec3(.093,.050,.015)*lamplight;
			} else {
				vec3 l=normalize(vec3(-1.,1.8,1.)-point);
				float sheen=.5+.5*dot(n,normalize(vec3(-.38,.76,-.51)));
				float strip=pow(max(0.,1.-abs(dot(reflect(-eye,n),normalize(vec3(.85,.35,.17))))),7.);
				c=mix(vec3(.09,.041,.015),vec3(.88,.46,.14),sheen*sheen);
				c+=vec3(1.,.73,.38)*(.64*strip+.48*pow(max(0.,dot(n,normalize(eye+l))),28.));
				if(kind<2.5){
					float crown=1.-smoothstep(.034,.043,abs(uv.x-.5));
					float seam=abs(fract(uv.x*12.+.5)-.5);
					c*=.58+.31*cos(uv.y*2.*tau);
					c=mix(c,c*vec3(.52,.71,.69)+.072*vec3(.15,.39,.38),crown);
					c+=vec3(.32,.23,.095)*(peak((abs(uv.x-.5)-.033)/.003,1.)+.44*peak(seam/.024,1.));
				}
				if(kind>9.5 && kind<10.5){
					float cap=abs(uv.y-.5);
					float bar=abs(fract(uv.x*8.+.5)-.5);
					float glass=(1.-smoothstep(.37,.419,cap))*smoothstep(.026,.061,bar);
					vec3 opal=mix(vec3(.94,.46,.12),vec3(2.45,1.53,.58),.36+.54*sin(3.141593*uv.y)+.10*cos(38.*uv.x));
					c=mix(c*.60,opal,glass);
					c+=vec3(.65,.46,.20)*peak((cap-.435)/.019,1.);
				}
				if(kind>2.5 && kind<3.5)c=mix(c,vec3(.42,.54,.52),.44);
				if(kind>3.5 && kind<4.5){
					float r=length(uv); float ring=peak((r-.80)/.037,1.)+.65*peak((r-.93)/.025,1.);
					float seal=1.-smoothstep(.42,.46,r);
					float dial=.5+.5*cos(floor(paint.y*.5)*1.618);
					c*=.90+.09*cos(94.*r)*(1.-smoothstep(2.,9.,z));
					vec3 enamel=mix(vec3(.017,.092,.10),vec3(.030,.205,.17),dial);
					c=mix(c,enamel+.21*strip,seal*.95);
					c+=vec3(.63,.43,.16)*ring;
					// Blued steel countersunk screws and the engraved slot catch light on opposite edges.
					vec2 screw=vec2(abs(uv.x)-.54,uv.y);
					float stud=1.-smoothstep(.043,.057,length(screw));
					float slot=peak((screw.y+.41*screw.x)/.006,1.);
					c=mix(c,vec3(.16,.20,.21)+.47*peak((length(screw)-.034)/.012,1.)-.15*slot,stud);
					float angle=atan(uv.x,uv.y);
					float fleur=pow(.5+.5*cos(angle*6.),5.);
					c+=vec3(.66,.47,.17)*seal*peak((r-.16-.095*fleur)/.023,1.);
					float hand=(1.-smoothstep(.013,.035,abs(uv.x)))*smoothstep(-.09,-.04,uv.y)*(1.-smoothstep(.25,.31,uv.y));
					c+=vec3(.92,.70,.32)*(hand+peak(r/.053,2.));
					c+=vec3(.37,.29,.14)*peak((r-.42)/.016,1.);
					float numerals=pow(max(0.,cos(30.*atan(uv.y,uv.x))),9.);
					c*=1.-.44*numerals*smoothstep(.55,.62,r)*(1.-smoothstep(.74,.79,r));
				}
				if(kind>8.5 && kind<9.5) {
					float r=length(uv),angle=atan(uv.x,uv.y);
					float ticks=pow(max(0.,cos(36.*angle)),10.)*smoothstep(.76,.84,r);
					c=mix(vec3(.016,.063,.074),vec3(.44,.26,.09),smoothstep(.9,.96,r));
					c+=vec3(.84,.62,.27)*(ticks+.48*peak((r-.78)/.024,1.));
				}
				if(kind>5.5 && kind<6.5){
					if(uv.y>.25 && uv.y<.72 && abs(sin(uv.x*6.*3.14159))>mix(.80,.36,uv.y)) discard;
					c=mix(vec3(.20,.091,.024),vec3(.96,.59,.18),.28+.60*uv.y);
					c+=vec3(.48,.36,.16)*peak((uv.y-.82)/.025,1.);
				}
			}
			// Pool the light around each working wall lantern in world space.
			float lampZ=mod(chamber.z+phase.x*48./tau-2.205+4.,8.)-4.;
			vec3 toLamp=vec3(sign(chamber.x)*2.764-chamber.x,.263-chamber.y,-lampZ);
			float energy=1./(1.+.65*dot(toLamp,toLamp));
			vec3 lampDir=toLamp*inversesqrt(max(.0001,dot(toLamp,toLamp)));
			vec3 normal=n; if(mirror>.5)normal.y=-normal.y;
			if(kind<9.5 || kind>10.5){
				float lit=max(0.,dot(normal,lampDir));
				c*=vec3(.74,.81,.84)+vec3(.90,.52,.22)*energy*(.46+lit);
				float rim=pow(max(0.,dot(normal,normalize(lampDir+eye))),20.);
				c+=vec3(.89,.50,.16)*energy*rim;
				if(kind<.5)c+=vec3(.17,.105,.041)*energy*lit;
			}
			c=mix(c,vec3(.082,.088,.077),smoothstep(5.,36.,z));
			float alpha=kind>.5 && kind<1.5?.72:1.;
			if(mirror>.5) c*=vec3(.62,.71,.69);
			gl_FragColor=vec4(finish(c),alpha);
		}
	`;

	var shoalPath = `
		vec2 path(float z) { float s=z*tau/48.;return vec2(.74*sin(2.*s-.46),.39*cos(s+.91)+.26*sin(3.*s)); }
	`;
	var shoalVertex = `
		attribute vec4 school;
		attribute float serial;
		varying vec3 animal;
		float profile(float u,float species){
			float shape=pow(max(0.,sin(3.141593*u)),species>2.5?.43:.68)*(.32+.80*smoothstep(.06,.57,u));
			if(species>.5 && species<1.5)shape*=.86+.24*sin(3.141593*u);
			return shape;
		}
		vec3 disc(float u,float v,float stroke,float effort){
			float span=2.*clamp(u,0.,1.)-1., k=(sqrt(span*span+.0049)-.07)/.93245, a=tau*v;
			float front=mix(.48,-.34,k*k)+.19*exp(-32.*k*k)*(1.-k);
			float rear=mix(-.55,-.34,k)+.23*sin(3.141593*k);
			float x=mix(rear,front,.5+.5*cos(a));
			float wave=stroke-1.56*k-.70*(1.-cos(a));
			float arch=k*k*(.12+.47*effort*sin(wave));
			float muscle=(.045+.10*exp(-16.*k*k))*max(0.,1.-k);
			return vec3(x,arch+muscle*sin(a)+.055*(1.-k*k)*(1.-cos(a)*cos(a)),span*.98);
		}
		// Each school makes a complete passage through the 48-unit water column.
		// Signed forward speeds let some fish overtake the viewer and others approach.
		float drivePhase(float t,float group,float species){
			return (species>3.5?4.:7.)*t+group+school.x*tau;
		}
		vec3 swim(float t,float group,float species) {
			float cadence=species>3.5?4.:7.;
			t-=.30*cos(drivePhase(t,group,species))/cadence;
			float current=species<.5?1.:species<1.5?-1.:species<2.5?2.:species<3.5?-1.:1.;
			float z=48.*school.x+current*(48./tau)*t+.65*sin(2.*t+group)+.08*sin(3.*t+school.w*1.4+group);
			float s=z*tau/48.;
			float turn=mod(species,2.)<.5?-1.:1.;
			float a=group*2.39996+turn*((species>3.5?2.:3.)*t+s)+school.y*.58;
			a+=.28*sin(2.*s+group-t)+.16*cos(3.*s+2.*t+group)+.12*sin(phase.z+group);
			float lane=species<.5?1.93:species<1.5?2.77:species<2.5?3.57:species<3.5?4.50:5.96;
			float radius=lane+.095*school.z+.21*sin(2.*s+a+t);
			float x=radius*1.32*cos(a);
			float y=radius*.88*sin(a)+.11*sin(2.*s+t);
			return vec3(x,y,z);
		}
		void main() {
			float u=part.x,v=part.y,id=serial,kind=part.w;
			float group=mod(id,12.), t=phase.y;
			float species=group<3.?0.:group<6.?1.:group<9.?2.:group<11.?3.:4.;
			uv=part.xy;animal=vec3(0.);paint=vec4(kind,species,school.w,0.);
			if(kind>7.5){
				float x=(u-.5)*31.,z=-1.6+44.*v,s=(travel()+z)*tau/48.;
				float side=sign(x);
				float face=abs(x)+.64*sin(3.*s+side)+.31*sin(7.*s-side);
				float shelf=smoothstep(5.9,9.8,face),steppe=smoothstep(8.,8.65,face);
				float relief=.19*cos(.84*x+4.*s)+.14*sin(1.7*x-9.*s)+.08*sin(13.*s);
				float y=-8.68+3.04*shelf+1.28*steppe+relief+.36*shelf*sin(4.*s+side);
				uv=vec2(s,face);project(vec3(x,y,z),vec3(-side*shelf,1.,.16*sin(4.*s)));return;
			}
			if(kind>6.5){
				float i=part.z, z=mod(i*.919-travel()+2.,48.)-2.;
				float a=i*2.39996+.22*sin(t+i), r=2.1+1.9*fract(i*.618);
				float size=.009+.018*fract(i*.414);
				vec3 p=vec3(r*cos(a),r*sin(a)+.13*sin(2.*t+i),z);
				p.xy+=size*(2.*part.xy-1.);
				project(p,vec3(0,0,-1));return;
			}
			if(kind>5.5){
				float z=-1.4+42.*v, a=u*tau;
				vec3 p=vec3(10.8*cos(a),8.4*sin(a),z);
				uv=vec2(a,(travel()+z)*tau/48.);
				project(p,vec3(-cos(a),-sin(a),0.));
				return;
			}
			vec3 anchor=swim(t,group,species), next=swim(t+.004,group,species);
			vec3 forward=normalize(next-anchor+vec3(path(next.z)-path(anchor.z),0.));
			vec3 side=normalize(cross(forward,vec3(0.,1.,0.))),up=cross(side,forward);
			vec3 ahead=swim(t+.09,group,species);
			vec3 course=normalize(ahead-next+vec3(path(ahead.z)-path(next.z),0.));
			float bank=clamp(1.6*dot(course,side),-.49,.49)+.042*sin(t+school.x*tau);
			vec3 dorsal=up*cos(bank)+side*sin(bank),flank=side*cos(bank)-up*sin(bank);
			float pace=species<.5?106.:species<1.5?68.:species<2.5?91.:species<3.5?58.:32.;
			float stroke=(pace+mod(id,7.))*t+id*1.94+.64*sin(3.*t+school.w*tau);
			float effort=.31+.69*smoothstep(-.82,.42,sin(drivePhase(t,group,species)));
			float size=(.81+.28*school.w)*(species<.5?.48:species<1.5?.64:species<2.5?.72:species<3.5?1.12:1.38);
			vec3 body,n;
			if(species>3.5){ // The ray's body and both wings are one closed, undulating disc.
				float a=tau*v;
				if(kind<.5){
					body=disc(u,v,stroke,effort);
					vec3 span=disc(u+.002,v,stroke,effort)-disc(u-.002,v,stroke,effort);
					vec3 chord=disc(u,v+.002,stroke,effort)-disc(u,v-.002,stroke,effort);
					n=cross(chord,span);
					if(dot(n,n)<.00000000001)n=vec3(0.,sin(a),u-.5);
					uv=vec2(2.*u-1.,sin(a));
				} else if(kind<1.5){
					float r=.048*pow(1.-u,1.24)+.003;
					body=vec3(-.49-1.06*u,.033+.063*u*sin(3.*t-3.7*u+id)+r*cos(a),
						.14*u*u*sin(4.*t-4.8*u+id)+r*sin(a));
					n=vec3(.035,cos(a),sin(a));
				} else if(kind<2.5){
					float edge=sin(u*3.141593);
					body=vec3(-.51+.24*u-.07*v*edge,.044+.102*v*edge,0.);n=vec3(.2,.2,1.);
				} else if(kind<3.5){
					float thick=.015+.051*sin(3.141593*u);
					body=vec3(.46+.29*u,.004-.064*u*u+thick*cos(a),1.5*thick*sin(a));
					n=vec3(.1,cos(a),.7*sin(a));
				} else {
					float signZ=kind<4.5?1.:-1.,r=sin(3.141593*u);
					body=vec3(.29+.125*u,.137+.043*r*cos(a),signZ*(.101+.044*r*sin(a)));
					n=vec3(-.56*cos(3.141593*u),cos(a),signZ*sin(a));
				}
			} else {
				// Lanternfish, bannerfish, mackerel and ribbon eels use different body
				// sections and fins. Deform the whole skeleton after attaching its fins.
				float depth=species<.5?.145:species<1.5?.305:species<2.5?.139:.080;
				float width=species<.5?.093:species<1.5?.088:species<2.5?.11:.063;
				bool eel=species>2.5, banner=species>.5 && species<1.5;
				
				if(kind<.5){
					float a=tau*v;
					float shape=profile(u,species);
					float keel=(banner?.036:.015)*sin(3.141593*u);
					body=vec3(u-.47,keel+depth*cos(a)*shape,width*sin(a)*shape);
					n=normalize(vec3(-depth*2.7*cos(3.141593*u),cos(a)*width/depth,sin(a)));
					uv=vec2(u,cos(a));
				} else if(kind<1.5){
					float h=2.*v-1., fin=species<.5?.163:banner?.226:eel?.064:.237;
					float fork=banner?.056:eel?.06:species<.5?.139:.245;
					body=vec3(-.432-u*(.11+fork*pow(abs(h),1.28)),h*(.020+fin*u),.014*u*cos(h*2.));
					n=vec3(.12,h*.18,1.);uv=vec2(u,h);
				} else if(kind<3.5){
					float signY=kind<2.5?1.:-1.;
					float fin=sin(3.141593*u);
					float baseX=eel?mix(-.45,.34,u):mix(-.29,.29,u);
					float axial=baseX+.47;
					float root=.87*depth*profile(axial,species);
					float tip=banner?(signY>0.?.43:.21):eel?.077:.12;
					if(species>1.5 && species<2.5 && u<.50){
						fin*=.07+.51*pow(abs(sin(30.*u)),2.);
					}
					float sweep=banner?(signY>0.?.48:.15):.09;
					float sail=banner && signY>0.?pow(max(0.,fin),1.7)*(.22+1.40*u):fin;
					float plume=v*sail;
					body=vec3(baseX-sweep*plume, (.015+(banner?.021:0.))*sin(3.141593*axial)+signY*(root+tip*plume),
						plume*(banner?.064:.012)*sin(t*22.-5.*u+id));
					n=vec3(.12,signY*.24,1.);
				} else {
					float signZ=kind<4.5?1.:-1.;
					float fin=(banner?.30:eel?.09:.22)*u;
					body=vec3(.24-fin*(.72+.25*cos(stroke))+.066*(v-.5)*(1.-u),
						-.009-fin*(.14+.53*sin(stroke+.3))+.063*(v-.5)*sin(u*3.141593),signZ*(.064+fin*(.60+.26*cos(stroke))));
					n=vec3(.32,.74,signZ*.65);
				}
				float h=clamp((.55-body.x)/1.29,0.,1.);
				float amp=(eel?.34:.33)*(.25+.75*effort), gain=eel?h*(.28+.72*h):h*h*h;
				float wave=stroke-(eel?8.2:4.9)*h;
				// Turn the tail and its normal with the travelling body wave.
				float slope=-amp*((eel?.28+1.44*h:3.*h*h)*sin(wave)-gain*(eel?8.2:4.9)*cos(wave))/1.29;
				body.z+=amp*gain*sin(wave);
				n.x-=slope*n.z;
				if(eel){body*=vec3(1.37,.70,.80);n/=vec3(1.37,.70,.80);}
				else if(species>1.5){body*=vec3(1.20,.89,1.);n/=vec3(1.20,.89,1.);}
			}
			animal=body;
			vec3 offset=size*(forward*body.x+dorsal*body.y+flank*body.z);
			float rel=mod(anchor.z-travel()+2.8,48.)-2.8;
			// project() bends the water column; the fish is a rigid local frame within it.
			vec2 bend=path(travel()+rel)-path(travel()+rel+offset.z);
			project(vec3(anchor.xy+bend,rel)+offset,n.x*forward+n.y*dorsal+n.z*flank);
		}
	`;
	var shoalFragment = `
		varying vec3 animal;
		void main(){
			float kind=paint.x,z=point.z;
			vec3 water=vec3(.011,.072,.098), c;
			if(kind>7.5){
				float s=uv.x,x=uv.y;
				float strata=1.70*x+.83*sin(4.*s+.26*x)+.36*cos(12.*s);
				float seam=abs(fract(strata+.5)-.5);
				float fissure=abs(sin(15.*s+.42*x+.47*sin(x+7.*s)));
				float ledge=smoothstep(6.,10.,x),sand=.5+.5*sin(2.3*x+sin(4.*s));
				c=mix(vec3(.012,.054,.072)+sand*vec3(.003,.015,.017),vec3(.039,.092,.098),ledge);
				c*=.76+.24*smoothstep(.02,.22,fissure);
				c+=ledge*vec3(.027,.043,.041)*peak((seam-.13)/.10,1.)*smoothstep(.05,.19,fissure);
				c+=vec3(.012,.051,.053)*peak((sin(.81*x+3.*s)+.66*cos(7.*s-x*.43))/.16,1.);
			} else if(kind>6.5){
				float r=length(2.*uv-1.);
				if(r>1.)discard;
				gl_FragColor=vec4(.42,.77,.76,(1.-r*r)*.48*(1.-smoothstep(4.,25.,z)));return;
			} else if(kind>5.5) {
				float a=uv.x,s=uv.y;
				float crown=smoothstep(-.4,.97,sin(a));
				float shaft=peak(sin(3.*a+s+.24*sin(4.*s+phase.y))/.24,1.);
				float broad=peak(sin(2.*a-2.*s+.35*sin(phase.y))/.52,1.);
				c=mix(vec3(.007,.032,.067),vec3(.025,.16,.21),crown)+vec3(.014,.085,.095)*crown*(shaft+broad);
				float ripple=abs(sin(4.*a+4.*s+phase.y)+.68*cos(3.*a-6.*s-phase.y));
				c+=vec3(.035,.11,.105)*crown*exp(-15.*ripple);
				float rays=.5+.5*cos(22.*a+7.*s+2.*sin(5.*a+s-phase.y));
				c+=vec3(.047,.14,.16)*shaft*crown*rays*rays;
				float sun=.5+.5*cos(2.*a+3.*s+.40*sin(4.*s-phase.y));
				c+=vec3(.021,.10,.13)*crown*sun*sun*broad;
				// Submerged rock shelves interrupt the light below the schools.
				float shelf=-.58+.14*sin(3.*a+3.*s)+.095*cos(9.*s-2.*a)+.039*sin(23.*s+6.*a);
				float rock=1.-smoothstep(shelf-.018,shelf+.018,sin(a));
				float strata=.5+.5*cos(17.*a+9.*s+.9*sin(12.*s-4.*a));
				c=mix(c,vec3(.016,.069,.087)*(.57+.45*strata),rock);
				float farShelves=1.-smoothstep(shelf+.10,shelf+.13,sin(a));
				c+=vec3(.008,.022,.026)*farShelves*(1.-rock);
			} else {
				vec3 n=normalize(norm), eye=normalize(-point);
				float face=abs(dot(n,eye));
				float species=paint.y, seed=paint.z, eyeMask=0.;
				vec3 silver=species<.5?vec3(.30,.88,.93):species<1.5?vec3(1.24,.72,.15):
					species<2.5?vec3(.61,.80,.97):species<3.5?vec3(.15,.64,.55):vec3(.28,.46,.56);
				vec3 back=species<.5?vec3(.022,.092,.18):species<1.5?vec3(.48,.20,.037):
					species<2.5?vec3(.033,.13,.30):species<3.5?vec3(.033,.16,.20):vec3(.036,.094,.17);
				if(species>3.5) {
					float u=uv.x,v=uv.y;
					c=mix(back,silver,.32+.28*(1.-face));
					if(kind<.5){
						vec2 spots=animal.xz*vec2(12.,9.)+vec2(seed,2.*seed);
						spots.x+=.48*sin(spots.y*1.17+.8*cos(spots.x*.9));
						vec2 jitter=fract(sin(vec2(dot(floor(spots),vec2(21.7,11.3)),dot(floor(spots),vec2(8.1,42.3))))*2841.);
						float dots=length(fract(spots)-.5-.34*(jitter-.5));
						float halo=1.-smoothstep(.084,.156,dots/(.69+.58*jitter.x));
						c=mix(c,vec3(.70,1.10,1.06),halo*(1.-smoothstep(.81,.98,abs(u))));
						c+=vec3(.10,.32,.40)*smoothstep(.68,.94,abs(u));
						if(v<0.){
							c=mix(c,vec3(.56,.69,.68),smoothstep(0.,.42,-v));
							float gill=pow(max(0.,cos(91.*animal.x+11.*abs(animal.z))),8.);
							c*=1.-.69*gill*peak((abs(animal.z)-.20)/.054,1.)*smoothstep(-.08,.0,animal.x)*(1.-smoothstep(.21,.28,animal.x));
						}
					} else if(kind>3.5){
						c=mix(vec3(.032,.064,.066),vec3(.81,.60,.16),1.-smoothstep(.20,.43,abs(u-.53)));
						c=mix(c,vec3(.009,.016,.018),1.-smoothstep(.09,.20,abs(u-.55)));
					}
				} else if(kind<.5){
					float u=uv.x,y=uv.y;
					c=mix(silver,back,smoothstep(-.30,.86,y));
					float shoulder=smoothstep(.06,.27,u)*(1.-smoothstep(.72,.88,u));
					if(species<.5){
						float line=.07*sin((u-.2)*6.)-.13;
						c+=vec3(.10,.67,.82)*shoulder*peak((y-line)/.088,1.);
						float lights=pow(max(0.,cos(65.*u)),5.)*peak((y+.41-.16*u)/.14,1.);
						c+=vec3(.92,1.63,1.36)*lights*shoulder;
					} else if(species<1.5){
						float bands=abs(sin((u-.018)*13.4+.74*y-.45*y*y));
						c=mix(c,vec3(.024,.062,.083),.97*(1.-smoothstep(.45,.57,bands)));
						c+=vec3(.74,.53,.17)*peak((bands-.65)/.09,1.);
					} else if(species<2.5){
						float stripes=pow(.5+.5*cos(48.*u+2.4*sin(3.9*y+13.*u)),1.9);
						c*=1.-.82*stripes*smoothstep(-.47,.38,y)*shoulder;
						c+=vec3(.032,.15,.17)*smoothstep(.21,.85,y)*shoulder;
						c+=vec3(.22,.32,.40)*peak((y+.15-.1*cos(4.*u))/.09,1.)*shoulder;
					} else {
						float piping=peak((abs(y)-.67)/.12,1.);
						c+=vec3(.68,.64,.13)*shoulder*piping;
						c+=vec3(.09,.29,.21)*shoulder*pow(.5+.5*cos(42.*u+3.*y),3.);
					}
					float scales=.5+.5*cos(114.*u+1.6*sin(23.*y));
					c*=1.-.13*scales*(1.-smoothstep(2.,8.,z))*shoulder;
					float iris=species<.5?.044:species>2.5?.024:.032;
					float eyeSpot=length(vec2((u-.83)/iris,(y-.23)/(species<1.5?.34:.38)));
					eyeMask=1.-smoothstep(.84,1.19,eyeSpot);
					float lip=-.24+.15*smoothstep(.85,1.,u);
					c*=1.-.70*peak((y-lip)/.063,1.)*smoothstep(.84,.96,u);
					c+=vec3(.12,.13,.095)*peak((y-lip+.075)/.046,1.)*smoothstep(.88,.97,u);
					c=mix(c,vec3(1.02,.76,.32),1.-smoothstep(.76,1.16,eyeSpot));
					c=mix(c,vec3(.010,.021,.031),1.-smoothstep(.47,.80,eyeSpot));
					c+=vec3(1.)*peak(length(vec2((u-.838)/.010,(y-.35)/.067)),2.);
					c*=1.-.54*peak((u-.75+.040*cos(y*2.8))/.012,1.)*(1.-abs(y));
				} else {
					float fin=kind<1.5?uv.x:uv.y;
					float ray=kind<1.5?uv.y:uv.x;
					float ribs=pow(.5+.5*cos(37.*ray+3.*fin),3.);
					c=mix(back,silver,.32+.45*fin)*(.78+.22*ribs);
					if(species>.5 && species<1.5){
						float band=abs(sin((animal.x+.45)*13.4+3.3*animal.y));
						c=mix(c,vec3(.045,.070,.079),.64*(1.-smoothstep(.32,.52,band))*(1.-.55*fin));
						c+=vec3(.54,.42,.15)*fin;
						c=mix(c,vec3(1.13,.97,.63),.82*smoothstep(.67,1.,fin)*smoothstep(.25,.58,ray));
					}
					if(species>2.5)c+=vec3(.53,.52,.11)*pow(fin,3.);
				}
				float worldZ=phase.x+point.z*tau/48.;
				float sheet=sin(4.*worldZ+point.x*.94+.32*sin(point.y*1.5+phase.y))+.60*cos(6.*worldZ-point.y*.74);
				float caustic=peak(sheet/.18,1.)*(.40+.60*max(n.y,0.));
				float shine=pow(max(dot(n,normalize(eye+normalize(vec3(-.28,.91,-.24)))),0.),22.);
				c=c*(.48+.67*max(n.y,0.)+.23*caustic) + vec3(.49,.84,.92)*shine*(1.-.89*eyeMask)
					+ .13*silver*(1.-face)*(1.-eyeMask);
			}
			c=mix(c,water,smoothstep(3.,34.,z));
			gl_FragColor=vec4(finish(c),1.);
		}
	`;

	// Each row of vertices is reused by the two adjacent strips. Keep the geometry
	// resident between frames; only three clock values and the projection size change.
	function buildMesh(scene) {
		var points = [],
			seeds = [],
			triangles = [],
			moving = 0,
			waterEnd = 0,
			snowStart = 0,
			opaqueCount = 0;
		function grid(id, kind, columns, rows) {
			var start = points.length / 4;
			for (var j = 0; j <= rows; j++)
				for (var i = 0; i <= columns; i++) {
					points.push(i / columns, j / rows, id, kind);
				}
			for (var j = 0; j < rows; j++)
				for (var i = 0; i < columns; i++) {
					var a = start + j * (columns + 1) + i,
						b = a + columns + 1;
					triangles.push(a, b, a + 1, a + 1, b, b + 1);
				}
		}
		// A trumpet needs many more vertices around its outer lip than its throat.
		// Join unequal rings with triangles sharing both edges, including the seam.
		function rings(id, kind, segments) {
			var previous = 0;
			segments.forEach(function (count, row) {
				var start = points.length / 4;
				for (var col = 0; col <= count; col++) points.push(col / count, row / (segments.length - 1), id, kind);
				if (row) {
					var last = segments[row - 1], i = 0, j = 0;
					while (i < last || j < count) {
						if (j === count || (i < last && (i + 1) * count <= (j + 1) * last)) {
							triangles.push(previous + i, start + j, previous + i + 1);
							i++;
						} else {
							triangles.push(previous + i, start + j, start + j + 1);
							j++;
						}
					}
				}
				previous = start;
			});
		}
		var passage = SSO.livingPassages && SSO.livingPassages[scene];
		if (passage) {
			opaqueCount = passage.mesh(grid, function () {
				return triangles.length;
			}, rings);
		} else if (scene === "counterweave") {
			for (var bank = 0; bank < 4; bank++)
				for (var i = 0; i < (bank === 2 ? 12 : 8); i++)
					grid(i, bank, bank < 2 ? 14 : bank === 2 ? 6 : 4, bank < 2 ? 210 : bank === 2 ? 120 : 20);
		} else if (scene === "escapement") {
			grid(0, 0, 72, 100);
			grid(0, 1, 16, 100);
			moving = triangles.length;
			for (var bay = 0; bay < 24; bay++) {
				grid(bay * 2, 2, 54, 8);
				for (var side = 0; side < 2; side++) {
					var id = bay * 2 + side;
					grid(id, 3, 8, 1);
					grid(id, 4, 24, 14);
					grid(id, 5, 12, 2);
					grid(id, 6, 72, 2);
					grid(id, 7, 8, 3);
					grid(id, 8, 8, 2);
					grid(id, 9, 16, 6);
					grid(id, 12, 4, 3);
					if (bay % 4 === 1) {
						grid(id, 10, 16, 5);
						grid(id, 11, 8, 1);
					}
				}
			}
		} else {
			var seed = 1739;
			function random() {
				seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
				return seed / 4294967296;
			}
			grid(0, 6, 32, 64);
			waterEnd = triangles.length;
			grid(0, 8, 102, 136);
			snowStart = triangles.length;
			for (var i = 0; i < 160; i++) grid(i, 7, 1, 1);
			moving = triangles.length;
			grid(0, 0, 26, 16);
			grid(0, 1, 9, 8);
			grid(0, 2, 24, 4);
			grid(0, 3, 24, 4);
			grid(0, 4, 12, 6);
			grid(0, 5, 12, 6);
			// Stagger neighbours along each school. Rays and eels need more room
			// than the small schooling fish, particularly during a turn.
			for (var group = 0; group < 12; group++) {
				var members = group < 3 ? 48 : group < 9 ? 32 : group < 11 ? 16 : 8;
				for (var j = 0; j < members; j++) {
					var slot = (j + 0.14 * random()) / members;
					seeds.push(slot, random() * 2 - 1, random() * 2 - 1, random(), group + 12 * j);
				}
			}
		}
		if (points.length / 4 > 65535) throw new Error("Tunnel exceeds 16-bit mesh indices");
		return {
			points: new Float32Array(points),
			seeds: new Float32Array(seeds),
			indices: new Uint16Array(triangles),
			moving: moving,
			opaqueCount: opaqueCount,
			waterEnd: waterEnd,
			snowStart: snowStart
		};
	}
	var styles = {
		escapement: [hallPath, hallVertex, hallFragment, [0.09, 0.092, 0.079], 1.18],
		shoal: [shoalPath, shoalVertex, shoalFragment, [0.011, 0.072, 0.098], 1.15],
		counterweave: [loomPath, loomVertex, loomFragment, [0.069, 0.023, 0.112], 1.08]
	};
	SSO.makeKineticTunnel = function (canvas, scene, material, detail) {
		var gl;
		try {
			gl = canvas.getContext("webgl", {
				alpha: false,
				antialias: true,
				depth: true,
				stencil: false,
				failIfMajorPerformanceCaveat: true
			});
		} catch (e) {
			return null;
		}
		if (!gl) return null;
		var passage = SSO.livingPassages && SSO.livingPassages[scene],
			def = styles[scene] || (passage && passage.style),
			period = (passage && passage.period) || 48,
			shaders = [],
			buffers = [],
			program = gl.createProgram(),
			count,
			lens,
			phase,
			mirror,
			moving,
			instances,
			fishCount,
			opaqueCount,
			textures = [],
			waterEnd,
			snowStart;
		function stop() {
			textures.forEach(function (texture) { gl.deleteTexture(texture); });
			buffers.forEach(function (b) {
				gl.deleteBuffer(b);
			});
			gl.deleteProgram(program);
			shaders.forEach(function (s) {
				gl.deleteShader(s);
			});
			var ext = gl.getExtension("WEBGL_lose_context");
			if (ext && !gl.isContextLost()) ext.loseContext();
		}
		function shader(type, source) {
			var s = gl.createShader(type);
			shaders.push(s);
			gl.shaderSource(s, source);
			gl.compileShader(s);
			gl.attachShader(program, s);
		}
		function upload(target, data) {
			var b = gl.createBuffer();
			buffers.push(b);
			gl.bindBuffer(target, b);
			gl.bufferData(target, data, gl.STATIC_DRAW);
		}
		function attribute(name, data) {
			upload(gl.ARRAY_BUFFER, data);
			var loc = gl.getAttribLocation(program, name);
			gl.enableVertexAttribArray(loc);
			gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 0, 0);
		}
		function bindMap(name, image, unit) {
			var sampler = gl.getUniformLocation(program, name);
			if (!sampler) return;
			if (!image) throw new Error("Missing passage texture " + name);
			var texture = gl.createTexture();
			textures.push(texture);
			gl.activeTexture(gl.TEXTURE0 + unit);
			gl.bindTexture(gl.TEXTURE_2D, texture);
			gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
			gl.generateMipmap(gl.TEXTURE_2D);
			gl.uniform1i(sampler, unit);
		}
		try {
			shader(gl.VERTEX_SHADER, vertexHead + def[0] + camera + def[1]);
			shader(gl.FRAGMENT_SHADER, fragmentHead + def[2]);
			gl.linkProgram(program);
			if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
			gl.useProgram(program);
			bindMap("surfaceMap", material, 0);
			if (passage && passage.mothAtlas) bindMap("mothAtlas", detail, 1);
			else if (passage && passage.spray) bindMap("sprayMap", detail, 1);
			var mesh = buildMesh(scene);
			opaqueCount = mesh.opaqueCount;
			count = mesh.indices.length;
			attribute("part", mesh.points);
			moving = mesh.moving;
			waterEnd = mesh.waterEnd;
			snowStart = mesh.snowStart;
			if (mesh.seeds.length) {
				instances = gl.getExtension("ANGLE_instanced_arrays");
				if (!instances) throw new Error("Instanced shoal unavailable");
				fishCount = mesh.seeds.length / 5;
				upload(gl.ARRAY_BUFFER, mesh.seeds);
				["school", "serial"].forEach(function (name, i) {
					var loc = gl.getAttribLocation(program, name);
					gl.enableVertexAttribArray(loc);
					gl.vertexAttribPointer(loc, i ? 1 : 4, gl.FLOAT, false, 20, i ? 16 : 0);
					instances.vertexAttribDivisorANGLE(loc, 1);
				});
			}
			upload(gl.ELEMENT_ARRAY_BUFFER, mesh.indices);
			lens = gl.getUniformLocation(program, "lens");
			phase = gl.getUniformLocation(program, "phase");
			mirror = gl.getUniformLocation(program, "mirror");
			gl.enable(gl.DEPTH_TEST);
			if (moving || opaqueCount) {
				gl.enable(gl.BLEND);
				gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
			}
			var fog = def[3].map(function (v) {
				return Math.pow(1 - Math.exp(-v), 0.78);
			});
			gl.clearColor(fog[0], fog[1], fog[2], 1);
		} catch (e) {
			stop();
			return null;
		}
		return {
			draw: function (w, h, seconds, drift) {
				if (canvas.width !== w || canvas.height !== h) {
					canvas.width = w;
					canvas.height = h;
				}
				gl.viewport(0, 0, w, h);
				var longest = Math.max(w, h),
					orbit = 2 * Math.PI * ((seconds % period) / period);
				gl.uniform2f(lens, (def[4] * longest) / w, (def[4] * longest) / h);
				gl.uniform3f(phase, orbit, orbit, drift);
				gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
				if (mirror) {
					gl.uniform1f(mirror, 1);
					gl.drawElements(gl.TRIANGLES, count - moving, gl.UNSIGNED_SHORT, 2 * moving);
					gl.uniform1f(mirror, 0);
				}
				if (instances) {
					// The water is a distant backdrop. Only the rock and animals occlude
					// one another. Draw translucent marine snow against their final depth.
					gl.depthMask(false);
					gl.drawElements(gl.TRIANGLES, waterEnd, gl.UNSIGNED_SHORT, 0);
					gl.depthMask(true);
					gl.drawElements(gl.TRIANGLES, snowStart - waterEnd, gl.UNSIGNED_SHORT, 2 * waterEnd);
					instances.drawElementsInstancedANGLE(gl.TRIANGLES, count - moving, gl.UNSIGNED_SHORT, 2 * moving, fishCount);
					gl.depthMask(false);
					gl.drawElements(gl.TRIANGLES, moving - snowStart, gl.UNSIGNED_SHORT, 2 * snowStart);
					gl.depthMask(true);
				} else if (opaqueCount) {
					gl.drawElements(gl.TRIANGLES, opaqueCount, gl.UNSIGNED_SHORT, 0);
					gl.depthMask(false);
					gl.drawElements(gl.TRIANGLES, count - opaqueCount, gl.UNSIGNED_SHORT, 2 * opaqueCount);
					gl.depthMask(true);
				} else gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
			},
			stop: stop
		};
	};
})();
