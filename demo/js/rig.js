// Übersetzt Tasten und Mausbewegung in Handbewegungen.
import * as THREE from '../lib/three.module.min.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0), clamp = THREE.MathUtils.clamp;
const TIPS = ['thumb', 'index', 'middle', 'ring', 'pinky'];

// Welche Finger eine Taste drücken dürfen, bester zuerst. Links ist auf WASD ausgelegt.
const LEFT = {}, RIGHT = {};
const put = (o, f, keys) => keys.split(' ').forEach(k => { o[k] = f; });
put(LEFT, ['pinky'], 'Shift Ctrl Caps Tab < ^ Win'); put(LEFT, ['thumb'], 'Space Alt');
put(LEFT, ['ring', 'middle'], 'A Q Y 1 Esc F1'); put(LEFT, ['middle', 'ring', 'index'], 'W S 2 F2 X'); put(LEFT, ['middle', 'index'], '3 F3');
put(LEFT, ['index', 'middle'], 'D E 4 F4'); put(LEFT, ['index'], 'R F T G C V B N H Z 5 6 7 8 9 0 F5 F6 F7 F8 F9 F10 F11 F12 AltGr');
put(RIGHT, ['index'], '7 8 Z U H J N M F6 F7 F8'); put(RIGHT, ['middle'], '9 I K , F9 F10 Up'); put(RIGHT, ['ring'], '0 O L . F11 Down Ende');
put(RIGHT, ['pinky'], 'ß ´ P Ü + Ö Ä # - Enter Back RShift RCtrl Entf BildAuf BildAb Right F12 Druck'); put(RIGHT, ['index'], 'Left'); put(RIGHT, ['thumb'], 'AltGr Fn');
const HOME_L = { thumb: 'Space', index: 'D', middle: 'W', ring: 'A', pinky: 'Shift' };
const HOME_R = { thumb: 'Space', index: 'J', middle: 'K', ring: 'L', pinky: 'Ö' };

class Finger {
  constructor() { this.p = V(); this.v = V(); this.held = []; this.lift = 0; this.key = null; this.from = V(); }
  spring(t, w, dt) { // kritisch gedämpft
    const e = Math.exp(-w * dt);
    for (const a of ['x', 'y', 'z']) { const d = this.p[a] - t[a], j = (this.v[a] + w * d) * dt; this.p[a] = t[a] + (d + j) * e; this.v[a] = (this.v[a] - w * j) * e; }
  }
}
const damp = (o, k, t, w, dt) => { o[k] += (t - o[k]) * (1 - Math.exp(-w * dt)); };

// Wo Tastatur und Maus im Bild liegen (cm, Bildmitte = 0). x: links/rechts, z: oben/unten. Die Hände gehen mit.
export const KB = { x: -14.8, z: .05 }, MOUSE = { x: 24.6, z: 2.6 };
// Haltung der Hände (cm / Radiant), bezogen auf Tastatur und Maus
export const POSE = {
  lx: -9.8, ly: 4.3, lz: 17.6, lp: .3, lyaw: -.1, lr: -.05, // linkes Handgelenk: Ort, Neigung, Drehung, Kippung
  mx: 1.0, my: 3.1, mz: 13.0, mp: .27, myaw: .06, mr: -.12,   // rechte Hand relativ zur Maus
  kx: 5.5, ky: 4.3, kz: 16.5, kp: .28, // rechte Hand beim Tippen
  hover: .16,
};

export class Rig {
  constructor(L, R, kb, mouse) {
    Object.assign(this, { L, R, kb, mouse });
    this.sens = 1; this.pose = { ...POSE }; this.t = 0; this.keys = new Map(); // Taste -> {hand, finger, t, up}
    this.fl = Object.fromEntries(TIPS.map(n => [n, new Finger()])); this.fr = Object.fromEntries(TIPS.map(n => [n, new Finger()]));
    this.wl = V(); this.shiftL = V();
    this.m = { x: 0, z: 0, vx: 0, vz: 0, tx: 0, tz: 0, lift: 0, yaw: 0, state: 'on', last: -9, speed: 0 };
    this.mouseHome = V(MOUSE.x, 0, MOUSE.z);
    this.btn = { L: 0, R: 0, M: 0, S1: 0, S2: 0 }; this.btnUp = {}; this.btnT = {}; this.wheelT = -9; this.wheelV = 0; this.wheelA = 0;
    this.onKb = 0; this.rightKb = false; this.lastRight = -9;
    this.wr = V(); this.shiftR = V(); this.corrL = V(); this.corrR = V(); this.first = true;
  }
  key(name, down) {
    const k = this.kb.keys[name]; if (!k) return;
    if (!down) { const s = this.keys.get(name); if (s) s.up = Math.max(this.t, s.t + .075); return; }
    const old = this.keys.get(name); if (old) { old.up = null; old.t = this.t; return; }
    let hand = 'L';
    if (RIGHT[name] && (!LEFT[name] || (this.rightKb && 'ZHN7890'.includes(name)) || (this.t - this.m.last > 1.2 && 'ZHN7890'.includes(name))) && this.t - this.m.last > .35) hand = 'R';
    const set = hand === 'L' ? this.fl : this.fr;
    const opts = (hand === 'L' ? LEFT[name] : RIGHT[name]) ?? ['index'];
    const f = opts.find(n => !set[n].held.length) ?? opts[0];
    if (hand === 'R') { this.rightKb = true; this.lastRight = this.t; }
    set[f].held.push(name); this.keys.set(name, { hand, finger: f, t: this.t, up: null });
  }
  mouseMove(dx, dy, wheel) {
    if (dx || dy) {
      const c = .0042 * this.sens; this.m.tx += dx * c; this.m.tz += dy * c; this.m.last = this.t; this.m.speed += Math.hypot(dx, dy) * c;
      if (this.t - this.lastRight > .25) this.rightKb = false;
    }
    if (wheel) { this.wheelT = this.t; this.wheelV += wheel * 9; this.m.last = this.t; }
  }
  button(b, down) {
    if (!(b in this.btn)) return;
    if (down) { this.btn[b] = 1; this.btnT[b] = this.t; this.btnUp[b] = null; this.m.last = this.t; this.rightKb = false; }
    else if (this.btn[b]) this.btnUp[b] = Math.max(this.t, (this.btnT[b] ?? 0) + .06);
  }

  step(dt) {
    this.t += dt; const t = this.t;
    for (const [name, s] of this.keys) if (s.up !== null && t >= s.up) {
      const f = (s.hand === 'L' ? this.fl : this.fr)[s.finger]; f.held = f.held.filter(k => k !== name); this.keys.delete(name);
      if (s.hand === 'R') this.lastRight = t;
    }
    for (const b in this.btn) if (this.btnUp[b] != null && t >= this.btnUp[b]) { this.btn[b] = 0; this.btnUp[b] = null; }
    if (this.rightKb && t - this.lastRight > 1.6 && ![...this.keys.values()].some(s => s.hand === 'R')) this.rightKb = false;
    this.stepMouse(dt); this.stepLeft(dt); this.stepRight(dt); this.stepKeys(dt); this.first = false;
  }

  stepMouse(dt) {
    const m = this.m, RX = 7, RZ = 5.2;
    if (m.state === 'on' && Math.hypot(m.tx / RX, m.tz / RZ) > 1) { m.state = 'lift'; m.lt = this.t; m.sx = m.x; m.sz = m.z; m.ex = -m.tx * .35; m.ez = -m.tz * .3; }
    if (m.state === 'lift') { // Maus anheben und zurücksetzen, wie beim echten Spielen
      const q = (this.t - m.lt) / .2, s = q * q * (3 - 2 * q);
      m.x = m.sx + (m.ex - m.sx) * s; m.z = m.sz + (m.ez - m.sz) * s; m.lift = Math.sin(Math.min(1, q) * Math.PI) * .9;
      if (q >= 1) { m.state = 'on'; m.tx = m.x = m.ex; m.tz = m.z = m.ez; m.lift = 0; }
    } else {
      const leak = Math.min(1, m.speed * .008); m.tx *= 1 - leak; m.tz *= 1 - leak;
      damp(m, 'x', m.tx, 55, dt); damp(m, 'z', m.tz, 55, dt);
    }
    m.speed *= Math.exp(-14 * dt);
    const g = this.mouse.group, x = this.mouseHome.x + m.x, z = this.mouseHome.z + m.z;
    m.yaw = -Math.atan2(x - MOUSE.x - 2.4, 40) - .02 + Math.sin(this.t * .31) * .006;
    g.position.set(x, m.lift, z); g.rotation.set(-m.lift * .05, m.yaw, 0); g.updateMatrixWorld(true);
    for (const [i, b] of [['x', 'L'], ['y', 'R']]) damp(this.mouse.click, i, this.btn[b], 90, dt);
    this.wheelA += this.wheelV * dt; this.wheelV *= Math.exp(-16 * dt); this.mouse.wheel.rotation.x = this.wheelA;
  }

  /** gemeinsame Fingerlogik für eine Hand auf der Tastatur */
  fingersOnKeys(set, home, shift, blend, dt, mouseTargets) {
    const T = _t, K = this.kb;
    for (const n of TIPS) {
      const f = set[n], key = f.held[f.held.length - 1];
      let w = 34;
      if (key) {
        K.point(key, 0, T, set === this.fr); const d = Math.hypot(T.x - f.p.x, T.z - f.p.z);
        T.y += d > .75 ? Math.min(1.1, d * .45) : -.34; w = d > .75 ? 60 : 85; // erst hin, dann drücken
      } else {
        K.point(home[n], n === 'thumb' ? .1 : this.pose.hover, T, set === this.fr); T.x += shift.x * .9; T.z += shift.z * .9;
        const i = TIPS.indexOf(n); T.y += .09 * Math.sin(this.t * (.7 + i * .13) + i * 2) + .05; T.x += .05 * Math.sin(this.t * .43 + i);
        if (f.key) f.lift = .55; f.lift *= Math.exp(-7 * dt); T.y += f.lift; T.y += Math.min(.8, Math.hypot(T.x - f.p.x, T.z - f.p.z) * .3);
      }
      f.key = key ?? null;
      if (mouseTargets) { T.lerp(mouseTargets[n], 1 - blend); T.y += Math.sin(blend * Math.PI) * 3; if (blend < 1) w = blend === 0 ? 400 : 120; }
      if (this.first) f.p.copy(T); f.spring(T, w, dt);
    }
  }
  reachShift(set, home, out, dt, w) { // Hand wandert mit, wenn Tasten weit weg sind
    let x = 0, z = 0, n = 0;
    for (const f of TIPS) { const k = set[f].held.at(-1); if (!k || f === 'thumb') continue; this.kb.point(k, 0, _a); this.kb.point(home[f], 0, _b); const dx = _a.x - _b.x, dz = _a.z - _b.z, d = Math.hypot(dx, dz), q = clamp((d - 1.2) / 3.5, 0, 1); x += dx * q; z += dz * q; n += Math.max(.35, q); }
    if (n) { x /= n; z /= n; }
    damp(out, 'x', x, w, dt); damp(out, 'z', z, w, dt);
  }
  /** Hand rutscht nach, solange ein drückender Finger die Taste nicht ganz erreicht */
  follow(hand, set, c, dt) {
    let any = false;
    for (const n of TIPS) if (set[n].held.length && n !== 'thumb') { any = true; const m = hand.f[n].miss; c.x += m.x * 16 * dt; c.z += m.z * 16 * dt; }
    const e = Math.exp(-(any ? .3 : 7) * dt); c.x = clamp(c.x * e, -4, 4); c.z = clamp(c.z * e, -4, 4);
  }
  pressBob(set) { let b = 0; for (const n of TIPS) if (set[n].held.length) b += .07; return Math.min(.2, b); }

  stepLeft(dt) {
    this.reachShift(this.fl, HOME_L, this.shiftL, dt, 15);
    const s = this.shiftL, t = this.t;
    const P = this.pose; _p.set(KB.x + P.lx, P.ly, KB.z + P.lz); _p.x += s.x * .85 + .1 * Math.sin(t * .37); _p.z += s.z * .8 + .08 * Math.sin(t * .29 + 1); _p.x += this.corrL.x; _p.z += this.corrL.z; _p.y += .06 * Math.sin(t * .9) - this.pressBob(this.fl);
    if (this.first) this.wl.copy(_p); for (const a of ['x', 'y', 'z']) damp(this.wl, a, _p[a], 22, dt);
    _e.set(P.lp + s.z * .012, P.lyaw - s.x * .02 + .012 * Math.sin(t * .33), P.lr, 'YXZ'); _q.setFromEuler(_e);
    this.L.setWrist(this.wl, _q, _b.set(KB.x - 8.7 + s.x * .35, 2.5, KB.z + 44.6));
    this.fingersOnKeys(this.fl, HOME_L, s, 1, dt);
    for (const n of TIPS) this.L.reach(n, this.fl[n].p);
    this.follow(this.L, this.fl, this.corrL, dt);
  }

  stepRight(dt) {
    const target = this.rightKb ? 1 : 0, sp = dt / .24;
    this.onKb = clamp(this.onKb + clamp(target - this.onKb, -sp, sp), 0, 1); const b = this.onKb * this.onKb * (3 - 2 * this.onKb);
    this.reachShift(this.fr, HOME_R, this.shiftR, dt, 15);
    const g = this.mouse.group, m = this.m, B = this.btn, scroll = this.t - this.wheelT < .22;
    const at = (x, y, z) => _m.set(x, y, z).applyMatrix4(g.matrixWorld).clone();
    const wig = scroll ? Math.sin((this.t - this.wheelT) * 30) * .45 : 0, c = this.mouse.click;
    const mt = {
      index: at(-1.3, 2.85 - c.x * .16 - (B.L ? .06 : 0) + .02 * Math.sin(this.t * .8), -4.5),
      middle: scroll || B.M ? at(.1, 3.75 - (B.M ? .2 : 0), -3.2 + wig) : at(1.4, 2.85 - c.y * .16 - (B.R ? .06 : 0), -4.7),
      ring: at(3.25, 1.9, -2.6), pinky: at(3.35, 1.05, -.2),
      thumb: B.S1 ? at(-3.15, 2.2, .7) : B.S2 ? at(-3.15, 2.2, -1.5) : at(-3.25, 1.3, -1.2),
    };
    const s = this.shiftR;
    const wm = at(this.pose.mx, this.pose.my, this.pose.mz); const wk = _c.set(KB.x + this.pose.kx + this.corrR.x + s.x * .95, this.pose.ky - this.pressBob(this.fr), KB.z + this.pose.kz + this.corrR.z + s.z * .9);
    this.wr.copy(wm).lerp(wk, b); this.wr.y += Math.sin(b * Math.PI) * 2.5 - (B.L || B.R ? .03 : 0);
    _q.setFromEuler(_e.set(this.pose.mp, m.yaw + this.pose.myaw, this.pose.mr, 'YXZ')); _q2.setFromEuler(_e.set(this.pose.kp, .2, .04, 'YXZ')); _q.slerp(_q2, b);
    this.R.setWrist(this.wr, _q, _b.set((MOUSE.x + 3.4) * (1 - b) + (KB.x + 16.8) * b, 2.5, 44));
    this.fingersOnKeys(this.fr, HOME_R, s, b, dt, mt);
    for (const n of TIPS) this.R.reach(n, this.fr[n].p);
    this.follow(this.R, this.fr, this.corrR, dt);
  }

  stepKeys(dt) { // Tasten folgen der Fingerkuppe, damit beides zusammenpasst
    const P = this.kb.press;
    for (const [name, k] of Object.entries(this.kb.keys)) {
      const s = this.keys.get(name); let want = 0;
      if (s) { const f = (s.hand === 'L' ? this.fl : this.fr)[s.finger]; if (f.held.at(-1) !== name) want = .34; else { this.kb.point(name, 0, _a, s.hand === 'R'); if (Math.hypot(_a.x - f.p.x, _a.z - f.p.z) < 1) want = clamp(_a.y - f.p.y, 0, .36); } }
      const c = P[k.id]; if (c || want) { P[k.id] = c + (want - c) * (1 - Math.exp(-(want > c ? 220 : 55) * dt)); if (P[k.id] < .001) P[k.id] = 0; }
    }
  }
}
const _t = V(), _a = V(), _b = V(), _c = V(), _p = V(), _m = V(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
