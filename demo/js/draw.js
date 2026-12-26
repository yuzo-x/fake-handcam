// Zeichenhilfen für die Mousepad-Muster
const TAU = Math.PI * 2, hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), sm = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const ramp = (C, t) => { t = Math.min(.9999, Math.max(0, t)) * (C.length - 1); const i = Math.floor(t); return mix(C[i], C[i + 1], t - i); };
const P = new Float32Array(65536).map((_, i) => { let q = Math.imul(i + 1, 2654435761) >>> 0; q ^= q >>> 15; q = Math.imul(q, 2246822519) >>> 0; q ^= q >>> 13; return (q >>> 0) / 4294967296; });
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const g = (a, b) => P[((a & 255) << 8) | (b & 255)]; return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v; };
const fbm = (x, y, n = 4) => { let s = 0, a = .5, t = 0; for (let k = 0; k < n; k++) { s += noise(x, y) * a; t += a; a *= .5; x = x * 2.03 + 17; y = y * 2.03 + 31; } return s / t; };
const pixels = (x, w, h, f) => { const im = x.getImageData(0, 0, w, h), d = im.data; for (let j = 0, e = 0; j < h; j++) for (let i = 0; i < w; i++, e += 4) { const c = f(i, j); d[e] = c[0]; d[e + 1] = c[1]; d[e + 2] = c[2]; } x.putImageData(im, 0, 0); };
const at = (x, px, py, a, k, f) => { x.save(); x.translate(px, py); x.rotate(a); x.scale(k, k); f(); x.restore(); };
const disc = (x, px, py, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill(); };
const grad = (x, C, x0, y0, x1, y1) => { const g = x.createLinearGradient(x0, y0, x1, y1); C.forEach((c, i) => g.addColorStop(i / (C.length - 1), c)); return g; };
const stars = (x, w, h, n, rnd, c = '#ffffff') => { for (let i = 0; i < n; i++) { x.globalAlpha = .25 + rnd() * .75; disc(x, rnd() * w, rnd() * h, .7 + Math.pow(rnd(), 6) * 3.6, c); } x.globalAlpha = 1; };
const poly = (x, pts, c) => { x.fillStyle = c; x.beginPath(); pts.forEach(([a, b]) => x.lineTo(a, b)); x.closePath(); x.fill(); };
const wave = (x, w, h, y0, amp, len, ph) => { x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= w; i += 8) x.lineTo(i, y0 + Math.sin(i / len + ph) * amp + Math.sin(i / len * 2.3 + ph * 1.7) * amp * .35); x.lineTo(w, h); x.closePath(); };
export const DRAW = { TAU, hex, sm, mix, ramp, P, noise, fbm, pixels, at, disc, grad, stars, poly, wave };
