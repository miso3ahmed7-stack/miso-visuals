"use client";
import { useEffect, useRef } from "react";
import { isPhone, reducedMotion, stage } from "./motion";

/**
 * The room behind the page: one soft light drifting through haze, graphite with a trace of green.
 * Each <section data-scene> tells the light where to stand. Kept low so the work is always the brightest thing.
 */
const VERT = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;
const FRAG = `precision mediump float;
uniform vec2 r;uniform float t,s,power;uniform vec2 src,ptr;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<3;i++){v+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return v;}
void main(){
 vec2 p=(gl_FragCoord.xy-.5*r)/r.y;
 float haze=fbm(p*1.15+vec2(t*.018,-s*.8)+fbm(p*.9-vec2(t*.012,0.))*1.2);
 float d=length((p-src)*vec2(.8,1.));
 float l=power*(.25+haze*.95)*exp(-d*d*1.5)+.05*haze*exp(-dot(p-ptr,p-ptr)*5.);
 vec3 c=vec3(.0118,.0157,.0137);
 c+=vec3(.034,.066,.05)*smoothstep(0.,.55,l)+vec3(.02,.19,.09)*smoothstep(.34,1.05,l);
 c+=(h(gl_FragCoord.xy)-.5)*.004; // only enough to stop banding: grain at this size would read as dirt
 gl_FragColor=vec4(c,1.);}`;

type Scene = { x: number; y: number; power: number };
/** x is in half-widths and y in heights, both from the centre. */
const SCENES: Record<string, Scene> = {
  hero: { x: 0.5, y: -0.35, power: 0.6 },
  tunnel: { x: 0, y: 0.05, power: 0.62 },
  index: { x: -0.8, y: -0.3, power: 0.5 },
  cut: { x: 0, y: 0, power: 0.3 },
  viewer: { x: 0.65, y: 0, power: 0.72 },
  timeline: { x: 0, y: 0.55, power: 0.6 },
  services: { x: -0.9, y: 0.1, power: 0.55 },
  portrait: { x: 0, y: 0, power: 0.95 },
  about: { x: 0.9, y: 0.3, power: 0.5 },
  contact: { x: 0.7, y: -0.5, power: 0.75 },
};

export default function Atmosphere() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (isPhone()) return; // the gradient in the stylesheet is the same light, for free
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
    const u = Object.fromEntries(["r", "t", "s", "power", "src", "ptr"].map((k) => [k, gl.getUniformLocation(prog, k)]));

    const still = reducedMotion();
    const sections = [...document.querySelectorAll<HTMLElement>("[data-scene]")];
    const cur = { ...SCENES.hero, power: 0 };
    const ptr = { x: 0, y: -2, tx: 0, ty: -2 };
    let raf = 0, last = 0, slow = 0, quality = 0.36, w = 1, hgt = 1;

    // Haze has no edges: a third of the resolution at 30 frames a second looks the same and leaves the GPU to the work.
    const size = () => {
      w = innerWidth;
      hgt = canvas.clientHeight;
      const k = Math.min(quality, 640 / Math.max(w, hgt));
      canvas.width = Math.max(1, Math.round(w * k));
      canvas.height = Math.max(1, Math.round(hgt * k));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    const draw = (now: number) => {
      if (!still) raf = requestAnimationFrame(draw);
      if (!still && (stage.covered || now - last < 31)) return;
      const dt = Math.min(now - last, 100);
      last = now;
      if (dt > 55 && dt < 100 && quality > 0.15 && ++slow > 30) {
        slow = 0;
        quality *= 0.7;
        size();
      }
      const mid = innerHeight / 2;
      let target = SCENES.hero;
      for (const el of sections) {
        const b = el.getBoundingClientRect();
        if (b.top > mid) break;
        target = SCENES[el.dataset.scene!] ?? target;
      }
      const f = still ? 1 : 1 - Math.exp(-dt / 520);
      for (const key of ["x", "y", "power"] as const) cur[key] += (target[key] - cur[key]) * f;
      ptr.x += (ptr.tx - ptr.x) * 0.06;
      ptr.y += (ptr.ty - ptr.y) * 0.06;
      const asp = w / hgt;
      gl.uniform2f(u.r, canvas.width, canvas.height);
      gl.uniform1f(u.t, still ? 20 : now / 1000);
      gl.uniform1f(u.s, scrollY / hgt / 3);
      gl.uniform2f(u.src, (cur.x * asp) / 2, cur.y);
      gl.uniform2f(u.ptr, ptr.x, ptr.y);
      gl.uniform1f(u.power, cur.power);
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
