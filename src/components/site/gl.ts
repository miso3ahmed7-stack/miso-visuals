/**
 * A very small picture machine: flat pictures on one canvas, some of them turned in space. The whole scene is a single
 * layer for the browser, whatever is in it, so a phone never has to hold more than one screen's worth of pixels.
 * Every picture has two states, raw and finished; whatever lies left of the playhead shows the first.
 */
/** Learned while running: a device that cannot keep up with video gets the stills, and everything else stays smooth. */
export const limits = { weak: false, /** No light in the air and a plain mirror for a floor. */ dim: false, /** The device itself holds the page to 30 frames a second. */ capped: false };
/** The look of the finished room. Colours are added to shadows and highlights, 0-1; G switches it off and on to compare. */
export const GRADE = {
  shadows: [-0.012, 0.012, 0.017], lights: [0.05, 0.016, -0.045],
  contrast: 0.32, vignette: 0.3, /** Pixels, at the very edge. */ fringe: 1.6, grain: 0.035,
};
/** Light in the air, all of it additive and thin. */
export const AIR = { beam: 0.3, mist: 0.65, drift: 0.05, pool: 0.34, halo: 0.42 };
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
  /** How much of GRADE the finished side gets. Never used on a video: an edit is shown in its own colours. */ grade?: number;
};
export type Light = {
  kind: "beam" | "pool" | "halo";
  /** Beam: where it leaves the lamp, and its size. Pool and halo: centre and size. Halo: size of the screen it surrounds. */
  x: number; y: number; w: number; h: number;
  turn?: number; color: [number, number, number]; power: number; /** Only to the right of the playhead. */ cut?: number;
};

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
 if(g.x>0.&&gl_FragCoord.x>=cut){vec2 e=gl_FragCoord.xy/g.zw-.5;float r=dot(e,e)*2.;vec2 t=rb.xy+v*rb.zw,f=e*r*FRINGE/size*rb.zw*vec2(1,-1);
  vec3 q=vec3(texture(B,t+f).r,c.g,texture(B,t-f).b)/max(c.a,.001);float l=dot(q,vec3(.21,.72,.07));
  q+=SHADOWS*(1.-smoothstep(0.,.45,l))+LIGHTS*smoothstep(.35,1.,l);q=clamp(q,0.,1.);q=mix(q,q*q*(3.-2.*q),CONTRAST);q*=1.-VIGNETTE*smoothstep(.15,1.,r);
  q+=(fract(sin(dot(floor(gl_FragCoord.xy/1.5)+g.y,vec2(12.9898,78.233)))*43758.5453)-.5)*GRAIN;c.rgb=mix(c.rgb,clamp(q,0.,1.)*c.a,g.x);}
 float m=1.,s=-9.;if(rim.x>0.){vec2 d=abs((uv-.5)*size)-size*.5+rim.x;s=length(max(d,0.))+min(max(d.x,d.y),0.)-rim.x;m=clamp(.5-s/max(fwidth(s),.001),0.,1.);}
 c.rgb*=look.x;c.rgb+=rim.y*smoothstep(-1.6,-.4,s)*c.a;
 if(look.z>0.)c*=look.z*wet*pow(max(0.,1.-uv.y*REACH),1.7);
 o=c*m*look.y;}`;

const vec = (a: number[]) => `vec3(${a.map((x) => x.toFixed(4)).join()})`, num = (x: number) => x.toFixed(4);
const LOOK = FRAG.replace("FRINGE", num(GRADE.fringe)).replace("SHADOWS", vec(GRADE.shadows)).replace("LIGHTS", vec(GRADE.lights)).replace("CONTRAST", num(GRADE.contrast)).replace("VIGNETTE", num(GRADE.vignette)).replace("GRAIN", num(GRADE.grain))
  .replaceAll("PUDDLES", num(1 - WET.puddles)).replace("DAMP", num(WET.damp)).replace("BLUR", num(WET.blur)).replace("RIPPLE", num(WET.ripple)).replaceAll("REACH", num(WET.reach));

/* Light in the air: soft at every edge, brightest at the lamp, with slow mist moving through it. */
const AIRV = `#version 300 es
in vec2 p;out vec2 uv;uniform vec4 at;uniform vec2 res;uniform vec4 b;
void main(){uv=p;vec2 q=(p-vec2(.5,b.w))*at.zw;q=vec2(q.x*b.x-q.y*b.y,q.x*b.y+q.y*b.x)+at.xy;gl_Position=vec4(q.x*2./res.x-1.,1.-q.y*2./res.y,0.,1.);}`;
const AIRF = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform vec3 color;uniform vec4 k;uniform vec4 at;uniform vec2 inner;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){if(gl_FragCoord.x<k.y)discard;float a;
 if(k.x<.5){float w=mix(.035,.5,uv.y),d=(uv.x-.5)/w,e=max(0.,1.-d*d);if(e<=0.)discard;vec2 q=uv*at.zw/130.;float m=n(q-vec2(k.z*.35,k.z*1.3))*.62+n(q*2.3+vec2(k.z*.6,-k.z*.9))*.38;
  a=e*e*e*pow(1.-uv.y,1.35)*smoothstep(0.,.02,uv.y)*mix(1.,m*1.7,MIST)*(1.+1.2*exp(-uv.y*7.));}
 else if(k.x<1.5){vec2 d=(uv-.5)*2.;a=max(0.,1.-dot(d,d));a*=a*(.72+.56*h(floor(gl_FragCoord.xy/1.6)));}
 else{vec2 d=max(abs((uv-.5)*at.zw)-inner*.5,0.);float r=length(d)/((at.z-inner.x)*.5);a=max(0.,1.-r);a=a*a*a;}
 a+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255./max(k.w,.02)*step(.002,a);
 o=vec4(color*max(a,0.)*k.w,0.);}`.replace("MIST", num(AIR.mist));

if (typeof addEventListener === "function") addEventListener("keydown", (e) => {
  if (e.code === "KeyG" && !e.ctrlKey && !e.metaKey && !e.altKey && !(e.target as Element).closest?.("input:not([type=range]),textarea")) { look.on = !look.on; dispatchEvent(new Event("look")); }
});

export function makeStage(canvas: HTMLCanvasElement, lost: () => void) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
  if (!gl) return null;
  const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const build = (v: string, f: string) => {
    const x = gl.createProgram()!;
    gl.attachShader(x, sh(gl.VERTEX_SHADER, v));
    gl.attachShader(x, sh(gl.FRAGMENT_SHADER, f));
    gl.bindAttribLocation(x, 0, "p");
    gl.linkProgram(x);
    return gl.getProgramParameter(x, gl.LINK_STATUS) ? x : null;
  };
  const pr = build(VERT, LOOK);
  if (!pr) return null;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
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
  let dead = false, W = 1, H = 1, pace = 16, slow = 0, uneven = 9;
  // Sharp to start with; a device that cannot keep up gets fewer pixels rather than fewer frames.
  const full = Math.min(devicePixelRatio || 1, innerWidth < 861 ? 2.5 : 2);
  let ratio = full;
  const gone = (e: Event) => { e.preventDefault(); dead = true; lost(); };
  canvas.addEventListener("webglcontextlost", gone);
  const size = () => {
    W = canvas.clientWidth || 1;
    H = canvas.clientHeight || 1;
    const k = Math.min(ratio, 2600 / Math.max(W, H)), w = Math.round(W * k), h = Math.round(H * k);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
  };
  const FULL: Box = [0, 0, 1, 1];
  return {
    size,
    get alive() { return !dead; },
    tex(): Tex { const t = gl.createTexture()!; return { t, w: 0, h: 0 }; },
    /** Put a picture (with smaller copies for when it is far away) or the current frame of a video into a texture. */
    fill(x: Tex, src: ImageBitmap | HTMLImageElement | HTMLVideoElement, w: number, h: number) {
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
    begin(now: number, ms: number) {
      now_ = now;
      // Only slowness that lasts counts: a stumble while the page loads takes nothing away. Counted by time, so a slow device is helped just as soon.
      if (ms > 4 && ms < 400) {
        const k = Math.min(5, ms / 16), late = ms > (limits.capped ? 36 : 23);
        pace += (Math.min(ms, 120) - pace) * Math.min(0.5, 0.05 * k);
        uneven += (Math.min(20, Math.abs(ms - pace)) - uneven) * 0.05;
        slow = Math.max(0, slow + (late ? k : -k * 0.8));
      }
      if (slow > 45 && (!limits.dim || ratio > 1.3)) {
        // The light goes first, then some of the sharpness.
        if (!limits.dim) limits.dim = true; else { ratio = Math.max(1.3, ratio * 0.8); size(); }
        slow = 0;
      } else if (slow > 90 && !limits.capped && pace > 32 && pace < 35 && uneven < 1.8) {
        // Nothing helped and it runs at a steady 30: the phone is saving power, not struggling. Give everything back.
        limits.capped = true;
        limits.dim = false;
        ratio = full;
        slow = 0;
        size();
      } else if (slow > 200 && pace > 36) limits.weak = true; // let the stills stand in for the video
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(u.res, W, H);
      gl.uniform2f(u.floor_, limits.dim ? -1 : (now / 1000) % 600, canvas.width / W);
    },
    draw(q: Quad) {
      if (!q.raw.w || !q.fin.w) return;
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
      gl.uniform2f(u.rim, q.radius ?? 0, q.edge ?? 0);
      gl.uniform4f(u.g, look.on && !limits.dim ? (q.grade ?? 0) : 0, Math.floor(now_ / 42) % 97, canvas.width, canvas.height);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    /** Adds light to what has been drawn so far. */
    light(all: Light[]) {
      if (dead || !look.on || limits.dim) return;
      if (air === undefined) {
        air = build(AIRV, AIRF);
        if (air) au = Object.fromEntries(["at", "res", "b", "color", "k", "inner"].map((k) => [k, gl.getUniformLocation(air!, k)]));
      }
      if (!air) return;
      gl.useProgram(air);
      gl.uniform2f(au.res, W, H);
      for (const l of all) {
        if (l.power <= 0.004) continue;
        const kind = l.kind === "beam" ? 0 : l.kind === "pool" ? 1 : 2, t = l.turn ?? 0, reach = kind === 2 ? Math.min(l.w, l.h) * 0.62 : 0;
        gl.uniform4f(au.at, l.x, l.y, l.w + reach, l.h + reach);
        gl.uniform2f(au.inner, l.w, l.h);
        gl.uniform4f(au.b, Math.cos(t), Math.sin(t), 0, kind ? 0.5 : 0);
        gl.uniform3f(au.color, ...l.color);
        gl.uniform4f(au.k, kind, ((l.cut ?? -9) / W) * canvas.width, (now_ / 1000) * AIR.drift * 4 % 1000, l.power);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.useProgram(pr);
    },
    dispose() {
      canvas.removeEventListener("webglcontextlost", gone);
      dead = true;
    },
  };
}
export type Stage = NonNullable<ReturnType<typeof makeStage>>;

/** Fetch and decode a picture off the main thread. */
export async function picture(src: string, width?: number): Promise<ImageBitmap> {
  const r = await fetch(src);
  if (!r.ok) throw new Error(src);
  const b = await r.blob();
  return width ? createImageBitmap(b, { resizeWidth: width, resizeQuality: "high" }) : createImageBitmap(b);
}
