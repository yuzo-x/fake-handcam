const $ = s => document.querySelector(s), PACKS = JSON.parse($('#data').textContent);
let set = 'galaxy', stop = null;
const press = (box, v) => { for (const b of $(box).children) b.setAttribute('aria-pressed', b.dataset.v === v); };
const button = (v, text, f) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.v = v; b.append(text); b.onclick = f; return b; };
function showSet(id, name) { stop?.(); set = id; $('#shot').src = `img/${id}.jpg`; $('#shot').alt = `3D hands on the ${name} keyboard, mouse and mousepad`; press('#sets', id); }
function showPack(p) {
  press('#packs', p.id); $('#count').textContent = `${p.sets.length} sets in this pack`;
  $('#sets').replaceChildren(...p.sets.map(([id, name]) => { const b = button(id, name, () => showSet(id, name)), i = new Image(250, 120); i.src = `demo/assets/sets/${id}.jpg`; i.alt = ''; b.prepend(i); return b; })); press('#sets', set);
}
$('#packs').append(...PACKS.map(p => button(p.id, p.name, () => { showPack(p); showSet(...p.sets[0]); })));
showPack(PACKS.find(p => p.sets.some(s => s[0] === set)));

// Knopf für das eigene System hervorheben
if (/linux/i.test(navigator.userAgent) && !/android/i.test(navigator.userAgent)) for (const a of document.querySelectorAll('[data-os]')) { const l = a.dataset.os === 'linux'; a.classList.toggle('main', l); a.style.order = l ? 0 : 1; }

// Live ausprobieren: Tasten nach Position, wie in der App
const KEYS = { Escape: null, Backspace: 'Back', Tab: null, Enter: 'Enter', ControlLeft: 'Ctrl', ShiftLeft: 'Shift', ShiftRight: 'RShift', AltLeft: 'Alt', Space: 'Space', CapsLock: 'Caps', IntlBackslash: '<', ControlRight: 'RCtrl', AltRight: 'AltGr', Delete: 'Entf', PageUp: 'BildAuf', PageDown: 'BildAb', End: 'Ende', ArrowUp: 'Up', ArrowLeft: 'Left', ArrowRight: 'Right', ArrowDown: 'Down', Backquote: '^', Minus: 'ß', Equal: '´', BracketLeft: 'Ü', BracketRight: '+', Semicolon: 'Ö', Quote: 'Ä', Backslash: '#', Comma: ',', Period: '.', Slash: '-', KeyY: 'Z', KeyZ: 'Y' };
const keyName = c => c in KEYS ? KEYS[c] : /^Key[A-Z]$/.test(c) ? c[3] : /^Digit\d$/.test(c) ? c[5] : null;
$('#try').onclick = async () => {
  if (stop) return stop();
  const f = document.createElement('iframe'), off = new AbortController(), on = (t, e, h) => t.addEventListener(e, h, { signal: off.signal, passive: false });
  stop = () => { off.abort(); f.remove(); stop = null; $('#shot').style.visibility = ''; $('#live').textContent = ''; $('#try').textContent = 'Try it with your keyboard'; };
  f.title = 'Live hands'; f.tabIndex = -1; f.src = 'demo/index.html?web&q=3'; $('#live').textContent = 'Loading the hands…'; $('#try').textContent = 'Stop'; $('#try').blur(); $('#shot').after(f);
  for (let i = 0; i < 150 && !f.contentWindow?.handcam; i++) { await new Promise(r => setTimeout(r, 100)); if (!stop || !f.isConnected) return; }
  const cam = f.contentWindow?.handcam; if (!cam) { stop(); $('#live').textContent = 'The live hands need WebGL, which this browser doesn’t offer.'; return; }
  $('#live').textContent = 'Press any key or move your mouse'; $('#shot').style.visibility = 'hidden';
  const send = m => cam.input(m), down = new Set(), held = new Set(), up = () => { for (const k of down) send({ k, d: 0 }); down.clear(); for (const b of held) send({ b, d: 0 }); held.clear(); };
  on(window, 'keydown', e => { if (e.key === 'Escape') return stop(); const k = keyName(e.code); if (!k || e.metaKey || (e.ctrlKey && e.code !== 'ControlLeft' && e.code !== 'ControlRight')) return; e.preventDefault(); if (!down.has(k)) { down.add(k); send({ k, d: 1 }); } });
  on(window, 'keyup', e => { const k = keyName(e.code); if (k && down.delete(k)) send({ k, d: 0 }); }); on(window, 'blur', up);
  on(window, 'mousemove', e => send({ m: [e.movementX, e.movementY, 0] }));
  for (const [e, d] of [['mousedown', 1], ['mouseup', 0]]) on(window, e, x => { const b = ['L', 'M', 'R'][x.button]; if (b) { held[d ? 'add' : 'delete'](b); send({ b, d }); } });
};
