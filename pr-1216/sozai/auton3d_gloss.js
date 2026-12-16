// オートンの3D（three.js r128）。設計図（金融AIカレッジ/集客/オートン設計図_1212/robo3d.js）の形を、そのまま部品にしたもの。
// 使い方： var a = makeAuton(箱の要素, {drag:true});  a.setMove('walk'); a.setProp('hand'); a.turn(-1); a.yaw(0);
// WebGL が使えないときは null を返す（呼ぶ側で、絵に切りかえる）。
window.makeAuton = function (box, opt) {
opt = opt || {};
if (!window.THREE) return null;
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { return null; }
const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
box.prepend(renderer.domElement);
const scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, .1, 100);
scene.add(new T.HemisphereLight(0xffffff, 0xcfe4e4, .62));
const sun = new T.DirectionalLight(0xffffff, .55); sun.position.set(-4, 7, 7); scene.add(sun);
const key2 = new T.DirectionalLight(0xffffff, .35); key2.position.set(5, 4, 8); scene.add(key2);
const rim = new T.DirectionalLight(0xdffcff, .45); rim.position.set(0, 5, -8); scene.add(rim);

// 水彩のにじみ
const wash = (base, spots) => {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 46; i++) {
    const x = r() * 512, y = r() * 512, R = 40 + r() * 100, col = spots[i % spots.length];
    for (const dx of [-512, 0, 512]) {
      const gr = g.createRadialGradient(x + dx, y, R * .2, x + dx, y, R);
      gr.addColorStop(0, col + '30'); gr.addColorStop(.85, col + '22'); gr.addColorStop(1, col + '00');
      g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    }
  }
  const t = new T.CanvasTexture(c); t.wrapS = T.RepeatWrapping; return t;
};
const mat = (base, spots) => new T.MeshLambertMaterial({ map: wash(base, spots) });
const ph = (c, sp, sh) => new T.MeshPhongMaterial({ color: c, specular: sp, shininess: sh });
const M = {
  body: ph(0x3FA6A6, 0xBFEDEE, 110),
  dark: ph(0x2E8584, 0x9ADCDD, 100),
  face: ph(0xE6F6F5, 0xFFFFFF, 160),
  gold: ph(0xE2AC45, 0xFFF0C0, 120),
  ink: new T.MeshPhongMaterial({ color: 0x1E3437, specular: 0x667777, shininess: 80 }),
  eye: new T.MeshPhongMaterial({ color: 0x1B2426, specular: 0xFFFFFF, shininess: 200, side: T.DoubleSide }),
  grey: ph(0xC9CFCD, 0xFFFFFF, 120),
  line: new T.MeshBasicMaterial({ color: 0x24484C, side: T.BackSide, visible: false })
};
const inked = (geo, m, w = .026) => { // 細い輪郭線つきの部品
  const g = new T.Group(); g.add(new T.Mesh(geo, m));
  const o = geo.clone(), p = o.attributes.position, n = o.attributes.normal;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * w, p.getY(i) + n.getY(i) * w, p.getZ(i) + n.getZ(i) * w);
  g.add(new T.Mesh(o, M.line)); return g;
};
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
const lathe = (pts, sz = 1) => {
  const c = new T.CatmullRomCurve3(pts.map(p => V(p[0], p[1], 0))).getPoints(40).map(p => new T.Vector2(Math.max(p.x, 0), p.y));
  const g = new T.LatheGeometry(c, 48); g.scale(1, 1, sz); return g;
};

const root = new T.Group(), mid = new T.Group(), rig = new T.Group();
scene.add(root); root.add(mid); mid.position.y = 2.6; mid.add(rig); rig.position.y = -2.6;

// 頭
const H = { x: 1.68, y: 1.43, z: 1.4, n: 2.5 };
const headGeo = new T.SphereGeometry(1, 64, 48);
{ const p = headGeo.attributes.position, nn = headGeo.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const d = [p.getX(i), p.getY(i), p.getZ(i)], s = Math.pow(d.reduce((a, v) => a + Math.pow(Math.abs(v), H.n), 0), -1 / H.n);
    const q = d.map(v => v * s), h = [H.x, H.y, H.z];
    p.setXYZ(i, q[0] * h[0], q[1] * h[1], q[2] * h[2]);
    const g = V(...q.map((v, k) => Math.sign(v) * Math.pow(Math.abs(v), H.n - 1) / h[k])).normalize();
    nn.setXYZ(i, g.x, g.y, g.z);
  } }
const hz = (x, y) => H.z * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x / H.x), H.n) - Math.pow(Math.abs(y / H.y), H.n)), 1 / H.n);
const se = (a, n) => { const c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.pow(Math.abs(c), 2 / n), Math.sign(s) * Math.pow(Math.abs(s), 2 / n)]; };
const patch = (cx, cy, w, h, n, off) => { // 頭の丸みに沿って貼る面
  const pos = [], uv = [], idx = [], A = 64, R = 14;
  for (let r = 0; r <= R; r++) for (let a = 0; a <= A; a++) {
    const [c, s] = se(a / A * Math.PI * 2, n), x = cx + c * w * r / R, y = cy + s * h * r / R;
    pos.push(x, y, hz(x, y) + off); uv.push(.5 + c * .5 * r / R, .5 + s * .5 * r / R);
    if (r < R && a < A) { const i = r * (A + 1) + a, j = i + A + 1; idx.push(i, j, j + 1, i, j + 1, i + 1); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals(); { const n = g.attributes.normal; let z = 0; for (let i = 0; i < n.count; i++) z += n.getZ(i); if (z < 0) { for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); } } // 顔が黒くならないよう、面の向きを手前に
  return g;
};
const tube = (f, w, closed) => {
  const p = []; for (let i = 0; i <= 60; i++) { if (closed && i === 60) break; const [x, y] = f(i / 60); p.push(V(x, y, hz(x, y) + .035)); }
  return new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(p, !!closed), 120, w, 8, !!closed), M.ink);
};
const head = at(new T.Group(), 0, 2.86, 0); rig.add(head);
const hg = at(new T.Group(), 0, 1.36, 0); head.add(hg);
hg.add(inked(headGeo, M.body));
hg.add(new T.Mesh(patch(0, -.08, 1.27, 1.06, 3, .02), M.face));
hg.add(tube(t => { const [c, s] = se(t * Math.PI * 2, 3); return [c * 1.27, -.08 + s * 1.06]; }, .014, true));
const open = new T.Group(), shut = new T.Group(); hg.add(open, shut);
for (const x of [-.72, .72]) {
  open.add(new T.Mesh(patch(x, .03, .135, .185, 2, .04), M.eye));
  shut.add(tube(t => [x + (t - .5) * .42, -.04 + Math.sin(t * Math.PI) * .17], .03));
}
const smile = tube(t => [(t - .5) * .52, -.42 - Math.sin(t * Math.PI) * .13], .022); hg.add(smile);
const flat = tube(t => [(t - .5) * .34, -.48 + Math.sin(t * Math.PI) * .02], .022); hg.add(flat);
// アンテナ
const ant = at(new T.Group(), 0, 1.38, 0); hg.add(ant);
{ const c = new T.CatmullRomCurve3([V(0, 0, 0), V(.02, .2, 0), V(.1, .4, 0)]);
  ant.add(inked(new T.TubeGeometry(c, 20, .05, 12), M.dark, .02)); }
const ball = at(inked(new T.SphereGeometry(.18, 32, 24), M.gold, .02), .13, .54, 0); ant.add(ball);
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,206,92,.95)'); r.addColorStop(.35, 'rgba(255,206,92,.45)'); r.addColorStop(1, 'rgba(255,206,92,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
const glow = new T.Sprite(new T.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false })); glow.scale.set(1.5, 1.5, 1); glow.position.copy(ball.position); ant.add(glow);

// 体・足・腕
rig.add(inked(lathe([[0, .5], [.62, .54], [1.1, .86], [1.33, 1.45], [1.2, 2.15], [.98, 2.65], [.72, 2.95], [0, 3.02]], .9), M.body));
const limb = (x, y, pts, m) => { const g = at(new T.Group(), x, y, 0); g.add(inked(lathe(pts), m)); rig.add(g); return g; };
const legP = [[0, -.78], [.3, -.77], [.43, -.6], [.45, -.2], [.4, .2], [0, .35]];
const lL = limb(-.56, .78, legP, M.dark), lR = limb(.56, .78, legP, M.dark);
const armP = [[0, -1.72], [.2, -1.68], [.34, -1.4], [.35, -.95], [.29, -.4], [.2, -.02], [0, .1]];
const aL = limb(-1.02, 2.52, armP, M.body), aR = limb(1.02, 2.52, armP, M.body);
for (const [a, s] of [[aL, 1], [aR, -1]]) { const t = inked(new T.SphereGeometry(.13, 20, 16), M.body); t.scale.set(1, 1.5, 1); a.add(at(t, s * .28, -1.42, .12)); }

// そろばん（持ち方3つ：手に持つ・背負う・乗る）
const bead = r => lathe([[0, -.62 * r], [.4 * r, -.55 * r], [r, 0], [.4 * r, .55 * r], [0, .62 * r]]);
const beadG = bead(.12);
const abacus = () => {
  const h = new T.Group(), bx = (w, t, x, y) => h.add(at(inked(new T.BoxGeometry(w, t, .16), M.gold, .018), x, y, 0));
  bx(2.1, .1, 0, .6); bx(2.1, .1, 0, -.6); bx(.1, 1.3, -1.02, 0); bx(.1, 1.3, 1.02, 0); bx(2, .07, 0, .24);
  for (let i = 0; i < 6; i++) { const x = -.78 + i * .312;
    h.add(at(new T.Mesh(new T.CylinderGeometry(.014, .014, 1.2, 8), M.grey), x, 0, 0));
    [.4, -.16, -.27, -.38, -.49].forEach(y => h.add(at(new T.Mesh(beadG, i === 2 ? M.gold : M.grey), x, y, 0))); }
  return h;
};
const P = { hand: new T.Group(), back: new T.Group(), ride: new T.Group() };
for (const k in P) rig.add(P[k]);
{ const h = at(abacus(), 1.06, 1.28, 1.22); h.rotation.set(0, .62, -.16); P.hand.add(h); }
{ const h = at(abacus(), 0, 1.72, -1.42); h.rotation.set(.06, Math.PI, 0); P.back.add(h);
  for (const s of [-1, 1]) { const c = new T.CatmullRomCurve3([V(s * .6, 2.3, -1.3), V(s * .72, 2.66, -.3), V(s * .74, 2.45, .78), V(s * .8, 1.7, 1.08), V(s * 1.14, 1.05, .5), V(s * 1.05, 1.1, -.5), V(s * .7, 1.2, -1.3)]);
    P.back.add(new T.Mesh(new T.TubeGeometry(c, 60, .05, 8), M.gold)); } }
{ const h = at(abacus(), 0, .28, .35); h.rotation.x = -Math.PI / 2; h.scale.set(1.75, 2.1, 1.3); P.ride.add(h); }

// 足もとの影と、浮くときの光の輪
const shTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 10, 64, 64, 64);
  r.addColorStop(0, 'rgba(70,92,94,.34)'); r.addColorStop(.7, 'rgba(70,92,94,.2)'); r.addColorStop(1, 'rgba(70,92,94,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
const sh = new T.Mesh(new T.PlaneGeometry(4, 3), new T.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = .005; scene.add(sh);
const ring = new T.Mesh(new T.TorusGeometry(.95, .035, 10, 72), new T.MeshBasicMaterial({ color: 0xE9B44C, transparent: true })); ring.rotation.x = Math.PI / 2; rig.add(at(ring, 0, -.28, 0));


// 動き。数字は目標の角度で、毎コマなめらかに近づける
const still = !!opt.still;
const S = Math.sin, A = Math.abs;
const rest = { y: 0, rx: 0, rz: 0, hx: 0, hz: 0, hy: 0, lz: -.3, lx: 0, az: .3, ax: 0, l1: 0, l2: 0, gl: 0, rg: 0, an: 0, cy: 4.5 };
const moves = {
  stand: t => ({ y: 0, hz: S(t * 1.1) * .02 }),
  hello: t => ({ lz: -2.25 + S(t * 7) * .22, hz: .09, rz: S(t * 2.2) * .02 }),
  bow: t => ({ rx: .2, hx: .62, lz: -.16, az: .16, shut: 1, an: .1 }),
  guide: t => ({ lz: -1.62 + S(t * 2) * .05, lx: -.25, hy: -.28, hz: .05, rz: .04 }),
  think: t => ({ lx: -2.1, lz: .45, hz: -.15 + S(t * 1.3) * .03, hx: -.07, an: S(t * 2.4) * .22, gl: .55 + S(t * 3) * .35, flat: 1 }),
  happy: t => ({ y: A(S(t * 4.2)) * .75, lz: -2.5 + S(t * 8) * .12, az: 2.5 - S(t * 8) * .12, gl: .6, shut: 1, an: S(t * 8) * .18 }),
  walk: t => ({ y: A(S(t * 9)) * .12, l1: S(t * 9) * .55, l2: -S(t * 9) * .55, lx: -S(t * 9) * .5, ax: S(t * 9) * .5, rz: S(t * 9) * .05, hz: S(t * 9) * .03 }),
  hover: t => ({ y: .75 + S(t * 1.9) * .16, lz: -.62 + S(t * 1.9) * .07, az: .62 - S(t * 1.9) * .07, l1: .14, l2: .06, gl: .75 + S(t * 1.9) * .2, rg: 1, rz: S(t * .95) * .04 }),
  fly: t => ({ cy: 10.5, y: .75 + S(t * 1.7) * .2, rx: -.1 + S(t * 1.7) * .05, rz: S(t * 1.1) * .07, l1: -1.35, l2: -1.35, lx: -1.5, lz: -.12, az: .75, ax: -.25, gl: 1, hz: S(t * 1.1) * -.05 })
};
let cur = { ...rest }, move = 'stand', prop = 'hand', yaw = opt.yaw || 0, goal = null, t0 = 0, held = 0, seen = true, alive = true;
const showP = () => { const n = move === 'fly' ? 'ride' : prop; for (const k in P) P[k].visible = k === n; held = n === 'hand'; };
const setProp = k => { prop = k; showP(); };
const setMove = k => { if (!moves[k]) return; move = k; t0 = 0; showP(); };
const turn = a => { const k = Math.round((yaw - a) / (2 * Math.PI)); goal = a + k * 2 * Math.PI; };
const cv = renderer.domElement;
if (opt.drag) {
  let drag = null; cv.style.touchAction = 'pan-y'; cv.style.cursor = 'grab';
  cv.addEventListener('pointerdown', e => { drag = e.clientX; try { cv.setPointerCapture(e.pointerId); } catch (x) {} goal = null; });
  cv.addEventListener('pointermove', e => { if (drag === null) return; yaw += (e.clientX - drag) * .012; drag = e.clientX; });
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { drag = null; });
}
let camD = 19;
const size = () => { const w = box.clientWidth || 1, h = box.clientHeight || 1; renderer.setSize(w, h, false); cam.aspect = w / h;
  camD = Math.max(opt.dist || 20, 13.6 / Math.min(1, w / h)); cam.updateProjectionMatrix(); };
if (window.ResizeObserver) new ResizeObserver(size).observe(box); size();
if (window.IntersectionObserver) new IntersectionObserver(e => { seen = e[0].isIntersecting; }).observe(box);
let last = performance.now();
const draw = dt => {
  const w = { ...rest, flat: 0, shut: 0, ...moves[move](t0) };
  if (held && move !== 'bow') { w.az = .46; w.ax = -.5; } // 手に持つと、片手が必ずふさがる
  if (held && move === 'bow') { w.az = .46; w.ax = -.5; }
  const k = dt < 0 ? 1 : 1 - Math.exp(-dt * 11);
  for (const n in rest) cur[n] += (w[n] - cur[n]) * k;
  if (goal !== null) { yaw += (goal - yaw) * (dt < 0 ? 1 : 1 - Math.exp(-dt * 6)); }
  const up = cur.y * .62; // 浮いたときも、頭が切れないように、目線を少し上げる
  cam.position.set(0, cur.cy + up, Math.sqrt(camD * camD - Math.pow(cur.cy - 3.35, 2))); cam.lookAt(0, 3.4 + up, 0);
  root.rotation.y = yaw; root.position.y = cur.y; mid.rotation.set(cur.rx, 0, cur.rz);
  head.rotation.set(cur.hx, cur.hy, cur.hz); ant.rotation.z = cur.an;
  aL.rotation.set(cur.lx, 0, cur.lz); aR.rotation.set(cur.ax, 0, cur.az); lL.rotation.x = cur.l1; lR.rotation.x = cur.l2;
  glow.material.opacity = cur.gl; ring.material.opacity = cur.rg; ring.visible = cur.rg > .02; ring.scale.setScalar(.92 + S(t0 * 1.9) * .06);
  open.visible = !w.shut; shut.visible = !!w.shut; smile.visible = !w.flat; flat.visible = !!w.flat;
  const f = 1 - Math.min(.45, cur.y * .3); sh.scale.set(f, f, f); sh.material.opacity = f;
  renderer.render(scene, cam);
};
const frame = now => {
  if (!alive) return; requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now; if (!seen) return;
  t0 += dt; draw(dt);
};
showP();
if (still) { t0 = .4; draw(-1); } else requestAnimationFrame(frame);
return { setProp, setMove, turn, yaw: a => { yaw = a; goal = null; }, snap: (m, a) => { setMove(m); if (a !== undefined) { yaw = a; goal = null; } t0 = .4; draw(-1); }, stop: () => { alive = false; }, el: cv };
};
