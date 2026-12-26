// Vorführmodus (?demo): spielt ein bisschen Minecraft nach, ohne echte Eingaben.
export function startDemo(input) {
  const wait = ms => new Promise(r => setTimeout(r, ms)), rnd = (a, b) => a + Math.random() * (b - a);
  const tap = async (k, ms = 90) => { input({ k, d: 1 }); await wait(ms); input({ k, d: 0 }); };
  (async () => { for (;;) { input({ k: 'W', d: 1 }); await wait(rnd(900, 2600)); input({ k: 'W', d: 0 }); await wait(rnd(60, 260)); } })();
  (async () => { for (;;) { await wait(rnd(500, 1400)); const k = Math.random() < .5 ? 'A' : 'D'; await tap(k, rnd(200, 700)); } })();
  (async () => { for (;;) { await wait(rnd(700, 1900)); await tap('Space', rnd(80, 160)); } })();
  (async () => { for (;;) { await wait(rnd(1500, 3800)); await tap('12345EQF'[Math.floor(Math.random() * 8)]); } })();
  (async () => { for (;;) { input({ k: 'Shift', d: 1 }); await wait(rnd(1500, 4000)); input({ k: 'Shift', d: 0 }); await wait(rnd(800, 2500)); } })();
  (async () => { for (;;) { for (let i = 0, n = rnd(3, 14); i < n; i++) { input({ b: 'L', d: 1 }); await wait(55); input({ b: 'L', d: 0 }); await wait(rnd(50, 90)); } await wait(rnd(300, 1200)); input({ b: 'R', d: 1 }); await wait(rnd(80, 500)); input({ b: 'R', d: 0 }); } })();
  (async () => { for (;;) { const a = rnd(0, 6.28), s = rnd(4, 26), n = rnd(8, 30); for (let i = 0; i < n; i++) { const e = Math.sin(i / n * Math.PI); input({ m: [Math.cos(a) * s * e * 2, Math.sin(a) * s * e, 0] }); await wait(8); } await wait(rnd(30, 380)); if (Math.random() < .15) input({ m: [0, 0, 1] }); } })();
}
