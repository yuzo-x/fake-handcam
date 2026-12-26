// Rechtwinkliges Polygon (im Uhrzeigersinn von oben gesehen) nach innen versetzen und Ecken abrunden.
export function roundedShape(poly, inset, radius, seg) {
  const n = poly.length, out = [];
  const dir = (a, b) => { const x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z); return [x / l, z / l]; };
  const P = poly.map((p, i) => {
    const d0 = dir(poly[(i + n - 1) % n], p), d1 = dir(p, poly[(i + 1) % n]);
    return [p[0] + inset * (-d0[1] - d1[1]), p[1] + inset * (d0[0] + d1[0])];
  });
  for (let i = 0; i < n; i++) {
    const p = P[i], d0 = dir(P[(i + n - 1) % n], p), d1 = dir(p, P[(i + 1) % n]);
    for (let s = 0; s <= seg; s++) {
      const a = s / seg * Math.PI / 2, u = radius * (1 - Math.sin(a)), v = radius * (1 - Math.cos(a));
      out.push([p[0] - d0[0] * u + d1[0] * v, p[1] - d0[1] * u + d1[1] * v]);
    }
  }
  return out;
}
