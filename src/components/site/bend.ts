const VERT = `attribute vec2 a;uniform mediump vec2 v;varying vec2 uv;
void main(){uv=a*.5+.5;vec2 p=a*.84;
 /* The print lags behind the hand: the middle trails further than the edges. */
 p-=v*vec2(cos(a.y*1.57),cos(a.x*1.57))*.16;gl_Position=vec4(p,0.,1.);}`;
const FRAG = `precision mediump float;varying vec2 uv;uniform sampler2D from,to;uniform float k,t;uniform vec2 v,fa,fb;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
vec4 fit(sampler2D s,vec2 u,vec2 f){return texture2D(s,(u-.5)*f+.5);}
void main(){float w=n(uv*vec2(3.,5.)+t*.2),e=sin(k*3.1416)*.07;
 float m=smoothstep(0.,1.,clamp(k*1.7-(1.-uv.y)*.35-w*.35,0.,1.));
 vec2 d=vec2(w-.5,n(uv*4.+9.)-.5)*e+v*.012*sin(uv.yx*3.1416);
 vec4 c=mix(fit(from,uv+d,fa),fit(to,uv-d,fb),m);gl_FragColor=vec4(c.rgb,1.);}`;

type Source = HTMLImageElement | HTMLVideoElement;
export type Bend = { show: (s: Source) => void; draw: (vx: number, vy: number, now: number) => void; settled: () => boolean; dispose: () => void };

/** A small soft print that bends as it is moved and melts from one picture into the next. */
export function makeBend(canvas: HTMLCanvasElement): Bend | null {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: false });
  if (!gl) return null;
  const prog = gl.createProgram()!;
  for (const [type, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, code);
    gl.compileShader(s);
    gl.attachShader(prog, s);
  }
  gl.bindAttribLocation(prog, 0, "a");
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  const N = 14, grid: number[] = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const q = (i: number) => (i / N) * 2 - 1, [a, b, c, d] = [q(x), q(y), q(x + 1), q(y + 1)];
    grid.push(a, b, c, b, a, d, a, d, c, b, c, d);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(grid), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  const u = Object.fromEntries(["v", "k", "t", "fa", "fb", "from", "to"].map((n) => [n, gl.getUniformLocation(prog, n)]));
  gl.uniform1i(u.from, 0);
  gl.uniform1i(u.to, 1);
  const slot = () => {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([10, 16, 13, 255]));
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return { tex, src: null as Source | null, up: false, fit: [1, 1] as [number, number] };
  };
  let a = slot(), b = slot(), k = 1;
  const dpr = Math.min(devicePixelRatio, 2);
  canvas.width = canvas.clientWidth * dpr;
  canvas.height = canvas.clientHeight * dpr;
  gl.viewport(0, 0, canvas.width, canvas.height);
  const load = (s: typeof a, unit: number) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, s.tex);
    const e = s.src;
    if (!e) return;
    const film = e instanceof HTMLVideoElement;
    if (film ? e.readyState < 2 : !e.complete || !e.naturalWidth || s.up) return;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, e);
    s.up = true;
    const r = (film ? e.videoWidth / e.videoHeight : e.naturalWidth / e.naturalHeight) / (canvas.width / canvas.height);
    s.fit = r > 1 ? [1 / r, 1] : [1, r];
  };
  return {
    show(src) {
      if (b.src === src) return;
      // The same shot starting to move replaces its still without a transition.
      if (b.src && src instanceof HTMLVideoElement && src.dataset.of === (b.src as HTMLElement).dataset.of) { b.src = src; b.up = false; return; }
      [a, b] = [b, a];
      b.src = src;
      b.up = false;
      k = 0;
    },
    draw(vx, vy, now) {
      k = Math.min(1, k + 0.028);
      load(a, 0);
      load(b, 1);
      gl.uniform2f(u.v, vx, vy);
      gl.uniform1f(u.k, b.up ? k : 0);
      if (!b.up) k = 0;
      gl.uniform1f(u.t, now / 1000);
      gl.uniform2f(u.fa, a.fit[0], a.fit[1]);
      gl.uniform2f(u.fb, b.fit[0], b.fit[1]);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, N * N * 6);
    },
    settled: () => k >= 1,
    dispose: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
  };
}
