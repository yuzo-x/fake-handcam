// Maus, Mousepad, Tisch und Hintergrund. Einheit: cm.
import * as THREE from '../lib/three.module.min.js';
import { roundedShape } from './shapes.js';
const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

// Pad-Motiv einmal zeichnen (90 x 44 cm, 22 Pixel pro cm); Maus und Pad benutzen dasselbe Bild
let art; const padArt = style => {
  if (art) return art; art = document.createElement('canvas'); art.width = 1980; art.height = 968; const x = art.getContext('2d', { willReadFrequently: true }); let q = 7;
  x.fillStyle = style.pad; x.fillRect(0, 0, 1980, 968); style.draw(x, 1980, 968, style, () => (q = (q * 16807) % 2147483647) / 2147483647); return art;
};
/** Maus: 12,5 x 6,35 x 4 cm */
export function buildMouse(style, ownLogo = false) {
  const group = new THREE.Group(), L = 12.5, NU = 110, NV = 80;
  const lerp = (tab, t) => { // weiche Kurve durch Stützpunkte
    let i = 0; while (i < tab.length - 2 && t > tab[i + 1][0]) i++;
    const [p0, p1, p2, p3] = [tab[Math.max(0, i - 1)], tab[i], tab[i + 1], tab[Math.min(tab.length - 1, i + 2)]];
    const h = p2[0] - p1[0], u = Math.min(1, Math.max(0, (t - p1[0]) / h));
    const m1 = (p2[1] - p0[1]) / (p2[0] - p0[0] || 1) * h, m2 = (p3[1] - p1[1]) / (p3[0] - p1[0] || 1) * h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * p1[1] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2[1] + (u3 - u2) * m2;
  };
  const WID = [[0, 2.95], [.15, 3.0], [.38, 2.9], [.55, 3.02], [.74, 3.175], [.9, 3.1], [1, 3.0]];
  const HEI = [[0, 1.75], [.15, 2.45], [.35, 3.3], [.58, 3.88], [.72, 3.72], [.88, 2.8], [1, 1.9]];
  const end = (t, f, r) => t < .5 ? Math.pow(Math.max(0, 1 - Math.pow(1 - 2 * t, f)), .5) : Math.pow(Math.max(0, 1 - Math.pow(2 * t - 1, r)), .5);
  const pos = [], uv = [], btn = [], idx = [];
  for (let i = 0; i <= NU; i++) {
    const t = (1 - Math.cos(i / NU * Math.PI)) / 2, w = lerp(WID, t) * end(t, 9, 3.4), h = lerp(HEI, t) * end(t, 16, 6), z = (t - .5) * L;
    for (let j = 0; j <= NV; j++) {
      const a = j / NV * Math.PI, c = Math.cos(a), s = Math.sin(a);
      const x = -Math.sign(c) * Math.pow(Math.abs(c), .66) * w * (1 - .05 * (1 - s) * (1 - s)), y = .1 + Math.pow(s, .74) * h;
      pos.push(x, y, z); uv.push(x / 7.4 + .5, 1 - t);
      const top = smooth(.35, .7, s) * (1 - smooth(.36, .44, t)) * smooth(.12, .3, Math.abs(x));
      btn.push(x < 0 ? top : 0, x < 0 ? 0 : top);
      if (i < NU && j < NV) { const q = i * (NV + 1) + j; idx.push(q, q + NV + 1, q + 1, q + 1, q + NV + 1, q + NV + 2); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('btn', new THREE.Float32BufferAttribute(btn, 2)); g.setIndex(idx); g.computeVertexNormals();
  const cv = () => { const c = document.createElement('canvas'); c.width = 740; c.height = 1250; return c; };
  const c = cv(), b = cv(), x = c.getContext('2d'), y = b.getContext('2d');
  const paint = style => {
  x.fillStyle = style.mouse; x.fillRect(0, 0, 740, 1250);
  if (style.mouseArt === true) x.drawImage(padArt(style), 1060, style.mouseY ?? 150, 400, 676, 0, 0, 740, 1250); // gleiches Muster wie das Pad
  y.fillStyle = '#fff'; y.fillRect(0, 0, 740, 1250);
  for (const [q, col] of [[x, style.seam], [y, '#000']]) {
    q.strokeStyle = q.fillStyle = col; q.lineCap = q.lineJoin = 'round'; q.lineWidth = q === x ? 7 : 11;
    q.beginPath(); q.moveTo(370, 0); q.lineTo(370, 150); q.stroke(); // Spalt vor dem Mausrad
    q.beginPath(); q.roundRect(328, 128, 84, 230, 42); q.fill(); // Radschacht
    for (const m of [-1, 1]) { // Steg hinter dem Rad, dann Tastenkante nach außen
      q.beginPath(); q.moveTo(370 + m * 40, 330); q.bezierCurveTo(370 + m * 46, 430, 370 + m * 50, 500, 370 + m * 78, 522);
      q.bezierCurveTo(370 + m * 150, 545, 370 + m * 250, 520, 370 + m * 330, 500); q.stroke();
    }
  }
  if (style.mouseArt === 'holes') for (let j = 0; j < 12; j++) for (let i = -6; i <= 6; i++) { // Wabenschale
    const px = 370 + (i + (j & 1) / 2) * 62, py = 640 + j * 54; for (const [q, col] of [[x, '#141210'], [y, '#000']]) { q.fillStyle = col; q.beginPath(); for (let k = 0; k < 6; k++) q.lineTo(px + Math.sin(k * Math.PI / 3) * 25, py + Math.cos(k * Math.PI / 3) * 25); q.fill(); }
  }
  x.fillStyle = style.led; x.beginPath(); x.arc(370, 415, 5, 0, 7); x.fill(); // Status-LED
  if (style.mouseArt !== 'holes') { x.strokeStyle = style.logo; x.lineWidth = 13; x.beginPath(); if (ownLogo) { x.arc(370, 985, 38, 0, 7); x.moveTo(370, 962); x.lineTo(370, 1008); } else { x.arc(370, 985, 40, -.75, -Math.PI * 2 + .05, true); x.lineTo(378, 987); } x.stroke(); } // Logo
  };
  paint(style);
  const T = (k, srgb) => { const t = new THREE.CanvasTexture(k); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; };
  const skin = T(c, 1), mat = new THREE.MeshPhysicalMaterial({ map: skin, bumpMap: T(b), bumpScale: .9, roughness: .5, specularIntensity: .7, side: THREE.DoubleSide, shadowSide: THREE.BackSide }); // Schatten von innen: sonst wirft die nicht gedrückte Form Schatten auf die gedrückte Taste
  const click = { value: new THREE.Vector2() };
  mat.onBeforeCompile = s => {
    s.uniforms.uClick = click;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 btn; uniform vec2 uClick;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y -= dot(btn,uClick)*.14;');
  };
  const body = new THREE.Mesh(g, mat); body.castShadow = body.receiveShadow = true; group.add(body);
  // Mausrad mit Rillen
  const wg = new THREE.CylinderGeometry(1.15, 1.15, .6, 72, 1), wp = wg.attributes.position;
  for (let i = 0; i < wp.count; i++) { const r = Math.hypot(wp.getX(i), wp.getZ(i)); if (r > .5 && i % 3 === 0) { wp.setX(i, wp.getX(i) * .94); wp.setZ(i, wp.getZ(i) * .94); } }
  wg.computeVertexNormals();
  const wheel = new THREE.Group(), tire = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ color: style.wheel, roughness: .8 }));
  tire.rotation.z = Math.PI / 2; tire.castShadow = true; wheel.add(tire); wheel.position.set(0, 2.18, -3.82); group.add(wheel);
  for (const [z, l] of [[-1.55, 1.85], [.55, 1.95]]) { // zwei Seitentasten links
    const s = new THREE.Mesh(new THREE.CapsuleGeometry(.27, l - .54, 6, 14), new THREE.MeshPhysicalMaterial({ color: style.side, roughness: .42 }));
    s.rotation.x = Math.PI / 2; s.scale.x = .6; s.position.set(-2.88, 2.3, z); s.castShadow = true; group.add(s);
  }
  return { group, click: click.value, wheel, recolor(s) { paint(s); skin.needsUpdate = true; } };
}

function canvasTex(w, h, draw, rx = 1, ry = 1, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
}
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

export function buildDesk(style) {
  const g = new THREE.Group();
  const wood = canvasTex(1024, 1024, (x, w, h) => {
    x.fillStyle = style.desk; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { const y = rnd() * h, a = rnd() * .1; x.strokeStyle = rnd() > .5 ? `rgba(120,80,70,${a})` : `rgba(0,0,0,${a * 2.4})`; x.lineWidth = .6 + rnd() * 2.4; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(w * .3, y + (rnd() - .5) * 26, w * .6, y + (rnd() - .5) * 26, w, y); x.stroke(); }
  }, 1.4, 1.4);
  const desk = new THREE.Mesh(new THREE.PlaneGeometry(190, 100), new THREE.MeshPhysicalMaterial({ map: wood, roughness: .5, specularIntensity: .4 }));
  desk.rotation.x = -Math.PI / 2; desk.position.y = -.4; desk.receiveShadow = true; g.add(desk);

  // Mousepad: Stoff mit vernähter Kante
  const PW = 90, PD = 44, S = 22;
  const top = canvasTex(PW * S, PD * S, (x, w, h) => {
    x.fillStyle = style.pad; x.fillRect(0, 0, w, h);
    if (style.draw) x.drawImage(padArt(style), 0, 0);
    x.fillStyle = 'rgba(128,124,130,.055)'; x.fillRect(0, 0, w, h); // Stoffdruck: nie ganz schwarz und nie ganz satt
    // benutzter Stoff: glatter geriebene Mausfläche, ein paar Fussel
    for (const [cx, cy, r, a] of [[.77, .55, 330, .05], [.33, .8, 260, .035], [.5, .3, 500, .02]]) { const gr = x.createRadialGradient(w * cx, h * cy, 0, w * cx, h * cy, r); gr.addColorStop(0, `rgba(205,200,215,${a})`); gr.addColorStop(1, 'rgba(205,200,215,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, h); }
    for (let i = 0; i < 22; i++) { const a = rnd() * 6.3, l = 1 + rnd() * 3.5, px = rnd() * w, py = rnd() * h; x.strokeStyle = `rgba(200,195,205,${.05 + rnd() * .1})`; x.lineWidth = .8 + rnd(); x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a) * l, py + Math.sin(a) * l, px + Math.cos(a + 1) * l * 1.4, py + Math.sin(a + 1) * l * 1.4); x.stroke(); }
    for (let i = 0; i < 70; i++) { const px = rnd() * w, py = rnd() * h, r = .7 + rnd() * rnd() * 2; x.fillStyle = rnd() > .4 ? `rgba(215,208,200,${.1 + rnd() * .2})` : `rgba(20,16,14,${.12 + rnd() * .2})`; x.beginPath(); x.ellipse(px, py, r, r * (.5 + rnd() * .5), rnd() * 3, 0, 7); x.fill(); } // Krümel
    for (let i = 0; i < 4; i++) { const px = w * (.08 + rnd() * .84), py = h * (.15 + rnd() * .7), a = rnd() * 6.3, l = 22 + rnd() * 40, k = (rnd() - .5) * 2.4; x.strokeStyle = `rgba(${rnd() > .5 ? '190,180,170' : '40,30,24'},${.16 + rnd() * .14})`; x.lineWidth = 1; x.beginPath(); x.moveTo(px, py); x.bezierCurveTo(px + Math.cos(a) * l * .4, py + Math.sin(a) * l * .4, px + Math.cos(a + k * .5) * l * .8, py + Math.sin(a + k * .5) * l * .8, px + Math.cos(a + k) * l, py + Math.sin(a + k) * l); x.stroke(); } // Haare
    const im = x.getImageData(0, 0, w, h), d = im.data, wav = (i, j) => Math.sin(i * .0061 + Math.sin(j * .0083) * 1.7) * Math.sin(j * .0097 + Math.sin(i * .0047 + 2) * 1.5) * .022 + Math.sin(i * .017 + j * .006 + 1) * .008;
    const row = new Float32Array(w);
    for (let i = 0; i < d.length; i += 4) { const X = (i >> 2) % w; if (!X) { const Y = (i >> 2) / w; for (let q = 0; q < w; q++) row[q] = 1 + wav(q, Y); } const f = row[X]; d[i] *= f; d[i + 1] *= f; d[i + 2] *= f; const k = (Math.random() - .5) * 7; d[i] += k; d[i + 1] += k; d[i + 2] += k; }
    x.putImageData(im, 0, 0);
    x.strokeStyle = style.stitch; x.lineWidth = 9; x.setLineDash([5, 3]); x.strokeRect(5, 5, w - 10, h - 10);
  });
  const weave = canvasTex(64, 64, (x) => { for (let i = 0; i < 64; i++) for (let j = 0; j < 64; j++) { const v = 128 + 70 * Math.sin(i * Math.PI / 4) * Math.sin(j * Math.PI / 4) + Math.random() * 40; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(i, j, 1, 1); } }, 90, 44, false);
  const pad = new THREE.Mesh(new THREE.BoxGeometry(PW, .4, PD), [0, 0, 1, 0, 0, 0].map(t => new THREE.MeshPhysicalMaterial(t ? { map: top, bumpMap: weave, bumpScale: .6, roughness: .93, specularIntensity: .25, sheen: .25, sheenRoughness: .6, sheenColor: new THREE.Color(style.sheen) } : { color: 0x08080a, roughness: 1 })));
  pad.position.set(0, -.2, 2); pad.receiveShadow = pad.castShadow = true; g.add(pad);

  // Helle Monitorkanten in den oberen Ecken
  for (const s of [-1, 1]) {
    const m = new THREE.Group();
    const lines = canvasTex(64, 256, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(120,120,150,.55)'; for (let y = 6; y < h; y += 20) x.fillRect(0, y, w, 7); });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(44, 2.6, 15), new THREE.MeshPhysicalMaterial({ color: style.monitor, map: s > 0 ? lines : null, roughness: .4, emissive: style.monitorGlow, emissiveIntensity: style.monitorPower, emissiveMap: s > 0 ? lines : null }));
    m.add(slab); m.position.set(s * 60, 10, -14.6); m.rotation.y = s * -.5; g.add(m);
  }
  return g;
}
