import { DRAW } from './draw.js';
// Farb-Sets: Tastatur, Maus und Mousepad passend zueinander. Die Sets selbst stehen in packs/
const dark = { keyRough: .58, metal: .55, wheel: 0x141417, led: '#3fd0c4', sheen: 0x55506a, desk: '#1b1212', monitor: 0xd8d4e6, monitorGlow: 0xd6ccff, monitorPower: .22, env: .6, accents: ['Esc', 'Enter'], mood: 0x9a5cff };
const light = { ...dark, keyRough: .5, metal: .1, wheel: 0x2a2a30 };
const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), css = a => '#' + a.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
const shade = (c, f) => css(rgb(c).map(v => v * f));
/** Tasten mit Farbverlauf von links nach rechts */
const fade = (...C) => k => { const t = Math.min(.999, Math.max(0, (k.x + 15.5) / 31)) * (C.length - 1), i = Math.floor(t), a = rgb(C[i]), b = rgb(C[i + 1]); return css(a.map((v, n) => v + (b[n] - v) * (t - i))); };
const rows = (...C) => k => C[Math.max(0, Math.min(5, Math.round((k.z + 5) / 1.9))) % C.length];
/** Kurzform: Farben der Tasten [normal, Sondertasten, Akzent], Schrift ebenso; Rest wird daraus abgeleitet */
const S = (name, base, pattern, [key, keyMod, keyAccent], [legend, legendMod = legend, legendAccent = legendMod], o) => ({ ...base, name, pattern, key, keyMod, keyAccent, legend, legendMod, legendAccent,
  glow: '#000000', glowPower: 0, body: keyMod, plate: shade(keyMod, .55), under: keyAccent, underPower: base === dark ? .22 : .12, barPower: .6, knob: keyAccent, mouse: key, seam: shade(key, base === dark ? .35 : .55), side: keyAccent, logo: keyAccent, stitch: shade(o.pad, .75), mood: keyAccent, ...o });
export const STYLES = {
  // schlichtes Gratis-Set
  basic: S('Basic', light, null, ['#b9b196', '#94907f', '#94907f'], ['#4e4a3e', '#3d3a31', '#3d3a31'], { pad: '#6b675c', body: '#a59e86', mouse: '#a8a28e', side: '#8c8775', logo: '#8c8775', underPower: 0, barPower: 0, mood: '#b0a88a' }),
};
// Eigene Farben: ersetzen Teile eines Sets. Schrift und Fugen passen sich an die Helligkeit an
export const PARTS = { key: 'Keycaps', mod: 'Side keys', accent: 'Accent keys', case: 'Case', mouse: 'Mouse' };
const lum = c => { const [r, g, b] = rgb(c); return (r * .3 + g * .59 + b * .11) / 255; }, ink = c => lum(c) > .52 ? shade(c, .28) : css(rgb(c).map(v => 255 - (255 - v) * .14));
const str = c => typeof c === 'number' ? '#' + c.toString(16).padStart(6, '0') : c;
export const partColors = s => ({ key: str(s.key), mod: str(s.keyMod), accent: str(s.keyAccent), case: str(s.body), mouse: str(s.mouse) });
export function customize(s, c = {}) {
  const o = { ...s }, glow = v => lum(v) > .52 ? '#000000' : s.glow;
  if (c.key) Object.assign(o, { key: c.key, legend: ink(c.key), glowKey: glow(c.key), legendMod: s.legendMod ?? s.legend });
  if (c.mod) Object.assign(o, { keyMod: c.mod, legendMod: ink(c.mod), glowMod: glow(c.mod), legendAccent: s.legendAccent ?? s.legendMod ?? s.legend });
  if (c.accent) Object.assign(o, { keyAccent: c.accent, legendAccent: ink(c.accent), glowAccent: glow(c.accent), knob: c.accent });
  if (s.keyArt) o.keyArt = (k, mod) => (mod ? c.mod : c.key) ? null : s.keyArt(k, mod);
  if (s.legendArt) o.legendArt = (k, mod, accent) => { const v = accent ? c.accent : mod ? c.mod : c.key; return v && lum(v) > .52 ? null : s.legendArt(k); };
  if (c.case) Object.assign(o, { body: c.case, plate: shade(c.case, .55), metal: lum(c.case) > .45 ? .1 : .4 });
  if (c.mouse) Object.assign(o, { mouse: c.mouse, seam: shade(c.mouse, lum(c.mouse) > .4 ? .55 : .3), logo: lum(c.mouse) > .52 ? shade(c.mouse, .5) : css(rgb(c.mouse).map(v => v + (255 - v) * .5)), mouseArt: s.mouseArt === 'holes' ? 'holes' : null });
  return o;
}
// Packs und ihre Sets, Reihenfolge wie in der App
export const PACKS = {
  free: { name: 'Free', sets: { basic: 'Basic' } },
  clean: { name: 'Clean', sets: { schwarz: 'Black', weiss: 'White', carbon: 'Carbon', mono: 'Mono', nordic: 'Nordic', denim: 'Denim' } },
  neon: { name: 'Neon', sets: { galaxy: 'Galaxy', aurora: 'Aurora', laser: 'Laser', rgb: 'RGB', terminal: 'Terminal', sunset: 'Sunset' } },
  nature: { name: 'Nature', sets: { sakura: 'Sakura', ocean: 'Ocean', indigo: 'Indigo', fuji: 'Fuji', koi: 'Koi Pond', jungle: 'Jungle', matcha: 'Matcha', frost: 'Frost' } },
  cute: { name: 'Cute', sets: { dream: 'Dreamy', bubblegum: 'Bubblegum', cats: 'Kitty', groovy: 'Groovy', memphis: 'Memphis' } },
  gaming: { name: 'Gaming', sets: { blocks: 'Blocks', abyss: 'Void', cyber: 'Cyber', lava: 'Lava', crimson: 'Crimson', camo: 'Camo', arctic: 'Arctic Camo', racing: 'Racing' } },
  luxe: { name: 'Luxe', sets: { onyx: 'Onyx & Gold', marble: 'Marble', honey: 'Honey', coffee: 'Coffee', retro: 'Retro' } },
};
export const packOf = id => Object.keys(PACKS).find(p => id in PACKS[p].sets);
/** Pack laden und seine Sets eintragen. Nicht gekaufte Packs gibt der Server nicht heraus */
export async function loadPack(id) {
  if (id === 'free') return true;
  try {
    const p = (await import(`./packs/${id}.js`)).default({ S, dark, light, fade, rows, shade }, DRAW);
    for (const [n, s] of Object.entries(p.sets)) STYLES[n] = { ...s, draw: p.patterns[s.pattern] }; return true;
  } catch (e) { console.warn('Pack', id, String(e)); return false; }
}
export const loadStyle = async id => { const p = packOf(id); if (p && !STYLES[id]) await loadPack(p); return STYLES[id]; };
// Hautfarben: Faktor auf die helle Grundhaut (linear) und wie dunkel sie insgesamt ist
export const SKINS = {
  fair: { tone: [1.1, 1.17, 1.24], dark: 0 }, light: { tone: [1, 1, 1], dark: 0 }, medium: { tone: [.8, .71, .61], dark: .15 },
  tan: { tone: [.55, .455, .37], dark: .4 }, brown: { tone: [.315, .24, .19], dark: .75 }, deep: { tone: [.15, .108, .09], dark: 1 },
};
