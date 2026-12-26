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

// Kleine Pause, wenn länger nichts gedrückt wird. Jede Haltung: Handgelenk (Ort, Neigung, Drehung, Kippung), Ellbogen und Finger [Grund, Mitte, Spreizung]
export const IDLE_AFTER = 25;
const REST = { thumb: [.1, .25, 0], index: [.25, .4, 0], middle: [.3, .45, 0], ring: [.33, .5, 0], pinky: [.35, .5, 0] };
const FIST = { thumb: [.55, .75, 0], index: [1.25, 1.6, 0], middle: [1.3, 1.65, 0], ring: [1.3, 1.65, 0], pinky: [1.25, 1.6, 0] };
const WIDE = { thumb: [-.25, 0, -.22], index: [-.12, .02, -.16], middle: [-.14, .02, -.02], ring: [-.1, .04, .13], pinky: [-.06, .06, .3] };
const WRAP = { thumb: [.3, .5, 0], index: [.75, .75, .02], middle: [.8, .8, 0], ring: [.8, .8, 0], pinky: [.75, .75, 0] };
const mix = (a, b, t) => a + (b - a) * t, ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const mixPose = (A, B, t) => { const o = {}; for (const n of TIPS) o[n] = A[n].map((v, i) => mix(v, B[n][i], t)); return o; };
/** Kurven: weiche Übergänge zwischen Zeitpunkten [t, wert] */
const curve = (K, t) => { let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; return mix(K[i][1], K[i + 1][1], ease((t - K[i][0]) / (K[i + 1][0] - K[i][0]))); };

export const MOVES = {
  // beide Hände hoch und locker ausschütteln
  shake: { len: 3.3, at(t, s) {
    const amp = curve([[0, 0], [.55, 0], [.85, 1], [1.7, .9], [2.5, 0], [3.3, 0]], t), w = 2 * Math.PI * (4.6 + s * .25), ph = t * w + s * .7, a = Math.sin(ph) * amp, late = Math.sin(ph - 1.1) * amp, up = curve([[0, .7], [.7, 1], [2.5, 1], [3.3, .55]], t);
    const F = mixPose(REST, FIST, .06); TIPS.forEach((n, i) => { const l = Math.sin(ph - 1 - i * .14) * amp; F[n][0] += .1 - l * .32; F[n][1] += .12 - l * .28; F[n][2] += (i - 2) * .03; });
    return { x: s * (15.5 + .5 * Math.sin(t * 1.3)) + 2 + a * .35, y: 8 + up * 4 + late * .45, z: 13.2 + a * .25, p: .02 - a * .3, yaw: -s * .16 + late * .1, r: s * .12 + a * .5 * s, ex: s * 21, F };
  } },
  // Faust in die andere Hand drücken, zweimal knacken
  crack: { len: 4.6, at(t, s) {
    const meet = curve([[0, 0], [1.05, 1], [3.7, 1], [4.6, 0]], t), hit = c => { const d = t - c; return d < 0 ? 0 : d < .09 ? ease(d / .09) : Math.exp(-(d - .09) * 5.5); }, push = ease((t - 1.1) / .5) * ease((3.6 - t) / .4) * .4 + .6 * Math.max(hit(1.75), hit(2.65)), roll = Math.sin((t - 1.1) * 2.1) * .06 * meet;
    if (s < 0) { const F = mixPose(REST, FIST, ease(t / .8) * ease((4.4 - t) / .7)); for (const n of TIPS) F[n][0] += push * .1; return { x: mix(-14, -6.1 + push * .35, meet), y: mix(8, 7.2 - push * .25, meet), z: mix(14, 9.4, meet), p: .1, yaw: mix(.1, -.98, meet) + roll, r: mix(0, -.12, meet) - push * .08, ex: mix(-20, -27, meet), F }; }
    const F = mixPose(mixPose(REST, WIDE, .35), WRAP, ease((t - .55) / .6) * ease((4.1 - t) / .5)); for (const n of TIPS) { F[n][0] += push * .14; F[n][1] += push * .16; }
    return { x: mix(17, 11.1 - push * .7, meet), y: mix(9, 11.1 - push * .5, meet), z: mix(14, 8.3, meet), p: mix(.1, .12, meet) + push * .05, yaw: mix(-.1, 1.12, meet) + roll, r: mix(0, .16, meet), ex: mix(22, 33, meet), F };
  } },
  // Finger weit spreizen, Faust ballen, wieder auf
  stretch: { len: 4.2, at(t, s) {
    t -= s > 0 ? .12 : 0; const open = curve([[0, 0], [.55, .1], [1.05, 1], [1.6, 1], [2.05, 0], [2.55, 0], [3, .9], [3.35, .9], [4.2, 0]], t), fist = curve([[0, 0], [1.6, 0], [2.1, 1], [2.5, 1], [2.95, 0], [4.2, 0]], t), tr = Math.sin(t * 52) * .006 * (open + fist);
    const F = mixPose(mixPose(REST, WIDE, open), FIST, fist); for (const n of TIPS) F[n][0] += tr;
    return { x: s * 16 + 1.5, y: 9.5 + open * .8, z: 13.6 - fist * .5, p: .06 - open * .16 + fist * .12, yaw: -s * (.14 + .22 * Math.sin(t * 1.5) * (1 - open * .5)), r: s * (.05 + .1 * fist), ex: s * 21, F };
  } },
};

export class Rig {
  constructor(L, R, kb, mouse) {
    Object.assign(this, { L, R, kb, mouse });
    this.sens = 1; this.pose = { ...POSE }; this.t = 0; this.keys = new Map(); // Taste -> {hand, finger, t, up}
    this.fl = Object.fromEntries(TIPS.map(n => [n, new Finger()])); this.fr = Object.fromEntries(TIPS.map(n => [n, new Finger()]));
    this.wl = V(); this.shiftL = V(); this.carry = { w: 0, from: V(), fromQ: new THREE.Quaternion(), p: V(), q: new THREE.Quaternion() };
    this.m = { x: 0, z: 0, vx: 0, vz: 0, tx: 0, tz: 0, lift: 0, yaw: 0, ax: 0, az: 0, wx: 0, wz: 0, state: 'on', last: -9, speed: 0 };
    this.mouseHome = V(MOUSE.x, 0, MOUSE.z);
    this.btn = { L: 0, R: 0, M: 0, S1: 0, S2: 0 }; this.btnUp = {}; this.btnT = {}; this.wheelT = -9; this.wheelV = 0; this.wheelA = 0;
    this.grip = { wheel: 0, wig: 0, s1: 0, s2: 0 }; this.onKb = 0; this.rightKb = false; this.lastRight = -9;
    this.idle = { b: 0, on: false, next: IDLE_AFTER, move: null, t: 0, lastMove: null, fast: false }; this.lastInput = 0; this.bump = 0;
    this.wr = V(); this.shiftR = V(); this.corrL = V(); this.corrR = V(); this.first = true;
  }
  key(name, down) {
    const k = this.kb.keys[name]; if (!k) return; this.wake();
    if (!down) { const s = this.keys.get(name); if (s) { s.down = false; if (!s.again) s.up = Math.max(this.t, s.t + .075); } return; }
    const old = this.keys.get(name); if (old) { old.down = true; if (old.up !== null) old.again = true; return; } // noch nicht losgelassen und schon wieder gedrückt: zweimal tippen
    let hand = 'L';
    if (RIGHT[name] && (!LEFT[name] || (this.rightKb && 'ZHN7890'.includes(name)) || (this.t - this.m.last > 1.2 && 'ZHN7890'.includes(name))) && this.t - this.m.last > .35 && !Object.values(this.btn).some(Boolean)) hand = 'R'; // mit gedrückter Maustaste bleibt die Hand an der Maus
    const set = hand === 'L' ? this.fl : this.fr;
    const opts = (hand === 'L' ? LEFT[name] : RIGHT[name]) ?? ['index'];
    const f = this.pick(set, opts, k, hand === 'L' ? 1 : -1);
    if (hand === 'R') { this.rightKb = true; this.lastRight = this.t; }
    set[f].held.push(name); this.bump += name === 'Space' || name === 'Enter' ? .9 : .5;
    const r = () => Math.random() - .5; this.keys.set(name, { hand, finger: f, t: this.t, up: null, down: true, jx: r() * .3, jz: r() * .3 }); // nie exakt dieselbe Stelle
  }
  /** Finger für eine Taste: möglichst frei, und so, dass sich keine Finger überkreuzen (dir: 1 = links, Zeigefinger ist rechts) */
  pick(set, opts, k, dir) {
    let best = opts[0], low = 1e9;
    for (const [i, n] of opts.entries()) {
      let cost = i * .02 + (set[n].held.length ? .9 : 0);
      if (n !== 'thumb') for (const m of TIPS) {
        const o = m !== 'thumb' && m !== n && set[m].held.at(-1); if (!o) continue;
        const dx = k.x - this.kb.keys[o].x; if (dx * dir * (TIPS.indexOf(m) - TIPS.indexOf(n)) < .1) cost += Math.min(2, Math.abs(dx)); // läge auf der falschen Seite
      }
      if (cost < low) { low = cost; best = n; }
    }
    return best;
  }
  mouseMove(dx, dy, wheel) {
    if (dx || dy) {
      const m = this.m, c = .0042 * this.sens, on = (1 - this.onKb) * (1 - this.idle.b); m.speed += Math.hypot(dx, dy) * c;
      m.tx += dx * c * on; m.tz += dy * c * on; // ohne Hand bewegt sich die Maus nicht
      if (m.speed > .02 || this.t - m.last < .2) { this.wake(); m.last = this.t; if (this.t - this.lastRight > .25) this.rightKb = false; } // Zittern des Sensors zählt nicht
    }
    if (wheel) { this.wake(); this.wheelT = this.t; this.wheelV += wheel * 9; this.m.last = this.t; }
  }
  button(b, down) {
    if (!(b in this.btn)) return; this.wake();
    if (down) { this.bump += .12; this.btn[b] = 1; this.btnT[b] = this.t; this.btnUp[b] = null; this.m.last = this.t; this.rightKb = false; }
    else if (this.btn[b]) this.btnUp[b] = Math.max(this.t, (this.btnT[b] ?? 0) + .03);
  }

  /** Eingabe: Pause sofort beenden, Hände schnell zurück */
  wake() { const I = this.idle; this.lastInput = this.t; I.next = IDLE_AFTER; if (I.on || I.b) { I.on = false; I.fast = true; } }
  startIdle(name) {
    const I = this.idle, all = Object.keys(MOVES).filter(n => n !== I.lastMove);
    I.lastMove = I.move = name ?? all[Math.floor(Math.random() * all.length)]; I.t = 0; I.on = true; I.fast = false;
  }
  stepIdle(dt) {
    const I = this.idle, busy = this.keys.size || Object.values(this.btn).some(Boolean); if (busy) this.lastInput = this.t;
    if (!I.on && I.b === 0 && this.t - this.lastInput > I.next) this.startIdle();
    if (I.on) { I.t += dt; if (I.t > MOVES[I.move].len) { I.on = false; I.fast = false; I.next = this.t - this.lastInput + 30 + Math.random() * 35; } } else if (I.b > 0) I.t += dt * .5;
    const sp = dt / (I.on ? .75 : I.fast ? .2 : .8); I.b = clamp(I.b + (I.on ? sp : -sp), 0, 1); if (!I.b) I.move = null;
  }
  /** Freie Haltung während der Pause über die normale Haltung legen. Gibt die Fingerziele zurück */
  idlePose(hand, s, p, q, elbow, lag) {
    const I = this.idle; if (!I.move || !I.b) return null;
    const m = MOVES[I.move].at(Math.min(I.t, MOVES[I.move].len), s), b = ease(I.b - lag * I.b * (1 - I.b));
    p.lerp(_i.set(m.x, m.y, m.z), b); p.y += Math.sin(b * Math.PI) * 1.2; q.slerp(_q3.setFromEuler(_e.set(m.p, m.yaw, m.r, 'YXZ')), b); elbow.lerp(_i.set(m.ex, 4, 44), b);
    const T = {}; for (const n of TIPS) T[n] = hand.curl(n, ...m.F[n], V()).applyQuaternion(q).add(p);
    return { T, b };
  }

  step(dt) {
    this.t += dt; const t = this.t;
    for (const [name, s] of this.keys) if (s.up !== null && t >= s.up) {
      const f = (s.hand === 'L' ? this.fl : this.fr)[s.finger];
      if (!s.hit && f.held.at(-1) === name && t - s.t < .5) continue; // kurz getippt, Hand noch unterwegs: erst ankommen, dann loslassen
      if (s.hit && t < s.hit + .045) continue;
      if (s.again) { s.again = false; s.hit = null; s.gap = t + .05; s.t = s.gap; s.up = s.down ? null : s.gap + .075; this.bump += .4; continue; }
      f.held = f.held.filter(k => k !== name); this.keys.delete(name);
      if (s.hand === 'R') this.lastRight = t;
    }
    for (const b in this.btn) if (this.btnUp[b] != null && t >= this.btnUp[b]) { this.btn[b] = 0; this.btnUp[b] = null; }
    if (this.rightKb && t - this.lastRight > 1.6 && ![...this.keys.values()].some(s => s.hand === 'R')) this.rightKb = false;
    this.stepIdle(dt); this.stepMouse(dt); this.stepLeft(dt); this.stepRight(dt); this.stepKeys(dt); this.first = false;
  }

  stepMouse(dt) {
    const m = this.m, RX = 7, RZ = 5.2;
    if (m.state === 'on' && Math.hypot(m.tx / RX, m.tz / RZ) > 1) { m.state = 'lift'; m.lt = this.t; m.sx = m.x; m.sz = m.z; m.ex = -m.tx * .35; m.ez = -m.tz * .3; }
    if (m.state === 'lift') { // Maus anheben und zurücksetzen, wie beim echten Spielen
      const q = (this.t - m.lt) / .2, s = q * q * (3 - 2 * q);
      m.x = m.sx + (m.ex - m.sx) * s; m.z = m.sz + (m.ez - m.sz) * s; m.lift = Math.sin(Math.min(1, q) * Math.PI) * .9;
      if (q >= 1) { this.bump += .6; m.state = 'on'; m.tx = m.x = m.ex; m.tz = m.z = m.ez; m.lift = 0; }
    } else {
      const leak = 1 - Math.pow(1 - Math.min(.9, m.speed * .008), dt * 300); m.tx *= 1 - leak; m.tz *= 1 - leak;
      damp(m, 'x', m.tx, 55, dt); damp(m, 'z', m.tz, 55, dt);
    }
    m.speed *= Math.exp(-14 * dt);
    // Der Arm kommt nur träge nach. Den Rest macht die Hand: seitlich aus dem Handgelenk, vor und zurück mit den Fingern
    damp(m, 'ax', m.x, 4.5, dt); damp(m, 'az', m.z, 4.5, dt); m.ax = clamp(m.ax, m.x - 1.7, m.x + 1.7); m.az = clamp(m.az, m.z - 1, m.z + 1);
    damp(m, 'wx', (m.x - m.ax) * .8, 40, dt); damp(m, 'wz', clamp((m.z - m.az) * .75, -.25, .75), 40, dt); // nach vorn reicht der Daumen nicht weiter
    const g = this.mouse.group, x = this.mouseHome.x + m.x, z = this.mouseHome.z + m.z;
    m.yaw = -Math.atan2(x - MOUSE.x - 2.4, 40) - m.wx / 15 - .02 + Math.sin(this.t * .31) * .006;
    g.position.set(x, m.lift, z); g.rotation.set(-m.lift * .05, m.yaw, 0); g.updateMatrixWorld(true);
    for (const [i, b] of [['x', 'L'], ['y', 'R']]) damp(this.mouse.click, i, this.btn[b], 90, dt);
    this.wheelA += this.wheelV * dt; this.wheelV *= Math.exp(-16 * dt); this.mouse.wheel.rotation.x = this.wheelA;
  }

  /** gemeinsame Fingerlogik für eine Hand auf der Tastatur */
  fingersOnKeys(set, home, shift, blend, dt, mouseTargets, free, carry) {
    const T = _t, K = this.kb, dir = set === this.fl ? 1 : -1;
    // freie Finger weichen aus, wenn der Nachbar über sie hinweg greift
    const room = (n, x) => { const i = TIPS.indexOf(n); if (i) for (let j = 1; j < 5; j++) { const o = set[TIPS[j]].held.at(-1); if (!o || j === i) continue; const lim = K.keys[o].x + this.kb.group.position.x + dir * (j - i) * .75; x = (j - i) * dir > 0 ? Math.max(x, lim) : Math.min(x, lim); } return x; };
    for (const n of TIPS) {
      const f = set[n], key = f.held[f.held.length - 1];
      let w = 34;
      if (key) {
        const s = this.keys.get(key); K.point(key, 0, T, set === this.fr); T.x += s?.jx ?? 0; T.z += s?.jz ?? 0; const d = Math.hypot(T.x - f.p.x, T.z - f.p.z);
        T.y += s?.gap > this.t ? .2 : d > .75 ? Math.min(1.1, d * .45) : -.34; w = d > .75 ? 60 : 85; // erst hin, dann drücken
      } else {
        K.point(home[n], n === 'thumb' ? .1 : this.pose.hover, T, set === this.fr); T.x += shift.x * .9; T.z += shift.z * .9; T.x = room(n, T.x);
        const i = TIPS.indexOf(n); T.y += .09 * Math.sin(this.t * (.7 + i * .13) + i * 2) + .05; T.x += .05 * Math.sin(this.t * .43 + i);
        const near = Math.max(set[TIPS[i - 1]]?.held.length ? 1 : 0, i && set[TIPS[i + 1]]?.held.length ? .8 : 0); f.pull = (f.pull ?? 0) + ((i ? near : 0) - (f.pull ?? 0)) * (1 - Math.exp(-28 * dt)); T.y -= f.pull * .1; // Nachbarfinger gehen leicht mit
        if (f.key) f.lift = .55; f.lift *= Math.exp(-7 * dt); T.y += f.lift; T.y += Math.min(.8, Math.hypot(T.x - f.p.x, T.z - f.p.z) * .3);
      }
      f.key = key ?? null;
      if (mouseTargets) { T.lerp(mouseTargets[n], 1 - blend); T.y += Math.sin(blend * Math.PI) * 3; if (blend < 1) w = blend === 0 ? 400 : 120; }
      if (free) { T.lerp(free.T[n], free.b); w = mix(Math.max(w, this.idle.fast ? 90 : w), 260, free.b); }
      if (this.first) f.p.copy(T); f.spring(T, w, dt);
      if (carry && carry.w && !key) { // Hand weit unterwegs: freie Finger behalten ihre Haltung, statt an ihren Platz zu zeigen
        K.point(home[n], this.pose.hover, _c).sub(carry.from).applyQuaternion(carry.fromQ).applyQuaternion(carry.q).add(carry.p); f.p.lerp(_c, carry.w * (1 - (free?.b ?? 0)));
      }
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
    if (this.first) this.wl.copy(_p); for (const a of ['x', 'y', 'z']) damp(this.wl, a, _p[a], 22, dt); this.lagL = Math.max(Math.hypot(_p.x - this.wl.x, _p.z - this.wl.z), (this.lagL ?? 0) * Math.exp(-9 * dt)); // wie weit die Hand noch vom Ziel weg ist
    _e.set(P.lp + s.z * .012, P.lyaw - s.x * .02 + .012 * Math.sin(t * .33), P.lr, 'YXZ'); _q.setFromEuler(_e);
    _w.copy(this.wl); _b.set(KB.x - 8.7 + s.x * .35, 2.5, KB.z + 44.6); const free = this.idlePose(this.L, -1, _w, _q, _b, 0);
    this.L.setWrist(_w, _q, _b);
    const C = this.carry; C.from.set(KB.x + P.lx, P.ly, KB.z + P.lz); C.fromQ.setFromEuler(_e.set(P.lp, P.lyaw, P.lr, 'YXZ')).invert(); C.p.copy(_w); C.q.copy(_q); C.w = ease((Math.hypot(this.wl.x - C.from.x, this.wl.z - C.from.z) - 1) / 3) * ease((this.lagL - .4) / 2.2);
    this.fingersOnKeys(this.fl, HOME_L, s, 1, dt, null, free, C);
    for (const n of TIPS) this.L.reach(n, this.fl[n].p);
    this.follow(this.L, this.fl, this.corrL, dt);
  }

  stepRight(dt) {
    const target = this.rightKb ? 1 : 0, sp = dt / .31;
    this.onKb = clamp(this.onKb + clamp(target - this.onKb, -sp, sp), 0, 1); const b = this.onKb * this.onKb * (3 - 2 * this.onKb);
    this.reachShift(this.fr, HOME_R, this.shiftR, dt, 15);
    const g = this.mouse.group, m = this.m, B = this.btn, scroll = this.t - this.wheelT < .22;
    const at = (x, y, z) => _m.set(x, y, z).applyMatrix4(g.matrixWorld).clone();
    const wig = Math.sin(this.t * 30) * .45 * (scroll ? 1 : 0), c = this.mouse.click, G = this.grip;
    damp(G, 'wheel', scroll || B.M ? 1 : 0, 30, dt); damp(G, 'wig', wig, 40, dt); damp(G, 's1', B.S1 ? 1 : 0, 32, dt); damp(G, 's2', B.S2 ? 1 : 0, 32, dt); // Finger gleiten zum Rad und zu den Seitentasten
    const g2 = (a, b, t) => a + (b - a) * t, th = Math.min(1, G.s1 + G.s2), tz = G.s1 + G.s2 > .001 ? (G.s1 * .7 - G.s2 * 1.5) / (G.s1 + G.s2) : -1.2;
    const mt = {
      index: at(-1.3, 2.85 - c.x * .16 - (B.L ? .06 : 0) + .02 * Math.sin(this.t * .8), -4.5),
      middle: at(g2(1.4, .1, G.wheel), g2(2.85 - c.y * .16 - (B.R ? .06 : 0), 3.75 - (B.M ? .2 : 0), G.wheel) + Math.sin(G.wheel * Math.PI) * .25, g2(-4.7, -3.2 + G.wig, G.wheel)),
      ring: at(3.25, 1.9, -2.6), pinky: at(3.35, 1.05, -.2),
      thumb: at(g2(-3.25, -3.15, th), g2(1.3, 2.2, th), g2(-1.2, tz, th)),
    };
    const s = this.shiftR;
    const wm = at(this.pose.mx, this.pose.my, this.pose.mz); wm.x = g.position.x + (wm.x - g.position.x) - m.wx * .25; wm.z -= m.wz; const wk = _c.set(KB.x + this.pose.kx + this.corrR.x + s.x * .95, this.pose.ky - this.pressBob(this.fr), KB.z + this.pose.kz + this.corrR.z + s.z * .9);
    this.wr.copy(wm).lerp(wk, b); this.wr.y += Math.sin(b * Math.PI) * 2.5 - (B.L || B.R ? .03 : 0);
    _q.setFromEuler(_e.set(this.pose.mp, m.yaw + this.pose.myaw, this.pose.mr, 'YXZ')); _q2.setFromEuler(_e.set(this.pose.kp, .2, .04, 'YXZ')); _q.slerp(_q2, b);
    _b.set((MOUSE.x + 3.4) * (1 - b) + (KB.x + 16.8) * b, 2.5, 44); const free = this.idlePose(this.R, 1, this.wr, _q, _b, .35);
    this.R.setWrist(this.wr, _q, _b);
    this.fingersOnKeys(this.fr, HOME_R, s, b, dt, mt, free);
    for (const n of TIPS) this.R.reach(n, this.fr[n].p);
    this.follow(this.R, this.fr, this.corrR, dt);
  }

  stepKeys(dt) { // Tasten folgen der Fingerkuppe, damit beides zusammenpasst
    const P = this.kb.press;
    for (const [name, k] of Object.entries(this.kb.keys)) {
      const s = this.keys.get(name); let want = 0;
      if (s) { const f = (s.hand === 'L' ? this.fl : this.fr)[s.finger]; if (f.held.at(-1) !== name) want = .34; else { this.kb.point(name, 0, _a, s.hand === 'R'); if (Math.hypot(_a.x - f.p.x, _a.z - f.p.z) < 1) want = clamp(_a.y - f.p.y, 0, .36); if (want > .14) s.hit ??= this.t; } }
      const c = P[k.id]; if (c || want) { P[k.id] = c + (want - c) * (1 - Math.exp(-(want > c ? 220 : 55) * dt)); if (P[k.id] < .001) P[k.id] = 0; }
    }
  }
}
const _i = V(), _w = V(), _q3 = new THREE.Quaternion();
const _t = V(), _a = V(), _b = V(), _c = V(), _p = V(), _m = V(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
