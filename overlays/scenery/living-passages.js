/* Live scenery for the tunnel projector. The water, plants and insects share the
   player's camera, frame pacing and WebGL lifetime. All geometry stays resident. */
(function () {
	"use strict";
	var backdrop = `
		void skyVertex(){
			vec2 clip=2.*part.xy-1.;
			float t=travel();
			vec3 forward=normalize(vec3((path(t+4.)-path(t))*.20,1.));
			vec3 right=normalize(vec3(1.,0.,-forward.x/forward.z));
			point=forward+right*clip.x/lens.x+cross(forward,right)*clip.y/lens.y;
			norm=vec3(0.,1.,0.);
			uv=part.xy; paint=vec4(0.);
			gl_Position=vec4(clip,.99999,1.);
		}
	`;
	var surfPath = `
		vec2 path(float z){
			float s=z*tau/48.;
			return vec2(.41*sin(s)+.19*cos(2.*s),.085*sin(2.*s)+.042*cos(4.*s));
		}
	`;
	var surfVertex =
		backdrop +
		`
		varying vec3 material;
		varying vec3 breaker;
		float curl(float s){
			float set=sin(s-2.*phase.y+.84)+.39*sin(2.*s+.48*sin(phase.z));
			float fold=.064*sin(11.*s+2.*phase.y+.74*sin(5.*s))+.033*cos(23.*s-3.*phase.y);
			return 1.24+2.40*smoothstep(-1.10,.94,set)+fold+.019*sin(43.*s+4.*phase.y+.8*sin(7.*s));
		}
		vec2 ellipse(float a,float extra,float s){
			float r=2.26+.12*cos(2.*s+phase.y)+.085*sin(3.*s-2.*a-phase.y);
			float h=1.74+.15*sin(2.*s-phase.y+.30*sin(phase.z));
			return vec2(.07-.35*sin(a)+(r+extra)*cos(a),(h+extra)*sin(a)+.15*cos(a));
		}
		float chop(float run,float s){
			return .034*sin(2.*run+7.*s-2.*phase.y)+.019*cos(3.2*run-14.*s+phase.y);
		}
		float seaFloor(float x,float s){
			vec2 base=ellipse(-.25*tau,0.,s);float d=min(0.,x-base.x);
			float offshore=1.-exp(.20*d);
			return base.y+.065*d*exp(.48*d)+chop(d,s)
				+offshore*offshore*(.24+.19*sin(.86*d+3.*s-phase.y)+.088*cos(.62*d+2.*s));
		}
		// Water leaves the shoulder on a tangent, then accelerates downwards.
		// Both sides of the sheet follow its normal around the falling nose.
		vec2 section(float a,float extra,float s){
			vec2 body=ellipse(a,extra,s);
			if(a<1.35)return body;
			float q=a-1.35,den=1.+.39*q;
			vec2 jet=ellipse(1.35,0.,s)+vec2(-2.29*q/den,.22*q-.73*q*q);
			float floorY=seaFloor(jet.x,s)+.21, gap=jet.y-floorY;
			jet.y=floorY+.5*(gap+sqrt(gap*gap+.010));
			vec2 outward=normalize(vec2(.22-1.46*q,2.29/(den*den)));
			return mix(body,jet+extra*outward,smoothstep(1.35,1.67,a));
		}
		vec3 foot(float end,float s){
			vec2 lip=section(end,.015,s);
			float gap=lip.y-seaFloor(lip.x,s);
			return vec3(lip.x,lip.y,1.-smoothstep(.14,.98,gap));
		}
		float rollerHeight(float dx,float s,float hit){
			float crest=.5+.5*sin(12.*s-3.*phase.y+.81*sin(7.*s+phase.y));
			return hit*(.067+.082*crest)*exp(-1.13*abs(dx))*(.60+.40*cos(8.*dx-15.*s+4.*phase.y));
		}
		vec3 surface(float u,float z,float s,float end,vec3 impact,out vec3 mark){
			float a,extra=0.,edge=0.,run;vec2 p;
			if(u<.20){
				float f=u/.20; a=-.25*tau;run=-42.*(1.-f)*(1.-.76*f);
				p.x=ellipse(a,0.,s).x+run;
				p.y=seaFloor(p.x,s)+rollerHeight(p.x-impact.x,s,impact.z)*smoothstep(0.,.85,-run);
			}else{
				if(u<.65){
					float f=(u-.20)/.45;a=mix(-.25*tau,end,f);
					edge=smoothstep(.63,1.,f);run=2.21*(a+.25*tau);
				}else if(u<.70){
					float f=(u-.65)/.05;a=end+.019*sin(f*3.141593);
					extra=.047*(1.-cos(f*3.141593));edge=1.;run=2.21*(end+.25*tau)+.13*f;
				}else{
					float f=clamp((u-.70)/.20,0.,1.);a=end*(1.-f);
					extra=.094+.916*f*f;edge=1.-smoothstep(0.,.60,f);run=2.21*(end+.25*tau+end*f)+.13;
				}
				p=section(a,extra,s);
				vec2 inward=vec2(-cos(a),-sin(a));
				if(u>.70)inward=normalize(mix(inward,vec2(0.,1.),smoothstep(.70,.90,u)));
				if(u>.90){
					float f=(u-.90)/.10;run+=23.*f;
					p+=vec2(23.*f,-1.12*(1.-exp(-6.*f))+.15*f*sin(28.*f+3.*s-phase.y));
				}
				p+=inward*chop(run,s)*(1.-smoothstep(.45,1.,edge));
			}
			mark=vec3(run,s,edge);return vec3(p,z);
		}
		float depthAt(float v){return -2.5+63.*v*(.29+.71*v);}
		void main(){
			float u=part.x,v=part.y,id=part.z,kind=part.w;
			material=vec3(0.);breaker=vec3(0.);
			if(kind<.5){skyVertex();return;}
			float z=depthAt(1.-v),s=(travel()+z)*tau/48.,end=curl(s);
			if(kind<1.5){
				// The thinning nose has its own back-to-front translucent pass.
				u=id<.5?.585*u:(id<1.5?.748+.252*u:.585+.163*u);
				vec3 m;breaker=foot(end,s);
				vec3 p=surface(u,z,s,end,breaker,material);
				vec3 across=surface(u+.00045,z,s,end,breaker,m)-surface(u-.00045,z,s,end,breaker,m);
				float ds=.026*tau/48.,en=curl(s+ds);
				vec3 along=surface(u,z+.026,s+ds,en,foot(en,s+ds),m)-p;
				uv=vec2(u,s);paint=vec4(kind,p.x,p.y,end);
				project(p,cross(along,across));return;
			}
			if(kind<3.5){
				vec3 impact=foot(end,s);
				if(kind<2.5){
					// An aerated fringe grows out of the liquid and thins into rivulets.
					vec2 root=section(end-.10,0.,s),nose=section(end,.024,s);
					float stream=.51+.25*sin(37.*s-19.*phase.y+.9*sin(11.*s+4.*phase.y))+.19*cos(57.*s+16.*phase.y);
					float reach=(.17+.42*stream)*smoothstep(1.32,2.68,end)+.05;
					reach=min(reach,max(.02,nose.y-seaFloor(nose.x,s)-.012));
					float fall=smoothstep(.17,1.,u);
					vec2 p=mix(root,nose,smoothstep(0.,.40,u));
					p+=vec2(-(.075+.17*stream)*u+.037*fall*sin(23.*s-9.*phase.y),-reach*fall);
					z+=.052*fall*sin(17.*s+13.*phase.y);
					uv=vec2(s/tau,u);paint=vec4(kind,stream,impact.z,end);
					material=vec3(p,z);project(vec3(p,z),vec3(.74,.12,-.20));return;
				}
				// A boiling roller spreads from the same moving point as the falling lip.
				float boil=.52+.26*sin(13.*s-4.*phase.y+.76*sin(7.*s))+.17*sin(33.*s+5.*phase.y);
				float width=(.38+.62*impact.z)*(.89+.28*boil);
				float dx=(2.*u-1.)*width-.18*width;
				float arch=pow(max(0.,sin(3.141593*u)),.84);
				float height=impact.z*(.25+.37*boil)*arch;
				float x=impact.x+dx,y=seaFloor(x,s)+rollerHeight(dx,s,impact.z)+height+.018;
				uv=vec2(s/tau,u);paint=vec4(kind,boil,impact.z,arch);
				material=vec3(dx,y,z);project(vec3(x,y,z),vec3(.84*(2.*u-1.),.65,-.14));return;
			}
			// Breakers throw dense spray at the impact and finer droplets downwind.
			float seed=fract(id*.618034),rand=fract(id*.41421+.37),salt=fract(id*.75488);
			float rate=kind<4.5?17.+mod(id,5.):28.+mod(id,7.);
			float age=fract(rate*phase.y/tau+salt),life=sin(3.141593*age);
			z=mod(48.*seed-travel()+2.5,48.)-2.5;
			float source=(z+travel())*tau/48.;end=curl(source);vec3 impact=foot(end,source);
			float atFoot=step(.34,rand);vec2 birth=atFoot>.5?vec2(impact.x,seaFloor(impact.x,source)+.10):section(end-.07,.02,source);
			float emission=atFoot>.5?impact.z:smoothstep(1.28,2.35,end);
			float wind=atFoot>.5?(.64+.36*salt)*cos(5.*id):-(.34+.69*rand);
			float lift=atFoot>.5?1.35+1.44*salt:.49+.64*salt;
			vec2 center=birth+vec2(age*wind,age*lift-1.91*age*age);
			z+=age*(.52*rand-.18);
			float radius=(kind<4.5?.25+.32*salt:.008+.014*rand)*(.43+.91*age);
			vec2 corner=2.*part.xy-1.;
			vec2 plume=corner;
			if(kind<4.5){
				plume.y+=.48;
				plume=rot((.05+.32*age)*(2.*salt-1.)+.16*wind)*plume;
			}
			vec2 p=center+plume*radius*vec2(1.08,kind<4.5?.93:1.78);
			uv=corner;paint=vec4(kind,age,life*emission,rand);material=vec3(floor(8.*salt)+8.*(1.-atFoot),salt,source);
			project(vec3(p,z),vec3(0.,0.,-1.));
		}
	`;
	var surfFragment = `
		uniform sampler2D surfaceMap, sprayMap;
		varying vec3 material;
		varying vec3 breaker;
		const vec3 sunlight=vec3(-.245,.13,.961);
		vec3 skyColor(vec3 ray){
			float y=ray.y,nearH=exp(-6.*abs(y));
			return mix(vec3(.113,.36,.60),vec3(.94,.69,.43),nearH)+
				vec3(.63,.34,.12)*pow(max(0.,dot(ray,sunlight)),33.);
		}
		float inBarrel(vec2 p,vec2 dir,float distance,float lip){
			vec2 hit=p+dir*distance;
			float mid=.5*(lip-.25*tau),halfArc=.5*(lip+.25*tau);
			float angle=atan(hit.y,hit.x)-mid;
			float span=abs(atan(sin(angle),cos(angle)));
			return (1.-smoothstep(halfArc-.17,halfArc+.17,span))*smoothstep(.10,.65,distance);
		}
		vec3 coast(vec3 d,float t){
				float sun=dot(d,sunlight),h=d.y;
				vec3 col=skyColor(d);
				vec2 cloud=vec2(d.x*1.24,d.y*3.15+.23*d.x)+.018*sin(t);
				float bank=texture2D(surfaceMap,cloud).a+.33*texture2D(surfaceMap,cloud*2.1).a;
				col=mix(col,vec3(1.10,.88,.68),smoothstep(.55,.91,bank)*smoothstep(-.01,.12,h)*.68);
				col+=vec3(3.8,2.5,1.25)*smoothstep(.99936,.99976,sun);
				float coast=texture2D(surfaceMap,vec2(d.x*.79,.72)).a;
				float headland=.003+.026*coast+.021*exp(-9.*abs(d.x+.45));
				vec3 land=mix(vec3(.48,.48,.43),vec3(.27,.38,.39),smoothstep(.002,.023,headland-h));
				col=mix(col,land,.72*(1.-smoothstep(headland-.010,headland+.001,h)));
				float horizon=exp(-26.*abs(h));
				float glitter=exp(-11.*abs(d.x-sunlight.x))*horizon;
				vec3 farSea=mix(vec3(.19,.36,.39),vec3(.50,.52,.46),horizon)+vec3(.23,.15,.06)*glitter;
				col=mix(col,farSea,1.-smoothstep(-.004,.001,h));
			return col;
		}
		void main(){
			float z=point.z,t=phase.y;
			if(paint.x<.5){
				vec3 d=normalize(point);
				gl_FragColor=vec4(finish(coast(d,t)),1.);return;
			}
			if(paint.x>1.5){
				if(paint.x>3.5){
					if(paint.z<.009)discard;
					float r=dot(uv,uv);if(paint.x>4.5 && r>1.)discard;
					if(paint.x>4.5){
						float drop=1.-smoothstep(.12,1.,r);
						vec3 light=mix(vec3(.28,.64,.63),vec3(1.85,1.59,1.12),smoothstep(-.8,.7,uv.y-.45*uv.x));
						gl_FragColor=vec4(finish(light),.68*paint.z*drop*(1.-smoothstep(9.,30.,z)));return;
					}
					float tile=floor(material.x+.5);
					vec2 local=vec2(uv.x*(paint.w>.5?-1.:1.),-uv.y)*.49+.5;
					vec4 plume=texture2D(sprayMap,(vec2(mod(tile,4.),floor(tile/4.))+local)*.25);
					float fade=1.-smoothstep(12.,40.,z);
					vec3 light=mix(vec3(.105,.30,.30),vec3(1.53,1.60,1.39),plume.r);
					gl_FragColor=vec4(finish(light),plume.a*paint.z*fade*.90);return;
				}
				float s=uv.x,v=uv.y;
				vec2 st=vec2(12.*s-t/tau+.23*sin(3.*tau*s),v*.40-t/tau);
				vec4 white=texture2D(surfaceMap,st);
				vec4 speck=texture2D(surfaceMap,st*3.+vec2(-2.,1.)*t/tau);
				float froth=.66*white.b+.34*speck.b;
				if(paint.x<2.5){
					float finger=texture2D(surfaceMap,vec2(23.*s+.05*sin(v*5.+t),v*.11-2.*t/tau)).a;
					float tip=.38+.41*paint.y+.43*(finger-.35);
					float holes=smoothstep(.17,.62,white.a+.38*speck.a-.48*v);
					float veil=(1.-smoothstep(tip-.22,tip+.16,v))*smoothstep(0.,.20,v);
					float fluid=smoothstep(.17,.80,.48*finger+.76*froth);
					vec3 tint=mix(vec3(.17,.61,.53),vec3(1.26,1.50,1.30),fluid);
					gl_FragColor=vec4(finish(tint),veil*holes*(.17+.69*fluid)*(1.-smoothstep(12.,44.,z)));return;
				}
				float roll=paint.w,hit=paint.z;
				float coverage=smoothstep(.08,.71,roll+.62*(white.a-.51)+.34*(froth-.48));
				float fleck=smoothstep(.17,.88,froth+.19*speck.a);
				vec3 foam=mix(vec3(.22,.46,.42),vec3(1.52,1.59,1.39),.26+.74*fleck);
				foam*=.71+.29*roll+.16*(white.a-.47);
				gl_FragColor=vec4(finish(foam),hit*coverage*(.64+.36*fleck)*(1.-smoothstep(12.,44.,z)));return;
			}
			float run=material.x,s=material.y,edge=material.z,x=paint.y,h=paint.z;
			vec2 flow=vec2(run*.145,3.*s/tau)-vec2(2.*t,t)/tau;
			// The shear is periodic in z; texture filtering removes the fine chop in the distance.
			flow.x+=.14*sin(3.*s-t)+.045*sin(9.*s+t);
			vec4 large=texture2D(surfaceMap,flow);
			vec4 small=texture2D(surfaceMap,vec2(run*.326-.034*sin(5.*s),7.*s/tau)+vec2(-4.,2.)*t/tau+.14*large.rg);
			vec3 eye=normalize(-point),n=normalize(norm),side=normalize(vec3(n.y,-n.x,.0001));
			float fine=1.-smoothstep(6.,30.,z);
			vec2 waves=(large.rg-.5)*.41+(small.rg-.5)*(.12+.14*fine);
			n=normalize(n+side*waves.x+vec3(0.,0.,waves.y));
			if(dot(n,eye)<0.)n=-n;
			vec3 bounce=reflect(-eye,n);
			float fresnel=.05+.80*pow(1.-max(0.,dot(n,eye)),3.);
			float light=smoothstep(-1.30,1.58,h);
			float bands=texture2D(surfaceMap,vec2(run*.105,2.*s/tau-t/tau+.12*sin(s)) + vec2(.12*sin(t),.0)).a;
			vec3 water=mix(vec3(.007,.093,.128),vec3(.066,.69,.56),light*(.72+.28*bands));
			water+=vec3(.036,.22,.145)*(large.a+.48*small.a)*(.35+light);
			// Look along the reflection ray in the local barrel section. The floor
			// reflects the green face wherever the curl blocks its view of the sky.
			vec2 v=bounce.xy/vec2(2.31,1.78),origin=vec2(x+.06,h)/vec2(2.31,1.78);
			float aa=dot(v,v)+.0001,b=dot(origin,v),disc=b*b-aa*(dot(origin,origin)-1.);
			float root=sqrt(max(0.,disc));
			float covered=max(inBarrel(origin,v,(-b-root)/aa,paint.w),inBarrel(origin,v,(-b+root)/aa,paint.w))*smoothstep(0.,.065,disc);
			vec3 sky=mix(vec3(.08,.24,.28),skyColor(bounce),smoothstep(-.18,.24,bounce.y));
			vec3 reflected=mix(sky,vec3(.038,.26,.24)+vec3(.03,.19,.12)*large.a,covered);
			vec3 col=mix(water,reflected,fresnel);
			float shine=max(0.,dot(bounce,sunlight));
			col+=vec3(1.8,1.28,.70)*(1.-covered)*(pow(shine,245.)+.105*pow(shine,22.));
			float lace=clamp(.64*large.b+.47*small.b,0.,1.);
			float thickness=1.-smoothstep(.59,1.,edge);
			float rim=smoothstep(.50,1.,edge)*(.56+.44*large.a);
			col+=vec3(.12,.48,.24)*rim*(.54+.46*light);
			float air=smoothstep(.54,1.06,edge+.53*(large.a-.40));
			vec3 bubbles=mix(vec3(.27,.66,.55),vec3(1.25,1.43,1.22),lace);
			col=mix(col,bubbles,air*(.11+.77*lace)*(1.-.18*thickness));
			// Entrained air trails across the trough and breaks into small patches
			// as it moves away from the impact. Its footprint follows the roller.
			float dx=x-breaker.x,dist=abs(dx+.16);
			float floorMask=1.-smoothstep(.19,.25,uv.x);
			float turbulent=breaker.z*floorMask;
			float wake=exp(-1.16*dist)*turbulent;
			float eddy=sin(16.*s-5.*t+2.4*dx+.7*sin(9.*dx+3.*t));
			vec2 trail=vec2(dx*.52-3.*t/tau+.17*eddy,7.*s/tau+.12*sin(6.*dx-t)+.09*cos(8.*s-2.*t));
			vec4 streak=texture2D(surfaceMap,trail);
			vec4 fizz=texture2D(surfaceMap,2.*trail+.14*streak.rg);
			float patches=smoothstep(.22,.82,.64*streak.b+.45*fizz.b+.33*streak.a);
			float tongues=smoothstep(.27,.83,streak.a+.37*patches+.18*eddy);
			col=mix(col,mix(vec3(.14,.40,.36),vec3(1.25,1.35,1.19),patches),wake*(.16+.84*tongues));
			float nose=smoothstep(.585,.648,uv.x)*(1.-smoothstep(.701,.748,uv.x));
			float clear=clamp(.78-.68*lace+.21*(large.a-.5),.10,.83);
			float fresnelRim=pow(1.-abs(dot(n,eye)),2.);
			float alpha=1.-nose*clear*(.91-.42*fresnelRim);
			col+=nose*vec3(.067,.28,.18)*(.45+.55*large.a);
			if(z>14.)col=mix(col,coast(normalize(point),t),smoothstep(14.,52.,z));
			gl_FragColor=vec4(finish(col),alpha);
		}
	`;
	function surfMesh(grid, indices) {
		grid(0, 0, 1, 1);
		grid(0, 1, 80, 260);
		grid(1, 1, 32, 260);
		var opaque = indices();
		grid(2, 1, 22, 260);
		grid(0, 2, 10, 540);
		grid(0, 3, 18, 420);
		for (var puff = 0; puff < 980; puff++) grid(puff, 4, 1, 1);
		for (var drop = 0; drop < 1250; drop++) grid(drop, 5, 1, 1);
		return opaque;
	}

	var gardenPath = `
		vec2 path(float z){
			float s=z*tau/48.;
			return vec2(.73*sin(2.*s-.58)+.18*cos(3.*s),.43*cos(s+.36)+.19*sin(3.*s));
		}
	`;
	var gardenVertex =
		backdrop +
		`
		varying vec3 botany;
		// Every leaf and flower starts on one of the four continuous climbing vines.
		vec2 vine(float rail,float z){
			float s=(travel()+z)*tau/48.;
			float a=rail*tau*.25+s+.24*sin(2.*s+.74*rail)+.056*sin(3.*s+phase.y+.4*rail);
			a+=.097*cos(5.*s+1.2*rail)+.040*sin(9.*s-.73*rail);
			float r=3.04+.27*sin(3.*s+rail)+.12*cos(a+s)+.085*sin(7.*s+rail);
			return vec2(1.15*r*cos(a),r*sin(a));
		}
		float nodeZ(float id){
			return 6.*floor(id*.25)+1.67*mod(id,4.)+.52*sin(id*4.1);
		}
		float station(float id){return mod(nodeZ(id)-travel()+2.8,48.)-2.8;}
		vec3 stem(vec3 root,vec3 axis,vec3 side,float id,float v){
			return root+axis*(.52*v)+side*(.17*sin(id*1.42)*v*v)+vec3(0.,-.16*sin(3.141593*v),0.);
		}
		float unfold(float id){
			float night=.5+.5*sin(2.*phase.y+id*1.84+.27*sin(phase.y+id)+.23*sin(phase.z));
			return .033+.967*smoothstep(.10,.84,night);
		}
		float pleatAngle(float u,float id){
			float a=tau*u;
			return 5.*(a+.041*sin(2.*a+.83*id)+.025*cos(3.*a+id));
		}
		vec3 petal(float u,float v,float id,float open,vec3 breeze){
			float a=tau*u,fold=pleatAngle(u,id),crest=cos(fold);
			float localOpen=open+.24*open*(1.-open)*sin(2.*a+id+.42*cos(a));
			float spread=v*v*(.43+.57*v),rim=smoothstep(.74,1.,v);
			float theta=a+2.46*(1.-localOpen)*v+.15*(1.-v)*sin(fold)+.023*rim*sin(fold);
			float shoulder=.91+.118*crest-.021*cos(2.*fold);
			float scallop=.014*sin(2.*fold+.61*id)+.010*sin(3.*fold+.55*sin(2.*a-id));
			float size=.87+.23*(.5+.5*sin(2.78*id));
			float r=(.044+.096*v+spread*(.095+.66*localOpen)*shoulder)*size;
			r+=.056*(1.-localOpen)*spread*crest;
			r*=1.-.78*(1.-smoothstep(.04,.41,localOpen))*smoothstep(.63,1.,v);
			r+=localOpen*rim*(scallop-.030*rim*rim);
			float height=.84*v-.19*localOpen*spread+localOpen*spread*(.115*crest+.044*cos(2.*a+id));
			height-=localOpen*rim*rim*(.115+.064*crest+.031*sin(2.*fold+id));
			height+=.025*localOpen*spread*sin(3.*a+.69*id+phase.y);
			vec2 edge=vec2(cos(theta),sin(theta));
			height-=spread*(dot(edge,breeze.xy)+breeze.z*(.58+.42*crest));
			return vec3(r*edge+spread*breeze.xy,height);
		}
		// Closed section of a blade, including its petiole and raised midrib.
		vec3 leafBlade(float a,float v,float id,float member){
			float h=-cos(a),skin=sin(a),blade=clamp((v-.13)/.87,0.,1.);
			float belly=sin(3.141593*blade),seed=id+1.86*member;
			float width=(.39+.037*sin(seed))*pow(max(0.,sin(3.141593*pow(blade,.70))),.78)+.014*(1.-blade);
			width*=1.+.083*h*sin(seed)+.024*h*sin(3.*blade+seed);
			float lobe=.28*h*h*belly*exp(-3.9*blade);
			float tip=blade*blade;
			float height=.13*belly-.15*tip+.105*tip*sin(phase.y+seed);
			height+=width*(.43*h*h+.065*cos(13.*blade+seed)*h*h*h);
			float midrib=exp(-21.*abs(h));
			float thick=.0015+.008*(1.-blade)+belly*(.005+.014*midrib);
			height+=skin*thick;
			float twist=.18*sin(seed)+(.40*sin(phase.y+seed)+.20)*blade;
			vec2 crossSection=rot(twist)*vec2(width*h,height);
			return vec3(crossSection,1.16*v-lobe+.039*belly*h*sin(seed));
		}
		mat3 blossomFrame(vec3 root,float id){
			vec3 inward=vec3(-normalize(root.xy),0.);
			vec3 axis=normalize(inward*(.99+.21*cos(id))+vec3(.20*sin(id*2.),.16*cos(id*1.9),-.84));
			vec3 side=normalize(cross(vec3(0,1,0),axis));
			return mat3(side,cross(axis,side),axis);
		}
		struct Blossom { vec3 hover; vec3 nectar; vec3 inlet; vec3 axis; float open; };
		Blossom visit(float id){
			// Unwrap the flight as one piece. Wrapping the two flower positions
			// individually would send a moth down the entire tunnel at the seam.
			float z=nodeZ(id)-travel();
			vec3 root=vec3(vine(mod(id,4.),z),z);
			mat3 flower=blossomFrame(root,id);
			vec3 axis=flower[2],base=stem(root,axis,flower[0],id,1.);
			float open=unfold(id),search=1.-smoothstep(.30,.77,open);
			float t=phase.y,drift=17.*t+1.91*id;
			vec3 hover=base+axis*(1.035+.35*search+.018*sin(49.*t+id));
			hover+=flower[0]*(.043*sin(drift+.63*sin(9.*t+id))+.014*sin(73.*t+id)+.26*search);
			hover+=flower[1]*(.031*cos(23.*t+.81*id)+.011*sin(61.*t-id));
			hover.xy-=.15*normalize(root.xy);
			// The nectar is inside the tube, just beside the central style.
			float pocket=.61*id+.5*tau/5.;
			vec2 gap=vec2(cos(pocket),sin(pocket));
			vec3 nectar=base+flower*vec3(.035*gap,.24);
			vec3 inlet=base+flower*vec3(.118*gap,.76);
			return Blossom(hover,nectar,inlet,axis,open);
		}
		float flowerFor(float insect,float leg){
			float first=8.*floor(insect*.5)+2.*mod(insect,2.);
			float stop=mod(leg*(mod(insect,3.)<1.?-1.:1.)+insect,4.);
			float offset=stop<.5?0.:stop<1.5?4.:stop<2.5?5.:1.;
			if(mod(insect,3.)>1.5 && stop>.5 && stop<2.5)offset=9.-offset;
			return first+offset;
		}
		vec3 cylindrical(vec3 p,float nearAngle){
			float a=atan(p.y,p.x)-nearAngle;
			return vec3(nearAngle+atan(sin(a),cos(a)),length(p.xy),p.z);
		}
		vec3 flightPoint(vec3 a,vec3 b,vec3 c,vec3 d,float f,float seed){
			vec3 ab=mix(a,b,f),bc=mix(b,c,f),cd=mix(c,d,f);
			vec3 p=mix(mix(ab,bc,f),mix(bc,cd,f),f);
			float arc=sin(3.141593*f),bell=arc*arc;
			// A casting pass crosses the flight line and comes back onto it.
			p.x+=bell*(.12*sin(tau*f+seed)+.046*sin(2.*tau*f-seed));
			// Clear the lip and neighbouring foliage before crossing the aisle.
			p.y=mix(p.y,1.00+.13*cos(tau*f+seed),smoothstep(.0,.87,arc));
			p.z+=bell*(.29*sin(seed+3.*f));
			return vec3(p.y*vec2(cos(p.x),sin(p.x)),p.z);
		}
		vec3 sightline(vec3 from,vec3 to){
			vec3 dir=normalize(to-from);
			dir.y=.53*dir.y+.12;
			return normalize(dir);
		}
		struct Flight { vec3 center; mat3 body; vec3 nectar; vec3 inlet; float probe; float cruising; float bank; };
		float flightClock(float insect){
			return phase.y/tau*(8.+4.*mod(insect,2.))+.213+insect*.734+.10*sin(2.*phase.y+insect*2.39996);
		}
		float wingbeat(float insect){
			float rate=475.+mod(23.*insect,76.);
			return rate*phase.y+insect*2.37-3.*sin(tau*flightClock(insect)+.8)
				+.74*sin(9.*phase.y+insect)+.49*sin(23.*phase.y+.82*insect);
		}
		Flight flight(float insect){
			float seed=insect*2.39996,clock=flightClock(insect);
			float leg=floor(clock),beat=fract(clock);
			Blossom start=visit(flowerFor(insect,leg)),end=visit(flowerFor(insect,leg+1.));
			float hold=.095+.22*smoothstep(.28,.79,start.open)+.045*(.5+.5*sin(seed+leg*tau*.25));
			float f=smoothstep(hold,1.,beat);
			vec3 a=cylindrical(start.hover,0.),d=cylindrical(end.hover,a.x);
			float bend=sin(mod(leg,4.)*tau*.25+seed+.12);
			vec3 b=cylindrical(start.hover+start.axis*.96,a.x);
			vec3 c=cylindrical(end.hover+end.axis*.84,d.x);
			b.x+=.12*bend;c.x-=.18*bend;
			float steer=seed+mod(leg,4.)*1.7;
			vec3 center=flightPoint(a,b,c,d,f,steer);
			// Look into the turn on departure and settle the head before probing.
			float look=clamp(f+.032,.26,.80);
			vec3 prev=flightPoint(a,b,c,d,look-.105,steer),next=flightPoint(a,b,c,d,look+.105,steer);
			vec3 mid=flightPoint(a,b,c,d,look,steer);
			vec3 velocity=normalize(next-prev+.16*(end.hover-start.hover));
			float depart=smoothstep(.004,.34,f),approach=smoothstep(.66,.989,f);
			vec3 home=sightline(start.hover,start.nectar),target=sightline(end.hover,end.nectar);
			// Choose the side of a reversing turn once per leg. Blending opposite
			// direction vectors would swing the body through vertical during braking.
			float reference=(d.z<a.z?(bend<0.?-.5:.5):0.)*tau;
			float angle=atan(velocity.x,velocity.z)-reference;
			float course=reference+atan(sin(angle),cos(angle));
			float takeoff=atan(home.x,home.z),landing=atan(target.x,target.z);
			float yaw=mix(mix(takeoff,course,depart),landing,approach);
			float pitch=mix(mix(asin(home.y),clamp(asin(velocity.y),-.68,.81),depart),asin(target.y),approach);
			vec3 nose=vec3(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch));
			vec3 side=normalize(cross(nose,vec3(0,1,0))),up=cross(side,nose);
			vec3 curvature=normalize(next-mid)-normalize(mid-prev);
			float cruising=depart*(1.-approach);
			float bank=cruising*clamp(1.9*dot(curvature,side),-.74,.74);
			bank-=.38*(clamp(course-takeoff,-1.,1.)*sin(3.141593*depart)+clamp(landing-course,-1.,1.)*sin(3.141593*approach));
			bank+=.054*sin(31.*phase.y+seed)+.07*bend*sin(3.141593*f);
			float cb=cos(bank),sb=sin(bank);
			mat3 body=mat3(cb*side-sb*up,sb*side+cb*up,nose);
			float visiting=step(.5,f),open=mix(start.open,end.open,visiting);
			float probe=((1.-smoothstep(.003,.095,f))+smoothstep(.92,.997,f))*smoothstep(.36,.74,open);
			vec3 nectar=mix(start.nectar,end.nectar,visiting),inlet=mix(start.inlet,end.inlet,visiting);
			float wrap=48.*floor((center.z+2.8)/48.);
			center.z-=wrap;nectar.z-=wrap;inlet.z-=wrap;
			return Flight(center,body,nectar,inlet,probe,cruising,bank);
		}
		mat3 headPose(Flight fly){
			// The eyes stay steadier than the thorax through a bank. At a flower
			// the head tips towards the nectar while the body holds its hover.
			float roll=.48*fly.bank;
			vec3 side=vec3(cos(roll),sin(roll),0.),up=vec3(-sin(roll),cos(roll),0.);
			float pitch=0.;
			if(fly.probe>0.){
				vec3 food=fly.nectar-fly.center;
				pitch=fly.probe*clamp(atan(dot(food,fly.body*up),dot(food,fly.body[2])),-.53,.48);
			}
			return mat3(side,up*cos(pitch)-vec3(0.,0.,sin(pitch)),up*sin(pitch)+vec3(0.,0.,cos(pitch)));
		}
		// The leading edge sweeps forward on the downstroke. The outer wing
		// twists later, and the hindwing follows the forewing through the reversal.
		vec3 wing(float u,float v,float hind,float hand,float beat,float travelMode,float bank,float insect,out vec3 normal){
			float morph=mod(insect,4.);
			float broad=morph<.5?-.6:morph<1.5?.28:morph<2.5?1.:-.31;
			float span=u*mix(.47,.32,hind),f=span/.47;
			float socket=smoothstep(0.,.31,f);
			float lead=mix(.059,.131+.077*sin(3.141593*f)-.29*f*f,socket);
			float chord=(.16+.127*sin(3.141593*f))*(.24+.76*socket)*pow(max(0.,1.-f),.69)+.003;
			chord*=1.+.18*broad*socket;
			float seam=lead-chord;
			float fan=(.072+.16*sin(3.141593*u))*(.32+.68*socket)*pow(max(0.,1.-u),.55);
			fan*=1.+(.14*broad+.045*sin(6.*3.141593*u))*socket;
			float z=hind>.5?mix(seam-fan,seam+.007*(1.-u),v):mix(seam,lead,v);
			float trailing=z-(lead-.09*chord);
			// Both wings share a stroke surface at the coupling. The flexible fan
			// lags progressively towards its trailing edge.
			float stroke=beat-.46*f*f+.95*trailing;
			float elevation=.17+(.81+.13*travelMode+.064*hand*bank)*(sin(stroke)+.092*sin(2.*stroke+.49));
			float sweep=.14+.38*cos(stroke+.38)-.14*travelMode+.084*hand*bank;
			float pitch=.12+.68*cos(stroke-.21);
			z+=trailing*(cos(pitch)-1.);
			float reach=span*cos(sweep)*(1.-.06*broad),camber=.024*sin(3.141593*v)*(1.-u);
			float y=.033+reach*sin(elevation)+trailing*sin(pitch)+camber+.0025*(1.-hind);
			float width=hind>.5?fan:chord;
			float slope=.024*3.141593*cos(3.141593*v)*(1.-u)/max(.045,width);
			vec3 along=vec3(hand*cos(elevation)*cos(sweep),sin(elevation)*cos(sweep),-sin(sweep));
			normal=normalize(hand*cross(vec3(0.,sin(pitch)+slope,cos(pitch)),along));
			return vec3(hand*(.043+reach*cos(elevation)),y,z-span*sin(sweep));
		}
		void mothVertex(float kind,float serial,float u,float v){
			bool paired=(kind>7.5 && kind<10.5)||kind>14.5;
			float insect=kind>15.5 && kind<16.5?floor(serial/6.):paired?floor(serial*.5):serial,hand=mod(serial,2.)<.5?-1.:1.;
			Flight fly=flight(insect);
			// Whole wingbeats per garden lap keep the video loop seamless. Modulation
			// and the different starting phases separate neighbours' wing rhythms.
			float beat=wingbeat(insect);
			float a=tau*u;
			vec3 p,n,neck=vec3(0.,0.,.045);
			botany=vec3(0.);uv=vec2(u,v);paint=vec4(kind,insect,fly.cruising,hand);
			if(kind<7.5){
				// Place the last rings closer together to round the face and eyes.
				v=mix(v,1.-pow(1.-v,1.45),.65);uv.y=v;
				float abdomen=.064*pow(max(0.,sin(3.141593*min(v/.78,1.))),.76);
				float thorax=.078*exp(-56.*(v-.625)*(v-.625));
				float cap=(v-.855)/.145;
				float head=.055*sqrt(max(0.,1.-cap*cap));
				float radius=max(abdomen,max(thorax,head));
				float eye=length(vec2((v-.871)/.067,(asin(sin(a))-.14)/.74));
				radius+=.012*exp(-1.8*eye*eye);
				radius*=1.-smoothstep(.99,1.,v);
				float tail=1.-smoothstep(.02,.61,v);
				vec3 spine=vec3(-.030*fly.bank*tail,tail*(-.030+.014*sin(15.*phase.y+insect)),-.267+.414*v);
				float tilt=head>=max(abdomen,thorax)?(.055/.060)*cap/max(.13,head/.055):
					thorax>abdomen?270.*thorax*(v-.625):-.56*cos(3.141593*min(v/.78,1.));
				n=normalize(vec3(cos(a),sin(a),tilt));
				p=spine+radius*vec3(cos(a),.95*sin(a),0.);
			}else if(kind<9.5){
				p=wing(u,v,step(8.5,kind),hand,beat,fly.cruising,fly.bank,insect,n);
			}else if(kind<10.5){
				float sense=sin(14.*phase.y+2.4*insect+hand+1.7*v);
				float sweep=fly.cruising*(.040+.025*hand*fly.bank);
				float thick=.002+.005*sin(3.141593*pow(v,1.38));
				vec3 stalk=vec3(hand*(.022+.065*v+(.016*sense+sweep)*v*v),
					.040+.063*sin(2.46*v)+.009*v*v*sense,.087+.125*v-(sweep+.020)*v*v);
				n=vec3(cos(a),sin(a),0.);p=stalk+thick*n;
			}else if(kind<11.5){
				mat3 head=headPose(fly);
				vec3 mouth=fly.center+fly.body*(neck+head*(vec3(0.,-.013,.128)-neck));
				float lockOn=smoothstep(0.,.4,fly.probe);
				vec3 aim=mix(.84*(fly.body*head[2]),fly.nectar-mouth,lockOn);
				vec3 along=normalize(aim),side=normalize(cross(along,fly.body*head[1])),up=cross(side,along);
				float flex=sin(3.141593*fly.probe);
				vec3 bow=-.052*up+side*(.039*flex*sin(31.*phase.y+insect));
				// As length pays out from the base, the remaining tip keeps its spiral.
				float straight=min(v,fly.probe),loose=v-straight,coil=loose*6.*tau;
				// Enter through a gap in the pollen sacs and follow the side of
				// the central style down to the nectar. Match tangents at entry.
				vec3 channel=mix(aim,(fly.nectar-fly.inlet)/.61,lockOn);
				vec3 line=mouth+aim*straight+bow*sin(3.141593*straight);
				vec3 inside=mouth+aim-channel*(1.-straight);
				float t=clamp(straight/.43,0.,1.),blend=t*t*(3.-2.*t);
				vec3 forward=mix(aim+3.141593*bow*cos(3.141593*straight),channel,blend)
					+(inside-line)*(6.*t*(1.-t)/.43);
				along=normalize(forward);side=normalize(cross(along,fly.body*head[1]));up=cross(side,along);
				float threading=smoothstep(.55,.87,fly.probe);
				float radius=length(aim)/(4.8*tau)*(1.-.87*threading),r=radius*(1.-.52*loose);
				float advance=.44*length(channel)*threading,dr=-.52*radius;
				vec3 curl=along*(r*sin(coil)+advance*loose)
					+up*(r*cos(coil)-radius)+side*(.004*loose);
				p=mix(line,inside,blend)+curl;
				vec3 tangent=v<=fly.probe?along:normalize(along*(6.*tau*r*cos(coil)+dr*sin(coil)+advance)
					+up*(dr*cos(coil)-6.*tau*r*sin(coil))+side*.004);
				n=side*cos(a)+normalize(cross(side,tangent))*sin(a);
				project(p+n*mix(.0036,.0019,v),n);return;
			}else if(kind<15.5){
				// A faint continuous sweep at the fast-moving tips softens the
				// wingbeat when an OBS source samples it at 30 frames per second.
				float shutter=.87*(2.*v-1.);
				float sweepPhase=beat+shutter;
				p=wing(u,.46,0.,hand,sweepPhase,fly.cruising,fly.bank,insect,n);
				botany.x=abs(cos(sweepPhase))*smoothstep(.17,.94,u);
			}else if(kind<16.5){
				float pair=floor(mod(serial,6.)*.5),hang=fly.probe;
				float attach=.054-.040*pair,reach=(.037-.027*pair)*hang;
				vec3 hip=vec3(.036,-.040,attach);
				vec3 knee=hip+vec3(.017+.009*pair+.022*hang,-.012-.024*hang,reach-.014*pair);
				vec3 ankle=knee+vec3(-.009+.017*hang,-.008-.036*hang,reach-.052+.014*hang);
				vec3 foot=ankle+vec3(.005+.007*hang,-.006,.023*hang-.021*pair);
				float joint=3.*v;
				p=joint<1.?mix(hip,knee,joint):joint<2.?mix(knee,ankle,joint-1.):mix(ankle,foot,joint-2.);
				p.x*=hand;p+=vec3(cos(a),sin(a),0.)*(.0056-.0038*v);
				n=vec3(cos(a),sin(a),.15);
			}else{
				// Paired downy palps frame the coiled tongue below the eyes.
				float bulb=.015*pow(max(0.,sin(3.141593*v)),.65);
				n=normalize(vec3(cos(a),sin(a),-.74*cos(3.141593*v)));
				p=vec3(hand*(.029-.013*v)+bulb*cos(a),-.026+.020*v+.86*bulb*sin(a),.087+.068*v);
			}
			if(kind<7.5 || kind==10. || kind==17.){
				mat3 head=headPose(fly);
				float weight=kind<7.5?smoothstep(.024,.078,p.z):1.;
				p=mix(p,neck+head*(p-neck),weight);
				n=mix(n,head*n,weight);
			}
			project(fly.center+fly.body*p,fly.body*n);
		}

		// Soft occlusion of the light entering a trumpet. Project each segment
		// along that light and broaden its penumbra with the receiver distance.
		float softShadow(vec3 point,vec3 light,vec3 start,vec3 end,float width){
			vec3 delta=end-start,ray=start-point;
			vec3 axis=delta-light*dot(delta,light),offset=ray-light*dot(ray,light);
			float t=clamp(-dot(axis,offset)/max(.00001,dot(axis,axis)),0.,1.);
			float height=dot(ray+t*delta,light);
			vec3 gap=offset+t*axis;
			float penumbra=width+.115*max(0.,height);
			return smoothstep(-.01,.09,height)*(1.-smoothstep(1.25,1.95,height))
				*(width/penumbra)*exp(-dot(gap,gap)/(penumbra*penumbra));
		}
		void main(){
			float u=part.x,v=part.y,id=part.z,k=part.w;
			if((k>6.5 && k<11.5)||k>14.5){mothVertex(k,id,u,v);return;}
			botany=vec3(0.);
			if(k<.5){skyVertex();return;}
			uv=part.xy;paint=vec4(k,id,0.,0.);
			if(k<1.5){
				float z=-2.7+51.*v,a=tau*u;
				vec2 tree=vine(id,z),next=vine(id,z+.025);
				vec3 along=normalize(vec3(next-tree,.025));
				vec3 right=normalize(cross(along,vec3(0,1,0)));
				vec3 n=right*cos(a)+cross(along,right)*sin(a);
				float s=(travel()+z)*tau/48.;
				float node=pow(.5+.5*cos(8.*s-id*1.6),22.);
				float bark=.068+.018*cos(2.*a+9.*s)+.009*cos(5.*a-13.*s)+.023*node;
				uv=vec2(u,s);project(vec3(tree,z)+n*bark,n);return;
			}
			if(k>12.5 && k<13.5){
				float z=-2.7+52.*v,s=(travel()+z)*tau/48.,a=u*tau;
				float r=5.20+2.8*id+.44*cos(2.*a+2.*s+id)+.23*sin(3.*a-s);
				float breeze=sin(3.*a+2.*s+phase.y+.65*sin(s-phase.y));
				r+=.12*breeze+.048*cos(5.*a-4.*s+2.*phase.y+id);
				a+=.013*breeze;
				vec3 p=vec3(r*cos(a),r*.91*sin(a),z);
				uv=vec2(2.*s/tau+.077*sin(2.*a+s)+.37*id,2.*u+.10*sin(2.*s+a)+.42*id);
				project(p,vec3(-cos(a),-sin(a),0.));return;
			}
			if(k>11.5 && k<12.5){
				float z=mod(id*.7183-travel()+2.2,48.)-2.2;
				float a=id*2.39996+.16*sin(phase.y+id);
				vec3 p=vec3((2.1+1.8*fract(id*.61))*cos(a),2.23*sin(a)+.17*cos(2.*phase.y+id),z);
				float glow=.5+.5*sin(2.*phase.y+id+.34*sin(phase.y+id));
				p.xy+=(2.*part.xy-1.)*(.011+.033*glow);paint.z=glow;
				project(p,vec3(0,0,-1));return;
			}
			float member=0.;
			if(k>3.5&&k<4.5){member=mod(id,5.);id=floor(id/5.);}
			else if(k>4.5&&k<5.5){member=mod(id,6.);id=floor(id/6.);}
			else if(k>5.5&&k<6.5){member=mod(id,3.);id=floor(id/3.);}
			float rail=mod(id,4.);
			// The nearest two stations on each vine carry the close-up meshes.
			// Keep the flower identity and all motion anchored to the same vine.
			if((k>2.5&&k<3.5)||(k>4.5&&k<6.5)){
				float ahead=k<5.5?2.6:-.6;
				id=mod(id+4.*floor((travel()-1.67*rail+ahead)/6.),32.);
			}
			float z=station(id);
			if(k>5.5&&k<6.5){
				float gap=mod(station(mod(id+4.,32.))-z+48.,48.);
				z=mod(z+1.06+(gap-3.00)*(member+.5)/3.+2.8,48.)-2.8;
			}
			vec3 root=vec3(vine(rail,z),z);
			vec3 inward=normalize(vec3(-normalize(root.xy),0.));
			mat3 flower=blossomFrame(root,id);
			vec3 xAxis=flower[0],yAxis=flower[1],axis=flower[2];
			vec3 base=stem(root,axis,xAxis,id,1.),p,n;
			float a=tau*u,open=unfold(id);paint=vec4(k,id,open,member);
			// Each moth visits its own four flowers. Only nearby petals and stamens
			// need its pose for downwash and for the shadow crossing the bloom.
			float wind=5.*phase.y+.23*nodeZ(id);
			vec3 breeze=vec3(.017*sin(wind),.013*cos(wind+.7),0.);
			float wash=0.,owner=2.*floor(id/8.)+floor(mod(id,4.)*.5);
			Flight guest;
			bool receiver=(k>2.5 && k<3.5)||(k>4.5 && k<5.5);
			if(receiver && z<15.){
				float leg=floor(flightClock(owner));
				if(id==flowerFor(owner,leg) || id==flowerFor(owner,leg+1.)){
					guest=flight(owner);
					float distanceToLip=length(guest.center-(base+axis*.73));
					wash=(1.-smoothstep(.43,1.38,distanceToLip))*open*(1.-smoothstep(9.,15.,z));
					breeze+=wash*vec3(.019*sin(23.*phase.y+id),.022*cos(29.*phase.y+id),
						.055+.017*sin(41.*phase.y+id));
				}
			}
			if(k>13.5){
				float helix=v*tau*(1.56+.22*sin(id))+.30*id;
				float radius=.138*smoothstep(.08,.40,v)*(1.-.66*v);
				vec3 curl=xAxis*(cos(helix)*radius)+yAxis*(sin(helix)*radius);
				n=xAxis*cos(a)+yAxis*sin(a);
				p=root+inward*.20*v+xAxis*(.48*v)+vec3(0,.34*v,.41*v)+curl+n*(.017-.012*v);
			}else if(k<2.5){
				n=xAxis*cos(a)+yAxis*sin(a);
				p=stem(root,axis,xAxis,id,v)+n*(.044-.013*v);
			}else if(k<3.5){
				vec3 pet=petal(u,v,id,open,breeze);
				vec3 across=petal(u+.001,v,id,open,breeze)-petal(u-.001,v,id,open,breeze);
				vec3 up=petal(u,v+.002,id,open,breeze)-petal(u,v-.002,id,open,breeze);
				n=flower*normalize(cross(across,up));p=base+flower*pet;
			}else if(k<4.5){
				// The calyx clasps the outside of the tube even as a bud untwists.
				float az=member/5.+id*.129;
				vec3 tube=petal(az,.39*v,id,open,breeze);
				vec2 dir=normalize(tube.xy),tan=vec2(-dir.y,dir.x);
				float w=(2.*u-1.)*.042*sin(3.141593*v);
				vec3 sepal=vec3(tube.xy+dir*(.008+.014*v*v)+tan*w,tube.z-.042*(1.-v));
				p=base+flower*sepal;
				n=flower*vec3(dir,.12);
			}else if(k<5.5){
				float az=member*tau/5.+.61*id,center=step(4.5,member);
				float filament=min(v/.49,1.),cap=clamp((v-.49)/.51,0.,1.);
				vec2 dir=vec2(cos(az),sin(az)),across=vec2(-dir.y,dir.x);
				float len=mix(.30+.061*sin(az)+.10*open,.51,center);
				float bend=mix(.048+.027*filament+.106*open*filament*filament,0.,center);
				bend+=wash*(1.-center)*filament*filament*(.024+.016*sin(35.*phase.y+az));
				float head=sin(3.141593*cap);
				float breadth=.009*(1.-cap)+head*mix(.034,.031,center);
				float height=mix(.104,.078,center)+len*filament+mix(.091,.057,center)*cap;
				bend+=.074*cap*(1.-center)*open;
				float groove=mix(.47+.53*abs(cos(a)),.84,center);
				vec2 anther=across*(breadth*cos(a))+dir*(groove*breadth*sin(a));
				float bow=(1.-center)*sin(az+id)*(.024*sin(3.141593*filament)+.031*filament*filament);
				p=base+flower*vec3(dir*bend+across*bow+anther,height);
				n=flower*normalize(vec3(across*cos(a)+dir*sin(a),-.83*head*cos(3.141593*cap)));
				botany=vec3(head,center,cap);
			}else if(k<6.5){
				float hand=mod(member+id,2.)<.5?-1.:1.,along=member>1.5?-1.:1.;
				vec3 tangent=vec3(-inward.y,inward.x,0.);
				vec3 f=normalize(inward*.39+tangent*(hand*.65)+vec3(0.,.22*sin(id+member*2.1),along*.69));
				vec3 side=normalize(cross(f,normalize(inward+vec3(.20,.40,.13))));
				vec3 face=cross(side,f);
				mat3 basis=mat3(side,face,f);
				p=root+basis*leafBlade(a,v,id,member);
				vec3 around=leafBlade(a+.008,v,id,member)-leafBlade(a-.008,v,id,member);
				vec3 lengthwise=leafBlade(a,v+.001,id,member)-leafBlade(a,v-.001,id,member);
				n=basis*normalize(cross(lengthwise,around)+vec3(0.,.00000001,0.));
				uv=vec2(-cos(a),clamp((v-.13)/.87,0.,1.));botany.x=sin(a);
			}
			if(wash>.001){
				vec3 light=normalize(axis+vec3(.18,.42,.08)),local=p-guest.center;
				float core=softShadow(local,light,-.23*guest.body[2],.13*guest.body[2],.102);
				float beat=wingbeat(owner);vec3 unused;
				vec3 left=guest.body*wing(.75,.48,0.,-1.,beat,guest.cruising,guest.bank,owner,unused);
				vec3 right=guest.body*wing(.75,.48,0.,1.,beat,guest.cruising,guest.bank,owner,unused);
				float wings=softShadow(local,light,-.05*guest.body[0],left,.103)
					+softShadow(local,light,.05*guest.body[0],right,.103);
				botany.z=wash*min(1.,.83*core+.50*wings);
			}else if(receiver)botany.z=0.;
			project(p,n);
		}
	`;
	var gardenFragment = `
		uniform sampler2D surfaceMap, mothAtlas;
		varying vec3 botany;
		float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*3525.47);}
		float vein(float d,float width){return exp(-abs(d)/width);}
		// Each row carries forewing, hindwing, fur, and a branching petal vein map.
		vec3 gardenTile(float variant,float tile,vec2 pos){
			float morph=mod(floor(variant+.5),4.);
			vec2 cell=vec2(tile,morph)*.25;
			return texture2D(mothAtlas,cell+(.014+.972*clamp(pos,0.,1.))*.25).rgb;
		}
		void main(){
			float k=paint.x,id=paint.y,z=point.z;
			if(k>16.5){
				vec3 moon=normalize(vec3(.23,.52,.83));
				float fur=dot(gardenTile(id,2.,vec2(uv.x,.79+.19*uv.y)),vec3(.30,.58,.12));
				vec3 c=mix(vec3(.25,.19,.13),vec3(.79,.70,.55),fur)*(.71+.28*dot(normalize(norm),moon));
				gl_FragColor=vec4(finish(mix(c,vec3(.035,.069,.097),smoothstep(4.,36.,z))),1.);return;
			}
			if(k>15.5){
				gl_FragColor=vec4(finish(mix(vec3(.24,.16,.095),vec3(.034,.069,.097),smoothstep(4.,36.,z))),1.);return;
			}
			if(k>14.5){
				float alpha=.13*botany.x*(1.-smoothstep(.18,1.,abs(2.*uv.y-1.)))*(1.-smoothstep(9.,29.,z));
				gl_FragColor=vec4(finish(vec3(.43,.31,.23)),alpha);return;
			}
			if(k<.5){
				vec3 ray=normalize(point);float y=ray.y;
				vec3 color=mix(vec3(.011,.029,.055),vec3(.031,.091,.15),smoothstep(-.7,.93,y));
				vec2 sky=point.xy/point.z;
				float d=length(sky-vec2(.185,.155));
				float cloud=.53*sin(9.*sky.x+12.*sky.y+.14*sin(phase.y))+.31*cos(20.*sky.y-15.*sky.x)+.16*sin(37.*sky.y+11.*sky.x);
				color+=vec3(.11,.19,.28)*exp(-7.8*d)*(.65+.35*cloud);
				float moon=1.-smoothstep(.050,.052,d);
				vec2 disc=(sky-vec2(.185,.155))/.052;
				vec3 sphere=vec3(disc,sqrt(max(0.,1.-dot(disc,disc))));
				float terminator=smoothstep(-.09,.14,dot(sphere,normalize(vec3(-.79,.31,.25))));
				float maria=.55+.18*sin(8.*disc.x+4.*disc.y+1.7*cos(6.*disc.y))+.11*cos(14.*disc.y-5.*disc.x);
				color+=moon*(vec3(.046,.082,.11)+vec3(.95,1.09,1.20)*terminator*(.68+.36*maria));
				vec2 grid=sky*52.;vec2 cell=floor(grid);
				float star=length(fract(grid)-.2-.6*vec2(hash(cell),hash(cell+41.)));
				color+=vec3(.46,.72,.89)*step(.950,hash(cell+6.))*exp(-145.*star*star)*(1.-moon);
				gl_FragColor=vec4(finish(color),1.);return;
			}
			if(k>12.5 && k<13.5){
				vec4 leaf=texture2D(surfaceMap,uv);if(leaf.a<.10)discard;
				// Raised midribs and overlapping leaves catch light from the moon
				// at different angles around the outer canopy.
				vec2 sun=vec2(.83,.54*norm.x-.23*norm.y);
				vec4 ahead=texture2D(surfaceMap,uv+.0021*sun),behind=texture2D(surfaceMap,uv-.0021*sun);
				float relief=clamp(3.4*(ahead.g-behind.g),-.40,.40);
				float light=.62+.21*norm.y+.15*cos(phase.y+tau*uv.x)+relief;
				float rim=leaf.a*(1.-ahead.a)*smoothstep(-.35,.64,norm.y+.32*norm.x);
				vec3 forest=mix(leaf.rgb*vec3(.47,.70,.61),vec3(.04,.102,.125),.23+.26*id);
				forest+=rim*vec3(.044,.085,.058)*(1.-.55*id);
				forest=mix(forest*light,vec3(.037,.075,.10),.66*smoothstep(6.,36.,z));
				gl_FragColor=vec4(finish(forest),smoothstep(.10,.60,leaf.a));return;
			}
			if(k>11.5 && k<12.5){
				float r=length(2.*uv-1.);if(r>1.)discard;
				vec3 c=mix(vec3(.046,.13,.12),vec3(.89,1.46,.60),exp(-5.*r*r)*paint.z);
				gl_FragColor=vec4(finish(mix(c,vec3(.031,.073,.090),smoothstep(4.,28.,z))),(1.-smoothstep(.15,1.,r))*(.2+.8*paint.z));return;
			}
			vec3 n=normalize(norm),eye=normalize(-point),light=normalize(vec3(.30,.77,-.39));
			float edge=1.-abs(dot(n,eye));
			float lit=.52+.48*dot(n,light),fine=1.-smoothstep(5.,18.,z);
			vec3 c;float u=uv.x,v=uv.y;
			if(k<2.5 || k>13.5){
				float fiber=.5+.5*cos(13.*tau*u+2.*sin(7.*v+id)+1.2*sin(3.*tau*u-9.*v));
				c=mix(vec3(.056,.056,.031),vec3(.18,.23,.10),lit)*(.70+.30*fiber);
				c+=vec3(.069,.095,.058)*pow(edge,3.);
			}else if(k<3.5){
				float az=tau*u;
				float turns=5.*(az+.041*sin(2.*az+.83*id)+.025*cos(3.*az+id))/tau;
				float pleat=.5+.5*cos(tau*turns);
				float fold=abs(fract(turns+.5)-.5)*2.;
				bool inside=dot(n,eye)<0.;vec3 face=inside?-n:n;
				vec3 moon=normalize(vec3(.23,.52,.83));
				float direct=max(0.,dot(face,moon)),back=max(0.,-dot(face,moon));
				float hue=.5+.5*sin(3.7*id);
				vec3 ivory=mix(vec3(1.04,.95,.72),vec3(.83,.59,1.02),hue);
				float throat=smoothstep(.07,.91,v);
				c=mix(vec3(.18,.31,.087),ivory,throat)*(.45+.29*pleat+.44*direct+.34*back*v);
				float ribs=vein(fold,.067)*(1.-smoothstep(.38,.94,v));
				float flute=vein(1.-fold,.18)*smoothstep(.22,.56,v);
				c*=vec3(1.)-flute*vec3(.12,.16,.12);
				float halo=exp(-28.*(v-.39)*(v-.39));
				c+=vec3(.23,.14,.075)*halo*(.34+.66*pleat);
				float sector=mod(floor(turns+.5),5.);
				float lobe=fract(turns+.5),taper=smoothstep(0.,.05,min(lobe,1.-lobe));
				vec3 tissue=gardenTile(id+sector,3.,vec2(lobe,v));
				float veins=taper*tissue.r;
				c*=1.+fine*throat*(.17*taper*(tissue.b-.5)-.56*veins);
				c+=ivory*fine*throat*(.19*direct*taper*(tissue.g-.5)+.093*back*veins);
				float gleam=pow(max(0.,dot(face,normalize(eye+moon))),16.);
				c+=ivory*(.17*gleam+.14*back*throat*(1.-.42*veins));
				float throatStar=vein(fold,.10+.28*(1.-v))*smoothstep(.12,.38,v)*(1.-smoothstep(.58,.92,v));
				c=mix(c,mix(vec3(.97,.68,.49),vec3(.83,.48,.70),hue),.28*throatStar);
				float pleatedLip=(.5+.5*cos(10.*tau*u+id*.61))*smoothstep(.83,.99,v);
				c+=ivory*.13*pleatedLip;
				c+=vec3(.34,.35,.18)*ribs;
				c+=ivory*(.24*pow(edge,2.)+.16*smoothstep(.96,1.,v));
				c+=vec3(.37,.21,.061)*exp(-6.*(v-.27)*(v-.27))*(.25+.75*pleat);
				float bud=(1.-smoothstep(.08,.46,paint.z))*smoothstep(.20,.75,v);
				c=mix(c,mix(vec3(.28,.35,.15),vec3(.77,.51,.59),pleat),.51*bud);
			}else if(k<4.5)c=mix(vec3(.09,.14,.044),vec3(.26,.38,.11),lit);
			else if(k<5.5){
				vec3 pollen=mix(vec3(1.46,.70,.093),vec3(.86,.91,.43),botany.y);
				float grains=.5+.5*sin(69.*u+6.*sin(24.*v))*cos(49.*v+id);
				float groove=.49*vein(cos(tau*u),.27)*botany.x*(1.-botany.y);
				c=mix(vec3(.66,.68,.36),pollen,smoothstep(.02,.52,botany.x))*(.65+.46*lit-groove+.11*grains*botany.x);
			}
			else if(k<6.5){
				float side=abs(u),top=smoothstep(-.25,.25,botany.x);
				vec3 face=dot(n,eye)<0.?-n:n;
				vec3 moon=normalize(vec3(.30,.64,.70));
				float turn=7.*v-1.72*side-.64*side*side+.13*sin(5.*v+id)+.14*u;
				float mid=vein(u,.032)*(1.-.72*v),rib=vein(sin(3.141593*turn),.11)*(1.-side);
				float net=vein(sin(3.141593*(2.4*turn-2.8*side+.33*sin(10.*v+u))),.083);
				float mottled=.50+.24*sin(15.*v+4.*u+id)*cos(8.*u-7.*v)+.15*sin(25.*u+11.*v);
				vec3 cuticle=mix(vec3(.035,.155,.096),vec3(.080,.29,.126),mottled);
				vec3 underside=mix(vec3(.09,.19,.12),vec3(.135,.30,.164),mottled);
				float sun=max(0.,dot(face,moon)),trans=max(0.,-dot(face,moon));
				c=mix(underside,cuticle,top)*(.42+.94*sun+.23*trans);
				c+=vec3(.089,.19,.065)*trans*(1.-.85*mid-.34*rib);
				float gloss=pow(max(0.,dot(face,normalize(eye+moon))),19.);
				c+=vec3(.21,.28,.27)*gloss*(.28+.72*top)*(.75+.25*mottled);
				c+=vec3(.096,.125,.055)*fine*(.90*mid+.60*rib+.085*net*(1.-side));
				c+=vec3(.037,.065,.060)*pow(edge,3.);
				c=mix(c,vec3(.16,.24,.10),.60*(1.-smoothstep(.0,.048,v)));
			}else if(k<7.5){
				vec3 fur=gardenTile(id,2.,uv);
				vec3 moon=normalize(vec3(.23,.52,.83));
				float silver=pow(edge,2.8)*(.25+.75*max(0.,dot(n,moon)));
				c=fur*(.53+.65*max(0.,dot(n,moon))+.18*max(0.,dot(n,light)))+vec3(.17,.19,.17)*silver;
				vec2 eyeUV=vec2((v-.875)/.052,(asin(sin(tau*u))-.14)/.61);
				float eyePatch=length(eyeUV),lid=1.-smoothstep(.81,1.,eyePatch);
				vec3 iris=mix(vec3(.029,.025,.020),vec3(.086,.075,.055),.5+.5*eyeUV.y);
				iris+=vec3(.23,.26,.20)*exp(-4.*dot(eyeUV-vec2(.36,.38),eyeUV-vec2(.36,.38)));
				c=mix(c,iris,lid);
			}else if(k<9.5){
				float hind=step(8.5,k);
				bool dorsal=gl_FrontFacing==(paint.w>0.);
				vec3 pigment=gardenTile(id,hind,uv);
				if(!dorsal){
					float dust=dot(pigment,vec3(.30,.58,.12));
					pigment=mix(pigment,vec3(.94,.87,.78)*dust+.067,.35+.16*(1.-u));
				}
				vec3 face=dorsal?n:-n,moon=normalize(vec3(.23,.52,.83));
				float direct=max(0.,dot(face,moon)),back=max(0.,-dot(face,moon));
				float wax=pow(max(0.,dot(face,normalize(eye+moon))),17.);
				c=pigment*(.57+.52*direct+.24*back)+vec3(.075,.080,.065)*wax;
				c+=pigment*.12*pow(edge,2.);
			}else if(k<10.5){
				float club=sin(3.141593*pow(v,1.38));
				c=mix(vec3(.27,.22,.17),vec3(.53,.42,.30),club)*(.57+.48*lit);
			}else c=vec3(.31,.23,.16)*(.56+.45*lit);
			if((k>2.5 && k<3.5)||(k>4.5 && k<5.5))c*=vec3(1.)-vec3(.48,.42,.33)*botany.z;
			// The outer leaves filter the moonlight onto the near vine and petals.
			vec3 moonbeam=normalize(vec3(.22,.52,.83));
			vec2 ray=moonbeam.xy,xy=point.xy;
			float b=dot(xy,ray),a=dot(ray,ray);
			float flight=(-b+sqrt(max(0.,b*b+a*(28.-dot(xy,xy)))))/a;
			vec3 hit=point+moonbeam*flight;
			float az=atan(hit.y/.91,hit.x),s=phase.x+hit.z*tau/48.;
			vec2 at=vec2(2.*s/tau+.077*sin(2.*az+s),2.*az/tau+.10*sin(2.*s+az));
			float shade=texture2D(surfaceMap,at,3.).a;
			c*=vec3(1.03,1.05,1.08)-shade*vec3(.28,.21,.14);
			c=mix(c,vec3(.035,.069,.097),smoothstep(4.,36.,z)*.96);
			gl_FragColor=vec4(finish(c),1.);
		}
	`;
	function flowerMesh(grid, indices, rings) {
		var corollas = [
			[20, 20, 24, 30, 35, 40, 48, 60, 75, 90, 105, 120, 145, 160, 175, 180],
			[16, 16, 20, 24, 28, 35, 40, 50, 60, 70, 85, 95, 100],
			[12, 12, 16, 20, 24, 30, 35, 40, 45, 50, 55]
		];
		grid(0, 0, 1, 1);
		grid(1, 13, 32, 34);
		grid(0, 13, 32, 34);
		for (var rail = 0; rail < 4; rail++) grid(rail, 1, 9, 130);
		for (var id = 0; id < 32; id++) {
			var detail = id < 8 ? 0 : id < 16 ? 1 : 2;
			grid(id, 2, 5, 4);
			rings(id, 3, corollas[detail]);
			grid(id, 14, 3, 16);
			for (var i = 0; i < 5; i++) grid(id * 5 + i, 4, 1, 4);
			var anther = detail === 0 ? [3, 3, 3, 6, 10, 10, 7, 3] :
				detail === 1 ? [3, 3, 3, 5, 7, 6, 3] : [3, 3, 3, 3, 4, 3];
			for (var i = 0; i < 6; i++) rings(id * 6 + i, 5, anther);
			for (var i = 0; i < 3; i++) grid(id * 3 + i, 6, [20, 12, 10][detail], [15, 11, 8][detail]);
		}
		for (var moth = 0; moth < 8; moth++) {
			rings(moth, 7, [3, 6, 8, 9, 10, 12, 13, 14, 13, 13, 15, 16, 18, 18, 6]);
			for (var wing = 0; wing < 2; wing++) {
				grid(moth * 2 + wing, 8, 12, 8);
				grid(moth * 2 + wing, 9, 10, 6);
				grid(moth * 2 + wing, 10, 4, 8);
				rings(moth * 2 + wing, 17, [3, 5, 6, 7, 5, 3]);
			}
			grid(moth, 11, 3, 29);
			for (var leg = 0; leg < 6; leg++) grid(moth * 6 + leg, 16, 3, 3);
		}
		var opaque = indices();
		for (var wing = 0; wing < 16; wing++) grid(wing, 15, 5, 2);
		for (var spark = 0; spark < 92; spark++) grid(spark, 12, 1, 1);
		return opaque;
	}
	SSO.livingPassages = {
		swell: {
			material: "swell-detail.png?v=963eb2a42d",
			spray: "swell-spindrift.png?v=1eb73f5f5a",
			style: [surfPath, surfVertex, surfFragment, [0.27, 0.46, 0.46], 1.12],
			mesh: surfMesh
		},
		moonbloom: {
			period: 42,
			mothAtlas: "moonbloom-moths.webp?v=8c8fc96615",
			material: "moonbloom-canopy.png",
			style: [gardenPath, gardenVertex, gardenFragment, [0.035, 0.069, 0.097], 1.14],
			mesh: flowerMesh
		}
	};
})();
