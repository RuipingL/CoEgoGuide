// CoEgoGuide 3-D scene viewer, shared by the hero and the scenario cards.
// One recorded walk: a coloured LiDAR map, the Dog and Human camera paths, and the two camera frustums.
// An optional video (the scenario cards' Human/Dog views) is the clock: pair times in <base>.json count seconds from
// its first frame. Without a video the viewer runs on its own clock and loops.
// Data: <base>.json (poses, z-up world, metres) + <base>.bin (int16 xyz in cm, then uint8 rgb; rgb 0,0,0 = never seen
// by a camera). Points are pre-shuffled, so the first m points are a uniform subset.
import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';

export const C_DOG = 0xf08c32, C_HUM = 0x5aa2ff, C_ACC = 0x5fd8cc;
// Line widths as in the demo video's 3-D panels (px at an 850 px tall view, scaled to the canvas); frustum depth scaled
// with the camera distance so they keep the video's on-screen size. Chase camera: 6 m behind the dog, 1.6 m to its left,
// 3.2 m up, looking 5 m ahead of it.
const LW = { trail: 7, future: 3.5, frustum: 3.5, link: 2 }, LW_MIN = { trail: 2.5, future: 1.3, frustum: 1.3, link: 1 }, REF_H = 850;
const FOLLOW = { back: 6, side: 1.6, up: 3.2, ahead: 5, lift: 0.3 }, FRUSTUM_D = 0.6;
const HEAD_SIGMA = 1.6;   // s, Gaussian smoothing of the dog's walking direction for the chase camera
const toThree = (v, out = new THREE.Vector3()) => out.set(v.x, v.z, -v.y);
const AX_Z = new THREE.Vector3(0, 0, 1);
export function horiz(q, out) { out.copy(AX_Z).applyQuaternion(q); out.z = 0; return out.normalize(); }

async function fetchPoints(url, n, m, onProgress) {
  // xyz block (n*6 bytes) then rgb block (n*3 bytes); take the first m points of each.
  if (m < n) {
    try {
      const [a, b] = await Promise.all([
        fetch(url, { headers: { Range: `bytes=0-${m * 6 - 1}` } }),
        fetch(url, { headers: { Range: `bytes=${n * 6}-${n * 6 + m * 3 - 1}` } })]);
      if (a.status === 206 && b.status === 206) {
        const [ab, bb] = await Promise.all([a.arrayBuffer(), b.arrayBuffer()]);
        if (ab.byteLength === m * 6 && bb.byteLength === m * 3) { onProgress(1); return { xyz: new Int16Array(ab), rgb: new Uint8Array(bb) }; }
      } else { a.body && a.body.cancel(); b.body && b.body.cancel(); }
    } catch (e) { /* fall through to a full download */ }
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(url + ' ' + res.status);
  const total = n * 9, buf = new Uint8Array(total);
  let off = 0;
  if (res.body && res.body.getReader) {
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf.set(value.subarray(0, Math.max(0, total - off)), off);
      off += value.length; onProgress(Math.min(1, off / total));
    }
  } else { buf.set(new Uint8Array(await res.arrayBuffer())); }
  return { xyz: new Int16Array(buf.buffer, 0, m * 3), rgb: new Uint8Array(buf.buffer, n * 6, m * 3) };
}

const POINT_VS = `
  uniform float uScale, uSize, uR, uFar, uMin, uMax; uniform vec3 uFocus, uBg;
  varying vec3 vC;
  void main(){
    vec3 p = position * 0.01;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float seen = step(0.004, color.r + color.g + color.b);
    vec3 c = pow(color, vec3(0.85)) + 0.05;                         // lifted for the dark page, as in the demo video
    c = clamp(mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, 1.15), 0.0, 1.0);   // a little more saturation
    c = mix(vec3(0.30, 0.35, 0.43), c, seen);                        // never seen by a camera: dim blue-grey structure
    float spot = 1.0 - smoothstep(uR * 0.4, uR, length(p.xy - uFocus.xy));
    float k = mix(mix(0.18, 0.4, spot), mix(0.72, 1.0, spot), seen);
    k *= mix(0.85, 1.0, smoothstep(0.2, 1.4, p.z));                  // ground slightly darker than walls and trees
    float fog = smoothstep(uFar * 0.45, uFar, -mv.z);
    vC = mix(uBg, c, k * (1.0 - fog));
    gl_PointSize = clamp(uSize * uScale / -mv.z, uMin, uMax);
  }`;
const POINT_FS = `
  varying vec3 vC;
  void main(){ vec2 q = gl_PointCoord - 0.5; if (dot(q, q) > 0.25) discard; gl_FragColor = vec4(vC, 1.0); }`;

export class SceneViewer {
  // o: { lowEnd, reduce, maxPoints, mode, follow: {back, side, up, ahead, lift}, viewOffset(W, H, camera),
  //      tags: {dog, hum}, onFrame(viewer, now), speed, hold, observe (element whose visibility gates rendering) }
  constructor(stage, o = {}) {
    this.stage = stage; this.o = o;
    this.reduce = !!o.reduce;
    this.mode = o.mode || 'follow'; this.modeAge = 9;
    this.renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' });
    const r = this.renderer;
    r.setPixelRatio(Math.min(devicePixelRatio || 1, o.lowEnd ? 1.5 : 2));
    r.setClearColor(0x000000, 0);
    r.domElement.setAttribute('aria-hidden', 'true');
    r.domElement.style.opacity = '0';
    r.domElement.style.transition = 'opacity 1s ease';
    stage.appendChild(r.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 500);
    this.world = new THREE.Group();            // data are z-up; three.js is y-up
    this.world.rotation.x = -Math.PI / 2;
    this.scene.add(this.world);
    this.content = null;
    this.uniforms = {
      uScale: { value: 600 }, uSize: { value: o.lowEnd ? 0.075 : 0.06 }, uMin: { value: 1.5 }, uMax: { value: 4.5 },
      uFocus: { value: new THREE.Vector3() }, uR: { value: 28 },
      uBg: { value: new THREE.Color(0x0c121c) }, uFar: { value: 85 }
    };
    this.uniforms.uBg.value.convertLinearToSRGB();   // used raw in the shader
    this.pmat = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: POINT_VS, fragmentShader: POINT_FS, vertexColors: true });

    this.st = { dog: new THREE.Vector3(), hum: new THREE.Vector3(), dq: new THREE.Quaternion(), hq: new THREE.Quaternion(),
                dqS: new THREE.Quaternion(), hqS: new THREE.Quaternion(), u: 0, head: 0 };
    this.t = 0; this.T = 1; this.lastT = 0; this.ready = false; this.paused = false;   // paused: own clock stops
    this.running = false; this.visible = true; this.last = performance.now();
    this.followYaw = 0; this.lastDrag = -1e9; this.drag = null; this.lineMats = [];
    this.sph = { orbit: { theta: 0, phi: 1.12, r: o.lowEnd ? 11 : 10 }, top: { theta: 0, phi: 0.2, r: 30 } };
    this.camPos = new THREE.Vector3(); this.camTgt = new THREE.Vector3(); this.dPos = new THREE.Vector3(); this.dTgt = new THREE.Vector3();
    this.W = 1; this.H = 1;
    this._v = [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector3());

    this._setNear();
    this._bindInput();
    new ResizeObserver(() => this.resize()).observe(stage);
    this.resize();
    new IntersectionObserver(es => { this.visible = es[0].isIntersecting; if (this.visible) this.wake(); }, { threshold: 0.02 }).observe(o.observe || stage);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.wake(); });
  }

  // ------------------------------------------------------------------ data
  async load(base, video, onProgress = () => {}) {
    const token = this.token = {};
    const meta = await (await fetch(base + '.json')).json();
    const n = meta.n, m = Math.min(n, this.o.maxPoints || n);
    const pts = await fetchPoints(base + '.bin', n, m, onProgress);
    if (token !== this.token) return false;            // a newer load started meanwhile
    this._clear();
    const c = this.content = new THREE.Group();
    this.world.add(c);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Int16BufferAttribute(pts.xyz, 3));
    geo.setAttribute('color', new THREE.Uint8BufferAttribute(pts.rgb, 3, true));
    const cloud = new THREE.Points(geo, this.pmat);
    cloud.frustumCulled = false;
    c.add(cloud);
    this.cloud = cloud; this.nPts = m; this.adapt = null;

    const P = this.P = meta.pairs, N = this.N = P.length;
    this.T = P[N - 1][0];
    const dogP = P.map(p => new THREE.Vector3(p[1], p[2], p[3]));
    const humP = P.map(p => new THREE.Vector3(p[8], p[9], p[10]));
    const dogQ = this.dogQ = P.map(p => new THREE.Quaternion(p[4], p[5], p[6], p[7]));
    const humQ = this.humQ = P.map(p => new THREE.Quaternion(p[11], p[12], p[13], p[14]));
    for (let i = 1; i < N; i++) {
      if (dogQ[i].dot(dogQ[i - 1]) < 0) dogQ[i].set(-dogQ[i].x, -dogQ[i].y, -dogQ[i].z, -dogQ[i].w);
      if (humQ[i].dot(humQ[i - 1]) < 0) humQ[i].set(-humQ[i].x, -humQ[i].y, -humQ[i].z, -humQ[i].w);
    }
    // chase-camera heading: the dog's walking direction, Gaussian-smoothed over time (as in the demo video)
    const hd = this.head = new Float64Array(N);
    let prev = null;
    for (let i = 0; i < N; i++) {
      let sx = 0, sy = 0, sw = 0;
      for (let j = 0; j < N; j++) {
        const dt = P[j][0] - P[i][0];
        if (Math.abs(dt) > 3 * HEAD_SIGMA) { if (dt > 0) break; continue; }
        const a = dogP[Math.max(0, j - 1)], b = dogP[Math.min(N - 1, j + 1)], w = Math.exp(-dt * dt / (2 * HEAD_SIGMA * HEAD_SIGMA));
        const span = P[Math.min(N - 1, j + 1)][0] - P[Math.max(0, j - 1)][0] || 1;
        sx += w * (b.x - a.x) / span; sy += w * (b.y - a.y) / span; sw += w;
      }
      let h = Math.hypot(sx, sy) / sw > 0.12 ? Math.atan2(sy, sx) : (prev === null ? null : prev);   // standing still: keep
      if (h === null) { horiz(dogQ[i], this._v[0]); h = Math.atan2(this._v[0].y, this._v[0].x); }
      if (prev !== null) h = prev + Math.atan2(Math.sin(h - prev), Math.cos(h - prev));
      hd[i] = prev = h;
    }
    this.dogCurve = new THREE.CatmullRomCurve3(dogP, false, 'centripetal');
    this.humCurve = new THREE.CatmullRomCurve3(humP, false, 'centripetal');
    this.dogTrail = this._trail(this.dogCurve, C_DOG, N);
    this.humTrail = this._trail(this.humCurve, C_HUM, N);

    this.video = video || null;
    this.dogCam = this._frustum(meta.fov.dog, C_DOG, FRUSTUM_D);
    this.humCam = this._frustum(meta.fov.hum, C_HUM, FRUSTUM_D);
    // dashed Dog-Human link: a unit segment along +z, placed and stretched every frame; dashScale keeps dashes in metres
    const lg = new LineGeometry(); lg.setPositions([0, 0, 0, 0, 0, 1]);
    this.link = new Line2(lg, this._lmat(0xebf2ff, 'link', { dashed: true, dashSize: 0.07, gapSize: 0.05 }));
    this.link.computeLineDistances(); this.link.frustumCulled = false; this.link.renderOrder = 23;
    c.add(this.link);

    const box = new THREE.Box3().setFromPoints(dogP.concat(humP));
    this.centerW = box.getCenter(new THREE.Vector3());
    this.span = Math.max(box.max.x - box.min.x, box.max.y - box.min.y);
    this.sph.top.r = this.span * 1.05;

    this.st.dqS.copy(dogQ[0]); this.st.hqS.copy(humQ[0]);
    this.t = this.reduce && !video ? this.T * 0.42 : (video ? video.currentTime || 0 : 0);
    this.lastT = this.t;
    this._pose(this.t, -1);
    horiz(dogQ[0], this._v[0]);
    const f3 = toThree(this._v[0], this._v[1]), l3 = toThree(this._v[2].set(-this._v[0].y, this._v[0].x, 0), this._v[3]);
    this.sph.orbit.theta = Math.atan2(-f3.x * 0.55 + l3.x * 0.85, -f3.z * 0.55 + l3.z * 0.85);
    this._desired(); this.camPos.copy(this.dPos); this.camTgt.copy(this.dTgt);
    this.ready = true;
    this.renderer.domElement.style.opacity = '1';
    this.wake();
    return true;
  }

  _clear() {
    if (!this.content) return;
    this.content.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== this.pmat) o.material.dispose(); });
    this.world.remove(this.content);
    this.lineMats = [];
    this.content = null; this.ready = false;
  }

  _lmat(color, kind, extra = {}) {   // screen-space line, drawn over the map (as the video composites them on top)
    const m = new LineMaterial({ color, linewidth: 1, depthTest: false, depthWrite: false, ...extra });
    m.userData.kind = kind;
    this.lineMats.push(m); this._fitLine(m);
    return m;
  }
  _fitLine(m) {
    const k = m.userData.kind;
    m.resolution.set(this.W, this.H);
    m.linewidth = Math.max(LW_MIN[k], LW[k] * this.H / REF_H);
  }

  _trail(curve, color, N) {
    curve.arcLengthDivisions = Math.max(3000, N * 8);
    const segs = Math.min(4000, Math.max(1200, N * 6)), D = 1500;
    const pos = new Float32Array((segs + 1) * 3);
    curve.getSpacedPoints(segs).forEach((p, i) => p.toArray(pos, i * 3));
    const g = new LineGeometry(); g.setPositions(pos);
    const fut = new Line2(g, this._lmat(new THREE.Color(color).multiplyScalar(0.9), 'future', { dashed: true, dashSize: 0.5, gapSize: 0.4, transparent: true, opacity: 0.5 }));
    fut.computeLineDistances();
    const g2 = new LineGeometry(); g2.setPositions(pos);
    const lit = new Line2(g2, this._lmat(color, 'trail'));
    for (const [o, r] of [[fut, 20], [lit, 21]]) { o.frustumCulled = false; o.renderOrder = r; this.content.add(o); }
    const L = curve.getLengths(D);
    return { show(u) {   // u: index-uniform curve parameter -> reveal by arc length
      const x = Math.min(1, Math.max(0, u)) * D, i = Math.floor(x), f = x - i;
      const len = i >= D ? L[D] : L[i] + (L[i + 1] - L[i]) * f;
      g2.instanceCount = Math.ceil(len / L[D] * segs);
    } };
  }

  _frustum(fov, color, d) {
    const hx = Math.tan(fov[0] * Math.PI / 360) * d, hy = Math.tan(fov[1] * Math.PI / 360) * d;
    const c = [[-hx, -hy, d], [hx, -hy, d], [hx, hy, d], [-hx, hy, d]];   // optical frame: x right, y down, z forward
    const lv = [];
    for (const p of c) lv.push(0, 0, 0, ...p);
    for (let i = 0; i < 4; i++) lv.push(...c[i], ...c[(i + 1) % 4]);
    const lg = new LineSegmentsGeometry(); lg.setPositions(lv);
    const edges = new LineSegments2(lg, this._lmat(color, 'frustum'));
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.1, 18, 12), new THREE.MeshBasicMaterial({ color, depthTest: false, depthWrite: false }));
    edges.frustumCulled = false; edges.renderOrder = 22; ball.renderOrder = 24;
    const grp = new THREE.Group();
    grp.add(edges, ball);
    this.content.add(grp);
    return grp;
  }

  // ------------------------------------------------------------------ pose at time t
  _pose(t, dt) {
    const P = this.P, N = this.N, st = this.st;
    let i = 0;
    if (t > P[0][0]) { let lo = 0, hi = N - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (P[mid][0] <= t) lo = mid; else hi = mid; } i = Math.min(lo, N - 2); }
    const f = Math.min(1, Math.max(0, (t - P[i][0]) / (P[i + 1][0] - P[i][0])));
    st.u = (i + f) / (N - 1);
    st.head = this.head[i] + (this.head[i + 1] - this.head[i]) * f;
    this.dogCurve.getPoint(st.u, st.dog); this.humCurve.getPoint(st.u, st.hum);
    st.dq.slerpQuaternions(this.dogQ[i], this.dogQ[i + 1], f); st.hq.slerpQuaternions(this.humQ[i], this.humQ[i + 1], f);
    const k = dt < 0 ? 1 : 1 - Math.exp(-dt * 7);     // light smoothing of the 2 Hz orientations
    st.dqS.slerp(st.dq, k); st.hqS.slerp(st.hq, k);
  }

  // ------------------------------------------------------------------ camera
  setMode(m) {
    this.mode = m; this.modeAge = 0; this.followYaw = 0;
    if (m === 'top') this.sph.top.theta = this.sph.orbit.theta;
    this._setNear();
    this.wake();
  }
  _setNear() {   // chase camera: clip what is right next to it (canopy overhead)
    this.camera.near = this.mode === 'follow' ? 2.5 : 0.1;
    this.camera.updateProjectionMatrix();
  }

  _desired(dt = -1) {
    const st = this.st, [mid3, dog3, fwd3, left3, off] = this._v;
    toThree(this._v[5].lerpVectors(st.dog, st.hum, 0.45), mid3);
    if (this.mode === 'top') {
      toThree(this.centerW, this.dTgt);
      const s = this.sph.top;
      this.dPos.setFromSphericalCoords(s.r, s.phi, s.theta).add(this.dTgt);
    } else if (this.mode === 'follow') {
      // behind and above the dog, along its smoothed walking direction: the handler stays at its right rear
      const F = this.o.follow || FOLLOW;
      toThree(this._v[5].set(Math.cos(st.head), Math.sin(st.head), 0), fwd3);
      left3.set(fwd3.z, 0, -fwd3.x);
      toThree(st.dog, dog3);
      this.dTgt.copy(dog3).addScaledVector(fwd3, F.ahead); this.dTgt.y += F.lift;
      off.copy(fwd3).multiplyScalar(-F.back).addScaledVector(left3, F.side);
      off.applyAxisAngle(THREE.Object3D.DEFAULT_UP, this.followYaw);
      this.dPos.copy(dog3).add(off); this.dPos.y += F.up;
    } else {
      this.dTgt.copy(mid3);
      const s = this.sph.orbit;
      this.dPos.setFromSphericalCoords(s.r, s.phi, s.theta).add(this.dTgt);
    }
  }

  _bindInput() {
    const cv = this.renderer.domElement;
    cv.style.touchAction = 'pan-y';
    cv.addEventListener('pointerdown', e => { this.drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => {
      const d = this.drag;
      if (!d || e.pointerId !== d.id) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      d.x = e.clientX; d.y = e.clientY;
      if (this.mode === 'follow') this.followYaw = Math.max(-2.6, Math.min(2.6, this.followYaw - dx * 0.005));
      else {
        const s = this.sph[this.mode];
        s.theta -= dx * 0.006;
        s.phi = Math.max(this.mode === 'top' ? 0.05 : 0.35, Math.min(this.mode === 'top' ? 0.9 : 1.42, s.phi - dy * 0.005));
      }
      this.lastDrag = performance.now(); this.wake();
    });
    const end = e => { if (this.drag && e.pointerId === this.drag.id) this.drag = null; };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  }

  resize() {
    const W = this.W = this.stage.clientWidth || 1, H = this.H = this.stage.clientHeight || 1;
    this.renderer.setSize(W, H, false);
    this.camera.aspect = W / H;
    this.camera.clearViewOffset();
    if (this.o.viewOffset) this.o.viewOffset(W, H, this.camera);
    this.camera.updateProjectionMatrix();
    for (const m of this.lineMats) this._fitLine(m);
    this.uniforms.uScale.value = this.renderer.domElement.height / (2 * Math.tan(this.camera.fov * Math.PI / 360));
    const pr = this.renderer.getPixelRatio();
    const f = H / 900;   // point-size limits follow the canvas height, so small panels look like the hero
    this.uniforms.uMin.value = Math.max(1.1, 1.5 * f) * pr; this.uniforms.uMax.value = Math.max(2.4, 4.5 * f) * pr;
    this.wake();
  }

  project(v, out) { return toThree(v, out).project(this.camera); }

  // ------------------------------------------------------------------ loop
  wake() {
    if (!this.running && this.visible && !document.hidden) {
      this.running = true; this.last = performance.now(); this.adapt = null;
      requestAnimationFrame(n => this._frame(n));
    }
  }

  _frame(now) {
    if (!this.ready) { this.running = false; return; }
    const raw = (now - this.last) / 1000; this.last = now;
    const dt = Math.min(0.25, raw), dtClock = Math.min(0.5, raw);   // the walk follows real time even when frames are slow
    this._adapt(now);
    const v = this.video, o = this.o;
    const vOK = v && v.readyState >= 2 && !v.error && !this.videoBlocked;
    if (vOK) this.t = v.currentTime;
    else if (!this.paused && (!v || this.videoBlocked)) { this.t += dtClock * (o.speed || 1); if (this.t > this.T + (o.hold || 2.5)) this.t = 0; }
    const t = Math.min(this.t, this.T), jump = Math.abs(t - this.lastT) > 1.5;
    this._pose(t, jump ? -1 : dt);
    this.lastT = t;
    this.modeAge += dt;

    if (!this.reduce && !this.drag && now - this.lastDrag > 3500) {
      if (this.mode === 'orbit') this.sph.orbit.theta += dt * 0.06;
      if (this.mode === 'top') this.sph.top.theta += dt * 0.03;
      if (this.mode === 'follow') this.followYaw *= Math.exp(-dt * 1.2);
    }
    this._desired(jump ? -1 : dt);
    const rate = this.modeAge < 1.8 ? 2.0 : (this.mode === 'follow' ? 3.2 : 7);
    const k = jump ? 1 : 1 - Math.exp(-dt * rate);
    this.camPos.lerp(this.dPos, k); this.camTgt.lerp(this.dTgt, k);
    this.camera.position.copy(this.camPos); this.camera.lookAt(this.camTgt);

    const st = this.st, U = this.uniforms;
    U.uFocus.value.lerpVectors(st.dog, st.hum, 0.5);
    U.uR.value += ((this.mode === 'top' ? this.span * 0.9 : 28) - U.uR.value) * k;
    U.uFar.value = this.mode === 'top' ? this.span * 3 : 85;

    this.dogCam.position.copy(st.dog); this.dogCam.quaternion.copy(st.dqS);
    this.humCam.position.copy(st.hum); this.humCam.quaternion.copy(st.hqS);
    const dv = this._v[4].subVectors(st.hum, st.dog), len = dv.length() || 1e-3;
    this.link.position.copy(st.dog); this.link.quaternion.setFromUnitVectors(AX_Z, dv.divideScalar(len));
    this.link.scale.set(1, 1, len); this.link.material.dashScale = len;
    this.dogTrail.show(st.u); this.humTrail.show(st.u);

    this.renderer.render(this.scene, this.camera);
    if (o.tags) { this._tag(o.tags.dog, st.dog, 'below'); this._tag(o.tags.hum, st.hum, 'right'); }
    if (o.onFrame) o.onFrame(this, now);

    if (this.visible && !document.hidden) requestAnimationFrame(n => this._frame(n)); else this.running = false;
  }

  // Slow frames (software rendering, weak GPU): first drop to pixel ratio 1, then halve the points (they are shuffled,
  // so any prefix is a uniform subset), down to 150k. Measured over 1.5 s windows while running.
  _adapt(now) {
    const a = this.adapt || (this.adapt = { t0: now, n: -3 });   // skip the first frames (shader compile, uploads)
    if (++a.n <= 0) { a.t0 = now; return; }
    if (now - a.t0 < 1500) return;
    const fps = a.n * 1000 / (now - a.t0);
    a.t0 = now; a.n = 0;
    if (fps >= 30 || !this.cloud) return;
    if (this.renderer.getPixelRatio() > 1) { this.renderer.setPixelRatio(1); this.resize(); return; }
    const g = this.cloud.geometry, cur = Math.min(g.drawRange.count, this.nPts);
    if (cur > 150000) g.setDrawRange(0, Math.max(150000, Math.floor(cur / 2)));
  }

  _tag(el, v, side) {
    if (!el) return;
    const p = this.project(v, this._v[4]);
    if (p.z > 1 || Math.abs(p.x) > 1.05 || Math.abs(p.y) > 1.05) { el.style.opacity = '0'; return; }
    const x = (p.x + 1) / 2 * this.W, y = (1 - p.y) / 2 * this.H;
    el.style.opacity = '1';
    if (side === 'right' && x + 26 + el.offsetWidth > this.W) side = 'left';   // keep the tag inside the canvas
    el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) ` + (side === 'right' ? 'translate(18px,-50%)'
      : side === 'left' ? 'translate(calc(-100% - 18px),-50%)' : side === 'below' ? 'translate(-50%,55%)' : 'translate(-50%,-145%)');
  }
}
