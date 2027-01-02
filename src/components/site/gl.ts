/**
 * A very small picture machine: flat pictures on one canvas, some of them turned in space. The whole scene is a single
 * layer for the browser, whatever is in it, so a phone never has to hold more than one screen's worth of pixels.
 * Every picture has two states, raw and finished; whatever lies left of the playhead shows the first.
 */
/** Learned while running: a device that cannot keep up with video gets the stills, and everything else stays smooth. */
export const limits = { weak: false, /** No light in the air and a plain mirror for a floor. */ dim: false, /** The device itself holds the page to 30 frames a second. */ capped: false, /** Whether that has been looked into. */ known: false, /** How much of full sharpness this device can carry: what one scene found out holds for the next. */ scale: 1 };
/** The look of the finished room. Colours are added to shadows and highlights, 0-1; G switches it off and on to compare. */
export const GRADE = {
  shadows: [-0.012, 0.012, 0.017], lights: [0.05, 0.016, -0.045],
  contrast: 0.32, vignette: 0.3, grain: 0.035,
};
/** Light in the air, all of it additive and thin. */
export const AIR = { beam: 0.5, mist: 0.7, drift: 0.05, pool: 0.46, halo: 0.5, ring: 0.9, dust: 0.85, /** Colour a playing video throws on the room. */ spill: 0.95 };
/** The wet floor: how far a reflection reaches, how much of it is puddle, how strong it is where the floor is only damp, and the ripples in pixels. */
export const WET = { reach: 1.8, puddles: 0.5, damp: 0.42, blur: 0.075, ripple: 5 };
export const look = { on: true };
export type Tex = { t: WebGLTexture; w: number; h: number };
export type Box = [x: number, y: number, w: number, h: number];
export type Quad = {
  /** Centre in CSS pixels from the top left of the canvas, and size. */
  x: number; y: number; w: number; h: number;
  /** Depth and turn, seen from `lens` pixels away around `eye`. */
  z?: number; ry?: number; lens?: number; eye?: [number, number];
  raw: Tex; fin: Tex; /** Part of each texture to show, as fractions. */ rawBox?: Box; finBox?: Box;
  /** The playhead, in CSS pixels. */
  cut: number;
  shade?: number; alpha?: number; radius?: number; edge?: number; /** Reflection: how strongly it starts. */ mirror?: number;
  /** A plain reflection, for screens far from the middle: a third of the work. */ plain?: boolean; /** How much of GRADE the finished side gets. Never used on a video: an edit is shown in its own colours. */ grade?: number;
};
export type Light = {
  kind: "beam" | "pool" | "halo" | "ring" | "streak" | "tube";
  /** Beam: where it leaves the lamp, and its size. The others: centre and size. Halo: size of the screen it surrounds. Ring: a circle of light tube seen from the side. Tube: length and thickness. */
  x: number; y: number; w: number; h: number;
  turn?: number; color: [number, number, number]; power: number; /** Only to the right of the playhead. */ cut?: number;
};

/** A picture that lights the room: its texture and the part to use, where it stands, and how far its light reaches in its own widths. */
export type Spill = { tex: Tex; box: Box; x: number; y: number; w: number; h: number; power: number; grow?: number };

const VERT = `#version 300 es
in vec2 p;out vec2 uv;uniform vec4 at;uniform vec4 view;uniform vec2 turn;uniform vec2 res;
void main(){uv=p;vec2 q=(p-.5)*at.zw;float w=1.;vec2 s;
 if(view.x>0.){float X=at.x-view.z+q.x*turn.x,Z=view.y-q.x*turn.y;w=(view.x-Z)/view.x;s=vec2(view.z*w+X,view.w*w+at.y-view.w+q.y);}
 else s=at.xy+q;
 gl_Position=vec4(s.x*2./res.x-w,w-s.y*2./res.y,0.,w);}`;
const FRAG = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D A,B;uniform vec4 ra,rb;uniform vec2 size;uniform float cut;uniform vec4 look;uniform vec2 rim;uniform vec4 g;uniform vec2 floor_;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
vec4 at_(vec2 v){v=clamp(v,0.,1.);return gl_FragCoord.x<cut?texture(A,ra.xy+v*ra.zw):texture(B,rb.xy+v*rb.zw);}
void main(){vec2 v=look.z>0.?vec2(uv.x,1.-uv.y):uv;vec4 c;float wet=1.;
 if(look.z>0.&&uv.y*REACH>1.)discard;
 if(look.z>0.&&floor_.x<0.)c=at_(v)*.7;
 else if(look.z>0.){
  // A wet floor: puddles mirror sharply, the damp between them only smears the light downwards.
  vec2 f=gl_FragCoord.xy/floor_.y;f.y*=3.2;float pud=smoothstep(PUDDLES-.1,PUDDLES+.12,n(f/105.)*.7+n(f/38.)*.3);
  float t=floor_.x;vec2 q=vec2(n(vec2(f.x/26.,f.y/20.-t*1.1)),n(vec2(f.x/30.+9.,f.y/16.+t*.9)))-.5;
  v+=q*RIPPLE*(.25+uv.y*2.2)/size*vec2(1.,1.6);v.y=1.-(1.-v.y)*.86;
  float b=(1.-pud)*BLUR*(.35+uv.y*1.6);
  c=at_(v)*.28+(at_(v+vec2(b*.22,-b))+at_(v+vec2(-b*.22,b)))*.22+(at_(v+vec2(-b*.3,-b*2.))+at_(v+vec2(b*.3,b*2.)))*.14;
  wet=mix(DAMP,1.,pud)*(.86+.28*h(floor(gl_FragCoord.xy/floor_.y/1.4)));
 }else c=at_(v);
 if(g.x>0.&&gl_FragCoord.x>=cut){vec2 e=gl_FragCoord.xy/g.zw-.5;float r=dot(e,e)*2.;
  vec3 q=c.rgb/max(c.a,.001);float l=dot(q,vec3(.21,.72,.07));
  q+=SHADOWS*(1.-smoothstep(0.,.45,l))+LIGHTS*smoothstep(.35,1.,l);q=clamp(q,0.,1.);q=mix(q,q*q*(3.-2.*q),CONTRAST);q*=1.-VIGNETTE*smoothstep(.15,1.,r);
  q+=(fract(sin(dot(floor(gl_FragCoord.xy/1.5)+g.y,vec2(12.9898,78.233)))*43758.5453)-.5)*GRAIN;c.rgb=mix(c.rgb,clamp(q,0.,1.)*c.a,g.x);}
 float m=1.,s=-9.;if(rim.x>0.){vec2 d=abs((uv-.5)*size)-size*.5+rim.x;s=length(max(d,0.))+min(max(d.x,d.y),0.)-rim.x;m=clamp(.5-s/max(fwidth(s),.001),0.,1.);}
 c.rgb*=look.x;c.rgb+=rim.y*smoothstep(-1.6,-.4,s)*c.a;
 if(look.z>0.)c*=look.z*wet*pow(max(0.,1.-uv.y*REACH),1.7);
 o=c*m*look.y;}`;

const vec = (a: number[]) => `vec3(${a.map((x) => x.toFixed(4)).join()})`, num = (x: number) => x.toFixed(4);
const LOOK = FRAG.replace("SHADOWS", vec(GRADE.shadows)).replace("LIGHTS", vec(GRADE.lights)).replace("CONTRAST", num(GRADE.contrast)).replace("VIGNETTE", num(GRADE.vignette)).replace("GRAIN", num(GRADE.grain))
  .replaceAll("PUDDLES", num(1 - WET.puddles)).replace("DAMP", num(WET.damp)).replace("BLUR", num(WET.blur)).replace("RIPPLE", num(WET.ripple)).replaceAll("REACH", num(WET.reach));

/* Light in the air: soft at every edge, brightest at the lamp, with slow mist moving through it. */
const AIRV = `#version 300 es
in vec2 p;out vec2 uv;uniform vec4 at;uniform vec2 res;uniform vec4 b;
void main(){uv=p;vec2 q=(p-vec2(.5,b.w))*at.zw;q=vec2(q.x*b.x-q.y*b.y,q.x*b.y+q.y*b.x)+at.xy;gl_Position=vec4(q.x*2./res.x-1.,1.-q.y*2./res.y,0.,1.);}`;
const AIRF = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform vec3 color;uniform vec4 k;uniform vec4 at;uniform vec2 inner;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){if(gl_FragCoord.x<k.y)discard;float a;vec3 c=color;
 if(k.x<.5){float w=mix(.035,.5,uv.y),d=(uv.x-.5)/w,e=max(0.,1.-d*d);if(e<=0.)discard;vec2 q=uv*at.zw/130.;float m=n(q-vec2(k.z*.35,k.z*1.3))*.62+n(q*2.3+vec2(k.z*.6,-k.z*.9))*.38;
  a=e*e*e*pow(1.-uv.y,1.35)*smoothstep(0.,.02,uv.y)*mix(1.,m*1.7,MIST)*(1.+1.2*exp(-uv.y*7.));}
 else if(k.x<1.5){vec2 d=(uv-.5)*2.;a=max(0.,1.-dot(d,d));a*=a*(.9+.2*h(floor(gl_FragCoord.xy/1.6)));}
 else if(k.x<2.5){vec2 d=max(abs((uv-.5)*at.zw)-inner*.5,0.);float r=length(d)/((at.z-inner.x)*.5);a=max(0.,1.-r);a=a*a*a;}
 else if(k.x<3.5){vec2 q=(uv-.5)*at.zw,e=inner*.5,u=q/e;float l=length(u),d=abs(l*(l-1.)/max(length(u/e),1e-5));if(d>REACH)discard;
  // a light tube bent into a circle: thicker where it is near, with a brighter stretch running round it
  float run=.42+.58*pow(.5+.5*cos(atan(u.y,u.x)-k.z*9.),5.),near=mix(.5,1.25,clamp(u.y*.5+.5,0.,1.)),fade=1.-d/REACH;
  float core=smoothstep(2.1*near,.5*near,d);a=(core+exp(-d/(5.*near))*.5+exp(-d/(26.*near))*.2*fade)*run;c=mix(color,vec3(1.),core*.72);}
 else if(k.x<4.5){vec2 q=abs(uv-.5)*2.;a=pow(1.-q.x,2.6)*(exp(-q.y*26.)+exp(-q.y*7.)*.22)*(1.-q.y);c=mix(color,vec3(1.),exp(-q.y*40.)*.6);}
 else{vec2 q=abs(uv-.5)*2.;float y=q.y*at.w*.5;a=(smoothstep(1.7,.4,y)+exp(-y/3.5)*.55+exp(-y/11.)*.2*(1.-q.y))*smoothstep(1.,.985,q.x);c=mix(color,vec3(1.),smoothstep(1.6,.2,y)*.7);}
 a+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255./max(k.w,.02)*step(.002,a);
 o=vec4(c*max(a,0.)*k.w,0.);}`.replace("MIST", num(AIR.mist)).replaceAll("REACH", "90.");

/* Dust in the light: points at every depth, slow, a few of them close enough to go out of focus. */
const DUSTV = `#version 300 es
uniform vec2 res;uniform vec4 spot;uniform vec4 k;out vec4 c;out float soft;
float h(float n){return fract(sin(n*127.1)*43758.5453);}
void main(){float i=float(gl_VertexID)+1.,z=h(i*1.7),near=z*z*z;
 vec2 p=vec2(h(i),fract(h(i*2.3)-k.x*(.012+.03*near)-k.y*(.12+.9*near)));p.x=fract(p.x+sin(k.x*.17+i)*.02+k.x*.004*(h(i*5.1)-.5));
 vec2 s=(p*1.12-.06)*res,d=(s-spot.xy)/spot.zw;float lit=exp(-dot(d,d)*1.6),tw=.55+.45*sin(k.x*(.6+h(i*3.1)*1.8)+i*7.);
 soft=smoothstep(.55,1.,near);gl_PointSize=mix(1.5,3.2,z)*k.z+soft*13.*k.z;
 c=vec4(mix(vec3(1.,.84,.6),vec3(.45,1.,.74),step(.5,h(i*9.7))),lit*tw*mix(1.,.16,soft)*k.w);gl_Position=vec4(s.x*2./res.x-1.,1.-s.y*2./res.y,0.,1.);}`;
/* Soft light is drawn small, once, and poured over the scene. */
const POURF = `#version 300 es
precision mediump float;in vec2 uv;out vec4 o;uniform sampler2D A;void main(){o=vec4(texture(A,uv).rgb,0.);}`;
/* A waveform scope, as on a grading desk: every point is a pixel of the picture, placed by how bright it is. Red, green and blue side by side. */
const SCOPEV = `#version 300 es
precision highp float;uniform sampler2D A;uniform vec4 ra,at;uniform vec2 res;uniform vec3 k;out vec3 c;
void main(){int n=int(k.x),i=gl_VertexID%(n*n),ch=gl_VertexID/(n*n);vec2 p=(vec2(i%n,i/n)+.5)/k.x;vec3 t=texture(A,ra.xy+p*ra.zw).rgb;float v=ch==0?t.r:ch==1?t.g:t.b;
 vec2 s=at.xy+vec2((p.x+float(ch)-1.5)*.315,.5-v)*at.zw;c=(ch==0?vec3(1.,.22,.2):ch==1?vec3(.2,1.,.45):vec3(.25,.45,1.))*k.y;gl_PointSize=k.z;gl_Position=vec4(s.x*2./res.x-1.,1.-s.y*2./res.y,0.,1.);}`;
const SCOPEF = `#version 300 es
precision mediump float;in vec3 c;out vec4 o;void main(){o=vec4(c,0.);}`;
/* A picture of the set photographed once for each source of light; here the lights are mixed again. Every letter of the sign has its own level. */
const SETV = `#version 300 es
in vec2 p;out vec2 uv;uniform vec2 res;uniform vec4 at,crop;
void main(){uv=p;vec2 s=at.xy+(crop.xy+p*crop.zw-.5)*at.zw;uv=crop.xy+p*crop.zw;gl_Position=vec4(s.x*2./res.x-1.,1.-s.y*2./res.y,0.,1.);}`;
const SETF = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D A,B,C,T;uniform vec4 crop,k,m;uniform vec4 spot[12],r;uniform float lv[12],av,cut,odd;
void main(){vec2 q=(uv-crop.xy)/crop.zw;vec4 a=texture(A,q);float w=texture(B,q).r;vec3 sc=texture(C,q).rgb;float s=r.w>.5?max(sc.r,max(sc.g,sc.b)):sc.r;
 // left of the playhead the same room as it came out of the camera: flat, grey, half lit
 bool raw=gl_FragCoord.x<cut;float ks=raw?r.x:k.x,kw=raw?r.y:k.y;if(raw){float y=dot(a.rgb,vec3(.3,.59,.11));a.rgb=mix(vec3(y),a.rgb,.2)*.8+.022*a.a;}
 // k: studio, wall, opacity, whether this layer is the letters; m: top of the floor, row stretch, hint of tint
 // which letter lights this point: only worth asking where the sign's light falls, and below the screens
 float L=av,gr=0.;if(r.w>.5){float x=clamp(uv.x*12.-.5,0.,11.);int i=int(x);L=mix(lv[i],lv[min(i+1,11)],fract(x));}
 else if(odd>.01&&s>.02&&uv.y>m.x-.02){float sum=1e-6,sl=0.,g=0.;for(int i=0;i<12;i++){vec2 d=(uv-spot[i].xy)/vec2(spot[i].z*.62,spot[i].w*m.y);float e=exp(-min(dot(d,d),60.));sum+=e;sl+=e*lv[i];if(i==int(m.z))g=e;}
 L=sl/sum;gr=smoothstep(.3,.7,g/sum);}
 vec3 on=mix(vec3(1.,.985,.955),vec3(.12,1.,.45),gr)*mix(1.,1.25,gr);
 vec3 t=texture(T,vec2(.5+(uv.x-.5)*.8,.45)).rgb*m.w+vec3(.1);
 // through the panes of the wall the films show; the plate only adds the light in the air there
 float pane=k.w>.5?0.:smoothstep(.5,.6,w)*step(uv.y,m.x);
 float wf=k.w>.5?w:pow(w,1.7)*1.25,sf=k.w>.5?min(1.,s*1.14):pow(s,1.3);
 if(raw)t=vec3(dot(t,vec3(.33)))*.8;if(r.w>.5)on=vec3(1.06);
 vec3 c=a.rgb*ks*mix(1.,.42,pane);c=1.-(1.-c)*(1.-clamp(t*wf*kw*(1.-pane),0.,1.));c=1.-(1.-clamp(c,0.,1.))*(1.-clamp(on*(r.w>.5?sc:vec3(sf))*L*(raw?r.z:1.),0.,1.));
 c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/200.*step(.004,c.g);
 o=vec4(c*k.z,(k.w>.5?a.a:1.-pane)*k.z);}`;
/* A film can, photographed by blender/can.py once for each of three lights and in three finishes, and once more wrapped in white
   paper: that says how light falls on a label wherever it is stuck, so a flat label can be bent round the can and turned with it. */
const CANV = `#version 300 es
in vec2 p;out vec2 uv;uniform vec2 res;uniform vec4 at;
void main(){uv=p;vec2 s=at.xy+(p-.5)*at.zw;gl_Position=vec4(s.x*2./res.x-1.,1.-s.y*2./res.y,0.,1.);}`;
const CANF = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D A,L;uniform vec4 geo,k;uniform vec3 lab,lv;uniform vec3 look;
const vec3 WARM=vec3(1.,.86,.68),GREEN=vec3(.42,1.,.64),SKY=vec3(.9,.98,1.);const float PI=3.14159265,R=1.01,Z0=.155,Z1=.425;
vec2 at_(vec2 p,float c,float r){return (vec2(c,r)+clamp(p,.004,.996))/vec2(3.,4.);}
vec3 scr(vec3 a,vec3 b){return 1.-(1.-a)*(1.-clamp(b,0.,1.));}
void main(){vec2 p=vec2(uv.x,look.z+uv.y*(1.-look.z));float seen=look.x;if(k.w>0.){p.y=1.-p.y;seen*=k.w*pow(max(0.,1.-uv.y*1.25),1.5);}
 vec4 l=texture(A,at_(p,0.,k.x));float x=clamp((p.x-.5)*geo.x,-R+.001,R-.001),y=sqrt(R*R-x*x),s=(.5-p.y)*geo.y,z=.25+(s+y*geo.z)/geo.w,f=mod(asin(x/R)-k.y+PI,2.*PI)-PI;
 // where on the can this point is: across gives the angle, and with the angle the height; so where on the flat label
 vec2 q=vec2(f/lab.z+.5,(Z1-z)/(Z1-Z0)),e=step(vec2(0.),q)*step(q,vec2(1.)),v=vec2(clamp(q.x,0.,1.),lab.x+clamp(q.y,.01,.99)*lab.y);
 float in_=e.x*e.y;vec4 b=texture(L,v)*in_;float sh=texture(L,v+vec2(-.004,-.035*lab.y),3.).a*in_;vec3 c=vec3(0.);
 if(b.a<.995){c=scr(l.rgb*WARM*lv.x,texture(A,at_(p,1.,k.x)).rgb*GREEN*lv.y);c=scr(c,texture(A,at_(p,2.,k.x)).rgb*SKY*lv.z);c*=(1.-k.z*smoothstep(-.005,.02,s+y*geo.z-.25*geo.w))*(1.-.5*sh)*(1.-b.a);}
 if(b.a>.004){vec3 w=mix(WARM,vec3(1.),.45)*textureLod(A,at_(p,0.,3.),0.).r*lv.x+mix(GREEN,vec3(1.),.5)*textureLod(A,at_(p,1.,3.),0.).r*lv.y+SKY*textureLod(A,at_(p,2.,3.),0.).r*lv.z;c+=b.rgb*(1.-exp(-w*1.25))*1.12;}
 o=vec4(min(c,vec3(1.))*look.y,l.a)*seen;}`;
const DUSTF = `#version 300 es
precision mediump float;in vec4 c;in float soft;out vec4 o;uniform float cut;
void main(){if(gl_FragCoord.x<cut)discard;float r=length(gl_PointCoord-.5)*2.;float a=mix(exp(-r*r*4.5),smoothstep(1.,.82,r)*(.55+.45*r),soft);o=vec4(c.rgb*c.a*a,0.);}`;
/* What a screen throws on the room: its picture shrunk to a few points, a little of every frame, then spread around it. */
const VERTSIP = `#version 300 es
in vec2 p;out vec2 uv;void main(){uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
const SIPF = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D A;uniform vec4 ra;uniform float n;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec3 s=vec3(0.);for(int i=0;i<6;i++){vec2 j=vec2(h(gl_FragCoord.xy+float(i)*3.1+n),h(gl_FragCoord.yx+float(i)*5.7-n));s+=texture(A,ra.xy+clamp(uv+(j-.5)*.3,0.,1.)*ra.zw).rgb;}
 s/=6.;float l=dot(s,vec3(.21,.72,.07));s=max(mix(vec3(l),s,1.7),0.);o=vec4(s,.09);}`;
const SPILLF = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D A;uniform vec4 at;uniform vec2 inner;uniform vec2 k;
void main(){if(gl_FragCoord.x<k.y)discard;vec2 q=(uv-.5)*at.zw,d=max(abs(q)-inner*.5,0.);float r=length(d/(at.zw-inner))*2.,a=max(0.,1.-r);a*=a*a;if(a<=0.)discard;
 vec2 t=clamp(q/inner+.5,.06,.94);vec3 c=(texture(A,t).rgb*2.+texture(A,t+vec2(.12,0.)).rgb+texture(A,t-vec2(.12,0.)).rgb+texture(A,t+vec2(0.,.12)).rgb+texture(A,t-vec2(0.,.12)).rgb)/6.;
 o=vec4(c*a*k.x+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.,0.);}`;

if (typeof addEventListener === "function") addEventListener("keydown", (e) => {
  if (e.code === "KeyG" && !e.ctrlKey && !e.metaKey && !e.altKey && !(e.target as Element).closest?.("input:not([type=range]),textarea")) { look.on = !look.on; dispatchEvent(new Event("look")); }
});

/** How far lamp `i` has come on: they strike one after the other, with a flicker before they hold. `k` runs from 0 to 1. */
export const strike = (k: number, i: number, of = 4) => {
  const t = (k * (of + 2) - i) / 2;
  return t <= 0 ? 0 : t >= 1 ? 1 : t < 0.14 ? 0.9 : t < 0.26 ? 0.08 : t < 0.36 ? 0.7 : t < 0.46 ? 0.2 : 0.55 + 0.45 * ((t - 0.46) / 0.54);
};

/** `soft`: a scene of nothing but light, which needs few pixels. */
export function makeStage(canvas: HTMLCanvasElement, lost: () => void, soft = false) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
  if (!gl) return null;
  const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const later = gl.getExtension("KHR_parallel_shader_compile");
  /** Hand a program to the driver, which compiles it beside the page; `built` asks for it once it is there. */
  const start = (v: string, f: string) => {
    const x = gl.createProgram()!;
    gl.attachShader(x, sh(gl.VERTEX_SHADER, v));
    gl.attachShader(x, sh(gl.FRAGMENT_SHADER, f));
    gl.bindAttribLocation(x, 0, "p");
    gl.linkProgram(x);
    return x;
  };
  /** The program, null if it failed, undefined while it is still being compiled. */
  const built = (x: WebGLProgram) => (later && !gl.getProgramParameter(x, later.COMPLETION_STATUS_KHR) ? undefined : gl.getProgramParameter(x, gl.LINK_STATUS) ? x : null);
  const first = start(VERT, LOOK), job = { air: start(AIRV, AIRF), dust: start(DUSTV, DUSTF), sip: start(VERTSIP, SIPF), out: start(AIRV, SPILLF), pour: start(VERTSIP, POURF) };
  let can_: { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> } | null | undefined;
  let set_: { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> } | null | undefined;
  let scope: { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null>; none: WebGLVertexArrayObject } | null | undefined;
  const pr = gl.getProgramParameter(first, gl.LINK_STATUS) ? first : null;
  if (!pr) return null;
  gl.useProgram(pr);
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(["at", "view", "turn", "res", "A", "B", "ra", "rb", "size", "cut", "look", "rim", "g", "floor_"].map((k) => [k, gl.getUniformLocation(pr, k)]));
  gl.uniform1i(u.A, 0);
  gl.uniform1i(u.B, 1);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  // The light has its own small program, made the first time a scene asks for it.
  let air: WebGLProgram | null | undefined, au: Record<string, WebGLUniformLocation | null> = {}, now_ = 0;
  const names = (x: WebGLProgram, all: string[]) => Object.fromEntries(all.map((k) => [k, gl.getUniformLocation(x, k)]));
  // Made the first time they are asked for, like the light.
  let dust: { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null>; none: WebGLVertexArrayObject; } | null | undefined;
  let spill: { sip: WebGLProgram; su: Record<string, WebGLUniformLocation | null>; out: WebGLProgram; ou: Record<string, WebGLUniformLocation | null>; tex: WebGLTexture; fbo: WebGLFramebuffer } | null | undefined;
  let dead = false, W = 1, H = 1, pace = 16, slow = 0, uneven = 9;
  // Sharp to start with; a device that cannot keep up gets fewer pixels rather than fewer frames.
  const best = Math.min(devicePixelRatio || 1, innerWidth < 861 ? 2.5 : 2);
  let full = soft ? 1 : best;
  /** As far down as it goes: still clean on a phone, a little soft on a screen that has only one pixel to a point. */
  const least = () => (full > 1.5 ? 1.15 : full * 0.75);
  let ratio = Math.max(least(), full * limits.scale), held = 0, asked = 0;
  const gone = (e: Event) => { e.preventDefault(); dead = true; lost(); };
  canvas.addEventListener("webglcontextlost", gone);
  /** Without numbers it measures its canvas; a canvas that is not on the page has to be told, and told how sharp its next scene is. */
  const size = (w0?: number, h0?: number, sharp?: "light" | "picture") => {
    if (sharp) { full = sharp === "light" ? 1 : Math.min(best, 2); ratio = Math.max(least(), full * limits.scale); }
    W = w0 ?? (canvas.clientWidth || W);
    H = h0 ?? (canvas.clientHeight || H);
    const k = Math.min(ratio, 2600 / Math.max(W, H)), w = Math.round(W * k), h = Math.round(H * k);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
  };
  const FULL: Box = [0, 0, 1, 1];
  const target = (w: number, h: number) => {
    const tex = gl.createTexture()!, fbo = gl.createFramebuffer()!;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { tex, fbo };
  };
  let low: { p: WebGLProgram; a: WebGLUniformLocation | null; tex: WebGLTexture; fbo: WebGLFramebuffer; w: number; h: number } | null = null, poured = false;
  /** Draws lights on a target `wide` pixels across. */
  const shine = (all: Light[], wide: number) => {
    if (air === undefined) {
      air = built(job.air);
      if (air) au = names(air, ["at", "res", "b", "color", "k", "inner"]);
    }
    if (!air) return;
    gl.useProgram(air);
    gl.uniform2f(au.res, W, H);
    for (const l of all) {
      if (l.power <= 0.004) continue;
      const kind = ["beam", "pool", "halo", "ring", "streak", "tube"].indexOf(l.kind), t = l.turn ?? 0, reach = kind === 2 ? Math.min(l.w, l.h) * 0.62 : kind === 3 ? 180 : 0;
      gl.uniform4f(au.at, l.x, l.y, l.w + reach, l.h + reach);
      gl.uniform2f(au.inner, l.w, l.h);
      gl.uniform4f(au.b, Math.cos(t), Math.sin(t), 0, kind ? 0.5 : 0);
      gl.uniform3f(au.color, ...l.color);
      gl.uniform4f(au.k, kind, ((l.cut ?? -9) / W) * wide, (now_ / 1000) * AIR.drift * 4 % 1000, l.power);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.useProgram(pr);
  };
  /** The colours of a playing picture, thrown on the dark around it. The first of a frame gathers them. */
  const throw_ = (all: Spill[], back: WebGLFramebuffer, w: number, h: number) => {
    if (spill === undefined) {
      const sip = built(job.sip), out = built(job.out);
      if (sip && out) spill = { sip, su: names(sip, ["A", "ra", "n"]), out, ou: names(out, ["A", "at", "res", "b", "inner", "k"]), ...target(12, 20) };
      else if (sip === null || out === null) spill = null;
    }
    if (!spill || !all[0]?.tex.w) return;
    gl.activeTexture(gl.TEXTURE0);
    gl.useProgram(spill.sip);
    gl.bindFramebuffer(gl.FRAMEBUFFER, spill.fbo);
    gl.viewport(0, 0, 12, 20);
    gl.bindTexture(gl.TEXTURE_2D, all[0].tex.t);
    gl.uniform1i(spill.su.A, 0);
    gl.uniform4f(spill.su.ra, ...all[0].box);
    gl.uniform1f(spill.su.n, (now_ / 16) % 91);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); // a little of each frame, so it swells and fades and never flickers
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindFramebuffer(gl.FRAMEBUFFER, back);
    gl.viewport(0, 0, w, h);
    gl.useProgram(spill.out);
    gl.bindTexture(gl.TEXTURE_2D, spill.tex);
    gl.uniform1i(spill.ou.A, 0);
    gl.uniform2f(spill.ou.res, W, H);
    gl.uniform4f(spill.ou.b, 1, 0, 0, 0.5);
    for (const q of all) {
      if (q.power <= 0.01) continue;
      const reach = q.w * (q.grow ?? 1) * 2;
      gl.uniform4f(spill.ou.at, q.x, q.y, q.w + reach, q.h + reach);
      gl.uniform2f(spill.ou.inner, q.w, q.h);
      gl.uniform2f(spill.ou.k, q.power, -9);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.useProgram(pr);
  };
  return {
    size,
    get alive() { return !dead; },
    /** Nothing is being drawn right now: see `begin`. */
    get asking() { return held > 0; },
    tex(): Tex { const t = gl.createTexture()!; return { t, w: 0, h: 0 }; },
    /** Put a picture (with smaller copies for when it is far away) or the current frame of a video into a texture. */
    fill(x: Tex, src: ImageBitmap | HTMLImageElement | HTMLVideoElement | HTMLCanvasElement, w: number, h: number) {
      if (dead) return;
      const film = src instanceof HTMLVideoElement;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, x.t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !film); // video has nothing to multiply, and skipping it keeps the copy on the graphics chip
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, film ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR);
      if (!film) gl.generateMipmap(gl.TEXTURE_2D);
      x.w = w;
      x.h = h;
    },
    /** `ms` is how long the device took between two frames, whether or not this scene had anything new to draw in them. */
    begin(now: number, ms: number, soft?: { lights: Light[]; spill?: Spill[] }) {
      now_ = now;
      // A question put to the device: for a few frames nothing is drawn and the last picture stays up. If the frames still come at 30 a
      // second it is saving power and nothing we draw less of would help; if they come quicker, the drawing was too much for it.
      if (held > 0) {
        if (held < 8) asked += ms;
        if (--held) return;
        limits.known = true;
        limits.capped = asked / 7 > 28;
        slow = 0;
        if (!limits.capped) limits.dim = true;
      }
      // Only slowness that lasts counts: a stumble while the page loads takes nothing away. Counted by time, so a slow device is helped just as soon.
      if (ms > 4 && ms < 400) {
        const k = Math.min(5, ms / 16), late = ms > (limits.capped ? 37 : 23);
        pace += (Math.min(ms, 120) - pace) * Math.min(0.5, 0.05 * k);
        uneven += (Math.min(20, Math.abs(ms - pace)) - uneven) * 0.05;
        slow = Math.max(0, slow + (late ? k : -k * 0.8));
      }
      if (slow > 45) {
        if (!limits.known && pace > 31 && pace < 36 && uneven < 2.5) { held = 9; asked = 0; return; }
        // The light goes first, then some of the sharpness, and in the end the moving pictures.
        if (!limits.dim) { limits.dim = true; slow = 0; }
        else if (ratio > least()) { limits.scale *= 0.8; size(); slow = 0; }
        else if (slow > 200 && pace > 36) limits.weak = true;
      }
      const sharp = Math.max(least(), full * limits.scale);
      if (sharp !== ratio) { ratio = sharp; size(); }
      // Soft light first, on its own small canvas, so the big one is drawn in a single go.
      poured = false;
      if (soft && look.on && !limits.dim && !dead) {
        const w = Math.round(W * 0.5), h = Math.round(H * 0.5);
        if (!low || low.w !== w || low.h !== h) {
          const p = built(job.pour);
          if (low) { gl.deleteTexture(low.tex); gl.deleteFramebuffer(low.fbo); low = null; }
          if (p) low = { p, a: gl.getUniformLocation(p, "A"), ...target(w, h), w, h };
        }
        if (low) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, low.fbo);
          gl.viewport(0, 0, w, h);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          if (soft.spill?.length) throw_(soft.spill, low.fbo, w, h);
          shine(soft.lights, w);
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          gl.viewport(0, 0, canvas.width, canvas.height);
          poured = true;
        }
      }
      gl.useProgram(pr);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(u.res, W, H);
      
    },
    draw(q: Quad) {
      if (held || !q.raw.w || !q.fin.w) return;
      const [ex, ey] = q.eye ?? [0, 0], a = q.ry ?? 0;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, q.raw.t);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, q.fin.t);
      gl.uniform4f(u.at, q.x, q.y, q.w, q.h);
      gl.uniform4f(u.view, q.lens ?? 0, q.z ?? 0, ex, ey);
      gl.uniform2f(u.turn, Math.cos(a), Math.sin(a));
      gl.uniform4f(u.ra, ...(q.rawBox ?? FULL));
      gl.uniform4f(u.rb, ...(q.finBox ?? FULL));
      gl.uniform2f(u.size, q.w, q.h);
      gl.uniform1f(u.cut, (q.cut / W) * canvas.width);
      gl.uniform4f(u.look, q.shade ?? 1, q.alpha ?? 1, q.mirror ?? 0, 0);
      if (q.mirror) gl.uniform2f(u.floor_, limits.dim || q.plain ? -1 : (now_ / 1000) % 600, canvas.width / W);
      gl.uniform2f(u.rim, q.radius ?? 0, q.edge ?? 0);
      gl.uniform4f(u.g, look.on && !limits.dim ? (q.grade ?? 0) : 0, Math.floor(now_ / 42) % 97, canvas.width, canvas.height);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    /** Adds light to what has been drawn so far. */
    light(all: Light[]) { if (!dead && !held && look.on && !limits.dim) shine(all, canvas.width); },
    /** Pours the soft light handed to `begin` over what has been drawn so far, right of `cut`. */
    pour(cut = 0) {
      if (!low || !poured || held) return;
      gl.useProgram(low.p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, low.tex);
      gl.uniform1i(low.a, 0);
      const x = Math.max(0, Math.round((cut / W) * canvas.width));
      if (x) { gl.enable(gl.SCISSOR_TEST); gl.scissor(x, 0, Math.max(0, canvas.width - x), canvas.height); }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (x) gl.disable(gl.SCISSOR_TEST);
      gl.useProgram(pr);
    },
    /** Dust floating in the light around a point; `shift` is how far the page has carried it, in screens. */
    dust(q: { x: number; y: number; w: number; h: number; power: number; shift?: number; n?: number; cut?: number }) {
      if (dead || held || !look.on || limits.dim || q.power <= 0.01) return;
      if (dust === undefined) { const p = built(job.dust); if (p) dust = { p, u: names(p, ["res", "spot", "k", "cut"]), none: gl.createVertexArray()! }; else if (p === null) dust = null; }
      if (!dust) return;
      gl.useProgram(dust.p);
      gl.bindVertexArray(dust.none);
      gl.uniform2f(dust.u.res, W, H);
      gl.uniform4f(dust.u.spot, q.x, q.y, q.w, q.h);
      gl.uniform4f(dust.u.k, (now_ / 1000) % 3000, q.shift ?? 0, canvas.width / W, q.power);
      gl.uniform1f(dust.u.cut, ((q.cut ?? -9) / W) * canvas.width);
      gl.drawArrays(gl.POINTS, 0, q.n ?? 130);
      gl.bindVertexArray(null);
      gl.useProgram(pr);
    },
    /** A picture of one source of light: only how bright it is, in a quarter of the memory. */
    mono(x: Tex, src: ImageBitmap) {
      if (dead) return;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, x.t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, src);
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      x.w = src.width;
      x.h = src.height;
    },
    /** One layer of the photographed set with its lights as they are now. `crop` is the part of the frame the pictures hold. */
    lit(q: { studio: Tex; wall: Tex; sign: Tex; letters?: boolean; x: number; y: number; w: number; h: number; crop: Box; level: [studio: number, wall: number]; alpha?: number; spots: Float32Array; on: Float32Array; green: number; floor: number; /** The playhead, in CSS pixels, and how much of each light there is on its raw side. */ cut?: number; raw?: [studio: number, wall: number, sign: number]; /** The sign's own light is in colour. */ colour?: boolean }) {
      if (dead || held || !q.studio.w || !q.wall.w || !q.sign.w) return;
      if (set_ === undefined) { const p = start(SETV, SETF); set_ = gl.getProgramParameter(p, gl.LINK_STATUS) ? { p, u: names(p, ["res", "at", "crop", "k", "m", "spot", "lv", "av", "odd", "r", "cut", "A", "B", "C", "T"]) } : null; }
      if (!set_) return;
      const u_ = set_.u;
      gl.useProgram(set_.p);
      [q.studio.t, q.wall.t, q.sign.t, spill ? spill.tex : q.wall.t].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
      gl.uniform1i(u_.A, 0);
      gl.uniform1i(u_.B, 1);
      gl.uniform1i(u_.C, 2);
      gl.uniform1i(u_.T, 3);
      gl.uniform2f(u_.res, W, H);
      gl.uniform4f(u_.at, q.x, q.y, q.w, q.h);
      gl.uniform4f(u_.crop, ...q.crop);
      gl.uniform1f(u_.cut, ((q.cut ?? -9) / W) * canvas.width);
      gl.uniform4f(u_.r, ...(q.raw ?? [0, 0, 0]) as [number, number, number], q.colour ? 1 : 0);
      gl.uniform4f(u_.k, q.level[0], q.level[1], q.alpha ?? 1, q.letters ? 1 : 0);
      gl.uniform4f(u_.m, q.floor, q.letters ? 0.5 : 2.4, q.green, 1.9);
      gl.uniform4fv(u_.spot, q.spots);
      gl.uniform1fv(u_.lv, q.on);
      gl.uniform1f(u_.av, q.on.reduce((a, b) => a + b, 0) / q.on.length);
      gl.uniform1f(u_.odd, q.green >= 0 && Math.max(...q.on) > 0.002 ? 1 : Math.max(...q.on) - Math.min(...q.on));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.useProgram(pr);
    },
    /** One can of the stack. `finish`: steel, enamel or worn. `turn`: how far it is turned, in radians. `lid`: how much of its lid lies in the shade of the one above. `mirror`: its reflection in the floor. */
    can(q: { cans: Tex; labels: Tex; x: number; y: number; w: number; h: number; finish: number; turn: number; label: [first: number, tall: number, span: number]; look: [sin: number, cos: number, w: number, h: number]; lights: [number, number, number]; lid?: number; mirror?: number; alpha?: number; shade?: number; /** How much of the top of the picture is left out because something stands on it. */ under?: number }) {
      if (dead || held || !q.cans.w || !q.labels.w) return;
      if (can_ === undefined) { const p = start(CANV, CANF); can_ = gl.getProgramParameter(p, gl.LINK_STATUS) ? { p, u: names(p, ["res", "at", "geo", "k", "lab", "lv", "look", "A", "L"]) } : null; }
      if (!can_) return;
      const u_ = can_.u;
      gl.useProgram(can_.p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, q.cans.t);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, q.labels.t);
      gl.uniform1i(u_.A, 0);
      gl.uniform1i(u_.L, 1);
      gl.uniform2f(u_.res, W, H);
      const less = q.under ?? 0;
      gl.uniform4f(u_.at, q.x, q.y + (q.h * less) / 2, q.w, q.h * (1 - less));
      gl.uniform4f(u_.geo, q.look[2], q.look[3], q.look[0], q.look[1]);
      gl.uniform4f(u_.k, q.finish, q.turn, q.lid ?? 0, q.mirror ?? 0);
      gl.uniform3f(u_.lab, ...q.label);
      gl.uniform3f(u_.lv, ...q.lights);
      gl.uniform3f(u_.look, q.alpha ?? 1, q.shade ?? 1, less);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.useProgram(pr);
    },
    /** Measures the picture in `tex` and draws the result: `n` by `n` samples for each colour. */
    scope(q: { tex: Tex; box: Box; x: number; y: number; w: number; h: number; power: number; n: number }) {
      if (dead || held || q.power <= 0.01 || !q.tex.w) return;
      if (scope === undefined) { const p = start(SCOPEV, SCOPEF); scope = gl.getProgramParameter(p, gl.LINK_STATUS) ? { p, u: names(p, ["A", "ra", "at", "res", "k"]), none: gl.createVertexArray()! } : null; }
      if (!scope) return;
      gl.useProgram(scope.p);
      gl.bindVertexArray(scope.none);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, q.tex.t);
      gl.uniform1i(scope.u.A, 0);
      gl.uniform4f(scope.u.ra, ...q.box);
      gl.uniform4f(scope.u.at, q.x, q.y, q.w, q.h);
      gl.uniform2f(scope.u.res, W, H);
      gl.uniform3f(scope.u.k, q.n, 0.16 * q.power, Math.max(1, (canvas.width / W) * 1.1));
      gl.drawArrays(gl.POINTS, 0, q.n * q.n * 3);
      gl.bindVertexArray(null);
      gl.useProgram(pr);
    },
    dispose() {
      canvas.removeEventListener("webglcontextlost", gone);
      dead = true;
    },
  };
}
/** The light tube between two points. */
export const tube = (x0: number, y0: number, x1: number, y1: number, color: Light["color"], power: number, thick = 26): Light => ({ kind: "tube", x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: Math.hypot(x1 - x0, y1 - y0), h: thick, turn: Math.atan2(y1 - y0, x1 - x0), color, power });
export type Stage = NonNullable<ReturnType<typeof makeStage>>;

/** Fetch and decode a picture off the main thread. */
export async function picture(src: string, width?: number): Promise<ImageBitmap> {
  const r = await fetch(src);
  if (!r.ok) throw new Error(src);
  const b = await r.blob();
  return width ? createImageBitmap(b, { resizeWidth: width, resizeQuality: "high" }) : createImageBitmap(b);
}
