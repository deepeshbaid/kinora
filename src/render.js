import atlas from "../assets/atlas.json" with { type: "json" };
import {
  WebGLRenderTarget,
  BufferGeometry,
  BufferAttribute,
  ShaderMaterial,
  Mesh,
  Vector3 as V,
  OrthographicCamera,
  WebGLRenderer,
  Scene,
  DoubleSide,
} from "three";
import data from "../assets/body.bin";
import { sample, clamp, rad, angle, points, viewAngle } from "./motion.js";

function decode() {
  const view = new DataView(data.buffer, data.byteOffset);
  let off = 0;
  return [0, 1].map((layer) => {
    const count = view.getUint32(off, true),
      size = view.getUint32(off + 4, true);
    off += 8;
    const pos = new Float32Array(count * 3),
      nor = new Float32Array(count * 3),
      rig = new Float32Array(count * 3),
      col = new Float32Array(count * 3);
    for (let i = 0; i < count * 3; i += 3, off += 16) {
      for (let j = 0; j < 3; j++) {
        pos[i + j] = view.getInt16(off + j * 2, true) * 0.0001;
        nor[i + j] = view.getInt8(off + 6 + j) / 127;
        rig[i + j] = data[off + 9 + j] / (j === 2 ? 255 : 1);
        col[i + j] = data[off + 12 + j] / 255;
      }
    }
    const geom = new BufferGeometry();
    for (const [key, arr] of Object.entries({
      position: pos,
      normal: nor,
      rig,
      tint: col,
    }))
      geom.setAttribute(key, new BufferAttribute(arr, 3));
    const ids = new Float32Array(count);
    let first = 0;
    atlas.forEach((item, i) => {
      if (item[3] !== layer) return;
      ids.fill(i + 1, first, item[4]);
      first = item[4];
    });
    geom.setAttribute("uid", new BufferAttribute(ids, 1));
    geom.setIndex(
      new BufferAttribute(
        new Uint32Array(data.slice(off, off + size * 4).buffer),
        1,
      ),
    );
    off += size * 4;
    const mat = new ShaderMaterial({
      side: DoubleSide,
      uniforms: {
        bones: { value: [] },
        footRoll: { value: 0 },
        toes: { value: [] },
        layer: { value: layer },
        coloured: { value: 0 },
        picking: { value: 0 },
        selected: { value: 0 },
      },
      vertexShader: `
 uniform mat4 bones[15],toes[2];uniform float footRoll;attribute vec3 rig,tint;attribute float uid;varying float part;varying vec3 N,C;
 void main(){
 mat4 skin=bones[int(rig.x)]*(1.-rig.z)+bones[int(rig.y)]*rig.z;
 if(footRoll>.5 && (rig.x==5. || rig.x==11.)){
   float forward=dot(vec2(abs(position.x)-.073,position.z+.003),vec2(.422618,.906308));
   float weight=smoothstep(.092,.133,forward);
   skin=skin*(1.-weight)+toes[rig.x==5.?0:1]*weight;
 }
 part=uid;N=normalMatrix*mat3(skin)*normal;C=tint;
 gl_Position=projectionMatrix*modelViewMatrix*skin*vec4(position,1.);
 }`,
      fragmentShader: `
 varying vec3 N,C;uniform float layer,coloured,picking,selected;varying float part;
 void main(){
 float id=floor(part+.5);
 if(picking>.5){gl_FragColor=vec4(mod(id,256.)/255.,floor(id/256.)/255.,0.,1.);return;}
 vec3 n=normalize(N);if(!gl_FrontFacing)n=-n;
 vec3 key=normalize(vec3(0.55,.94,.47));
 float k=dot(n,key);
 float rim=pow(1.-max(n.z,0.),3.);
 float side=pow(max(dot(n,normalize(vec3(-1.,.35,-.38))),0.),2.);
 float spec=pow(max(0.,dot(n,normalize(key+vec3(0,0,1)))),32.);
 vec3 base=mix(vec3(.87,.91,.94),vec3(.81,.87,.94),layer);
 float ao=clamp(.46+sqrt(max(C.r,0.))*.74,.35,1.15);
 if(coloured>.5){base=layer>.5?mix(vec3(.98,.255,.18),vec3(1.,.86,.72),smoothstep(.08,.78,C.g)):vec3(1.,.94,.80);}
 vec3 rgb=(base*(vec3(.18,.21,.255)+.78*max(k,0.)+.17*k)+vec3(.45,.66,.85)*side+vec3(.3,.36,.47)*rim+vec3(.3,.32,.35)*spec)*ao;
 if(abs(id-selected)<.1)rgb=vec3(.75,.99,.35)*(.63+.45*max(k,0.));gl_FragColor=vec4(rgb,1.);
 }`,
    });
    const mesh = new Mesh(geom, mat);
    mesh.frustumCulled = false;
    return mesh;
  });
}
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const scaleCache = new Map();
export function framing(m) {
  if (scaleCache.has(m)) return scaleCache.get(m);
  let top = 0,
    r = 0;
  for (let i = 0; i <= 36; i++) {
    const p = sample(m, i / 36);
    const pts = [
      ...p.joints,
      ...p.toes,
      new V(0, 1.756, 0).applyMatrix4(p.matrices[2]),
      ...[8, 14].map((k) =>
        new V(k === 8 ? 0.29 : -0.29, 0.715, 0.02).applyMatrix4(p.matrices[k]),
      ),
    ];
    for (const a of pts) {
      top = Math.max(top, a.y);
      r = Math.max(r, Math.hypot(a.x, a.z));
    }
  }
  const framing = { top: top + 0.06, r: r + 0.06 };
  scaleCache.set(m, framing);
  return framing;
}
const lime = "#c2fa54";
function colour(s, a) {
  return (
    s +
    Math.round(a * 255)
      .toString(16)
      .padStart(2, "0")
  );
}
export class Studio {
  constructor(canvas, overlay) {
    this.canvas = canvas;
    this.overlay = overlay;
    this.ctx = overlay.getContext("2d");
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    this.renderer.setClearColor(0x000000, 0);
    this.scene = new Scene();
    this.meshes = decode();
    this.scene.add(...this.meshes);
    this.pickTarget = new WebGLRenderTarget(1, 1);
    this.selected = 0;
    this.camera = new OrthographicCamera(-1, 1, 1, -1, 0.01, 50);
  }
  pick(x, y) {
    const r = this.renderer,
      target = this.pickTarget;
    const W = this.canvas.width,
      H = this.canvas.height;
    target.setSize(W, H);
    const pixel = new Uint8Array(4);
    for (const m of this.meshes) m.material.uniforms.picking.value = 1;
    try {
      r.setRenderTarget(target);
      r.render(this.scene, this.camera);
      r.readRenderTargetPixels(
        target,
        Math.floor(x * this.dpr),
        H - 1 - Math.floor(y * this.dpr),
        1,
        1,
        pixel,
      );
    } finally {
      r.setRenderTarget(null);
      for (const m of this.meshes) m.material.uniforms.picking.value = 0;
    }
    this.selected = pixel[0] + pixel[1] * 256;
    return atlas[this.selected - 1];
  }
  resize(w, h, dpr) {
    const W = Math.round(w * dpr),
      H = Math.round(h * dpr);
    if (this.canvas.width !== W || this.canvas.height !== H) {
      this.renderer.setSize(W, H, false);
      this.overlay.width = W;
      this.overlay.height = H;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.clearRect(0, 0, w, h);
    this.dpr = dpr;
    this.w = w;
    this.h = h;
  }
  draw(panels) {
    this.renderer.setScissorTest(true);
    this.hits = [];
    const w = this.w / panels.length,
      h = this.h,
      d = this.dpr;
    for (let i = 0; i < panels.length; i++) {
      this.renderer.setViewport(
        Math.round(w * d * i),
        0,
        Math.round(w * d),
        Math.round(h * d),
      );
      this.renderer.setScissor(
        Math.round(w * d * i),
        0,
        Math.round(w * d),
        Math.round(h * d),
      );
      let g = this.ctx;
      g.save();
      g.translate(i * w, 0);
      g.beginPath();
      g.rect(0, 0, w, h);
      g.clip();
      this.panel(w, h, panels[i], i);
      g.restore();
    }
  }
  panel(w, h, opt, index) {
    const {
      clip,
      t,
      yaw = clip.yaw,
      pitch = 5,
      zoom = 1,
      layer = 0,
      metric = 0,
      left = false,
      mark = true,
      thumb = false,
      duo = false,
      lab = false,
      panX = 0,
      panY = 0,
    } = opt;
    const pose = sample(clip, t),
      g = this.ctx,
      cam = this.camera,
      { top, r } = framing(clip);
    const a = yaw * rad,
      v = pitch * rad;
    const scale =
      Math.min(
        (h * (thumb ? 0.94 : duo ? 0.76 : 0.89)) / top,
        (w * (thumb ? 0.96 : 0.92)) / (2 * r),
      ) * zoom;
    const centre = new V(
      (-Math.cos(a) * panX) / scale,
      top * 0.5 + (thumb ? 0 : 0.012) + panY / scale,
      (Math.sin(a) * panX) / scale,
    );
    cam.position
      .set(Math.sin(a) * Math.cos(v), Math.sin(v), Math.cos(a) * Math.cos(v))
      .multiplyScalar(6)
      .add(centre);
    cam.lookAt(centre);
    cam.top = (h * 0.5) / scale;
    cam.bottom = -cam.top;
    cam.right = (w * 0.5) / scale;
    cam.left = -cam.right;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    const xy = (p) => {
      let q = p.clone().project(cam);
      return [(q.x + 1) * w * 0.5, (1 - q.y) * h * 0.5];
    };
    const accent = lab ? "#ffae71" : duo && index ? "#70ddff" : lime;
    const dot = (p, r, c, stroke, l = 1) => {
      g.beginPath();
      g.arc(...p, r, 0, Math.PI * 2);
      if (c) {
        g.fillStyle = c;
        g.fill();
      }
      if (stroke) {
        g.strokeStyle = stroke;
        g.lineWidth = l;
        g.stroke();
      }
    };
    const line = (pts, c, l = 1) => {
      g.beginPath();
      pts.forEach((p) => g.lineTo(...p));
      g.strokeStyle = c;
      g.lineWidth = l;
      g.stroke();
    };
    const layers = this.meshes;
    for (let i = 0; i < 2; i++) {
      layers[i].visible = layer !== 3 && (!i || layer !== 2);
      const u = layers[i].material.uniforms;
      u.selected.value = duo || thumb ? 0 : this.selected;
      u.bones.value = pose.matrices;
      u.footRoll.value = pose.forefeet ? 1 : 0;
      u.toes.value = pose.forefeet || [pose.matrices[5], pose.matrices[11]];
      u.coloured.value = layer === 1 ? 1 : 0;
      layers[i].material.uniformsNeedUpdate = true;
    }
    this.renderer.render(this.scene, cam);
    if (thumb) return;
    const origin = xy(new V(0, 0, 0));
    if (Math.abs(pitch) < 16) {
      const radius = Math.min(scale * 0.92, w * 0.43);
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.ellipse(
          ...origin,
          radius * (1 - i * 0.16),
          radius * (0.125 + Math.abs(pitch) * 0.003) * (1 - i * 0.16),
          0,
          0,
          Math.PI * 2,
        );
        g.lineWidth = i ? 0.7 : 1;
        g.strokeStyle = ["#a5badc36", "#a5badc19", "#a5badc16"][i];
        g.stroke();
      }
      for (let i = 0; i < 72; i++) {
        let b = (i * Math.PI) / 36,
          x = Math.cos(b),
          y = Math.sin(b) * (0.125 + Math.abs(pitch) * 0.003);
        line(
          [radius, radius - (i % 6 ? 4 : 10)].map((d) => [
            origin[0] + x * d,
            origin[1] + y * d,
          ]),
          i % 6 ? "#ecf6ff40" : "#ecf6ff99",
        );
      }
    }
    const j = pose.joints;
    if (layer === 3) {
      const neck = j[2],
        head = new V(0, 1.61, 0.024).applyMatrix4(pose.matrices[2]);
      dot(xy(head), 0.091 * scale, "#b4c4d6", "#f3f9ff", 2);
      for (const ids of [
        [3, 9, 12, 6, 3],
        [0, 1, 2],
        [3, 4, 5],
        [9, 10, 11],
        [6, 7, 8],
        [12, 13, 14],
      ]) {
        g.lineCap = "round";
        g.lineJoin = "round";
        line(
          ids.map((i) => xy(j[i])),
          "#c4d1e8",
          Math.max(2, scale * 0.022),
        );
      }
      for (const q of j) dot(xy(q), scale * 0.022, "#203246", "#e2f2ff", 2);
    }
    const triplet = points(pose, metric, left);
    this.projected = viewAngle(triplet, cam);
    if (!mark) return;
    const [A, B, C] = triplet.map(xy);
    const base =
      Math.atan2(A[1] - B[1], A[0] - B[0]) + (metric === 4 ? 0 : Math.PI);
    const dest = Math.atan2(C[1] - B[1], C[0] - B[0]);
    const delta = Math.atan2(Math.sin(dest - base), Math.cos(dest - base));
    const radius = clamp(scale * 0.138, 15, 46);
    const projected = [
      B[0] + Math.cos(base) * radius * 1.5,
      B[1] + Math.sin(base) * radius * 1.5,
    ];
    g.fillStyle = colour(accent, 0.22);
    g.beginPath();
    g.moveTo(...B);
    g.arc(...B, radius, base, base + delta, delta < 0);
    g.closePath();
    g.fill();
    g.beginPath();
    g.arc(...B, radius, base, base + delta, delta < 0);
    g.strokeStyle = accent;
    g.lineWidth = 2;
    g.stroke();
    g.setLineDash([3, 4]);
    line([B, projected], accent, 1);
    g.setLineDash([]);
    line([A, B, C], colour(accent, 0.88), 1.6);
    for (const [i, m, l] of [
      [5, 4, true],
      [11, 4, false],
      [4, 0, true],
      [10, 0, false],
      [7, 1, true],
      [13, 1, false],
      [6, 3, true],
      [12, 3, false],
      [3, 2, true],
      [9, 2, false],
    ]) {
      const p = xy(j[i]);
      this.hits.push({ x: p[0] + w * index, y: p[1], m, l });
      if (!duo && !lab) dot(p, 3.4, "#edf3f9", "#15191bdb", 1.3);
    }
    for (const q of [A, C]) dot(q, 3.5, accent, "#2a3a19", 1);
    g.shadowColor = accent;
    g.shadowBlur = 12;
    dot(B, 9, colour(accent, 0.21), accent, 1.2);
    g.shadowBlur = 0;
    dot(B, 4.3, accent);
    if (!duo && w > 320) {
      const dir =
        clip.id === "pushup"
          ? xy(j[2])[0] > w / 2
            ? -1
            : 1
          : B[0] > w / 2
            ? 1
            : -1;
      const x = clamp(B[0] + dir * (radius + 56), 38, w - 82),
        y = clamp(
          clip.id === "pushup"
            ? Math.min(B[1] - 55, xy(j[2])[1] - 48)
            : B[1] - 49,
          44,
          h - 55,
        );
      const value = lab ? this.projected : angle(pose, metric, left);
      line([B, [(B[0] + x) * 0.5, y], [x, y]], colour(accent, 0.82), 1);
      g.fillStyle = "#10190ff0";
      g.beginPath();
      g.roundRect(x - 29, y - 15, 58, 30, 8);
      g.fill();
      g.strokeStyle = colour(accent, 0.58);
      g.stroke();
      g.fillStyle = accent;
      g.font = "bold 15px Arial";
      g.textAlign = "center";
      g.fillText(value == null ? "—" : Math.round(value) + "°", x, y + 5);
    }
  }
}
