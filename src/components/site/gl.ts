/**
 * A very small picture machine: flat pictures on one canvas, some of them turned in space. The whole scene is a single
 * layer for the browser, whatever is in it, so a phone never has to hold more than one screen's worth of pixels.
 * Every picture has two states, raw and finished; whatever lies left of the playhead shows the first.
 */
/** Learned while running: a device that cannot keep up with video gets the stills, and everything else stays smooth. */
export const limits = { weak: false };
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
};

const VERT = `#version 300 es
in vec2 p;out vec2 uv;uniform vec4 at;uniform vec4 view;uniform vec2 turn;uniform vec2 res;
void main(){uv=p;vec2 q=(p-.5)*at.zw;float w=1.;vec2 s;
 if(view.x>0.){float X=at.x-view.z+q.x*turn.x,Z=view.y-q.x*turn.y;w=(view.x-Z)/view.x;s=vec2(view.z*w+X,view.w*w+at.y-view.w+q.y);}
 else s=at.xy+q;
 gl_Position=vec4(s.x*2./res.x-w,w-s.y*2./res.y,0.,w);}`;
const FRAG = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D A,B;uniform vec4 ra,rb;uniform vec2 size;uniform float cut;uniform vec4 look;uniform vec2 rim;
void main(){vec2 v=look.z>0.?vec2(uv.x,1.-uv.y):uv;
 vec4 c=gl_FragCoord.x<cut?texture(A,ra.xy+v*ra.zw):texture(B,rb.xy+v*rb.zw);
 float m=1.,s=-9.;if(rim.x>0.){vec2 d=abs((uv-.5)*size)-size*.5+rim.x;s=length(max(d,0.))+min(max(d.x,d.y),0.)-rim.x;m=clamp(.5-s/max(fwidth(s),.001),0.,1.);}
 c.rgb*=look.x;c.rgb+=rim.y*smoothstep(-1.6,-.4,s)*c.a;
 if(look.z>0.)c*=look.z*pow(max(0.,1.-uv.y*2.6),1.6);
 o=c*m*look.y;}`;

export function makeStage(canvas: HTMLCanvasElement, lost: () => void) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
  if (!gl) return null;
  const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram()!;
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(["at", "view", "turn", "res", "A", "B", "ra", "rb", "size", "cut", "look", "rim"].map((k) => [k, gl.getUniformLocation(pr, k)]));
  gl.uniform1i(u.A, 0);
  gl.uniform1i(u.B, 1);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  let dead = false, W = 1, H = 1, pace = 16, last = 0, seen = 0;
  // Sharp to start with; a device that cannot keep up gets fewer pixels rather than fewer frames.
  let ratio = Math.min(devicePixelRatio || 1, innerWidth < 861 ? 2.5 : 2);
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
    begin(now: number) {
      const dt = now - last;
      last = now;
      if (dt > 4 && dt < 120) { pace += (dt - pace) * 0.05; seen++; }
      if (seen > 90 && pace > 34 && ratio <= 1.3) limits.weak = true; // fewer pixels were not enough: let the stills stand in for the video
      if (seen > 45 && pace > 23 && ratio > 1.3) { ratio = Math.max(1.3, ratio * 0.8); pace = 16; seen = 0; size(); }
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(u.res, W, H);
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
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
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
