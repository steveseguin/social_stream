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
		// One continuous sheet runs from the trough up the face, around the lip
		// and over the back. The two sides meet only along the rounded lip.
		vec2 section(float angle,float extra,float s){
			float r=2.26+.12*cos(2.*s+phase.y)+.085*sin(3.*s-2.*angle-phase.y);
			float h=1.74+.15*sin(2.*s-phase.y+.30*sin(phase.z));
			return vec2(.07-.35*sin(angle)+(r+extra)*cos(angle),(h+extra)*sin(angle)+.15*cos(angle));
		}
		float curl(float s){
			float set=sin(s-2.*phase.y+.84)+.39*sin(2.*s+.48*sin(phase.z));
			return 1.21+2.45*smoothstep(-1.05,.83,set)+.063*sin(14.*s+3.*phase.y)+.031*cos(27.*s-4.*phase.y);
		}
		vec3 surface(float u,float z,out vec3 mark){
			float s=(travel()+z)*tau/48.,end=curl(s),angle,extra=0.,edge=0.,run;
			vec2 p;
			if(u<.20){
				float f=u/.20; angle=-.25*tau;
				p=section(angle,0.,s);
				float x=-42.*(1.-f)*(1.-.76*f);run=x;
				p+=vec2(x,(1.-f)*(.48+.24*sin(.86*x+3.*s-phase.y))+.09*(1.-cos(.62*x))*(1.-exp(1.9*x)));
			}else if(u<.65){
				float f=(u-.20)/.45;angle=mix(-.25*tau,end,f);
				p=section(angle,0.,s);edge=smoothstep(.64,1.,f);run=2.21*(angle+.25*tau);
			}else if(u<.70){
				float f=(u-.65)/.05;angle=end+.035*sin(f*3.141593);
				extra=.065*(1.-cos(f*3.141593));p=section(angle,extra,s);edge=1.;run=2.21*(end+.25*tau)+.17*f;
			}else if(u<.90){
				float f=(u-.70)/.20;angle=end*(1.-f);
				extra=.13+.88*f*f;p=section(angle,extra,s);edge=1.-smoothstep(0.,.62,f);run=2.21*(end+.25*tau+end*f)+.17;
			}else{
				float f=(u-.90)/.10;angle=0.;p=section(angle,1.01,s);run=2.21*(2.*end+.25*tau)+.17+23.*f;
				p+=vec2(23.*f,-1.12*(1.-exp(-6.*f))+.15*f*sin(28.*f+3.*s-phase.y));
			}
			float swell=.034*sin(2.*run+7.*s-2.*phase.y)+.019*cos(3.2*run-14.*s+phase.y);
			vec2 inward=vec2(-cos(angle),-sin(angle));
			if(u>.70)inward=normalize(mix(inward,vec2(0.,1.),smoothstep(.70,.90,u)));
			p+=swell*inward;
			mark=vec3(run,s,edge);
			return vec3(p,z);
		}
		void main(){
			float u=part.x,v=part.y,id=part.z,kind=part.w;
			material=vec3(0.);
			if(kind<.5){skyVertex();return;}
			if(kind<1.5){
				float z=-2.5+63.*v;
				vec3 m,p=surface(u,z,material);
				vec3 across=surface(u+.00065,z,m)-surface(u-.00065,z,m);
				vec3 along=surface(u,z+.025,m)-surface(u,z-.025,m);
				uv=vec2(u,material.y);paint=vec4(kind,p.x,p.y,curl(material.y));
				project(p,cross(along,across));return;
			}
			if(kind>2.5){
				// Small curtains peel off the lip, with their roots pinned to the
				// actual surface. Even at full length they clear the trough below.
				float seed=fract(id*.618034);
				float z=mod(id*1.173-travel()+2.5,48.)-2.5+(u-.5)*(.28+.48*seed);
				float s=(travel()+z)*tau/48.,end=curl(s);
				vec2 root=section(end,.052,s);
				float length=(.18+.90*seed)*(.68+.32*sin(7.*phase.y+id))*(.79+.21*cos(tau*u));
				length=min(length,max(.06,root.y+1.35));
				vec2 p=root+vec2(-.11*v-.15*v*v,-length*v);
				uv=part.xy;paint=vec4(kind,seed,id,0.);material=vec3(end,s,0.);
				project(vec3(p,z),vec3(-.77,.16,-.4));return;
			}
			// A plume is born on the moving crest. Its launch position is
			// continuous while visible; it tapers to zero before the next emission.
			float seed=fract(id*.618034),rate=12.+mod(id,6.);
			float age=fract(phase.y/tau*rate+seed),size=sin(3.141593*age);
			float z=mod(id*.3719-travel()+2.3,48.)-2.3;
			float s=(z+travel())*tau/48.;
			float a=min(1.61+.24*sin(id),curl(s));
			vec2 p=section(a,.08,s);
			float wind=(.33+.76*seed)*age+.12*v;
			p.x-=wind;
			p.y+=(1.35+.60*fract(id*.4142))*age-1.62*age*age+.12*v*(1.-age);
			float spread=(u-.5)*(.018+.038*seed)*size;
			p+=vec2(spread,spread*.48);
			uv=part.xy;paint=vec4(kind,age,seed,size);material=vec3(a,s,1.);
			project(vec3(p,z+.35*age+.083*v),vec3(0.,.6,-.8));
		}
	`;
	var surfFragment = `
		uniform sampler2D surfaceMap;
		varying vec3 material;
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
				if(h<headland && h>-.006)col=mix(col,vec3(.29,.42,.44),.68*smoothstep(0.,.014,headland-h));
				if(h<0.)col=mix(vec3(.27,.46,.46),vec3(.25,.45,.47),smoothstep(0.,.17,-h));
			return col;
		}
		void main(){
			float z=point.z,t=phase.y;
			if(paint.x<.5){
				vec3 d=normalize(point);
				gl_FragColor=vec4(finish(coast(d,t)),1.);return;
			}
			if(paint.x>2.5){
				vec2 drift=vec2(uv.x*.42+paint.y,uv.y*.48+material.y*3.-3.*phase.y/tau);
				vec4 lace=texture2D(surfaceMap,drift);
				float threads=smoothstep(.19,.69,lace.b+.36*lace.a-.31*uv.y);
				float alpha=threads*(1.-smoothstep(.58,1.,uv.y))*sin(3.141593*uv.x);
				vec3 color=mix(vec3(.30,.72,.65),vec3(1.05,1.24,1.09),lace.b);
				gl_FragColor=vec4(finish(color),.72*alpha);return;
			}
			if(paint.x>1.5){
				float w=1.-abs(2.*uv.x-1.),drop=w*sin(3.141593*uv.y);
				vec3 mist=mix(vec3(.54,.86,.81),vec3(1.48,1.35,1.12),paint.z);
				gl_FragColor=vec4(finish(mist),smoothstep(.04,.61,drop*paint.w)*.70);return;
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
			float drain=smoothstep(.25,.89,edge+.68*(large.a-.46));
			float froth=clamp(large.b*.77+small.b*.38+smoothstep(.55,.89,small.a)*.31,0.,1.);
			col=mix(col,mix(vec3(.50,.91,.83),vec3(1.16,1.38,1.23),small.a),drain*(.10+.90*froth));
			float wash=(1.-smoothstep(.0,.27,abs(uv.x-.16)))*smoothstep(.57,.88,large.a);
			col+=vec3(.10,.20,.18)*wash*small.b;
			if(z>14.)col=mix(col,coast(normalize(point),t),smoothstep(14.,52.,z));
			gl_FragColor=vec4(finish(col),1.);
		}
	`;
	function surfMesh(grid, indices) {
		grid(0, 0, 1, 1);
		grid(0, 1, 160, 206);
		var opaque = indices();
		for (var sheet = 0; sheet < 90; sheet++) grid(sheet, 3, 8, 5);
		for (var spray = 0; spray < 490; spray++) grid(spray, 2, 2, 4);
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
		float station(float id){
			float rail=mod(id,4.),node=floor(id*.25);
			return mod(6.*node+1.67*rail+.52*sin(id*4.1)-travel()+2.8,48.)-2.8;
		}
		vec3 stem(vec3 root,vec3 axis,vec3 side,float id,float v){
			return root+axis*(.52*v)+side*(.17*sin(id*1.42)*v*v)+vec3(0.,-.16*sin(3.141593*v),0.);
		}
		float unfold(float id){
			float night=.5+.5*sin(2.*phase.y+id*1.84+.27*sin(phase.y+id)+.23*sin(phase.z));
			return .033+.967*smoothstep(.10,.84,night);
		}
		vec3 petal(float u,float v,float id,float open){
			float pleat=cos(5.*tau*u),a=tau*u+(1.-open)*2.23*v+.15*sin(5.*tau*u)*v;
			float rim=pow(v,2.45),strain=.5+.5*sin(id*2.783);
			float crinkle=sin(10.*tau*u+.65*sin(5.*tau*u)+.61*id);
			float r=.043+.087*v+rim*(.10+.64*open)*(.92+.13*pleat);
			r+=.064*(1.-open)*rim*pleat;
			r*=1.-.78*(1.-smoothstep(.04,.41,open))*smoothstep(.63,1.,v);
			r*=.86+.31*strain;
			float lip=smoothstep(.85,1.,v);
			r+=open*.023*lip*crinkle;
			float height=.71*v+.16*(1.-open)*v+(.094+.11*strain)*open*rim*pleat-.14*open*rim;
			height-=.046*open*lip*(.45+.55*crinkle);
			height+=.028*open*rim*sin(3.*tau*u+.69*id+phase.y);
			return vec3(r*cos(a),r*sin(a),height);
		}
		void main(){
			float u=part.x,v=part.y,id=part.z,k=part.w;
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
			else if(k>7.5&&k<10.5){member=mod(id,2.);id=floor(id/2.);}
			float z=station(id),rail=mod(id,4.);
			if(k>5.5&&k<6.5){
				float gap=mod(station(mod(id+4.,32.))-z+48.,48.);
				z=mod(z+1.06+(gap-3.00)*(member+.5)/3.+2.8,48.)-2.8;
			}
			vec3 root=vec3(vine(rail,z),z);
			vec3 inward=normalize(vec3(-normalize(root.xy),0.));
			vec3 axis=normalize(inward*(.99+.21*cos(id))+vec3(.20*sin(id*2.),.16*cos(id*1.9),-.84));
			vec3 xAxis=normalize(cross(vec3(0,1,0),axis)),yAxis=cross(axis,xAxis);
			mat3 flower=mat3(xAxis,yAxis,axis);
			vec3 base=stem(root,axis,xAxis,id,1.),p,n;
			float a=tau*u,open=unfold(id);paint=vec4(k,id,open,member);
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
				vec3 pet=petal(u,v,id,open);
				vec3 across=petal(u+.001,v,id,open)-petal(u-.001,v,id,open);
				vec3 up=petal(u,v+.002,id,open)-petal(u,v-.002,id,open);
				n=flower*normalize(cross(across,up));p=base+flower*pet;
			}else if(k<4.5){
				float az=member*tau/5.+id*.81;
				float w=(2.*u-1.)*.081*sin(3.141593*v);
				vec2 dir=vec2(cos(az),sin(az)),tan=vec2(-dir.y,dir.x);
				float r=.038+.123*v-.04*v*v;
				p=base+flower*vec3(dir*r+tan*w,-.065+.38*v);
				n=flower*vec3(dir,.12);
			}else if(k<5.5){
				float az=member*tau/5.+.61*id;
				float center=step(4.5,member);
				float len=mix(.51+.04*cos(az),.65,center);
				float r=mix(.022+.145*open*v*v,0.,center);
				float head=smoothstep(.72,.88,v)*(1.-smoothstep(.92,1.,v));
				float thick=.010+.019*head;
				vec2 side=vec2(cos(az),sin(az));
				vec2 tip=side*r + thick*vec2(cos(a),sin(a))*(1.+head*.31*cos(3.*a));
				p=base+flower*vec3(tip,.08+len*v);n=flower*vec3(cos(a),sin(a),v>.88?.45:0.);
				botany.x=head;
			}else if(k<6.5){
				float hand=mod(member+id,2.)<.5?-1.:1.,along=member>1.5?-1.:1.;
				vec3 tangent=vec3(-inward.y,inward.x,0.);
				vec3 f=normalize(inward*.39+tangent*(hand*.65)+vec3(0.,.22*sin(id+member*2.1),along*.69));
				vec3 side=normalize(cross(f,normalize(inward+vec3(.20,.40,.13))));
				vec3 face=cross(side,f);
				float blade=clamp((v-.14)/.86,0.,1.),h=2.*u-1.;
				float width=.39*pow(max(0.,sin(3.141593*pow(blade,.68))),.72)+.011*(1.-blade);
				float lobes=.27*abs(h)*sin(3.141593*blade)*exp(-4.*blade);
				float bend=.112*sin(blade*3.141593)*(1.-h*h)+.116*blade*blade*sin(phase.y+id+member);
				p=root+f*(1.12*v-lobes)+side*(h*width)+face*bend;
				n=face+side*(.54*h)+f*(-.16*cos(blade*3.141593));uv=vec2(h,blade);
			}else{
				// The moth backs away from the same flower it feeds from. Its wings
				// and antennae use the body's turning frame throughout the approach.
				float beat=.5+.5*cos(phase.y*2.+id*.81);
				float outfly=max(smoothstep(.18,.94,beat),1.-smoothstep(.28,.70,open));
				float orbit=phase.y*3.+id;
				vec3 perch=base+axis*(.99+.06*(1.-open));
				vec3 moth=perch+axis*(.72*outfly)+xAxis*(.81*outfly*sin(orbit))+yAxis*(.47*outfly*cos(orbit)+.034*sin(6.*phase.y+id));
				vec3 nose=normalize(-axis+xAxis*(outfly*.94*cos(orbit))+yAxis*(.32*outfly*sin(orbit)));
				vec3 side=normalize(cross(nose,vec3(0,1,0))),up=normalize(cross(side,nose));
				float flap=(.53+.35*outfly)*sin((63.+mod(id,5.))*phase.y+id)+.33;
				float hand=member<.5?-1.:1.;
				if(k<7.5){
					float q=3.141593*v;
					float rad=sin(q)*(.040+.034*v)+.028*exp(-142.*(v-.66)*(v-.66))+.027*exp(-315.*(v-.87)*(v-.87));
					n=side*cos(a)+up*sin(a)-nose*.44*cos(q);
					p=moth+nose*(-.244+.382*v)+rad*(side*cos(a)+up*sin(a));
				}else if(k<9.5){
					float hind=step(8.5,k);
					float span=u*(.445-.146*hind);
					float chord=(1.-u)*(.195+.20*sin(3.141593*u))+.004;
					chord*=1.+.081*hind*cos(4.*3.141593*u);
					float reach=mix(.095,-.067,hind)-.049*u-.22*u*u+(v-.5)*chord;
					float stroke=flap-.31*u-.16*(1.-v)*min(1.,chord/.21)-.21*hind;
					p=moth+nose*reach+side*(hand*(.026+span*cos(stroke)))+up*(.031+span*sin(stroke)+.032*sin(3.141593*v)*(1.-u));
					n=normalize(up*cos(stroke)-side*(hand*sin(stroke))+nose*.12*cos(3.141593*v));
				}else if(k<10.5){
					p=moth+nose*(.087+.14*v)+side*(hand*(.020+.068*v)+.005*cos(a))+up*(.043+.090*sin(1.9*v)+.005*sin(a));
					n=up*sin(a)+side*cos(a);
				}else{
					vec3 mouth=moth+nose*.128,nectar=base+axis*.52;
					vec3 tip=mix(nectar,mouth+nose*.025-up*.047,smoothstep(.01,.19,outfly));
					p=mix(mouth,tip,v)-up*(.092*sin(3.141593*v))+side*(.004*cos(a))+up*(.004*sin(a));
					n=up*sin(a)+side*cos(a);
				}
			}
			project(p,n);
		}
	`;
	var gardenFragment = `
		uniform sampler2D surfaceMap;
		varying vec3 botany;
		float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*3525.47);}
		float vein(float d,float width){return exp(-abs(d)/width);}
		void main(){
			float k=paint.x,id=paint.y,z=point.z;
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
				float light=.55+.24*norm.y+.21*cos(phase.y+tau*uv.x);
				vec3 forest=mix(leaf.rgb*vec3(.49,.68,.64),vec3(.04,.102,.125),.32+.23*id);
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
				float pleat=.5+.5*cos(5.*tau*u);
				float fold=abs(fract(5.*u+.5)-.5)*2.;
				bool inside=dot(n,eye)<0.;vec3 face=inside?-n:n;
				vec3 moon=normalize(vec3(.23,.52,.83));
				float direct=max(0.,dot(face,moon)),back=max(0.,-dot(face,moon));
				float hue=.5+.5*sin(3.7*id);
				vec3 ivory=mix(vec3(1.04,.95,.72),vec3(.83,.59,1.02),hue);
				float throat=smoothstep(.07,.91,v);
				c=mix(vec3(.18,.31,.087),ivory,throat)*(.45+.29*pleat+.44*direct+.34*back*v);
				float ribs=vein(fold,.052)*(1.-smoothstep(.24,.84,v));
				float veinField=abs(fract(12.*v-2.10*fold-.58*fold*fold+.22*sin(4.*v)+.5)-.5);
				float retic=vein(veinField,.067)*fine*fold*throat*(1.-smoothstep(.92,1.,v));
				c*=1.-.26*retic;
				float throatStar=vein(fold,.10+.28*(1.-v))*smoothstep(.12,.38,v)*(1.-smoothstep(.58,.92,v));
				c=mix(c,mix(vec3(.97,.68,.49),vec3(.83,.48,.70),hue),.28*throatStar);
				float pleatedLip=(.5+.5*cos(10.*tau*u+id*.61))*smoothstep(.83,.99,v);
				c+=ivory*.13*pleatedLip;
				c+=vec3(.29,.25,.10)*ribs;
				c+=ivory*(.24*pow(edge,2.)+.30*smoothstep(.95,1.,v));
				c+=vec3(.37,.21,.061)*exp(-6.*(v-.27)*(v-.27))*(.25+.75*pleat);
				float bud=(1.-smoothstep(.08,.46,paint.z))*smoothstep(.20,.75,v);
				c=mix(c,mix(vec3(.28,.35,.15),vec3(.77,.51,.59),pleat),.51*bud);
			}else if(k<4.5)c=mix(vec3(.09,.14,.044),vec3(.26,.38,.11),lit);
			else if(k<5.5)c=mix(vec3(.63,.62,.32),vec3(1.50,.77,.10),botany.x)*(.61+.46*lit);
			else if(k<6.5){
				float side=abs(u),central=vein(side,.025);
				float ribs=abs(fract(7.*v-2.25*side+.52*side*side+.5)-.5);
				c=mix(vec3(.014,.076,.071),vec3(.054,.27,.154),lit*(.66+.34*side));
				c+=vec3(.09,.16,.062)*(central+.42*vein(ribs,.043)*(1.-side))*fine;
				float velvet=.5+.5*sin(41.*v+19.*side+4.*sin(13.*v));
				c*=.89+.13*velvet*fine;
				c+=vec3(.054,.12,.14)*pow(edge,3.);
				c=mix(c,vec3(.13,.22,.093),.74*(1.-smoothstep(.0,.031,v)));
			}else if(k<7.5){
				float bands=.5+.5*cos(40.*v+.64*sin(tau*u)+id);
				float abdomen=1.-smoothstep(.47,.66,v);
				c=mix(vec3(.12,.074,.054),vec3(.54,.40,.25),.24*lit+bands*.57*abdomen);
				float collar=exp(-220.*(v-.64)*(v-.64));
				c+=vec3(.42,.36,.23)*collar*pow(abs(cos(tau*u)),3.);
				float fleck=exp(-5.*pow((abs(cos(tau*u))-.86)/.17,2.))*pow(bands,4.);
				c+=vec3(.44,.44,.37)*abdomen*fleck;
				float pupil=length(vec2((v-.87)/.085,(abs(cos(tau*u))-.91)/.20));
				c=mix(c,vec3(.025,.037,.035),1.-smoothstep(.58,1.,pupil));
				c+=vec3(.37,.47,.44)*exp(-28.*pupil*pupil);
				c+=vec3(.18,.12,.061)*exp(-205.*(v-.66)*(v-.66))*(.5+.5*cos(39.*tau*u));
			}else if(k<9.5){
				float hind=step(8.5,k),line=abs(sin(13.*v+3.7*u+2.2*u*u));
				float marbling=.48+.19*sin(21.*v-7.*u+.7*sin(17.*u))+.13*cos(33.*v+11.*u)+.12*cos(9.*v);
				c=mix(vec3(.10,.070,.065),vec3(.71,.58,.39),marbling);
				c=mix(c,vec3(.83,.31,.37),hind*.86);
				c=mix(c,vec3(.91,.80,.58),.48*vein(line,.18));
				float flash=vein(v-.67+.27*u+.10*sin(3.141593*u),.059);
				c=mix(c,vec3(1.21,1.02,.71),.89*flash*(1.-hind));
				c=mix(c,vec3(.095,.060,.074),hind*smoothstep(.66,.80,v));
				c*=1.-.28*vein(abs(fract(7.*v-1.4*u+.5)-.5),.052);
				c*=.81+.19*cos(37.*v+4.*u)*fine;
				c*=.77+.23*lit;
			}else c=vec3(.48,.36,.21)*(.56+.45*lit);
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
	function flowerMesh(grid, indices) {
		grid(0, 0, 1, 1);
		grid(1, 13, 32, 40);
		grid(0, 13, 32, 40);
		for (var rail = 0; rail < 4; rail++) grid(rail, 1, 10, 151);
		for (var id = 0; id < 32; id++) {
			grid(id, 2, 7, 7);
			grid(id, 3, 45, 12);
			grid(id, 14, 3, 22);
			for (var i = 0; i < 5; i++) grid(id * 5 + i, 4, 3, 5);
			for (var i = 0; i < 6; i++) grid(id * 6 + i, 5, 5, 8);
			for (var i = 0; i < 3; i++) grid(id * 3 + i, 6, 7, 12);
			if (id % 3 !== 1) continue;
			grid(id, 7, 10, 12);
			for (var wing = 0; wing < 2; wing++) {
				grid(id * 2 + wing, 8, 10, 7);
				grid(id * 2 + wing, 9, 9, 6);
				grid(id * 2 + wing, 10, 4, 6);
			}
			grid(id, 11, 4, 8);
		}
		var opaque = indices();
		for (var spark = 0; spark < 92; spark++) grid(spark, 12, 1, 1);
		return opaque;
	}
	SSO.livingPassages = {
		swell: {
			material: "swell-detail.png",
			style: [surfPath, surfVertex, surfFragment, [0.27, 0.46, 0.46], 1.12],
			mesh: surfMesh
		},
		moonbloom: {
			material: "moonbloom-canopy.png",
			style: [gardenPath, gardenVertex, gardenFragment, [0.035, 0.069, 0.097], 1.14],
			mesh: flowerMesh
		}
	};
})();
