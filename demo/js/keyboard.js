// Mechanische 75%-Tastatur, ISO-DE, mit Drehknopf (Maße wie bei einer GMMK Pro). Einheit: cm.
import * as THREE from '../lib/three.module.min.js';
import { roundedShape } from './shapes.js';
export const U = 1.905;
const W = 33.2, D = 13.5, X0 = -16.25 * U / 2, Z0 = -6.25 * U / 2;

// [Name, Breite] pro Reihe, Zahl = Lücke
const ROWS = [
  [0, ['Esc', 1], .25, ['F1', 1], ['F2', 1], ['F3', 1], ['F4', 1], .25, ['F5', 1], ['F6', 1], ['F7', 1], ['F8', 1], .25, ['F9', 1], ['F10', 1], ['F11', 1], ['F12', 1], .25, ['Druck', 1]],
  [1.25, ...'^1234567890ß´'.split('').map(c => [c, 1]), ['Back', 2], .25, ['Entf', 1]],
  [2.25, ['Tab', 1.5], ...'QWERTZUIOPÜ+'.split('').map(c => [c, 1]), ['Enter', 1.5], .25, ['BildAuf', 1]],
  [3.25, ['Caps', 1.75], ...'ASDFGHJKLÖÄ#'.split('').map(c => [c, 1]), 1.5, ['BildAb', 1]],
  [4.25, ['Shift', 1.25], ...'<YXCVBNM,.-'.split('').map(c => [c, 1]), ['RShift', 1.75], .25, ['Up', 1], ['Ende', 1]],
  [5.25, ['Ctrl', 1.25], ['Win', 1.25], ['Alt', 1.25], ['Space', 6.25], ['AltGr', 1], ['Fn', 1], ['RCtrl', 1], .25, ['Left', 1], ['Down', 1], ['Right', 1]],
];
const LABEL = { Back: '⟵', Enter: '↵', Tab: 'Tab', Caps: 'Caps', Shift: 'Shift', RShift: 'Shift', Ctrl: 'Strg', RCtrl: 'Strg', AltGr: 'Alt Gr', Up: '▲', Down: '▼', Left: '◀', Right: '▶', BildAuf: 'Bild↑', BildAb: 'Bild↓', Space: '', Win: '❖' };
const SHIFTED = { 1: '!', 2: '"', 3: '§', 4: '$', 5: '%', 6: '&', 7: '/', 8: '(', 9: ')', 0: '=', ß: '?', '´': '`', '+': '*', '#': "'", '<': '>', ',': ';', '.': ':', '-': '_', '^': '°' };

export function buildKeyboard(style) {
  const group = new THREE.Group(), keys = {}; let id = 0;
  for (const [z, ...items] of ROWS) {
    let x = 0;
    for (const it of items) {
      if (typeof it === 'number') { x += it; continue; }
      const [name, w] = it, tall = name === 'Enter';
      keys[name] = { id: id++, w, x: X0 + (x + w / 2) * U, z: Z0 + (z + (tall ? 1 : .5)) * U, tall, press: 0 };
      x += w;
    }
  }
  const TOP = 3.25, H = .95; // Oberkante der Kappen / Kappenhöhe
  const pos = [], uv = [], kid = [], idx = [];
  const ring = (pts, y) => { const s = pos.length / 3; for (const [x, z] of pts) { pos.push(x, y, z); uv.push((x + W / 2) / W, 1 - (z + D / 2) / D); } return s; };
  for (const [name, k] of Object.entries(keys)) {
    const h = U / 2 - .045, start = pos.length / 3;
    let poly;
    if (k.tall) { // ISO-Enter: oben 1.5 breit, unten 1.25
      const l = k.x - .75 * U + .045, r = k.x + .75 * U - .045, l2 = l + .25 * U, t = k.z - U + .045, b = k.z + U - .045, m = k.z - .045;
      poly = [[l, t], [r, t], [r, b], [l2, b], [l2, m], [l, m]];
    } else { const hw = k.w * U / 2 - .045; poly = [[k.x - hw, k.z - h], [k.x + hw, k.z - h], [k.x + hw, k.z + h], [k.x - hw, k.z + h]]; }
    const L = [[0, -H, .1], [.06, -H * .7, .14], [.2, -.14, .24], [.245, -.05, .27], [.3, -.008, .28], [.36, 0, .28]]
      .map(([inset, y, r]) => ring(roundedShape(poly, inset, r, 6), TOP + y));
    const n = L[1] - L[0];
    for (let a = 0; a < L.length - 1; a++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(L[a] + i, L[a + 1] + i, L[a] + j, L[a] + j, L[a + 1] + i, L[a + 1] + j); }
    const cx = k.tall ? k.x + .125 * U : k.x, c = pos.length / 3, inner = L[L.length - 1];
    const mid = pos.length / 3; // gewölbte Mulde
    for (let i = 0; i < n; i++) { const x = pos[(inner + i) * 3], z = pos[(inner + i) * 3 + 2]; const f = k.w > 3 ? .96 : .5, q = [k.w > 3 ? cx + (x - cx) * f : cx + (x - cx) * f, k.z + (z - k.z) * .5]; ring([q], TOP + (name === 'Space' ? .035 : -.055)); }
    const ce = ring([[cx, k.z]], TOP + (name === 'Space' ? .05 : -.075));
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(inner + i, mid + i, inner + j, inner + j, mid + i, mid + j, mid + i, ce, mid + j); }
    // echte Kappen sitzen nie ganz gerade
    const r = () => Math.random() - .5, tx = r() * .022, tz = r() * .022, ty = r() * .014, dx = r() * .02, dz = r() * .02;
    for (let i = start; i < pos.length / 3; i++) { const x = pos[i * 3] - k.x, z = pos[i * 3 + 2] - k.z; pos[i * 3] += dx - z * ty; pos[i * 3 + 2] += dz + x * ty; pos[i * 3 + 1] += (x * tx) / Math.max(1, k.w) + z * tz; kid.push(k.id); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('kid', new THREE.Float32BufferAttribute(kid, 1)); g.setIndex(idx); g.computeVertexNormals();

  const S = 74, cv = (bg) => { const c = document.createElement('canvas'); c.width = Math.round(W * S); c.height = Math.round(D * S); const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); return [c, x]; };
  const [c1, a] = cv(style.key), [c2, e] = cv('#000');
  const paintKeys = style => {
  a.fillStyle = style.key; a.fillRect(0, 0, c1.width, c1.height); e.fillStyle = '#000'; e.fillRect(0, 0, c2.width, c2.height);
  const isMod = name => name.length > 1 && !/^F\d/.test(name) && name !== 'Space', pick = (name, base, mod, accent) => style.accents.includes(name) ? accent ?? mod ?? base : isMod(name) ? mod ?? base : base;
  for (const [name, k] of Object.entries(keys)) {
    const px = (k.x + W / 2) * S, py = (k.z + D / 2) * S;
    a.fillStyle = !style.accents.includes(name) && style.keyArt?.(k, isMod(name)) || pick(name, style.key, style.keyMod, style.keyAccent);
    a.fillRect(px - k.w * U / 2 * S, py - (k.tall ? 1 : .5) * U * S, k.w * U * S, (k.tall ? 2 : 1) * U * S);
  }
  for (const [name, k] of Object.entries(keys)) {
    const left = (k.x + W / 2 - k.w * U / 2 + .42) * S, top = (k.z + D / 2 - (k.tall ? 1 : .5) * U + .36) * S;
    const acc = style.accents.includes(name), art = style.legendArt?.(k, isMod(name), acc), glow = art ?? pick(name, style.glowKey ?? style.glow, style.glowMod ?? style.glow, style.glowAccent ?? style.glow);
    const bold = style.glowPower && glow !== '#000000' ? 500 : 700; // dunkle Schrift auf hellen Tasten kräftiger
    const label = LABEL[name] ?? name, small = label.length > 1;
    for (const [ctx, col] of [[a, art ?? pick(name, style.legend, style.legendMod, style.legendAccent)], [e, glow]]) {
      ctx.fillStyle = col; ctx.textBaseline = 'top'; ctx.textAlign = 'left';
      ctx.font = `${bold} ${small ? .36 * S : .56 * S}px "Inter","Noto Sans","DejaVu Sans",sans-serif`;
      if (SHIFTED[name]) { ctx.font = `${bold} ${.42 * S}px "Noto Sans","DejaVu Sans",sans-serif`; ctx.fillText(SHIFTED[name], left, top - .04 * S); ctx.fillText(label, left, top + .5 * S); }
      else ctx.fillText(label, left, top);
    }
  }
  };
  paintKeys(style);
  // Glanzstellen auf viel benutzten Tasten, Staub
  const [c3, g3] = cv('#f0f0f0'), USED = { W: 1, A: 1, S: 1, D: 1, Space: 1, Shift: .9, E: .7, Q: .5, R: .5, Ctrl: .6, 1: .5, 2: .5, 3: .5, Tab: .4, F: .5 };
  for (const [name, k] of Object.entries(keys)) {
    const px = (k.x + W / 2) * S, py = (k.z + D / 2) * S, u = USED[name] ?? .12 + Math.random() * .15, rr = (name === 'Space' ? 2 : .62) * S;
    const gr = g3.createRadialGradient(px, py, 0, px, py, rr); gr.addColorStop(0, `rgba(120,120,120,${u})`); gr.addColorStop(.6, `rgba(130,130,130,${u * .7})`); gr.addColorStop(1, 'rgba(140,140,140,0)'); g3.fillStyle = gr; g3.fillRect(px - rr, py - rr, rr * 2, rr * 2);
  }
  const dust = () => { for (let i = 0; i < 700; i++) { a.fillStyle = `rgba(215,210,220,${.04 + Math.random() * .16})`; const q = .6 + Math.random() * 1.7; a.fillRect(Math.random() * c1.width, Math.random() * c1.height, q, q); } }; dust();
  const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; };
  const press = new Float32Array(96), tex1 = tex(c1), tex2 = tex(c2);
  const mat = new THREE.MeshPhysicalMaterial({ map: tex1, emissiveMap: tex2, emissive: 0xffffff, emissiveIntensity: style.glowPower, roughness: style.keyRough, roughnessMap: (() => { const t = tex(c3); t.colorSpace = THREE.NoColorSpace; return t; })(), specularIntensity: .5 });
  mat.onBeforeCompile = s => {
    s.uniforms.uPress = { value: press };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float kid; uniform float uPress[96];')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y -= uPress[int(kid+.5)];');
  };
  const caps = new THREE.Mesh(g, mat); caps.castShadow = caps.receiveShadow = true; group.add(caps);

  // Gehäuse
  const rect = (w, d) => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
  const caseMat = new THREE.MeshPhysicalMaterial({ color: style.body, roughness: .42, metalness: style.metal, clearcoat: .15, clearcoatRoughness: .4 });
  group.add(tray(rect(W, D), rect(16.25 * U + .12, 6.25 * U + .12), 2.75, 1.9, caseMat));
  // Beleuchtung: eine LED pro Taste statt gleichmäßiger Fläche
  const lc = document.createElement('canvas'); lc.width = 1248; lc.height = 484; const lx = lc.getContext('2d'); lx.fillStyle = '#1c1c1c'; lx.fillRect(0, 0, 1248, 484); lx.globalCompositeOperation = 'lighter';
  for (const k of Object.values(keys)) { const px = (k.x + 15.6) * 40, py = (k.z + 6.05 - .35) * 40, gr = lx.createRadialGradient(px, py, 0, px, py, 62); const q = style.ledArt ? `hsla(${(k.x + 15.5) / 31 * 300},100%,55%,` : 'rgba(255,255,255,'; gr.addColorStop(0, q + '.9)'); gr.addColorStop(1, q + '0)'); lx.fillStyle = gr; lx.fillRect(px - 62, py - 62, 124, 124); }
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(31.2, 12.1), new THREE.MeshStandardMaterial({ color: style.plate, roughness: .7, emissive: style.under, emissiveMap: tex(lc), emissiveIntensity: style.underPower }));
  plate.rotation.x = -Math.PI / 2; plate.position.y = 1.95; plate.receiveShadow = true; group.add(plate);
  for (const s of [-1, 1]) { // seitliche Lichtleisten
    const bar = new THREE.Mesh(new THREE.BoxGeometry(.12, .25, D * .82), new THREE.MeshStandardMaterial({ color: 0x111111, emissive: style.under, emissiveIntensity: style.barPower }));
    bar.position.set(s * (W / 2), 1.7, 0); group.add(bar);
  }
  // Drehknopf
  const kg = new THREE.CylinderGeometry(.92, .95, 1.5, 72, 1), p = kg.attributes.position;
  for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)); if (r > .5 && i % 2) { p.setX(i, p.getX(i) * .975); p.setZ(i, p.getZ(i) * .975); } }
  kg.computeVertexNormals();
  const knob = new THREE.Mesh(kg, new THREE.MeshPhysicalMaterial({ color: style.knob, metalness: .9, roughness: .32 }));
  knob.position.set(X0 + 15.75 * U, 3.05, Z0 + .5 * U); knob.castShadow = knob.receiveShadow = true; group.add(knob);

  const v = new THREE.Vector3();
  return {
    group, keys, press, knob,
    /** Farben im laufenden Betrieb ändern */
    recolor(s) { paintKeys(s); dust(); tex1.needsUpdate = tex2.needsUpdate = true; caseMat.color.set(s.body); caseMat.metalness = s.metal; plate.material.color.set(s.plate); knob.material.color.set(s.knob); },
    /** Weltposition der Kappenoberseite; dy = Abstand nach oben */
    point(name, dy, out = v, right = false) { const k = keys[name]; return out.set(k.x + (k.tall ? .2 : 0) - (name === 'Space' ? (right ? -2.6 : 1.4) : 0), TOP - .06 + dy, k.z + (name === 'Space' ? -.15 : .12)).applyMatrix4(group.matrixWorld); },
  };
}

// Rahmen mit gefaster Kante und Aussparung
function tray(outer, inner, h, depth, mat) {
  const pos = [], idx = [], n = 4 * 9;
  const add = (poly, inset, r, y) => { const s = pos.length / 3; for (const [x, z] of roundedShape(poly, inset, r, 8)) pos.push(x, y, z); return s; };
  const R = [add(outer, .25, .7, 0), add(outer, 0, .8, .3), add(outer, 0, .8, h - .22), add(outer, .06, .76, h - .07), add(outer, .2, .66, h), add(inner, -.05, .3, h), add(inner, 0, .25, h - .06), add(inner, 0, .25, depth)];
  for (let a = 0; a < R.length - 1; a++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(R[a] + i, R[a + 1] + i, R[a] + j, R[a] + j, R[a + 1] + i, R[a + 1] + j); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}
