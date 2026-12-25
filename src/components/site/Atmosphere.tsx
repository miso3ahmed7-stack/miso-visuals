"use client";
import { useEffect, useRef } from "react";
import { reducedMotion, stage } from "./motion";

/**
 * The room the whole site happens in: one projector beam moving through smoke.
 * Each <section data-scene> tells the lamp where to stand; scrolling moves it between them.
 */
const VERT = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;
const FRAG = `precision highp float;
uniform vec2 r;uniform float t,s,ang,spread,power,line,gap,vel;uniform vec2 src,ptr;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return v;}
/* Sparks hanging in the smoke; scroll speed stretches them into streaks. */
float dust(vec2 p,float z,float par){
 vec2 g=(p-vec2(0.,s*3.*par))*z+vec2(t*.06,-t*.11);vec2 i=floor(g),f=fract(g)-.5;float a=h(i);
 vec2 d=f-(vec2(h(i+3.1),h(i+7.7))-.5)*.55;float v=min(abs(vel),1.);d.y/=1.+v*9.;d.x*=1.+v*.8;
 return smoothstep(.015+.05*a*a,0.,length(d))*step(.55,a)*(.45+.55*sin(t*(1.+a*3.)+a*40.));}
void main(){
 vec2 p=(gl_FragCoord.xy-.5*r)/r.y;
 vec2 d=p-src;float L=length(d);
 float a=atan(d.y,d.x)-ang;a=abs(atan(sin(a),cos(a)));
 vec2 q=p*1.9+vec2(t*.035,-s*1.4);
 float w=fbm(q+vec2(0.,t*.02));
 float smoke=fbm(q*1.5+w*1.7+vec2(-t*.05,t*.03));
 smoke=smoothstep(.22,.85,smoke);
 float cone=smoothstep(spread,spread*.15,a);
 float rays=.62+.38*n(vec2((atan(d.y,d.x))*22.,t*.35))+.25*n(vec2(atan(d.y,d.x)*60.,t*.6+9.));
 float beam=cone*rays*(.16+smoke*1.05)/(.35+L*1.25)*power;
 float lamp=power*.012/(L*L+.012);
 float hand=.13*smoke*exp(-dot(p-ptr,p-ptr)*7.);
 float e=max(abs(p.y)-gap,0.);
 float flare=line*(exp(-e*95.)*.95+exp(-e*16.)*.34)*exp(-abs(p.x)*(.55-.3*min(abs(vel),1.)));
 float ambient=.035*smoke;
 float specks=dust(p,9.,.35)+dust(p+9.3,15.,.6)*.8+dust(p+21.7,6.,1.1);
 float l=beam*(1.+.5*min(abs(vel),1.))+lamp+hand+flare+ambient+specks*(.28+beam*2.6+hand*3.);
 vec3 deep=vec3(.0,.20,.085),neon=vec3(.07,1.,.42),hot=vec3(.86,1.,.93);
 vec3 c=mix(vec3(.004,.011,.007),deep,smoothstep(0.,.35,l));
 c=mix(c,neon,smoothstep(.22,1.05,l));c=mix(c,hot,smoothstep(.95,1.9,l));
 c*=1.-.32*dot(p,p);
 c+=(h(gl_FragCoord.xy+fract(t)*61.)-.5)*.03;
 gl_FragColor=vec4(c,1.);}`;

type Scene = { x: number; y: number; ang: number; spread: number; power: number; turn: number };
/** x is in half-widths, y in heights from the centre; turn = how far the beam swings across the section. */
const SCENES: Record<string, Scene> = {
  hero: { x: -0.86, y: 0.6, ang: -0.72, spread: 0.55, power: 1.05, turn: 0.5 },
  tunnel: { x: 0, y: 0.02, ang: 0, spread: 5, power: 0.42, turn: 0 },
  cut: { x: 0, y: 0, ang: 0, spread: 5, power: 0.3, turn: 0 },
  viewer: { x: 0.95, y: 0.6, ang: -2.45, spread: 0.6, power: 0.62, turn: -0.3 },
  timeline: { x: 0, y: 0.8, ang: -1.571, spread: 0.42, power: 0.95, turn: 0.18 },
  services: { x: -1.05, y: 0.25, ang: -0.35, spread: 0.45, power: 0.55, turn: 0.45 },
  portrait: { x: 0, y: 0.2, ang: 0, spread: 5, power: 0.62, turn: 0 },
  about: { x: 0.8, y: 0.7, ang: -2.2, spread: 0.5, power: 0.8, turn: -0.35 },
  contact: { x: 0, y: -0.78, ang: 1.571, spread: 1.25, power: 1.25, turn: 0 },
};

export default function Atmosphere() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
    if (!gl) return; // the CSS gradient behind the canvas stays visible
    const compile = (type: number, code: string) => {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, code);
      gl.compileShader(sh);
      return sh;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.bindAttribLocation(prog, 0, "a");
    gl.vertexAttribPointer(gl.getAttribLocation(prog, "a"), 2, gl.FLOAT, false, 0, 0);
    const u = Object.fromEntries(["r", "t", "s", "ang", "spread", "power", "line", "gap", "vel", "src", "ptr"].map((k) => [k, gl.getUniformLocation(prog, k)]));

    const still = reducedMotion();
    const sections = [...document.querySelectorAll<HTMLElement>("[data-scene]")];
    const cur = { ...SCENES.hero, power: 0 };
    const ptr = { x: 0, y: -2, tx: 0, ty: -2 };
    let raf = 0, vel = 0, last = 0, slow = 0, quality = 0.5, w = 1, hgt = 1;

    // Smoke is soft, so half resolution (or less on slow GPUs) is invisible.
    const size = () => {
      w = innerWidth;
      hgt = canvas.clientHeight;
      const k = Math.min(quality, 960 / Math.max(w, hgt));
      canvas.width = Math.max(1, Math.round(w * k));
      canvas.height = Math.max(1, Math.round(hgt * k));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    const draw = (now: number) => {
      const dt = Math.min(now - last, 100);
      last = now;
      if (!still) raf = requestAnimationFrame(draw);
      if (stage.covered && !still) return;
      if (dt > 30 && dt < 100 && quality > 0.2 && ++slow > 45) {
        slow = 0;
        quality *= 0.7;
        size();
      }
      const mid = innerHeight / 2;
      let target = SCENES.hero, k = 0;
      for (const el of sections) {
        const b = el.getBoundingClientRect();
        if (b.top > mid) break;
        target = SCENES[el.dataset.scene!] ?? target;
        k = Math.min(1, (mid - b.top) / b.height);
      }
      const f = still ? 1 : 1 - Math.exp(-dt / 260);
      for (const key of ["x", "y", "spread", "power"] as const) cur[key] += (target[key] - cur[key]) * f;
      cur.ang += (target.ang + target.turn * (k - 0.35) - cur.ang) * f;
      vel += (stage.velocity / 60 - vel) * 0.1;
      ptr.x += (ptr.tx - ptr.x) * 0.06;
      ptr.y += (ptr.ty - ptr.y) * 0.06;
      const asp = w / hgt;
      gl.uniform2f(u.r, canvas.width, canvas.height);
      gl.uniform1f(u.t, still ? 20 : now / 1000);
      gl.uniform1f(u.s, scrollY / hgt / 3);
      gl.uniform2f(u.src, (cur.x * asp) / 2, cur.y);
      gl.uniform2f(u.ptr, ptr.x, ptr.y);
      gl.uniform1f(u.ang, cur.ang);
      gl.uniform1f(u.spread, cur.spread);
      gl.uniform1f(u.power, cur.power * Math.min(1, 0.45 + asp * 0.42));
      gl.uniform1f(u.line, stage.line);
      gl.uniform1f(u.gap, stage.gap);
      gl.uniform1f(u.vel, vel);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      ptr.tx = (e.clientX - w / 2) / hgt;
      ptr.ty = -(e.clientY - hgt / 2) / hgt;
    };
    const vis = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) raf = requestAnimationFrame(draw);
    };
    const once = () => still && vis();
    const resize = () => { size(); once(); };
    size();
    vis();
    canvas.dataset.on = "1";
    addEventListener("resize", resize);
    addEventListener("scroll", once, { passive: true });
    if (!still) addEventListener("pointermove", move, { passive: true });
    document.addEventListener("visibilitychange", vis);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("resize", resize);
      removeEventListener("scroll", once);
      removeEventListener("pointermove", move);
      document.removeEventListener("visibilitychange", vis);
    };
  }, []);
  return <canvas ref={ref} className="atmosphere" aria-hidden="true" />;
}
